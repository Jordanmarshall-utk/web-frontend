"use client";

import { useEffect, useMemo, useState } from "react";

const PROMPT =
  "How does the PEA2PbI4/FAPbI3 composition ratio affect photoluminescence emission wavelength?";

const PIPELINE = ["Hypothesis", "Experiment", "Curve Fitting", "ML Models", "Analysis"];

const STAGE_ACTIONS: Record<string, { field: string; value: string; button: string; steps: string[] }> = {
  Workflow: {
    field: "Research question",
    value: PROMPT,
    button: "Run workflow",
    steps: ["Parsing the research goal...", "Selecting workflow agents...", "Creating the execution plan..."],
  },
  Literature: {
    field: "Evidence query",
    value: "PEA2PbI4 FAPbI3 composition photoluminescence emission wavelength",
    button: "Search literature",
    steps: ["Searching the literature corpus...", "Ranking 24 relevant records...", "Building the evidence packet..."],
  },
  Hypothesis: {
    field: "Research question",
    value: PROMPT,
    button: "Submit question",
    steps: ["Clarifying the research question...", "Running Socratic analysis...", "Preparing three exploration paths..."],
  },
  Experiment: {
    field: "Selected hypothesis",
    value: "Composition ratio produces a measurable monotonic PL peak shift.",
    button: "Build experiment",
    steps: ["Expanding the composition series...", "Assigning 15 wells...", "Generating the worklist and plate map..."],
  },
  "Curve Fitting": {
    field: "Uploaded measurement files",
    value: "demo_spectral_data.csv + demo_composition.csv",
    button: "Run curve fitting",
    steps: ["Validating spectral columns...", "Fitting peaks across 15 wells...", "Exporting fit-quality metrics..."],
  },
  "ML Models": {
    field: "Model input",
    value: "15 fitted peak centers with composition metadata",
    button: "Run selected model",
    steps: ["Training the Gaussian process...", "Estimating predictive uncertainty...", "Ranking next candidates with UCB..."],
  },
  Analysis: {
    field: "Analysis context",
    value: "Hypothesis + experiment + curve fits + GP recommendations",
    button: "Run analysis",
    steps: ["Comparing results with the hypothesis...", "Checking evidence boundaries...", "Preparing the next-cycle recommendation..."],
  },
};

const RESULT_REVEAL_SECONDS: Record<string, number> = {
  Workflow: 6.4,
  Literature: 8.4,
  Hypothesis: 8.8,
  Experiment: 8.6,
  "Curve Fitting": 9.2,
  "ML Models": 9.2,
  Analysis: 9.0,
};

type Bounds = { top: number; left: number; width: number; height: number };

type SnapshotProps = {
  stageLabel: string;
  cue: string;
  elapsedFraction: number;
  elapsedSeconds: number;
  showChrome: boolean;
};

