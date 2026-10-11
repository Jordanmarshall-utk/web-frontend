"use client";

import { useEffect } from "react";

const CORE_STEPS = [
  ["01", "Research question", "Define the measurable scientific goal"],
  ["02", "Hypothesis Agent", "Clarify, reason, choose, and finalize"],
  ["03", "Experiment Agent", "Apply constraints and pass the release gate"],
  ["04", "Curve Fitting", "Validate files and extract measurements"],
  ["05", "ML Models", "Estimate uncertainty and rank candidates"],
  ["06", "Analysis Agent", "Evaluate evidence and recommend the next cycle"],
];

const SUPPORT_TOOLS = [
  ["Literature", "Optional evidence workspace"],
  ["Watcher", "Optional file automation"],
  ["MCP", "Optional integration surface"],
  ["History", "Reproducible audit trail"],
];

const LITERATURE_STEPS = [
  ["01", "Research question", "Define the measurable scientific question"],
  ["02", "Hypothesis Agent", "Clarify variables, assumptions, and falsifier"],
  ["03", "Evidence check", "Identify claims that need stronger support"],
  ["04", "LiteratureAgent", "Retrieve and rank source-linked evidence"],
  ["05", "Hypothesis Agent", "Weigh support, conflicts, and limitations"],
  ["06", "Workflow handoff", "Save the grounded hypothesis for the next agent"],
];

const LITERATURE_SUPPORT = [
  ["Traceable sources", "DOI and source context preserved"],
  ["Evidence boundaries", "Claims separated from proposals"],
  ["Testable variables", "Independent variables and observables"],
  ["Falsifier", "A clear condition that can reject the claim"],
];

function PolarisMark() {
  return (
    <svg viewBox="0 0 120 120" className="h-24 w-24" aria-hidden="true">
      <circle cx="60" cy="60" r="52" fill="none" stroke="#164e63" strokeWidth="1.5" />
      <circle cx="60" cy="60" r="34" fill="none" stroke="#155e75" strokeWidth="1" strokeDasharray="4 7" />
      <path d="M60 5L68 49L115 60L68 69L60 115L51 69L5 60L51 49L60 5Z" fill="#22d3ee" />
      <path d="M60 28L64 53L90 60L64 65L60 91L55 65L30 60L55 53L60 28Z" fill="#f8fafc" />
      <circle cx="60" cy="60" r="5" fill="#f59e0b" />
    </svg>
  );
}

