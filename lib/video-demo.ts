export type VideoDemoPreset = "60" | "90" | "115" | "literature";

export type VideoDemoStage = {
  label: string;
  href: string;
  cue: string;
  asset?: string;
  replayLabel?: string;
  duration: Partial<Record<VideoDemoPreset, number>>;
};

export type VideoDemoState = {
  preset: VideoDemoPreset;
  stageIndex: number;
  paused: boolean;
  endsAt: number;
  remainingMs: number;
  showOverlay: boolean;
};

export const VIDEO_DEMO_STORAGE_KEY = "polaris_video_demo_tour";
export const VIDEO_DEMO_EVENT = "polaris-video-demo-start";
export const VIDEO_DEMO_REPLAY_EVENT = "polaris-video-demo-replay";

export type VideoDemoReplayEventDetail = {
  stageLabel: string;
  phase: "primary" | "secondary";
  context?: string;
};

export const VIDEO_DEMO_PROMPTS: Partial<Record<string, string>> = {
  Literature: "PEA2PbI4 FAPbI3 phase-resolved photoluminescence 2D 3D peaks",
  Hypothesis:
    "How does the PEA2PbI4/FAPbI3 composition ratio affect photoluminescence emission wavelength?",
  "Curve Fitting": "results/demo/demo_spectral_data.csv",
  Analysis:
    "Evaluate composition-dependent 2D, quasi-2D, and 3D emission features and recommend the next measurements.",
};

export const VIDEO_DEMO_STAGES: VideoDemoStage[] = [
  {
    label: "Closed-loop map",
    href: "/home",
    cue: "From hypothesis to analysis",
    asset: "/video-demo/closed-loop-workflow.png",
    duration: { "60": 5, "90": 8, "115": 9 },
  },
  {
    label: "Home",
    href: "/home",
    cue: "Research command center",
    duration: { "60": 5, "90": 8, "115": 7 },
  },
  {
    label: "Analytics",
    href: "/dashboard",
    cue: "System and agent activity",
    duration: { "60": 0, "90": 0, "115": 6 },
  },
  {
    label: "Workflow",
    href: "/workflow",
    cue: "Five-stage research pipeline",
    duration: { "60": 6, "90": 9, "115": 8 },
  },
  {
    label: "Literature",
    href: "/agents/literature",
    cue: "Source-grounded evidence",
    duration: { "60": 7, "90": 10, "115": 9 },
  },
  {
    label: "Hypothesis",
    href: "/agents/hypothesis",
    cue: "Socratic hypothesis refinement",
    duration: { "60": 7, "90": 10, "115": 9 },
  },
  {
    label: "Experiment",
    href: "/agents/experiment",
    cue: "Protocols and plate layouts",
    duration: { "60": 7, "90": 10, "115": 9 },
  },
  {
    label: "Curve Fitting",
    href: "/agents/curve-fitting",
    cue: "Spectral fitting and quality metrics",
    duration: { "60": 7, "90": 11, "115": 10 },
  },
  {
    label: "ML Models",
    href: "/agents/ml-models",
    cue: "Composition-space optimization",
    duration: { "60": 7, "90": 11, "115": 10 },
  },
  {
    label: "Analysis",
    href: "/agents/analysis",
    cue: "Results and next-step recommendations",
    duration: { "60": 9, "90": 13, "115": 12 },
  },
  {
    label: "Watcher",
    href: "/tools/watcher",
    cue: "Automatic file-triggered analysis",
    duration: { "60": 0, "90": 0, "115": 6 },
  },
  {
    label: "MCP",
    href: "/tools/mcp",
    cue: "Read-only interoperability gateway",
    duration: { "60": 0, "90": 0, "115": 6 },
  },
  {
    label: "Settings",
    href: "/settings",
    cue: "Models, reasoning, and experiment options",
    duration: { "60": 0, "90": 0, "115": 7 },
  },
  {
    label: "History",
    href: "/history",
    cue: "Reproducible interaction history",
    duration: { "60": 0, "90": 0, "115": 7 },
  },
];

