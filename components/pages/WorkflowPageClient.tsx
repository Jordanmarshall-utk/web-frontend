"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import {
  Alert,
  Button,
  Checkbox,
  Divider,
  Expander,
  FormField,
  Select,
  StreamlitPage,
  Tabs,
  TextInput,
} from "@/components/ui";
import {
  deleteWorkflow,
  exportWorkflowJson,
  getWorkflowSession,
  loadWorkflow,
  patchWorkflowSession,
  runWorkflowDemo,
  saveWorkflow,
  startWorkflow,
  stopWorkflow,
  type WorkflowSession,
  type WorkflowStep,
} from "@/lib/api-client";
import { WORKFLOW_STEPS } from "@/lib/polaris-content";
import { useAccessToken } from "@/lib/use-access-token";
import {
  VIDEO_DEMO_REPLAY_EVENT,
  startVideoDemoTour,
  videoDemoStages,
  type VideoDemoReplayEventDetail,
  type VideoDemoPreset,
} from "@/lib/video-demo";
import {
  presentationPresetLabel,
  presentationVideoDemoDuration,
} from "@/lib/video-presentation";

const NAV_STEPS = [
  { key: "hypothesis", label: "Hypothesis", href: "/agents/hypothesis" },
  { key: "experiment", label: "Experiment", href: "/agents/experiment" },
  { key: "curve_fitting", label: "Curve Fitting", href: "/agents/curve-fitting" },
  { key: "ml_models", label: "ML Models", href: "/agents/ml-models" },
  { key: "analysis", label: "Analysis", href: "/agents/analysis" },
];

const WORKFLOW_STATUS_STEPS = [
  { label: "Hypothesis", detail: "Evidence and Reasoning Council", icon: "bi-lightbulb-fill", automatic: false },
  { label: "Experiment", detail: "Protocol and plate layout", icon: "bi-flask-fill", automatic: false },
  { label: "Curve Fitting", detail: "Phase-resolved PL peaks", icon: "bi-graph-up-arrow", automatic: true },
  { label: "ML Models", detail: "Uncertainty-ranked candidates", icon: "bi-cpu-fill", automatic: true },
  { label: "Analysis", detail: "Evidence and results synthesis", icon: "bi-clipboard-data-fill", automatic: true },
] as const;

