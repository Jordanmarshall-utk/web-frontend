import { apiPath } from "@/lib/api-path";

import { ApiError } from "@/lib/api-client";
import { getApiBase } from "@/lib/api-base";
import type {
  HypothesisChatBubble,
  HypothesisChatResponse,
  ReasoningPlan,
} from "@/lib/api-client";

const AGENT_TIMEOUT_MS = 1_800_000;

export type HypothesisStreamBody = {
  action: "submit_question" | "choose_option" | "generate_hypothesis" | "reset";
  question?: string;
  choice?: string;
  experiment_id?: number;
  reasoning_policy?: string;
  retry_guidance?: string;
};

export type HypothesisProgressEvent = {
  step?: string;
  messages?: HypothesisChatBubble[];
  label?: string;
  reasoning_policy?: string;
  reasoning_plan?: ReasoningPlan;
};

let activeSessionReasoningPolicy: string | undefined;

function prepareStreamBody(body: HypothesisStreamBody): HypothesisStreamBody {
  let question = body.question;
  let retryGuidance = body.retry_guidance;
  if (question) {
    const marker = question.match(/\n\s*Retry requirement:\s*/i);
    if (marker?.index !== undefined) {
      retryGuidance = retryGuidance ?? question.slice(marker.index + marker[0].length).trim();
      question = question.slice(0, marker.index).trim();
    }
  }

  const requested = body.reasoning_policy?.trim();
  const explicit = Boolean(requested && requested !== "auto");
  if (body.action === "reset" || (body.action === "submit_question" && !explicit)) {
    activeSessionReasoningPolicy = undefined;
  }
  if (explicit) activeSessionReasoningPolicy = requested;
  const reasoningPolicy = explicit
    ? requested
    : activeSessionReasoningPolicy ?? requested;

  return {
    ...body,
    ...(question !== undefined ? { question } : {}),
    ...(retryGuidance ? { retry_guidance: retryGuidance } : {}),
    ...(reasoningPolicy ? { reasoning_policy: reasoningPolicy } : {}),
  };
}

function cleanHypothesisOptions(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const options: string[] = [];
  for (const item of value) {
    const option = String(item ?? "")
      .replace(/(?:^|\n)\s*#{2,}\s*(?=\n|$)/g, "\n")
      .trim();
    const content = option
      .replace(/^(?:\*\*)?(?:Distinct Line of Thought\s+\d+|\d+)[.):\-]?(?:\*\*)?\s*/i, "")
      .replace(/[\s*_#`]/g, "");
    if (!/[A-Za-z0-9]/.test(content)) continue;
    const key = option.toLowerCase().replace(/\s+/g, " ");
    if (seen.has(key)) continue;
    seen.add(key);
    options.push(option);
  }
  return options;
}

const POLICY_ALIASES: Record<string, string> = {
  cartesian: "cartesian_decomposition",
  humean: "humean_evidence",
  kantian: "kantian_constraints",
  socratic: "socratic_uncertainty",
};

function canonicalPolicyId(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const normalized = value.trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (!normalized || normalized === "auto") return undefined;
  if ([
    "cartesian_decomposition",
    "humean_evidence",
    "kantian_constraints",
    "socratic_uncertainty",
  ].includes(normalized)) return normalized;
  return POLICY_ALIASES[normalized];
}

function extractReasoningPolicy(payload: Record<string, unknown>): string | undefined {
  const direct = canonicalPolicyId(payload.reasoning_policy);
  if (direct) return direct;
  const plan = payload.reasoning_plan;
  if (!plan || typeof plan !== "object" || Array.isArray(plan)) return undefined;
  const record = plan as Record<string, unknown>;
  const candidates = [
    record.reasoning_policy,
    record.primary_policy_id,
    record.primaryPolicyId,
    record.policy_id,
    record.primary,
    record.primary_policy,
  ];
  for (const candidate of candidates) {
    const simple = canonicalPolicyId(candidate);
    if (simple) return simple;
    if (candidate && typeof candidate === "object" && !Array.isArray(candidate)) {
      const nested = candidate as Record<string, unknown>;
      const nestedId = canonicalPolicyId(
        nested.id ?? nested.policy_id ?? nested.reasoning_policy ?? nested.short_name ?? nested.name,
      );
      if (nestedId) return nestedId;
    }
  }
  return undefined;
}

function parseSseChunk(buffer: string): { events: { event: string; data: string }[]; rest: string } {
  const events: { event: string; data: string }[] = [];
  const parts = buffer.split("\n\n");
  const rest = parts.pop() ?? "";
  for (const block of parts) {
    let event = "message";
    const dataLines: string[] = [];
    for (const line of block.split("\n")) {
      if (line.startsWith("event:")) event = line.slice(6).trim();
      else if (line.startsWith("data:")) dataLines.push(line.slice(5).trim());
    }
    if (dataLines.length) events.push({ event, data: dataLines.join("\n") });
  }
  return { events, rest };
}

export async function streamHypothesisChat(
  token: string | null,
  body: HypothesisStreamBody,
  handlers: {
    onProgress?: (ev: HypothesisProgressEvent) => void;
    onComplete?: (res: HypothesisChatResponse) => void;
    onError?: (message: string) => void;
  },
): Promise<void> {
  const url = `${getApiBase()}${apiPath("/agents/hypothesis/chat/stream")}`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "text/event-stream",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(prepareStreamBody(body)),
    signal: AbortSignal.timeout(AGENT_TIMEOUT_MS),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new ApiError(text || res.statusText, res.status);
  }

  const reader = res.body?.getReader();
  if (!reader) {
    throw new ApiError("Streaming not supported", 500);
  }

  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const parsed = parseSseChunk(buffer);
    buffer = parsed.rest;

    for (const { event, data } of parsed.events) {
      if (event === "done") return;
      try {
        const payload = JSON.parse(data) as Record<string, unknown>;
        if (event === "error") {
          handlers.onError?.(String(payload.error ?? "Stream error"));
          return;
        }
        if (event === "progress") {
          const reportedPolicy = extractReasoningPolicy(payload);
          if (!activeSessionReasoningPolicy && reportedPolicy && reportedPolicy !== "auto") {
            activeSessionReasoningPolicy = reportedPolicy;
          }
          handlers.onProgress?.({
            step: payload.step as string | undefined,
            messages: (payload.messages as HypothesisChatBubble[]) ?? [],
            label: payload.label as string | undefined,
            reasoning_policy: payload.reasoning_policy as string | undefined,
            reasoning_plan: payload.reasoning_plan as ReasoningPlan | undefined,
          });
        }
        if (event === "complete") {
          const reportedPolicy = extractReasoningPolicy(payload);
          if (!activeSessionReasoningPolicy && reportedPolicy) {
            activeSessionReasoningPolicy = reportedPolicy;
          }
          handlers.onComplete?.({
            stage: String(payload.stage ?? "initial"),
            messages: (payload.messages as HypothesisChatBubble[]) ?? [],
            assistant_message: String(payload.assistant_message ?? ""),
            options: cleanHypothesisOptions(payload.options),
            error: (payload.error as string | null) ?? null,
            document_id: (payload.document_id as string | null) ?? null,
            document_markdown: (payload.document_markdown as string | null) ?? null,
            pdf_url: (payload.pdf_url as string | null) ?? null,
            reasoning_plan: (payload.reasoning_plan as ReasoningPlan | null) ?? null,
          });
        }
      } catch {
        handlers.onError?.("Invalid stream payload from server");
        return;
      }
    }
  }
}