function Card({
  title,
  children,
  className = "",
}: {
  title: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-xl border border-[var(--st-border)] bg-[var(--st-surface)] p-4 shadow-sm ${className}`}
    >
      <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--st-muted)]">
        {title}
      </p>
      {children}
    </section>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-[var(--st-border)] bg-[var(--st-main)] px-3 py-3">
      <p className="text-xs text-[var(--st-muted)]">{label}</p>
      <p className="mt-1 text-xl font-semibold text-[var(--st-text)]">{value}</p>
    </div>
  );
}

function ActionReplay({ stageLabel, elapsedSeconds }: { stageLabel: string; elapsedSeconds: number }) {
  const action = STAGE_ACTIONS[stageLabel];
  const [typedValue, setTypedValue] = useState("");

  useEffect(() => {
    setTypedValue("");
    if (!action) return;
    let index = 0;
    let timer = 0;
    const typeNextCharacter = () => {
      const nextCharacter = action.value[index] ?? "";
      index += 1;
      setTypedValue(action.value.slice(0, index));
      if (index >= action.value.length) return;
      const delay = nextCharacter === " " ? 42 : ",.+/?".includes(nextCharacter) ? 75 : 19;
      timer = window.setTimeout(typeNextCharacter, delay);
    };
    timer = window.setTimeout(typeNextCharacter, 1350);
    return () => window.clearTimeout(timer);
  }, [action]);

  if (!action) return null;

  const clicked = elapsedSeconds >= 3.8;
  const revealAt = RESULT_REVEAL_SECONDS[stageLabel] ?? 7;
  const ready = elapsedSeconds >= revealAt;
  const runProgress = Math.min(1, Math.max(0, (elapsedSeconds - 3.8) / (revealAt - 3.8)));
  const stepIndex = Math.min(action.steps.length - 1, Math.floor(runProgress * action.steps.length));
  const progressPercent = Math.max(4, Math.round(runProgress * 100));
  return (
    <div className="mb-4 rounded-xl border border-[var(--st-border)] bg-[var(--st-surface)] p-4 shadow-sm">
      <div className="flex items-end gap-3">
        <label className="min-w-0 flex-1">
          <span className="mb-1.5 block text-xs font-semibold text-[var(--st-text)]">{action.field}</span>
          <span
            data-demo-input={stageLabel}
            className="flex min-h-11 items-center rounded-lg border border-[var(--st-border)] bg-[var(--st-main)] px-3 text-sm text-[var(--st-text)]"
          >
            <span className="truncate">{typedValue}</span>
            {!clicked && typedValue.length > 0 && typedValue.length < action.value.length ? (
              <span className="ml-0.5 h-5 w-px animate-pulse bg-[var(--st-primary)]" />
            ) : null}
          </span>
        </label>
        <button
          type="button"
          data-demo-action={stageLabel}
          className={`min-w-40 rounded-lg px-4 py-3 text-sm font-semibold text-white shadow-sm transition-colors ${
            clicked && !ready ? "bg-amber-500" : ready ? "bg-emerald-600" : "bg-[var(--st-primary)]"
          }`}
        >
          {ready ? "Completed" : clicked ? `Running ${progressPercent}%` : action.button}
        </button>
      </div>
      {clicked ? (
        <div className="mt-3 flex items-center gap-2 text-xs text-[var(--st-muted)]">
          <span className={`h-2 w-2 rounded-full ${ready ? "bg-emerald-500" : "animate-pulse bg-amber-500"}`} />
          {ready ? "Results ready" : action.steps[stepIndex]}
        </div>
      ) : null}
      {clicked && !ready ? (
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--st-bg)]">
          <div
            className="h-full rounded-full bg-amber-500 transition-[width] duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      ) : null}
    </div>
  );
}

function Pipeline({ activeIndex }: { activeIndex: number }) {
  return (
    <div className="grid grid-cols-5 gap-2">
      {PIPELINE.map((step, index) => {
        const complete = index < activeIndex;
        const active = index === activeIndex;
        return (
          <div
            key={step}
            className={`rounded-lg border px-2 py-2 text-center text-xs font-medium transition-colors ${
              active
                ? "border-[var(--st-primary)] bg-[var(--st-primary-soft)] text-[var(--st-primary)]"
                : complete
                  ? "border-[var(--st-success-border)] bg-[var(--st-success-bg)] text-[var(--st-success-text)]"
                  : "border-[var(--st-border)] bg-[var(--st-main)] text-[var(--st-muted)]"
            }`}
          >
            <span className="mr-1">{complete ? "OK" : active ? ">" : "-"}</span>
            {step}
          </div>
        );
      })}
    </div>
  );
}

function TrendChart({ gp = false }: { gp?: boolean }) {
  const peakY = [34, 34, 34, 34, 34, 34, 34, 34, 35, 38, 158, 160, 201, 201, 201];
  return (
    <svg viewBox="0 0 680 250" className="h-56 w-full" role="img" aria-label={gp ? "GP prediction" : "Peak wavelength trend"}>
      <defs>
        <linearGradient id={gp ? "gpFill" : "trendFill"} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={gp ? "#f59e0b" : "#0891b2"} stopOpacity="0.3" />
          <stop offset="1" stopColor={gp ? "#f59e0b" : "#0891b2"} stopOpacity="0" />
        </linearGradient>
      </defs>
      {[45, 95, 145, 195].map((y) => (
        <line key={y} x1="52" y1={y} x2="650" y2={y} stroke="var(--st-border)" />
      ))}
      <line x1="52" y1="20" x2="52" y2="210" stroke="var(--st-muted)" />
      <line x1="52" y1="210" x2="650" y2="210" stroke="var(--st-muted)" />
      {gp ? (
        <path
          d="M52 20 C170 25 255 42 335 90 S500 165 650 181 L650 220 C500 205 415 172 335 126 S170 66 52 58 Z"
          fill="url(#gpFill)"
        />
      ) : null}
      <path
        d="M52 34 C160 36 240 48 310 78 S420 137 500 166 S590 194 650 201"
        fill="none"
        stroke={gp ? "#f59e0b" : "#0891b2"}
        strokeWidth="5"
        strokeLinecap="round"
        style={{
          strokeDasharray: 760,
          strokeDashoffset: 760,
          animation: "polaris-chart-draw 1.5s ease-out forwards",
        }}
      />
      {[52, 95, 138, 181, 224, 267, 310, 353, 396, 439, 482, 525, 568, 611, 650].map(
        (x, index) => (
          <circle
            key={x}
            cx={x}
            cy={peakY[index]}
            r={gp ? 3 : 5}
            fill={gp ? "#f59e0b" : "#06b6d4"}
            style={{
              opacity: 0,
              animation: `polaris-result-in 320ms ease-out ${350 + index * 55}ms forwards`,
            }}
          />
        ),
      )}
      <text x="280" y="242" fill="var(--st-muted)" fontSize="13">PEA2PbI4 fraction</text>
      <text x="8" y="20" fill="var(--st-muted)" fontSize="12">815 nm</text>
      <text x="8" y="210" fill="var(--st-muted)" fontSize="12">522 nm</text>
    </svg>
  );
}

function SpectrumChart() {
  const spectra = [
    { label: "FA-rich", color: "#f59e0b", peaks: [[815, 1.0, 20], [700, 0.12, 18]] },
    { label: "Mixed-dimensional", color: "#22d3ee", peaks: [[815, 0.72, 20], [700, 0.35, 17], [619, 0.55, 15], [574, 0.24, 13]] },
    { label: "PEA-rich", color: "#34d399", peaks: [[815, 0.12, 20], [619, 0.26, 15], [574, 0.52, 13], [522, 1.0, 11]] },
  ];
  const spectrumPath = (peaks: number[][]) => {
    const points = Array.from({ length: 141 }, (_, index) => {
      const wavelength = 500 + index * 2.5;
      const intensity = peaks.reduce(
        (sum, [center, amplitude, sigma]) => sum + amplitude * Math.exp(-0.5 * ((wavelength - center) / sigma) ** 2),
        0,
      );
      const x = 54 + (index / 140) * 590;
      const y = 210 - Math.min(1.05, intensity) * 162;
      return `${index === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`;
    });
    return points.join(" ");
  };
  return (
    <svg viewBox="0 0 680 260" className="h-60 w-full" role="img" aria-label="Representative phase-resolved PL spectra">
      <line x1="54" y1="25" x2="54" y2="210" stroke="var(--st-muted)" />
      <line x1="54" y1="210" x2="644" y2="210" stroke="var(--st-muted)" />
      {[522, 574, 619, 700, 815].map((wavelength) => {
        const x = 54 + ((wavelength - 500) / 350) * 590;
        return <g key={wavelength}><line x1={x} y1="28" x2={x} y2="210" stroke="var(--st-border)" strokeDasharray="3 6" /><text x={x} y="230" textAnchor="middle" fill="var(--st-muted)" fontSize="11">{wavelength}</text></g>;
      })}
      {spectra.map((spectrum, index) => (
        <g key={spectrum.label}>
          <path d={spectrumPath(spectrum.peaks)} fill="none" stroke={spectrum.color} strokeWidth="3.5" opacity="0.9" style={{ strokeDasharray: 1000, strokeDashoffset: 1000, animation: `polaris-chart-draw 1.5s ease-out ${index * 180}ms forwards` }} />
          <circle cx={455 + index * 72} cy="20" r="4" fill={spectrum.color} />
          <text x={464 + index * 72} y="24" fill="var(--st-muted)" fontSize="10">{spectrum.label}</text>
        </g>
      ))}
      <text x="284" y="254" fill="var(--st-muted)" fontSize="13">Wavelength (nm)</text>
      <text x="8" y="25" fill="var(--st-muted)" fontSize="11">PL intensity</text>
    </svg>
  );
}

function StageBody({
  stageLabel,
  active,
  elapsedSeconds,
}: {
  stageLabel: string;
  active: boolean;
  elapsedSeconds: number;
}) {
  const stage = stageLabel.toLowerCase();

  if (stage === "home") {
    return (
      <div className="grid grid-cols-12 gap-4">
        <Card title="Active research run" className="col-span-8">
          <p className="text-xl font-semibold">Composition-guided PL optimization</p>
          <p className="mt-2 text-sm leading-6 text-[var(--st-muted)]">{PROMPT}</p>
          <div className="mt-5"><Pipeline activeIndex={5} /></div>
        </Card>
        <Card title="Run status" className="col-span-4">
          <div className="grid grid-cols-2 gap-2">
            <Metric label="Core agents" value="5/5" />
            <Metric label="Wells" value="15" />
            <Metric label="Fits" value="100%" />
            <Metric label="Cycle" value="01" />
          </div>
        </Card>
      </div>
    );
  }

  if (stage === "analytics") {
    return (
      <div className="grid grid-cols-12 gap-4">
        <Card title="Closed-loop performance" className="col-span-8">
          <TrendChart />
        </Card>
        <Card title="Run metrics" className="col-span-4">
          <div className="space-y-3">
            <Metric label="Evidence records" value="24" />
            <Metric label="Successful fits" value="15 / 15" />
            <Metric label="Mean fit R-squared" value="0.9999" />
          </div>
        </Card>
      </div>
    );
  }

  if (stage === "workflow") {
    return (
      <div className="space-y-4">
        <Card title="Submitted research prompt">
          <p className="text-lg font-medium leading-7">{PROMPT}</p>
        </Card>
        <Card title="Autonomous workflow">
          <Pipeline activeIndex={active ? 2 : 5} />
          <div className="mt-5 grid grid-cols-3 gap-3 text-sm">
            <Metric label="Routing" value="Closed loop" />
            <Metric label="Model" value="Single GP" />
            <Metric label="Next action" value="Analyze" />
          </div>
        </Card>
      </div>
    );
  }

  if (stage === "literature") {
    const records = [
      ["Crystallisation control of drop-cast quasi-2D/3D perovskite layers for efficient solar cells", "Directly relevant", "Communications Materials | 10.1038/s43246-020-0036-z"],
      ["Stable alpha/delta phase junction of formamidinium lead iodide perovskites for enhanced near-infrared emission", "Directly relevant", "Chemical Science | 10.1039/C6SC03542F"],
      ["Multicolor heterostructures of two-dimensional layered halide perovskites that show interlayer energy transfer", "Supporting", "Nano Letters | PMID 30371066"],
    ];
    return (
      <div className="grid grid-cols-12 gap-4">
        <Card title="Literature query" className="col-span-5">
          <p className="rounded-lg bg-[var(--st-main)] p-3 text-sm leading-6">{PROMPT}</p>
          <div className="mt-4 flex items-center gap-2 text-xs text-[var(--st-success-text)]">
            <span className="h-2 w-2 rounded-full bg-[var(--st-success-border)]" />
            Evidence packet assembled from 24 corpus records
          </div>
        </Card>
        <Card title="Ranked evidence" className="col-span-7">
          <div className="space-y-2">
            {records.map(([title, badge, detail], index) => (
              <div key={title} className="rounded-lg border border-[var(--st-border)] bg-[var(--st-main)] p-3">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm font-semibold">{index + 1}. {title}</p>
                  <span className="rounded-full bg-[var(--st-primary-soft)] px-2 py-1 text-[10px] font-bold text-[var(--st-primary)]">{badge}</span>
                </div>
                <p className="mt-1 text-xs text-[var(--st-muted)]">{detail}</p>
              </div>
            ))}
          </div>
        </Card>
      </div>
    );
  }

  if (stage === "hypothesis") {
    const choiceSelected = elapsedSeconds >= 10.1;
    const hypothesisFinalized = elapsedSeconds >= 11.4;
    return (
      <div className="grid grid-cols-12 gap-4">
        <Card title="Conversation" className="col-span-5">
          <div className="rounded-xl bg-[var(--st-main)] p-3 text-sm">{PROMPT}</div>
          <div className="mt-3 rounded-xl border-l-4 border-[var(--st-primary)] bg-[var(--st-primary-soft)] p-3 text-sm leading-6">
            <b>Clarified question:</b> Is PL peak center measurably associated with composition when measurement conditions are held constant?
          </div>
          <div className="mt-3 rounded-xl bg-[var(--st-main)] p-3 text-xs leading-5 text-[var(--st-muted)]">
            Socratic pass: separates correlation from mechanism, identifies controls, and defines a falsifiable observable.
          </div>
        </Card>
        <Card title="Selected hypothesis" className="col-span-7">
          {!hypothesisFinalized ? (
            <div className="space-y-2">
              <p className="mb-3 text-sm text-[var(--st-muted)]">Choose an exploration path before finalizing:</p>
              {[
                "Composition-to-emission relationship",
                "Peak-width and disorder relationship",
                "Uncertainty-focused measurement design",
              ].map((option, index) => (
                <button
                  key={option}
                  type="button"
                  data-demo-secondary={index === 0 ? stageLabel : undefined}
                  className={`w-full rounded-lg border p-3 text-left text-sm ${
                    index === 0 && choiceSelected
                      ? "border-emerald-500 bg-emerald-500/10"
                      : "border-[var(--st-border)] bg-[var(--st-main)]"
                  }`}
                >
                  {index + 1}. {option}{index === 0 && choiceSelected ? " - selected" : ""}
                </button>
              ))}
            </div>
          ) : (
            <>
              <p className="text-base font-semibold leading-7">
                Increasing PEA-rich, lower-dimensional character should strengthen shorter-wavelength phase emission near 619, 574, and 522 nm relative to the long-wavelength FAPbI3 feature near 815 nm. The dominant peak may switch between phases rather than shift linearly.
              </p>
              <div className="mt-4 grid grid-cols-3 gap-2 text-xs">
                <div className="rounded-lg bg-[var(--st-main)] p-3"><b>Independent variable</b><br />Composition ratio</div>
                <div className="rounded-lg bg-[var(--st-main)] p-3"><b>Observable</b><br />Phase peak intensities</div>
                <div className="rounded-lg bg-[var(--st-main)] p-3"><b>Falsifier</b><br />No phase redistribution</div>
              </div>
            </>
          )}
        </Card>
      </div>
    );
  }

  if (stage === "experiment") {
    return (
      <div className="grid grid-cols-12 gap-4">
        <Card title="15-well composition series" className="col-span-7">
          <div className="grid grid-cols-5 gap-3">
            {Array.from({ length: 15 }, (_, index) => (
              <div key={index} className="aspect-square rounded-full border-4 border-cyan-600/30 bg-cyan-500/10 p-2 text-center text-xs">
                <b>{index < 12 ? `A${index + 1}` : `B${index - 11}`}</b>
                <br />{Math.round((index / 14) * 100)}%
              </div>
            ))}
          </div>
        </Card>
        <Card title="Executable plan" className="col-span-5">
          <div className="mb-4 grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-lg bg-[var(--st-main)] p-2"><b>Materials</b><br />Configured</div>
            <div className="rounded-lg bg-[var(--st-main)] p-2"><b>PL instrument</b><br />Configured</div>
            <div className="rounded-lg bg-[var(--st-main)] p-2"><b>Controls</b><br />Defined</div>
            <div className="rounded-lg bg-[var(--st-success-bg)] p-2 text-[var(--st-success-text)]"><b>Release gate</b><br />Passed</div>
          </div>
          <ol className="space-y-3 text-sm leading-6">
            <li><b>1.</b> Prepare a 0–100% composition gradient.</li>
            <li><b>2.</b> Hold total volume and measurement settings constant.</li>
            <li><b>3.</b> Acquire PL spectra from 400–900 nm.</li>
            <li><b>4.</b> Fit one peak per well and export results.</li>
          </ol>
          <div className="mt-4 rounded-lg bg-[var(--st-success-bg)] p-3 text-xs text-[var(--st-success-text)]">Worklist and plate map ready</div>
        </Card>
      </div>
    );
  }

  if (stage === "curve fitting") {
    return (
      <div className="grid grid-cols-12 gap-4">
        <Card title="Representative phase-resolved PL fits" className="col-span-8"><SpectrumChart /></Card>
        <Card title="Fit summary" className="col-span-4">
          <div className="space-y-3">
            <Metric label="Successful fits" value="15 / 15" />
            <Metric label="Phase range" value="522–815 nm" />
            <Metric label="Fit quality" value="> 0.997" />
          </div>
        </Card>
      </div>
    );
  }

  if (stage === "ml models") {
    return (
      <div className="grid grid-cols-12 gap-4">
        <Card title="Gaussian-process prediction with uncertainty" className="col-span-8"><TrendChart gp /></Card>
        <Card title="Top next candidates" className="col-span-4">
          <div className="mb-3 rounded-lg bg-[var(--st-success-bg)] p-2 text-xs font-semibold text-[var(--st-success-text)]">Automatic ML after curve fitting: enabled</div>
          {[[70, 574], [73, 574], [55, 815], [84, 522], [87, 522]].map(([fraction, wavelength], index) => (
            <div key={fraction} className="mb-2 flex items-center justify-between rounded-lg bg-[var(--st-main)] px-3 py-2 text-sm">
              <span>#{index + 1} PEA2PbI4 {fraction}%</span><b>{wavelength} nm</b>
            </div>
          ))}
          <p className="mt-3 text-xs text-[var(--st-muted)]">Acquisition: maximum uncertainty near phase transitions</p>
        </Card>
      </div>
    );
  }

  if (stage === "analysis") {
    return (
      <div className="grid grid-cols-12 gap-4">
        <Card title="Goal / hypothesis evaluation" className="col-span-8">
          <p className="text-lg font-semibold leading-7">The demonstration run resolves composition-dependent 2D, quasi-2D, and 3D emission features.</p>
          <p className="mt-3 text-sm leading-6 text-[var(--st-muted)]">FA-rich wells retain emission near 815 nm, while PEA-rich wells strengthen shorter-wavelength phase peaks. The GP prioritizes uncertain transition compositions rather than assuming one linear peak shift.</p>
          <div className="mt-4 rounded-lg border border-[var(--st-warning-border)] bg-[var(--st-warning-bg)] p-3 text-xs text-[var(--st-warning-text)]">Demonstration boundary: replace this checkpoint with instrument measurements before making a scientific claim.</div>
        </Card>
        <Card title="Next cycle" className="col-span-4">
          <p className="text-sm font-semibold">Recommended action</p>
          <p className="mt-2 text-sm leading-6">Validate the suggested high-PEA2PbI4 region with replicates and process controls, then feed the measurements back into POLARIS.</p>
          <div className="mt-4 rounded-lg bg-[var(--st-primary-soft)] p-3 text-center text-sm font-bold text-[var(--st-primary)]">Cycle 02 ready</div>
        </Card>
      </div>
    );
  }

  if (stage === "watcher") {
    return (
      <div className="grid grid-cols-12 gap-4">
        <Card title="Optional file automation" className="col-span-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--st-text)]"><span className="h-2.5 w-2.5 rounded-full bg-[var(--st-muted)]" />Not used for this replay</div>
          <p className="mt-4 text-sm leading-6 text-[var(--st-muted)]">The Watcher can monitor a configured instrument-output directory and trigger processing when matching files arrive.</p>
        </Card>
        <Card title="Available watcher flow" className="col-span-8">
          <pre className="space-y-2 whitespace-pre-wrap rounded-lg bg-[var(--st-code-bg)] p-4 text-xs leading-7 text-[var(--st-code-text)]">{`1. Monitor a configured directory\n2. Detect spectral and composition files\n3. Validate the incoming pair\n4. Trigger the configured processing route\n5. Record status through the watcher API`}</pre>
        </Card>
      </div>
    );
  }

  if (stage === "mcp") {
    return (
      <div className="grid grid-cols-3 gap-4">
        {[
          ["History guard", "Checks prior hypothesis outcomes"],
          ["External orchestration", "Optional tool integration surface"],
          ["Run context", "Shares configured session state"],
        ].map(([name, role]) => (
          <Card key={name} title="Optional MCP capability">
            <p className="text-lg font-semibold">{name}</p>
            <p className="mt-3 text-sm text-[var(--st-muted)]">{role}</p>
            <p className="mt-3 text-xs font-semibold text-[var(--st-text)]">Not required for this demonstration run</p>
          </Card>
        ))}
      </div>
    );
  }

  if (stage === "settings") {
    return (
      <div className="grid grid-cols-2 gap-4">
        <Card title="Model configuration"><div className="space-y-3 text-sm"><Metric label="Reasoning policy" value="Automatic" /><Metric label="Optimization model" value="Single GP" /></div></Card>
        <Card title="Automation safeguards"><div className="space-y-3 text-sm"><p className="rounded-lg bg-[var(--st-success-bg)] p-3">✓ Representative replay clearly identified</p><p className="rounded-lg bg-[var(--st-success-bg)] p-3">✓ Human review before next cycle</p><p className="rounded-lg bg-[var(--st-success-bg)] p-3">✓ Evidence boundaries enabled</p></div></Card>
      </div>
    );
  }

  if (stage === "history") {
    const events = ["Research prompt submitted", "Literature evidence packet assembled", "Hypothesis selected", "15-well worklist generated", "15 spectral fits completed", "GP ranked next candidates", "Analysis checkpoint saved"];
    return (
      <Card title="Reproducible run history">
        <div className="space-y-2">
          {events.map((event, index) => (
            <div key={event} className="flex items-center gap-4 rounded-lg border border-[var(--st-border)] bg-[var(--st-main)] px-4 py-2.5 text-sm">
              <span className="font-mono text-xs text-[var(--st-muted)]">10:1{index}:0{index}</span>
              <span className="rounded-full bg-[var(--st-primary-soft)] px-2 py-1 text-[10px] font-bold uppercase text-[var(--st-primary)]">{PIPELINE[Math.min(index, PIPELINE.length - 1)]}</span>
              <span>{event}</span>
              <span className="ml-auto text-[var(--st-success-text)]">Saved</span>
            </div>
          ))}
        </div>
      </Card>
    );
  }

  return <Card title="Workflow checkpoint"><Pipeline activeIndex={5} /></Card>;
}

export function PresentationDemoSnapshot({
  stageLabel,
  cue,
  elapsedFraction,
  elapsedSeconds,
  showChrome,
}: SnapshotProps) {
  const [bounds, setBounds] = useState<Bounds | null>(null);

  useEffect(() => {
    const main = document.getElementById("main-content");
    if (!main) return;
    const update = () => {
      const rect = main.getBoundingClientRect();
      setBounds({ top: rect.top, left: rect.left, width: rect.width, height: rect.height });
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(main);
    window.addEventListener("resize", update);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
    };
  }, []);

  const status = useMemo(() => {
    if (elapsedFraction < 0.18) return "Loading saved checkpoint";
    if (elapsedFraction < 0.42) return "Replaying agent activity";
    return "Result snapshot ready";
  }, [elapsedFraction]);
  const hasAction = Boolean(STAGE_ACTIONS[stageLabel]);
  const resultsReady = !hasAction || elapsedSeconds >= (RESULT_REVEAL_SECONDS[stageLabel] ?? 7);

  if (!bounds) return null;
  return (
    <div
      className="fixed z-[80] overflow-y-auto bg-[var(--st-main)]"
      style={{
        top: bounds.top,
        left: bounds.left,
        width: bounds.width,
        height: bounds.height,
        animation: "polaris-stage-in 420ms cubic-bezier(0.22, 1, 0.36, 1)",
      }}
    >
      <style>{`
        @keyframes polaris-stage-in { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes polaris-result-in { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes polaris-chart-draw { to { stroke-dashoffset: 0; } }
      `}</style>
      <div className="mx-auto max-w-7xl p-6 lg:p-8">
        <div className="mb-5 flex items-start justify-between gap-6">
          <div>
            {showChrome ? (
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[var(--st-primary)]">
                POLARIS presentation replay
              </p>
            ) : null}
            <h1 className="mt-1 text-3xl font-bold text-[var(--st-text)]">{stageLabel}</h1>
            {showChrome ? (
              <p className="mt-1 max-w-3xl text-sm text-[var(--st-muted)]">{cue}</p>
            ) : null}
          </div>
          {showChrome ? (
            <div className="min-w-52 rounded-xl border border-[var(--st-border)] bg-[var(--st-surface)] px-4 py-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--st-text)]">
                <span className={`h-2.5 w-2.5 rounded-full ${elapsedFraction < 0.42 ? "animate-pulse bg-amber-500" : "bg-emerald-500"}`} />
                {status}
              </div>
              <div className="mt-2 h-1 overflow-hidden rounded-full bg-[var(--st-bg)]">
                <div className="h-full bg-[var(--st-primary)] transition-[width] duration-300" style={{ width: `${Math.max(8, elapsedFraction * 100)}%` }} />
              </div>
            </div>
          ) : null}
        </div>
        <ActionReplay stageLabel={stageLabel} elapsedSeconds={elapsedSeconds} />
        {!resultsReady ? (
          <div className="grid animate-pulse grid-cols-3 gap-4" aria-hidden="true">
            <div className="col-span-2 h-56 rounded-xl bg-[var(--st-surface)]" />
            <div className="h-56 rounded-xl bg-[var(--st-surface)]" />
          </div>
        ) : null}
        {resultsReady ? (
          <div style={{ animation: "polaris-result-in 600ms cubic-bezier(0.22, 1, 0.36, 1)" }}>
            <StageBody stageLabel={stageLabel} active={false} elapsedSeconds={elapsedSeconds} />
          </div>
        ) : null}
        {showChrome ? (
          <p className="mt-5 text-center text-[11px] text-[var(--st-muted)]">
            Accelerated configured workflow replay. Long-running operations use saved checkpoints.
          </p>
        ) : null}
      </div>
    </div>
  );
}