function downloadJson(filename: string, content: string) {
  const blob = new Blob([content], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function WorkflowPageClient() {
  const token = useAccessToken();
  const router = useRouter();
  const [session, setSession] = useState<WorkflowSession | null>(null);
  const [workflowName, setWorkflowName] = useState("My Workflow");
  const [steps, setSteps] = useState<WorkflowStep[]>([]);
  const [addStepName, setAddStepName] = useState("");
  const [routingMode, setRoutingMode] = useState("Autonomous (LLM)");
  const [mlModel, setMlModel] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [autoMl, setAutoMl] = useState(false);
  const [autoAnalysis, setAutoAnalysis] = useState(false);
  const [demoAutoFit, setDemoAutoFit] = useState(true);
  const [videoPreset, setVideoPreset] = useState<VideoDemoPreset>("115");
  const [showVideoControls, setShowVideoControls] = useState(false);
  const [presentationWorkflowIndex, setPresentationWorkflowIndex] = useState<number | null>(null);

  const refresh = useCallback(async () => {
    try {
      const s = await getWorkflowSession(token);
      setSession(s);
      setWorkflowName(s.current_workflow_name || "My Workflow");
      setSteps(s.workflow_steps?.length ? s.workflow_steps : []);
      setRoutingMode(s.routing_mode || "Autonomous (LLM)");
      setMlModel(s.workflow_ml_model_choice || s.ml_model_options[0] || "");
      setAutoMl(Boolean(s.auto_ml_after_curve_fitting));
      setAutoAnalysis(Boolean(s.auto_route_to_analysis));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load workflow session");
    }
  }, [token]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    const root = document.documentElement;
    const syncTourState = () => {
      if (root.dataset.polarisVideoTour !== "active") setPresentationWorkflowIndex(null);
    };
    const onReplay = (event: Event) => {
      const detail = (event as CustomEvent<VideoDemoReplayEventDetail>).detail;
      if (detail.stageLabel !== "Workflow") return;
      if (detail.context === "Workflow Handoff") {
        setPresentationWorkflowIndex(1);
      } else if (detail.context === "Workflow Question") {
        setPresentationWorkflowIndex(0);
      }
    };
    syncTourState();
    const observer = new MutationObserver(syncTourState);
    observer.observe(root, { attributes: true, attributeFilter: ["data-polaris-video-tour"] });
    window.addEventListener(VIDEO_DEMO_REPLAY_EVENT, onReplay);
    return () => {
      observer.disconnect();
      window.removeEventListener(VIDEO_DEMO_REPLAY_EVENT, onReplay);
    };
  }, []);

  const availableToAdd = WORKFLOW_STEPS.filter(
    (s) => !steps.some((x) => x.name === s.name),
  );

  async function persistSteps(next: WorkflowStep[]) {
    setSteps(next);
    await patchWorkflowSession(token, { workflow_steps: next, workflow_name: workflowName });
    await refresh();
  }

  async function onSave(apply = false) {
    setLoading(true);
    setError(null);
    try {
      const res = await saveWorkflow(token, workflowName, steps, apply);
      setSuccess(res.message);
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed");
    } finally {
      setLoading(false);
    }
  }

  async function onRoutingChange(mode: string) {
    setRoutingMode(mode);
    await patchWorkflowSession(token, { routing_mode: mode });
    await refresh();
  }

  async function onMlModelChange(choice: string) {
    setMlModel(choice);
    await patchWorkflowSession(token, { workflow_ml_model_choice: choice });
    await refresh();
  }

  async function onAutomationFlagsChange(ml: boolean, analysis: boolean) {
    setAutoMl(ml);
    setAutoAnalysis(analysis);
    const nextSteps = steps.map((s) => {
      if (s.name === "ML Models") return { ...s, automatic: ml };
      if (s.name === "Analysis Agent") return { ...s, automatic: analysis };
      return s;
    });
    setSteps(nextSteps);
    await patchWorkflowSession(token, {
      workflow_steps: nextSteps,
      workflow_name: workflowName,
      auto_ml_after_curve_fitting: ml,
      auto_route_to_analysis: analysis,
    });
    await refresh();
  }

  async function goToStep(href: string, stepKey: string) {
    await patchWorkflowSession(token, { workflow_step: stepKey });
    router.push(href);
  }

  async function prepareDemoResults(navigateToResult = false) {
    setLoading(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await runWorkflowDemo(token, { auto_fit: demoAutoFit });
      setSuccess(`${res.message} Demo results are ready for the timed video tour.`);
      await refresh();
      if (navigateToResult && res.next_page) router.push(res.next_page);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Demo preparation failed");
    } finally {
      setLoading(false);
    }
  }

  async function startPresentationTour() {
    setLoading(true);
    setError(null);
    setSuccess(null);
    try {
      await runWorkflowDemo(token, { auto_fit: false, precomputed: true });
      if (videoPreset === "literature") {
        await stopWorkflow(token);
        await patchWorkflowSession(token, { workflow_index: 0, workflow_step: "hypothesis" });
      }
      await refresh();
      startVideoDemoTour(videoPreset, showVideoControls);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Presentation checkpoints could not be loaded");
    } finally {
      setLoading(false);
    }
  }

  const hasMlStep = steps.some((s) => s.name === "ML Models");
  const hasAnalysisStep = steps.some((s) => s.name === "Analysis Agent");
  const displayedWorkflowIndex = Math.min(
    WORKFLOW_STATUS_STEPS.length,
    Math.max(0, presentationWorkflowIndex ?? session?.workflow_index ?? 0),
  );
  const displayedWorkflowActive =
    presentationWorkflowIndex !== null || Boolean(session?.workflow_active);

  const runTab = (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold">Workflow Runner</h3>
      <p className="text-sm text-[var(--st-muted)]">
        Start an end-to-end workflow: Hypothesis → Experiment → Curve Fitting → ML Models → Analysis.
      </p>

      <section data-video-demo-controls="true" className="rounded-lg border-2 border-[var(--st-primary)] bg-[var(--st-surface)] p-4 shadow-[var(--st-shadow-sm)]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[var(--st-primary)]">
              Video presentation mode
            </p>
            <h4 className="mt-1 text-lg font-semibold">Run a timed, hands-free POLARIS tour</h4>
          </div>
          <span className="rounded-full bg-[var(--st-nav-active-bg)] px-3 py-1 text-xs font-semibold text-[var(--st-nav-active-text)]">
            Recording ready
          </span>
        </div>
        <p className="mt-2 text-sm text-[var(--st-muted)]">
          Load representative results before recording, then automatically visit each pipeline page at
          voiceover-friendly intervals. Choose the complete platform story or focus on how targeted
          literature evidence is returned to the Hypothesis Agent.
        </p>

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <FormField label="Tour version">
            <Select
              value={videoPreset}
              onChange={(e) => setVideoPreset(e.target.value as VideoDemoPreset)}
              options={[
                { value: "115", label: "3 minutes - complete research story (recommended)" },
                { value: "literature", label: "2:06 - Literature to Hypothesis focus" },
                { value: "90", label: "90 seconds - core research pipeline" },
                { value: "60", label: "60 seconds - compact pipeline" },
              ]}
            />
          </FormField>
          <div className="flex items-end pb-2">
            <Checkbox
              label="Show rehearsal labels, timer, and controls"
              checked={showVideoControls}
              onChange={(e) => setShowVideoControls(e.target.checked)}
            />
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-2" aria-label="Video tour timeline">
          {videoDemoStages(videoPreset).map((stage, index) => (
            <span
              key={`${index}-${stage.label}-${stage.href}`}
              className="rounded-md border border-[var(--st-border)] bg-[var(--st-bg)] px-2.5 py-1.5 text-xs"
            >
              {index + 1}. {stage.label} - {presentationVideoDemoDuration(stage, videoPreset)}s
            </span>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant="secondary" disabled={loading} onClick={() => void prepareDemoResults(false)}>
            {loading ? "Preparing demo results..." : "Prepare demo results"}
          </Button>
          <Button
            disabled={loading}
            onClick={() => void startPresentationTour()}
          >
            {loading ? "Loading demonstration data..." : `Start ${presentationPresetLabel(videoPreset)} timed tour`}
          </Button>
        </div>
        <p className="mt-3 text-xs text-[var(--st-muted)]">
          Representative results load automatically when the tour starts. During the tour: Space pauses, arrow keys change pages, and Esc exits.
        </p>
      </section>

      <FormField label="Routing mode">
        <Select
          value={routingMode}
          onChange={(e) => void onRoutingChange(e.target.value)}
          options={[
            { value: "Autonomous (LLM)", label: "Autonomous (LLM)" },
            { value: "Manual", label: "Manual" },
          ]}
        />
      </FormField>
      {routingMode === "Manual" ? (
        <Alert variant="info">
          Manual routing uses the workflow order from the Builder tab.
          {session?.manual_workflow?.length ? (
            <p className="mt-1 text-xs">Current: {session.manual_workflow.join(" → ")}</p>
          ) : (
            <p className="mt-1 text-xs">Build and apply a workflow first.</p>
          )}
        </Alert>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <Button
          disabled={loading}
          onClick={async () => {
            setLoading(true);
            try {
              const res = await startWorkflow(token);
              setSuccess(res.message);
              await refresh();
              if (
                res.next_page &&
                document.documentElement.dataset.polarisVideoTour !== "active"
              ) {
                router.push(res.next_page);
              }
            } catch (e) {
              setError(e instanceof Error ? e.message : "Start failed");
            } finally {
              setLoading(false);
            }
          }}
        >
          Start workflow
        </Button>
        <Button
          variant="secondary"
          disabled={loading}
          onClick={async () => {
            setLoading(true);
            try {
              const res = await stopWorkflow(token);
              setSuccess(res.message);
              await refresh();
            } catch (e) {
              setError(e instanceof Error ? e.message : "Stop failed");
            } finally {
              setLoading(false);
            }
          }}
        >
          Stop workflow
        </Button>
        <Button
          variant="secondary"
          disabled={loading}
          onClick={async () => {
            await patchWorkflowSession(token, { workflow_index: 0 });
            setSuccess("Workflow progress reset.");
            await refresh();
          }}
        >
          Reset progress
        </Button>
      </div>

      {session?.workflow_active ? (
        <>
          <Alert variant="success">
            Active — current step: <strong>{session.workflow_step}</strong>
          </Alert>
          <p className="text-sm text-[var(--st-muted)]">Navigate to any step — you control the flow.</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {NAV_STEPS.map((n) => (
              <button
                key={n.key}
                type="button"
                className="rounded-md border border-[var(--st-border)] bg-[var(--st-surface)] px-3 py-2 text-center text-sm hover:bg-[var(--st-bg)]"
                onClick={() => void goToStep(n.href, n.key)}
              >
                {n.label}
              </button>
            ))}
          </div>
        </>
      ) : (
        <Alert variant="info">Start the workflow to begin with the Hypothesis agent.</Alert>
      )}

      <section className="rounded-xl border border-[var(--st-border)] bg-[var(--st-surface)] p-4 shadow-sm">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-[var(--st-text)]">Workflow status</p>
            <p className="mt-0.5 text-xs text-[var(--st-muted)]">
              Each completed output becomes structured context for the next configured agent.
            </p>
          </div>
          <span className="rounded-full bg-[var(--st-success-bg)] px-3 py-1 text-[11px] font-semibold text-[var(--st-success-text)]">
            {routingMode === "Manual" ? "Manual routing" : "Autonomous routing"}
          </span>
        </div>

        <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-[var(--st-border)]">
          <div
            className="h-full rounded-full bg-[var(--st-primary)] transition-[width] duration-500 ease-out"
            style={{ width: `${(displayedWorkflowIndex / WORKFLOW_STATUS_STEPS.length) * 100}%` }}
          />
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
          {WORKFLOW_STATUS_STEPS.map((step, index) => {
            const complete = index < displayedWorkflowIndex;
            const running =
              displayedWorkflowActive &&
              displayedWorkflowIndex < WORKFLOW_STATUS_STEPS.length &&
              index === displayedWorkflowIndex;
            return (
              <div
                key={step.label}
                className={`relative min-h-28 rounded-lg border p-3 transition-all duration-300 ${
                  running
                    ? "border-[var(--st-primary)] bg-[var(--st-primary-soft)] shadow-sm"
                    : complete
                      ? "border-emerald-300 bg-[var(--st-success-bg)]"
                      : "border-[var(--st-border)] bg-[var(--st-bg)] opacity-65"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[var(--st-surface-raised)] text-[var(--st-primary)]">
                    <i className={`bi ${step.icon}`} aria-hidden="true" />
                  </span>
                  {complete ? (
                    <i className="bi bi-check-circle-fill text-sm text-emerald-600" aria-label="Complete" />
                  ) : running ? (
                    <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[var(--st-border)] border-t-[var(--st-primary)]" aria-label="Running" />
                  ) : (
                    <span className="text-[10px] font-medium uppercase tracking-wide text-[var(--st-muted)]">Queued</span>
                  )}
                </div>
                <p className="mt-3 text-xs font-semibold text-[var(--st-text)]">{step.label}</p>
                <p className="mt-1 text-[10px] leading-4 text-[var(--st-muted)]">{step.detail}</p>
                <p className="mt-2 text-[9px] font-semibold uppercase tracking-wide text-[var(--st-muted)]">
                  {step.automatic ? "Automatic handoff" : "Human-guided"}
                </p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );

  const buildTab = (
    <div className="space-y-4">
      <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
        <aside className="space-y-2 rounded-lg border border-[var(--st-border)] p-3">
          <h4 className="font-semibold text-sm">Saved workflows</h4>
          {session?.saved_workflows?.length ? (
            session.saved_workflows.map((wf) => (
              <div key={wf.name} className="flex gap-1">
                <Button
                  variant="secondary"
                  className="flex-1 text-xs"
                  onClick={async () => {
                    setLoading(true);
                    try {
                      await loadWorkflow(token, wf.name);
                      setSuccess(`Loaded ${wf.name}`);
                      await refresh();
                    } catch (e) {
                      setError(e instanceof Error ? e.message : "Load failed");
                    } finally {
                      setLoading(false);
                    }
                  }}
                >
                  {wf.name}
                </Button>
                <Button
                  variant="secondary"
                  className="text-xs"
                  onClick={async () => {
                    if (!confirm(`Delete workflow "${wf.name}"?`)) return;
                    await deleteWorkflow(token, wf.name);
                    await refresh();
                  }}
                >
                  ×
                </Button>
              </div>
            ))
          ) : (
            <p className="text-xs text-[var(--st-muted)]">No saved workflows yet.</p>
          )}
          <Button
            variant="secondary"
            className="w-full text-sm"
            onClick={() => {
              setWorkflowName("New Workflow");
              setSteps([]);
            }}
          >
            New workflow
          </Button>
        </aside>

        <div className="space-y-4">
          <FormField label="Workflow name">
            <TextInput value={workflowName} onChange={(e) => setWorkflowName(e.target.value)} />
          </FormField>

          {steps.some((s) => s.name === "ML Models") ? (
            <FormField label="ML model for this workflow">
              <Select
                value={mlModel}
                onChange={(e) => void onMlModelChange(e.target.value)}
                options={(session?.ml_model_options ?? []).map((m) => ({ value: m, label: m }))}
              />
            </FormField>
          ) : null}

          <h4 className="font-semibold">Workflow steps</h4>
          {steps.length === 0 ? (
            <Alert variant="info">Add steps using the controls below.</Alert>
          ) : null}
          {steps.map((step, i) => {
            const meta = WORKFLOW_STEPS.find((s) => s.name === step.name);
            return (
              <div
                key={`${step.name}-${i}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--st-border)] px-4 py-3"
              >
                <div>
                  <p className="font-medium text-sm">
                    {i + 1}. {step.name}
                  </p>
                  <p className="text-xs text-[var(--st-muted)]">
                    {step.description || meta?.description}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {meta?.canAuto ? (
                    <Checkbox
                      label="Auto-execute"
                      checked={!!step.automatic}
                      onChange={() => {
                        const next = [...steps];
                        next[i] = { ...step, automatic: !step.automatic };
                        void persistSteps(next);
                      }}
                    />
                  ) : (
                    <span className="text-xs text-[var(--st-muted)]">Manual</span>
                  )}
                  <Button
                    variant="secondary"
                    disabled={i === 0}
                    onClick={() => {
                      const next = [...steps];
                      [next[i - 1], next[i]] = [next[i], next[i - 1]];
                      void persistSteps(next);
                    }}
                  >
                    Up
                  </Button>
                  <Button
                    variant="secondary"
                    disabled={i >= steps.length - 1}
                    onClick={() => {
                      const next = [...steps];
                      [next[i], next[i + 1]] = [next[i + 1], next[i]];
                      void persistSteps(next);
                    }}
                  >
                    Down
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => void persistSteps(steps.filter((_, j) => j !== i))}
                  >
                    Remove
                  </Button>
                </div>
              </div>
            );
          })}

          <Divider />
          <h4 className="font-semibold">Add step</h4>
          <div className="flex flex-wrap gap-2">
            <Select
              value={addStepName || availableToAdd[0]?.name || ""}
              onChange={(e) => setAddStepName(e.target.value)}
              options={availableToAdd.map((s) => ({ value: s.name, label: s.name }))}
              disabled={!availableToAdd.length}
            />
            <Button
              disabled={!availableToAdd.length}
              onClick={() => {
                const name = addStepName || availableToAdd[0]?.name;
                if (!name) return;
                const meta = WORKFLOW_STEPS.find((s) => s.name === name);
                void persistSteps([
                  ...steps,
                  { name, automatic: false, description: meta?.description },
                ]);
              }}
            >
              Add step
            </Button>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button disabled={loading || !steps.length} onClick={() => void onSave(false)}>
              Save workflow
            </Button>
            <Button disabled={loading || !steps.length} onClick={() => void onSave(true)}>
              Apply workflow
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setSteps([]);
                setWorkflowName("Default Workflow");
              }}
            >
              Reset builder
            </Button>
            <Button
              variant="secondary"
              onClick={async () => {
                const { json } = await exportWorkflowJson(token);
                downloadJson(`${workflowName.replace(/\s+/g, "_")}.json`, json);
              }}
            >
              Export JSON
            </Button>
          </div>

          {hasMlStep || hasAnalysisStep ? (
            <div className="space-y-2 rounded-md border border-[var(--st-border)] p-3">
              <p className="text-sm font-semibold">Workflow automation</p>
              {hasMlStep ? (
                <Checkbox
                  label="Auto-run ML after curve fitting completes"
                  checked={autoMl}
                  onChange={(e) => void onAutomationFlagsChange(e.target.checked, autoAnalysis)}
                />
              ) : null}
              {hasAnalysisStep ? (
                <Checkbox
                  label="Auto-run Analysis after ML (when ML step is auto-enabled)"
                  checked={autoAnalysis}
                  onChange={(e) => void onAutomationFlagsChange(autoMl, e.target.checked)}
                />
              ) : null}
            </div>
          ) : null}

          {steps.length ? (
            <div className="rounded-lg border border-dashed border-[var(--st-border)] p-3">
              <p className="mb-2 text-sm font-semibold">Preview</p>
              <p className="text-xs text-[var(--st-muted)]">
                {steps
                  .map((s, i) => `${i + 1}. ${s.automatic ? "AUTO" : "MANUAL"} ${s.name}`)
                  .join(" → ")}
              </p>
              {session?.manual_workflow?.length ? (
                <p className="mt-2 text-xs text-[var(--st-muted)]">
                  Applied order: {session.manual_workflow.join(" → ")}
                </p>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>

      <Expander title="How to use workflow builder" defaultOpen={false}>
        <ul className="list-inside list-disc space-y-1 text-sm text-[var(--st-muted)]">
          <li>Name your workflow and add steps in order.</li>
          <li>Enable auto-execute for Curve Fitting, ML Models, or Analysis when data is ready.</li>
          <li>Save for later or Apply to set manual routing order.</li>
          <li>Export JSON to share with your team.</li>
        </ul>
      </Expander>
    </div>
  );

  const demoTab = (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold">Demo workflow</h3>
      <p className="text-sm text-[var(--st-muted)]">
        Generates synthetic spectral and composition data, primes hypothesis and experiment outputs,
        and configures auto curve fitting — matching the Streamlit demo.
      </p>
      <Checkbox
        label="Run curve fitting automatically (uses demo spectral + composition files; may take several minutes)"
        checked={demoAutoFit}
        onChange={(e) => setDemoAutoFit(e.target.checked)}
      />
      <Button
        disabled={loading}
        onClick={() => void prepareDemoResults(true)}
      >
        {loading ? "Running demo…" : "Run demo workflow"}
      </Button>
      {session?.demo_workflow_running ? (
        <Alert variant="success">
          Demo is active. Continue on{" "}
          <Link href="/agents/curve-fitting" className="underline">
            Curve Fitting
          </Link>
          .
        </Alert>
      ) : null}
    </div>
  );

  return (
    <StreamlitPage
      title="Workflow"
      icon="🧭"
      description="Run and configure end-to-end workflows across agents and tools."
      layout="wide"
    >
      {error ? <Alert variant="error">{error}</Alert> : null}
      {success ? (
        <Alert variant="success" className="mb-4">
          {success}
        </Alert>
      ) : null}
      <Tabs
        items={[
          { label: "Run workflow", content: runTab },
          { label: "Build workflow", content: buildTab },
          { label: "Demo data", content: demoTab },
        ]}
      />
    </StreamlitPage>
  );
}
