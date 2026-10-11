"use client";

import {
  VIDEO_DEMO_PROMPTS,
  VIDEO_DEMO_REPLAY_EVENT,
  type VideoDemoReplayEventDetail,
} from "@/lib/video-demo";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import {
  AgentShell,
  Alert,
  Button,
  ChatMessage,
  FormField,
  TextArea,
} from "@/components/ui";
import { AgentDocumentPanel } from "@/components/ui/AgentDocumentPanel";
import { ApiError, type ReasoningPlan } from "@/lib/api-client";
import { bubblesToChatMessages, type HypothesisBubble } from "@/lib/hypothesis-chat";
import { streamHypothesisChat, type HypothesisStreamBody } from "@/lib/hypothesis-stream";
import { useAccessToken } from "@/lib/use-access-token";

type ChatMsg = {
  role: "user" | "assistant";
  title?: string;
  markdown?: string;
  text?: string;
};

export function HypothesisPageClient() {
  const token = useAccessToken();
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [stage, setStage] = useState("initial");
  const [options, setOptions] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingLabel, setLoadingLabel] = useState("Running the hypothesis pipeline…");
  const [error, setError] = useState<string | null>(null);
  const [document, setDocument] = useState<{
    markdown: string;
    documentId?: string;
    pdfUrl?: string;
  } | null>(null);
  const [reasoningPolicy, setReasoningPolicy] = useState<string | null>(null);
  const [reasoningPlan, setReasoningPlan] = useState<ReasoningPlan | null>(null);
  const [submittedQuestion, setSubmittedQuestion] = useState("");
  const [reportFeedback, setReportFeedback] = useState<"up" | "down" | null>(null);
  const [feedbackNote, setFeedbackNote] = useState("");
  const [feedbackStatus, setFeedbackStatus] = useState<string | null>(null);
  const [feedbackSaving, setFeedbackSaving] = useState(false);
  const streamedKeysRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const timers: number[] = [];
    const prompt = VIDEO_DEMO_PROMPTS.Hypothesis ?? "";
    const onReplay = (event: Event) => {
      const detail = (event as CustomEvent<VideoDemoReplayEventDetail>).detail;
      if (detail.stageLabel !== "Hypothesis") return;
      const evidenceReturn = detail.context === "Evidence-Grounded Hypothesis";
      if (detail.phase === "primary") {
        setSubmittedQuestion(prompt);
        setLoading(true);
        setLoadingLabel(
          evidenceReturn
            ? "Reviewing the targeted literature evidence..."
            : "Clarifying the research question...",
        );
        setError(null);
        timers.push(
          window.setTimeout(() => {
            setQuestion("");
            setMessages(
              evidenceReturn
                ? [
                    { role: "user", text: "Targeted LiteratureAgent evidence packet returned" },
                    {
                      role: "assistant",
                      title: "Source-grounded evidence received",
                      text: "The packet links phase-resolved emission, inter-domain energy transfer, and FA-rich long-wavelength emission to ranked source records.",
                    },
                    {
                      role: "assistant",
                      title: "Evidence review",
                      text: "The literature supports multiple composition-dependent phase features, but it does not justify treating the response as one universal linear wavelength shift.",
                    },
                  ]
                : [
                    { role: "user", text: prompt },
                    {
                      role: "assistant",
                      title: "Clarified question",
                      text: "Is PL phase emission measurably associated with composition when measurement conditions are held constant?",
                    },
                    {
                      role: "assistant",
                      title: "Socratic analysis",
                      text: "Separate phase intensity changes from a continuous peak shift and retain composition, processing, and measurement controls.",
                    },
                  ],
            );
            setOptions(
              evidenceReturn
                ? [
                    "PEA-rich character strengthens shorter-wavelength phase emission relative to the FA-rich feature",
                    "The literature proves one continuous peak shift across every composition",
                    "Composition can be evaluated without controlling processing or measurement conditions",
                  ]
                : [
                    "PEA-rich character strengthens shorter-wavelength phase emission",
                    "The dominant peak shifts continuously with composition",
                    "Composition has no measurable effect on phase emission",
                  ],
            );
            setStage("refine");
            setLoading(false);
          }, 900),
        );
        return;
      }
      if (detail.context === "Hypothesis Clarification") {
        setLoading(true);
        setLoadingLabel("Checking available evidence support...");
        timers.push(
          window.setTimeout(() => {
            setOptions([]);
            setStage("evidence_search");
            setMessages((previous) => [
              ...previous,
              { role: "user", text: "1" },
              {
                role: "assistant",
                title: "Targeted evidence required",
                text: "The local context is not sufficient to finalize this claim. Sending the clarified question and its evidence requirements to LiteratureAgent.",
              },
            ]);
            setLoading(false);
          }, 1000),
        );
        return;
      }
      setLoading(true);
      setLoadingLabel("Synthesizing an evidence-grounded hypothesis...");
      timers.push(
        window.setTimeout(() => {
          const markdown = `# Evidence-grounded hypothesis

Increasing PEA-rich, lower-dimensional character should strengthen shorter-wavelength phase emission near 619, 574, and 522 nm relative to the long-wavelength FAPbI3 feature near 815 nm. The dominant peak may switch between phases rather than shift linearly.

## Literature boundary

The source packet supports phase-resolved emission and energy-transfer mechanisms. The exact composition-response relationship remains a testable POLARIS hypothesis rather than a literature-established universal calibration.

## Variables

- **Independent variable:** PEA2PbI4/FAPbI3 composition ratio
- **Observable:** Phase-resolved PL peak intensities
- **Falsifier:** No reproducible redistribution among phase peaks under controlled measurement conditions`;
          setQuestion("");
          setOptions([]);
          setStage("complete");
          setDocument({ markdown });
          setMessages((previous) => [
            ...previous,
            { role: "user", text: "1" },
            { role: "assistant", title: "Evidence-grounded hypothesis", markdown },
          ]);
          setLoading(false);
        }, 1000),
      );
    };
    window.addEventListener(VIDEO_DEMO_REPLAY_EVENT, onReplay);
    return () => {
      window.removeEventListener(VIDEO_DEMO_REPLAY_EVENT, onReplay);
      timers.forEach((timer) => window.clearTimeout(timer));
    };
  }, []);

  function appendBubbles(bubbles: HypothesisBubble[] | undefined, userText?: string) {
    const newMsgs = bubblesToChatMessages(bubbles, userText);
    if (newMsgs.length === 0) return;
    setMessages((prev) => [...prev, ...newMsgs]);
  }

  function appendProgressBubbles(bubbles: HypothesisBubble[] | undefined) {
    if (!bubbles?.length) return;
    const fresh: HypothesisBubble[] = [];
    for (const b of bubbles) {
      const key = `${b.title ?? ""}:${b.content?.slice(0, 80) ?? ""}`;
      if (streamedKeysRef.current.has(key)) continue;
      streamedKeysRef.current.add(key);
      fresh.push(b);
    }
    appendBubbles(fresh);
  }

  async function runChat(body: HypothesisStreamBody, userText?: string) {
    setLoading(true);
    setError(null);
    setLoadingLabel("Running the hypothesis pipeline…");
    streamedKeysRef.current = new Set();
    if (userText) {
      setMessages((prev) => [...prev, { role: "user", text: userText }]);
    }

    try {
      await streamHypothesisChat(token, body, {
        onProgress: (ev) => {
          if (ev.label) setLoadingLabel(ev.label);
          if (ev.reasoning_policy) setReasoningPolicy(ev.reasoning_policy);
          if (ev.reasoning_plan) setReasoningPlan(ev.reasoning_plan);
          appendProgressBubbles(ev.messages);
        },
        onComplete: (res) => {
          if (res.error) {
            setError(res.error);
            return;
          }
          setStage(res.stage);
          setOptions(res.options ?? []);
          if (res.reasoning_plan) setReasoningPlan(res.reasoning_plan);
          if (res.document_markdown) {
            setDocument({
              markdown: res.document_markdown,
              documentId: res.document_id ?? undefined,
              pdfUrl: res.pdf_url ?? undefined,
            });
            setReportFeedback(null);
            setFeedbackNote("");
            setFeedbackStatus(null);
          }
          const bubbles = (res.messages ?? []) as HypothesisBubble[];
          appendProgressBubbles(bubbles);
          if (streamedKeysRef.current.size === 0 && res.assistant_message) {
            setMessages((prev) => [
              ...prev,
              ...(userText ? [{ role: "user" as const, text: userText }] : []),
              { role: "assistant", markdown: res.assistant_message },
            ]);
          } else if (userText) {
            setMessages((prev) => {
              const hasUser = prev.some((m) => m.role === "user" && m.text === userText);
              return hasUser ? prev : [...prev, { role: "user", text: userText }];
            });
          }
          if (body.action === "submit_question") setQuestion("");
        },
        onError: (msg) => setError(msg),
      });
    } catch (e) {
      let msg =
        e instanceof ApiError
          ? e.message
          : e instanceof Error
            ? e.message
            : "Request failed";
      if (e instanceof ApiError) {
        try {
          const parsed = JSON.parse(e.message) as { error?: string };
          if (parsed.error) msg = parsed.error;
        } catch {
          /* use raw message */
        }
        if (e.status === 504 || e.status === 502) {
          msg = `${msg} (proxy timeout — restart Next.js after update, or wait and retry)`;
        }
        if (e.status === 401) {
          msg = "Not authenticated. Sign in or set AUTH_DISABLED=true on the backend for local dev.";
        }
      }
      setError(msg);
    } finally {
      setLoading(false);
      setLoadingLabel("Running the hypothesis pipeline…");
    }
  }

  function onSubmitQuestion() {
    if (!question.trim() || loading) return;
    setSubmittedQuestion(question.trim());
    void runChat(
      { action: "submit_question", question: question.trim(), reasoning_policy: "auto" },
      question.trim(),
    );
  }

  function onChoose(choice: string) {
    if (loading) return;
    void runChat({ action: "choose_option", choice }, choice);
  }

  function onGenerateHypothesis() {
    if (loading) return;
    void runChat({ action: "generate_hypothesis" });
  }

  function onReset() {
    setMessages([]);
    setOptions([]);
    setStage("initial");
    setError(null);
    setDocument(null);
    setReasoningPlan(null);
    setSubmittedQuestion("");
    setReportFeedback(null);
    setFeedbackNote("");
    setFeedbackStatus(null);
    void runChat({ action: "reset" });
  }

  async function recordReportFeedback(
    rating: "up" | "down",
    reason = "explicit_rating",
  ): Promise<boolean> {
    if (!document || feedbackSaving) return false;
    setFeedbackSaving(true);
    setFeedbackStatus(null);
    try {
      const response = await fetch("/api/hypothesis-feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rating,
          reason,
          note: feedbackNote.trim(),
          question: submittedQuestion,
          report_markdown: document.markdown,
          document_id: document.documentId,
          reasoning_plan: reasoningPlan,
          conversation: messages,
        }),
      });
      if (!response.ok) {
        throw new Error(`Feedback could not be saved (${response.status})`);
      }
      setReportFeedback(rating);
      setFeedbackStatus(
        rating === "up"
          ? "Marked useful and saved for evaluation."
          : "Marked incorrect and saved for evaluation.",
      );
      return true;
    } catch (e) {
      setFeedbackStatus(e instanceof Error ? e.message : "Feedback could not be saved.");
      return false;
    } finally {
      setFeedbackSaving(false);
    }
  }

  async function onRedoHypothesis() {
    if (!document || !submittedQuestion || loading || feedbackSaving) return;
    if (reportFeedback !== "down") {
      await recordReportFeedback("down", "alternative_requested");
    }

    const retryQuestion = `${submittedQuestion}\n\nRetry requirement: A prior report was rejected as scientifically incorrect. Produce a materially different hypothesis. Novel compounds, variables, and mechanisms are allowed and encouraged when scientifically useful. Clearly define any proposed chemical identity or structural assumptions, label unsupported ideas as novel proposals, separate direct evidence from analogy and inference, and do not claim improved performance unless performance is measured.`;

    setMessages([]);
    setOptions([]);
    setStage("initial");
    setError(null);
    setDocument(null);
    setReasoningPlan(null);
    setReportFeedback(null);
    setFeedbackStatus(null);

    await runChat({ action: "reset" });
    await runChat(
      { action: "submit_question", question: retryQuestion, reasoning_policy: "auto" },
      submittedQuestion,
    );
  }

  const router = useRouter();

  // ── Chat input slot ──
  const chatInputSlot = (
    <div className="flex flex-col gap-2">
      {error ? <Alert variant="error">{error}</Alert> : null}
      <FormField
        label={
          stage === "refine" || stage === "hypothesis"
            ? "Or enter choice (1, 2, or 3)"
            : "Research question"
        }
      >
        <TextArea
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder={
            stage === "refine" || stage === "hypothesis"
              ? "1, 2, or 3"
              : "What is your research question?"
          }
          rows={2}
          disabled={loading}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
              if (stage === "refine" || stage === "hypothesis") {
                const c = question.trim();
                if (["1", "2", "3"].includes(c)) onChoose(c);
                else setError("Enter 1, 2, or 3");
              } else {
                onSubmitQuestion();
              }
            }
          }}
        />
      </FormField>
      <div className="flex flex-wrap gap-2">
        {stage === "refine" || stage === "hypothesis" ? (
          <Button
            onClick={() => {
              const c = question.trim();
              if (["1", "2", "3"].includes(c)) onChoose(c);
              else setError("Enter 1, 2, or 3");
            }}
            disabled={loading}
          >
            {loading ? "Thinking…" : "Submit choice"}
          </Button>
        ) : stage === "initial" ? (
          <Button onClick={onSubmitQuestion} disabled={loading || !question.trim()}>
            {loading ? "Thinking…" : "Submit question"}
          </Button>
        ) : null}
        {stage === "refine" || stage === "hypothesis" ? (
          <Button variant="secondary" disabled={loading} onClick={onGenerateHypothesis}>
            {loading ? "Synthesizing…" : "Stop & create hypothesis"}
          </Button>
        ) : null}
        <Button variant="secondary" onClick={onReset} disabled={loading}>
          New
        </Button>
      </div>
    </div>
  );

  // ── Chat content slot ──
  const chatContentSlot = (
    <div className="flex flex-col gap-3">
      {messages.length === 0 ? (
        <Alert variant="info">
          Enter your research question below. Responses stream in step by step (clarified
          question, Socratic pass, reasoning, then three exploration paths).
        </Alert>
      ) : (
        messages.map((msg, i) => (
          <ChatMessage
            key={`${i}-${msg.title ?? msg.role}`}
            role={msg.role}
            title={msg.title}
            markdown={msg.markdown}
          >
            {msg.text}
          </ChatMessage>
        ))
      )}
      {loading ? (
        <ChatMessage role="assistant" title="Thinking">
          {loadingLabel}
        </ChatMessage>
      ) : null}
      {/* Inline choice pills */}
      {options.length > 0 && (
        <div className="flex flex-wrap gap-2 pt-1">
          {options.map((opt, i) => (
            <button
              key={opt}
              type="button"
              onClick={() => onChoose(String(i + 1))}
              disabled={loading}
              className="rounded-full border border-[var(--st-border)] bg-[var(--st-surface)] px-3 py-1.5 text-xs text-[var(--st-text)] transition hover:border-[var(--st-primary)] hover:text-[var(--st-primary)] disabled:opacity-50"
            >
              {i + 1}. {opt.length > 60 ? opt.slice(0, 60) + "…" : opt}
            </button>
          ))}
        </div>
      )}
      {stage === "analysis" ? (
        <Alert variant="success">
          Hypothesis and analysis report are ready. Open the Experiment agent to design your
          experimental plan.
        </Alert>
      ) : null}
    </div>
  );

  // ── Document tab ──
  const documentSlot = document ? (
    <div className="flex flex-col gap-4">
      <AgentDocumentPanel
        title="Hypothesis report"
        markdown={document.markdown}
        documentId={document.documentId}
        pdfUrl={document.pdfUrl}
      />
      <section className="rounded-xl border border-[var(--st-border)] bg-[var(--st-surface)] p-4">
        <h3 className="text-sm font-semibold text-[var(--st-text)]">Rate this hypothesis report</h3>
        <p className="mt-1 text-xs text-[var(--st-muted)]">
          Ratings are saved locally as evaluation examples for future tuning; they do not retrain
          the model immediately.
        </p>
        <div className="mt-3">
          <TextArea
            value={feedbackNote}
            onChange={(e) => setFeedbackNote(e.target.value)}
            placeholder="Optional: note what was scientifically useful or incorrect"
            rows={2}
            disabled={feedbackSaving || loading}
          />
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button
            variant={reportFeedback === "up" ? undefined : "secondary"}
            onClick={() => void recordReportFeedback("up")}
            disabled={feedbackSaving || loading}
            aria-pressed={reportFeedback === "up"}
          >
            <i className="bi bi-hand-thumbs-up" aria-hidden="true" /> Useful
          </Button>
          <Button
            variant={reportFeedback === "down" ? undefined : "secondary"}
            onClick={() => void recordReportFeedback("down")}
            disabled={feedbackSaving || loading}
            aria-pressed={reportFeedback === "down"}
          >
            <i className="bi bi-hand-thumbs-down" aria-hidden="true" /> Incorrect
          </Button>
          <Button
            variant="secondary"
            onClick={() => void onRedoHypothesis()}
            disabled={feedbackSaving || loading || !submittedQuestion}
          >
            <i className="bi bi-arrow-repeat" aria-hidden="true" /> Try a different hypothesis
          </Button>
        </div>
        {feedbackStatus ? (
          <p className="mt-2 text-xs text-[var(--st-muted)]" role="status">
            {feedbackStatus}
          </p>
        ) : null}
      </section>
    </div>
  ) : (
    <p className="text-sm text-[var(--st-muted)]">
      Your hypothesis will appear here as the agent works…
    </p>
  );

  // ── Context tab ──
  const contextSlot = (
    <div className="flex flex-col gap-3 text-sm">
      <div>
        <span className="text-xs font-semibold uppercase tracking-wider text-[var(--st-muted)]">Stage</span>
        <p className="mt-1 text-[var(--st-text)]">{stage}</p>
      </div>
      {process.env.NODE_ENV !== "production" && (
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-[var(--st-muted)]">
            Reasoning Policy <span className="normal-case font-normal">(dev)</span>
          </span>
          <p className="mt-1 font-mono text-[var(--st-text)]">
            {reasoningPolicy ?? "—"}
          </p>
        </div>
      )}
      {reasoningPlan ? (
        <div className="rounded-lg border border-[var(--st-border)] p-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-[var(--st-muted)]">
            Reasoning Council
          </span>
          <p className="mt-1 text-[var(--st-text)]">
            {reasoningPlan.primary_school}
            {reasoningPlan.supporting_schools.length
              ? ` + ${reasoningPlan.supporting_schools.join(", ")}`
              : ""}
          </p>
          <p className="mt-1 text-xs text-[var(--st-muted)]">
            {Math.round(reasoningPlan.confidence * 100)}% confidence - {reasoningPlan.mode}
          </p>
          <p className="mt-2 text-xs text-[var(--st-text)]">{reasoningPlan.rationale}</p>
          {Object.entries(reasoningPlan.assignments).length ? (
            <ul className="mt-2 list-disc pl-4 text-xs">
              {Object.entries(reasoningPlan.assignments).map(([school, assignment]) => (
                <li key={school}>{school}: {assignment}</li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
      {question && (
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-[var(--st-muted)]">Current question</span>
          <p className="mt-1 text-[var(--st-text)]">{question}</p>
        </div>
      )}
      {options.length > 0 && (
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-[var(--st-muted)]">Options</span>
          <ul className="mt-1 list-disc pl-4">
            {options.map((o, i) => (
              <li key={i} className="text-[var(--st-text)]">{o}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );

  // ── History tab ──
  const historySlot = (
    <p className="text-sm text-[var(--st-muted)]">No history yet.</p>
  );

  return (
    <AgentShell
      title="Hypothesis Agent"
      iconClass="bi-lightbulb-fill"
      status={loading ? "busy" : "ready"}
      statusLabel={loading ? loadingLabel : "Ready"}
      chatContent={chatContentSlot}
      chatInput={chatInputSlot}
      documentContent={documentSlot}
      contextContent={contextSlot}
      historyContent={historySlot}
      onExport={document?.pdfUrl ? () => window.open(document!.pdfUrl!, "_blank") : undefined}
      handoffLabel="→ Experiment"
      onHandoff={() => router.push("/agents/experiment")}
    />
  );
}
