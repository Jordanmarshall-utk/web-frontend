import { randomUUID } from "node:crypto";
import { appendFile, mkdir } from "node:fs/promises";
import path from "node:path";

import { NextResponse } from "next/server";

export const runtime = "nodejs";

type FeedbackBody = {
  rating?: unknown;
  reason?: unknown;
  note?: unknown;
  question?: unknown;
  report_markdown?: unknown;
  document_id?: unknown;
  reasoning_plan?: unknown;
  conversation?: unknown;
};

function boundedText(value: unknown, maxLength: number): string {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

export async function POST(request: Request) {
  let body: FeedbackBody;
  try {
    body = (await request.json()) as FeedbackBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (body.rating !== "up" && body.rating !== "down") {
    return NextResponse.json({ error: "rating must be 'up' or 'down'" }, { status: 422 });
  }

  const question = boundedText(body.question, 20_000);
  const reportMarkdown = boundedText(body.report_markdown, 250_000);
  if (!question || !reportMarkdown) {
    return NextResponse.json({ error: "question and report_markdown are required" }, { status: 422 });
  }

  const event = {
    schema_version: 1,
    event_id: randomUUID(),
    recorded_at: new Date().toISOString(),
    source: "hypothesis_report_ui",
    rating: body.rating,
    reason: boundedText(body.reason, 200) || "explicit_rating",
    note: boundedText(body.note, 10_000),
    question,
    report_markdown: reportMarkdown,
    document_id: boundedText(body.document_id, 500) || null,
    reasoning_plan:
      body.reasoning_plan && typeof body.reasoning_plan === "object"
        ? body.reasoning_plan
        : null,
    conversation: Array.isArray(body.conversation) ? body.conversation.slice(-100) : [],
    user_agent: request.headers.get("user-agent"),
  };

  const feedbackDirectory = path.resolve(process.cwd(), "..", "runtime", "feedback");
  const feedbackPath = path.join(feedbackDirectory, "hypothesis_report_feedback.jsonl");
  await mkdir(feedbackDirectory, { recursive: true });
  await appendFile(feedbackPath, `${JSON.stringify(event)}\n`, "utf8");

  return NextResponse.json({ status: "recorded", event_id: event.event_id });
}