export const LITERATURE_HYPOTHESIS_DEMO_STAGES: VideoDemoStage[] = [
  {
    label: "Literature-Hypothesis map",
    href: "/home",
    cue: "POLARIS grounds hypothesis development in targeted, source-traceable literature evidence.",
    asset: "/video-demo/closed-loop-workflow.png",
    duration: { literature: 14 },
  },
  {
    label: "Workflow Question",
    replayLabel: "Workflow",
    href: "/workflow",
    cue: "A research question enters the workflow and is routed to the Hypothesis Agent for clarification.",
    duration: { literature: 10 },
  },
  {
    label: "Hypothesis Clarification",
    replayLabel: "Hypothesis",
    href: "/agents/hypothesis",
    cue: "The Hypothesis Agent separates the measurable claim, assumptions, variables, and falsifier before checking its evidence support.",
    duration: { literature: 24 },
  },
  {
    label: "Targeted Literature Search",
    replayLabel: "Literature",
    href: "/agents/literature",
    cue: "When local support is insufficient, LiteratureAgent runs a targeted search and ranks source-linked evidence for the exact scientific question.",
    duration: { literature: 34 },
  },
  {
    label: "Evidence-Grounded Hypothesis",
    replayLabel: "Hypothesis",
    href: "/agents/hypothesis",
    cue: "The evidence packet returns to the Hypothesis Agent, where support, qualifications, and gaps constrain the final testable hypothesis.",
    duration: { literature: 34 },
  },
  {
    label: "Workflow Handoff",
    replayLabel: "Workflow",
    href: "/workflow",
    cue: "The evidence-grounded hypothesis is saved with its provenance and handed to the next configured POLARIS agent.",
    duration: { literature: 10 },
  },
];

export function videoDemoDuration(stage: VideoDemoStage, preset: VideoDemoPreset) {
  return stage.duration[preset] ?? 0;
}

export function videoDemoStages(preset: VideoDemoPreset) {
  if (preset === "literature") return LITERATURE_HYPOTHESIS_DEMO_STAGES;
  return VIDEO_DEMO_STAGES.filter((stage) => videoDemoDuration(stage, preset) > 0);
}

export function videoDemoTotalDuration(preset: VideoDemoPreset) {
  return videoDemoStages(preset).reduce((total, stage) => total + videoDemoDuration(stage, preset), 0);
}

export function persistVideoDemoState(state: VideoDemoState | null) {
  if (typeof window === "undefined") return;
  if (!state) {
    window.localStorage.removeItem(VIDEO_DEMO_STORAGE_KEY);
    return;
  }
  window.localStorage.setItem(VIDEO_DEMO_STORAGE_KEY, JSON.stringify(state));
}

export function loadVideoDemoState(): VideoDemoState | null {
  if (typeof window === "undefined") return null;
  try {
    const value = JSON.parse(window.localStorage.getItem(VIDEO_DEMO_STORAGE_KEY) || "null");
    if (
      !value ||
      !["60", "90", "115", "literature"].includes(value.preset) ||
      !Number.isInteger(value.stageIndex) ||
      value.stageIndex < 0 ||
      value.stageIndex >= videoDemoStages(value.preset as VideoDemoPreset).length
    ) {
      return null;
    }
    return value as VideoDemoState;
  } catch {
    return null;
  }
}

export function startVideoDemoTour(preset: VideoDemoPreset, showOverlay = false) {
  if (typeof window === "undefined") return;
  const durationMs = videoDemoDuration(videoDemoStages(preset)[0], preset) * 1000;
  const state: VideoDemoState = {
    preset,
    stageIndex: 0,
    paused: false,
    endsAt: Date.now() + durationMs,
    remainingMs: durationMs,
    showOverlay,
  };
  persistVideoDemoState(state);
  window.dispatchEvent(new CustomEvent<VideoDemoState>(VIDEO_DEMO_EVENT, { detail: state }));
}
