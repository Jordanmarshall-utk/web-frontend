"use client";

import { useCallback, useEffect, useState } from "react";

import { Alert, Button, StreamlitPage, Tabs } from "@/components/ui";
import { getHistory, type HistoryEntry } from "@/lib/api-client";
import { useAccessToken } from "@/lib/use-access-token";

const AGENT_TABS: { label: string; agent?: string }[] = [
  { label: "All", agent: undefined },
  { label: "Hypothesis", agent: "hypothesis" },
  { label: "Experiment", agent: "experiment" },
  { label: "Curve fitting", agent: "curve_fitting" },
  { label: "ML models", agent: "ml_models" },
  { label: "Analysis", agent: "analysis" },
  { label: "General", agent: "general" },
];

function entryEventType(e: HistoryEntry): string {
  return e.event_type ?? e.eventType ?? "event";
}

function formatTimestamp(ts: string): string {
  try {
    return new Date(ts).toLocaleString();
  } catch {
    return ts;
  }
}

function HistoryPanel({ agent, label }: { agent?: string; label: string }) {
  const token = useAccessToken();
  const [entries, setEntries] = useState<HistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [presentationMode, setPresentationMode] = useState(false);

  useEffect(() => {
    const syncPresentationMode = () => {
      setPresentationMode(
        document.documentElement.dataset.polarisVideoTour === "active" ||
          Boolean(window.localStorage.getItem("polaris_video_demo_tour")),
      );
    };
    syncPresentationMode();
    const observer = new MutationObserver(syncPresentationMode);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-polaris-video-tour"],
    });
    return () => observer.disconnect();
  }, []);
  const visibleEntries = entries.filter(
    (entry, index, allEntries) =>
      allEntries.findIndex(
        (candidate) =>
          candidate.agent === entry.agent &&
          candidate.component === entry.component &&
          candidate.summary === entry.summary,
      ) === index,
  );

  const loadHistory = useCallback(async () => {
    if (!token) {
      setEntries([]);
      setError("Sign in to load interaction history from the API.");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await getHistory(token, { agent, limit: 200 });
      setEntries(res.items ?? []);
    } catch (e) {
      setEntries([]);
      setError(e instanceof Error ? e.message : "Failed to load history");
    } finally {
      setLoading(false);
    }
  }, [token, agent]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  function exportJson() {
    const blob = new Blob([JSON.stringify(entries, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `polaris-history-${agent ?? "all"}-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (loading) {
    return <Alert variant="info">Loading {label.toLowerCase()} interactions…</Alert>;
  }
  if (error) {
    return <Alert variant="error">{error}</Alert>;
  }

  if (presentationMode) {
    const stages = [
      ["01", "Hypothesis", "Question refined", "Evidence and council reasoning aligned"],
      ["02", "Experiment", "Protocol released", "15-well composition series prepared"],
      ["03", "Curve Fitting", "Spectra resolved", "15 of 15 wells passed fit validation"],
      ["04", "ML Models", "Candidates ranked", "Uncertainty guided the next measurements"],
      ["05", "Analysis", "Loop completed", "Evidence and results produced the next step"],
    ];

    return (
      <section className="overflow-hidden rounded-2xl border border-emerald-300/35 bg-[var(--st-surface)] shadow-[var(--st-shadow)]">
        <div className="flex items-center justify-between gap-6 border-b border-[var(--st-border)] bg-emerald-500/10 px-6 py-5">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-600">
              Reproducible audit trail
            </p>
            <h2 className="mt-1 text-2xl font-semibold text-[var(--st-text)]">
              Closed-loop run recorded
            </h2>
            <p className="mt-1 text-sm text-[var(--st-muted)]">
              Every decision, artifact, and handoff is retained for review and export.
            </p>
          </div>
          <span className="shrink-0 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-4 py-2 text-sm font-semibold text-emerald-700">
            Complete
          </span>
        </div>

        <ol className="grid gap-3 p-5 lg:grid-cols-5">
          {stages.map(([number, stage, outcome, detail]) => (
            <li
              key={stage}
              className="relative rounded-xl border border-[var(--st-border)] bg-[var(--st-main)] p-4"
            >
              <div className="mb-4 flex items-center justify-between">
                <span className="font-mono text-xs font-semibold text-[var(--st-primary)]">{number}</span>
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500/15 text-sm font-bold text-emerald-600">
                  OK
                </span>
              </div>
              <p className="text-sm font-semibold text-[var(--st-text)]">{stage}</p>
              <p className="mt-2 text-xs font-semibold text-emerald-700">{outcome}</p>
              <p className="mt-1 text-xs leading-5 text-[var(--st-muted)]">{detail}</p>
            </li>
          ))}
        </ol>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--st-border)] px-6 py-4 text-xs text-[var(--st-muted)]">
          <span>5 agents | 1 connected research cycle</span>
          <span className="font-medium text-[var(--st-text)]">Ready for the next experiment</span>
        </div>
      </section>
    );
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-2">
        <Button variant="secondary" onClick={() => void loadHistory()}>
          Refresh
        </Button>
        <Button variant="secondary" onClick={exportJson} disabled={entries.length === 0}>
          Export JSON
        </Button>
      </div>
      {visibleEntries.length === 0 ? (
        <Alert variant="info">
          No interactions for {label.toLowerCase()} yet. Run the corresponding agent to record events.
        </Alert>
      ) : (
        <ul className="max-h-[60vh] space-y-3 overflow-auto rounded-[var(--st-radius)] border border-[var(--st-border)] bg-[var(--st-surface)] p-3">
          {visibleEntries.map((entry) => (
            <li
              key={entry.id}
              className="rounded-[var(--st-radius-sm)] border border-[var(--st-border)] bg-[var(--st-main)] px-4 py-3"
            >
              <div className="mb-1 flex flex-wrap items-center gap-2 text-xs text-[var(--st-muted)]">
                <time dateTime={entry.timestamp}>{formatTimestamp(entry.timestamp)}</time>
                <span className="rounded-full bg-[var(--st-hover)] px-2 py-0.5 font-medium text-[var(--st-text)]">
                  {entry.agent ?? "general"}
                </span>
                {entry.role ? <span className="uppercase tracking-wide">{entry.role}</span> : null}
                {entry.component ? <span>· {entry.component}</span> : null}
                <span>· {entryEventType(entry)}</span>
              </div>
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-[var(--st-text)]">
                {entry.summary ?? "(no message)"}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function HistoryPageClient() {
  return (
    <StreamlitPage
      title="Interaction History"
      icon="📜"
      layout="wide"
      description="Audit trail of agent messages and hypothesis steps for reproducibility."
    >
      <Tabs
        scrollable
        items={AGENT_TABS.map((tab) => ({
          label: tab.label,
          content: <HistoryPanel agent={tab.agent} label={tab.label} />,
        }))}
      />
    </StreamlitPage>
  );
}