export function PresentationOpening({
  phase,
  mode = "platform",
}: {
  phase: "title" | "workflow";
  mode?: "platform" | "literature";
}) {
  const literatureFocus = mode === "literature";
  const steps = literatureFocus ? LITERATURE_STEPS : CORE_STEPS;
  const supportTools = literatureFocus ? LITERATURE_SUPPORT : SUPPORT_TOOLS;
  useEffect(() => {
    const elements = [
      document.documentElement,
      document.body,
      ...Array.from(document.querySelectorAll<HTMLElement>("body *")),
    ];
    const scrollable = elements.filter(
      (element) =>
        element === document.documentElement ||
        element === document.body ||
        element.scrollHeight > element.clientHeight + 1,
    );
    const previous = scrollable.map((element) => ({
      element,
      value: element.style.getPropertyValue("overflow"),
      priority: element.style.getPropertyPriority("overflow"),
    }));

    scrollable.forEach((element) => element.style.setProperty("overflow", "hidden", "important"));

    return () => {
      previous.forEach(({ element, value, priority }) => {
        if (value) element.style.setProperty("overflow", value, priority);
        else element.style.removeProperty("overflow");
      });
    };
  }, []);

  return (
    <div className="fixed inset-0 z-[90] overflow-hidden bg-[#06121e] text-slate-100">
      <style>{`
        @keyframes opening-rise { from { opacity: 0; transform: translateY(18px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes opening-glow { 0%, 100% { opacity: .42; transform: scale(.96); } 50% { opacity: .72; transform: scale(1.04); } }
        @keyframes opening-line { from { transform: scaleX(0); } to { transform: scaleX(1); } }
      `}</style>
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_18%,rgba(8,145,178,0.24),transparent_36%),radial-gradient(circle_at_85%_80%,rgba(245,158,11,0.10),transparent_28%)]" />
      <div
        className="absolute inset-0 opacity-[0.08]"
        style={{
          backgroundImage:
            "linear-gradient(rgba(148,163,184,.35) 1px, transparent 1px), linear-gradient(90deg, rgba(148,163,184,.35) 1px, transparent 1px)",
          backgroundSize: "42px 42px",
        }}
      />

      {phase === "title" ? (
        <div className="relative flex h-full items-center justify-center px-8">
          <div className="absolute h-[32rem] w-[32rem] rounded-full bg-cyan-500/10 blur-3xl" style={{ animation: "opening-glow 4s ease-in-out infinite" }} />
          <div className="relative text-center" style={{ animation: "opening-rise 900ms cubic-bezier(.22,1,.36,1)" }}>
            <div className="mx-auto mb-7 flex justify-center"><PolarisMark /></div>
            <p className="text-xs font-bold uppercase tracking-[0.42em] text-cyan-300">
              {literatureFocus ? "Evidence-grounded hypothesis development" : "Scientific discovery, connected"}
            </p>
            <h1 className="mt-5 text-7xl font-black tracking-[0.12em] text-white lg:text-8xl">POLARIS</h1>
            <div className="mx-auto mt-6 h-px w-72 origin-center bg-gradient-to-r from-transparent via-cyan-300 to-transparent" style={{ animation: "opening-line 1.2s ease-out forwards" }} />
            <p className="mx-auto mt-7 max-w-3xl text-xl font-light leading-8 text-slate-300">
              {literatureFocus
                ? "How LiteratureAgent strengthens hypothesis development inside POLARIS"
                : "A closed-loop platform for evidence, experimentation, modeling, and scientific iteration"}
            </p>
          </div>
          <p className="absolute bottom-10 text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-500">
            {literatureFocus ? "Targeted evidence handoff" : "Accelerated configured workflow"}
          </p>
        </div>
      ) : (
        <div className="relative mx-auto flex h-full max-w-[1500px] flex-col justify-center px-10 py-8" style={{ animation: "opening-rise 650ms cubic-bezier(.22,1,.36,1)" }}>
          <div className="mb-7 flex items-end justify-between gap-8">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.24em] text-cyan-300">
                {literatureFocus ? "Literature-to-hypothesis loop" : "Updated POLARIS workflow"}
              </p>
              <h2 className="mt-2 text-4xl font-bold tracking-tight text-white">
                {literatureFocus ? "From an evidence gap to a grounded hypothesis" : "From research question to the next experiment"}
              </h2>
            </div>
            <div className="flex items-center gap-3 text-sm text-slate-400"><PolarisMark /><span>Closed-loop<br />research system</span></div>
          </div>

          <div className="grid grid-cols-6 gap-3">
            {steps.map(([number, title, description], index) => (
              <div key={`${number}-${title}`} className="relative rounded-2xl border border-cyan-900/80 bg-slate-900/80 p-4 shadow-2xl backdrop-blur">
                <div className="mb-4 flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-cyan-300">{number}</span>
                  {index < CORE_STEPS.length - 1 ? <span className="text-xl text-cyan-600">→</span> : <span className="text-lg text-amber-400">↻</span>}
                </div>
                <h3 className="text-base font-bold text-white">{title}</h3>
                <p className="mt-2 text-xs leading-5 text-slate-400">{description}</p>
              </div>
            ))}
          </div>

          <div className="relative my-5 h-12">
            <div className="absolute left-[8%] right-[8%] top-1/2 h-px bg-gradient-to-r from-amber-500/10 via-amber-400 to-amber-500/10" />
            <div className="absolute left-[7%] top-0 rounded-full border border-amber-400/40 bg-amber-400/10 px-4 py-2 text-xs font-semibold text-amber-200">
              {literatureFocus ? "Evidence request moves to LiteratureAgent" : "Evidence and results move forward"}
            </div>
            <div className="absolute right-[7%] top-0 rounded-full border border-amber-400/40 bg-amber-400/10 px-4 py-2 text-xs font-semibold text-amber-200">
              {literatureFocus ? "Source-grounded packet returns to Hypothesis Agent" : "Recommendations begin the next cycle"}
            </div>
          </div>

          <div>
            <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.2em] text-slate-500">
              {literatureFocus ? "What remains attached to the hypothesis" : "Supporting capabilities"}
            </p>
            <div className="grid grid-cols-4 gap-3">
              {supportTools.map(([title, description]) => (
                <div key={title} className="rounded-xl border border-slate-700/80 bg-slate-800/55 px-4 py-3">
                  <p className="text-sm font-bold text-slate-200">{title}</p>
                  <p className="mt-1 text-xs text-slate-500">{description}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
