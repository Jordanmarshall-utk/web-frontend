import {
  videoDemoDuration,
  videoDemoStages,
  type VideoDemoPreset,
} from "@/lib/video-demo";

type VideoDemoStage = ReturnType<typeof videoDemoStages>[number];

const THREE_MINUTE_DURATIONS: Record<string, number> = {
  "Closed-loop map": 20,
  Home: 12,
  Analytics: 12,
  Workflow: 14,
  Literature: 19,
  Hypothesis: 21,
  Experiment: 21,
  "Curve Fitting": 21,
  "ML Models": 21,
  Analysis: 23,
  Watcher: 5,
  MCP: 5,
  Settings: 7,
  History: 5,
};

const VOICEOVER_CUES: Record<string, string> = {
  "Closed-loop map":
    "POLARIS connects scientific reasoning, experiment planning, data analysis, and model-guided iteration in one closed-loop platform.",
  Home:
    "The dashboard provides an overview of the active research run, including completed agents, experimental wells, and analysis status.",
  Analytics:
    "Analytics summarizes progress and important performance metrics across the workflow.",
  Workflow:
    "We begin by asking how the ratio of PEA2PbI4 to FAPbI3 affects photoluminescence emission wavelength. POLARIS coordinates the appropriate agents and passes their outputs between each stage.",
  Literature:
    "The Literature workspace is a supporting tool rather than a required workflow stage. It can search the research corpus and assemble a traceable evidence packet for hypothesis development.",
  Hypothesis:
    "The Hypothesis Agent proposes that increasing PEA-rich, lower-dimensional character will strengthen shorter-wavelength phase emission relative to the long-wavelength FAPbI3 feature, while allowing multiple peaks and energy transfer rather than assuming one linear shift.",
  Experiment:
    "With materials, instruments, controls, and measurements configured, the Experiment Agent passes its release gate and converts the hypothesis into a fifteen-well worklist and plate layout. If required constraints were missing, POLARIS would withhold the executable protocol.",
  "Curve Fitting":
    "Curve Fitting resolves multiple PL features, including PEA-rich phase emission near 522, 574, and 619 nanometers and the long-wavelength FAPbI3 feature near 815 nanometers. Their relative intensities evolve across composition.",
  "ML Models":
    "Because automatic ML routing is enabled, the phase-resolved fit results pass to the selected Gaussian-process model. It ranks uncertain transition compositions where another measurement would be most informative.",
  Analysis:
    "The Analysis Agent combines the hypothesis, experimental design, phase-resolved fits, and model predictions. It treats the spectra as representative rather than a universal calibration, preserves the evidence boundaries, and recommends validating the highest-ranked region with replicates and process controls.",
  Watcher: "Optional Watcher automation can detect configured instrument files,",
  MCP: "while MCP provides an optional orchestration and integration surface.",
  Settings: "manage models and scientific safeguards,",
  History:
    "and preserve a reproducible audit trail. Together, these components move a research question toward an evidence-based next experiment.",
};

export function presentationVideoDemoDuration(
  stage: VideoDemoStage,
  preset: VideoDemoPreset,
): number {
  if (preset === "115") {
    return THREE_MINUTE_DURATIONS[stage.label] ?? videoDemoDuration(stage, preset);
  }
  return videoDemoDuration(stage, preset);
}

export function presentationVideoDemoTotalDuration(preset: VideoDemoPreset): number {
  return videoDemoStages(preset).reduce(
    (total, stage) => total + presentationVideoDemoDuration(stage, preset),
    0,
  );
}

export function presentationVoiceoverCue(
  stageLabel: string,
  fallback: string,
  elapsedSeconds = 0,
): string {
  if (stageLabel === "Closed-loop map" && elapsedSeconds >= 8) {
    return "Evidence and results move through the core agents, while optional literature, file automation, integration, and history tools support the configured workflow.";
  }
  return VOICEOVER_CUES[stageLabel] ?? fallback;
}

export function presentationPresetLabel(preset: VideoDemoPreset): string {
  if (preset === "literature") return "2:06 Literature-to-Hypothesis";
  return preset === "115" ? "3:26" : `${preset}-second`;
}
