"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";

import { VIDEO_DEMO_REPLAY_EVENT } from "@/lib/video-demo";

type RunCopy = {
  running: string;
  intermediate: string;
  ready: string;
};

const RUN_COPY: Record<string, RunCopy> = {
  "/workflow": {
    running: "Building the closed-loop workflow...",
    intermediate: "Connecting agents and automatic handoffs...",
    ready: "Five-stage workflow ready",
  },
  "/agents/literature": {
    running: "Searching and ranking sources...",
    intermediate: "Applying Humean evidence checks...",
    ready: "Evidence results ready",
  },
  "/agents/hypothesis": {
    running: "Consulting the POLARIS Reasoning Council...",
    intermediate: "Socratic and Humean checks selected...",
    ready: "Testable hypothesis ready",
  },
  "/agents/experiment": {
    running: "Applying experimental constraints...",
    intermediate: "Generating protocol and plate layout...",
    ready: "Experiment plan ready",
  },
  "/agents/curve-fitting": {
    running: "Decomposing the measured spectra...",
    intermediate: "Fitting phase-resolved peaks...",
    ready: "Spectral fits ready",
  },
  "/agents/ml-models": {
    running: "Training the composition model...",
    intermediate: "Ranking by predictive uncertainty...",
    ready: "Candidate predictions ready",
  },
  "/agents/analysis": {
    running: "Comparing evidence and measurements...",
    intermediate: "Synthesizing results and uncertainty...",
    ready: "Analysis and recommendations ready",
  },
  "/settings": {
    running: "Opening reasoning configuration...",
    intermediate: "Reasoning Council mode: Active",
    ready: "Scientific reasoning safeguards ready",
  },
};

const RESULT_SELECTOR = [
  "main img:not([aria-hidden='true'])",
  "main svg[role='img']",
  "main table",
  "main article",
  "main [role='document']",
  "main details[open]",
].join(",");

const RESULT_GATED_PATHS = new Set([
  "/agents/hypothesis",
  "/agents/experiment",
  "/agents/curve-fitting",
  "/agents/ml-models",
  "/agents/analysis",
]);

const RESULT_PENDING_COPY: Record<string, string> = {
  "/agents/hypothesis": "Submit the research question to generate a testable hypothesis.",
  "/agents/experiment": "Run the Experiment Agent to generate the protocol and plate layout.",
  "/agents/curve-fitting": "Run curve fitting to resolve and plot the selected spectra.",
  "/agents/ml-models": "Run ML automation to rank the next candidate measurements.",
  "/agents/analysis": "Run Analysis to synthesize evidence, fits, and model uncertainty.",
};

const REPLAY_PATHS: Record<string, string> = {
  Workflow: "/workflow",
  Literature: "/agents/literature",
  Hypothesis: "/agents/hypothesis",
  Experiment: "/agents/experiment",
  "Curve Fitting": "/agents/curve-fitting",
  "ML Models": "/agents/ml-models",
  Analysis: "/agents/analysis",
};

export function VideoDemoRuntimeEffects() {
  const pathname = usePathname();
  const [tourActive, setTourActive] = useState(false);
  const [visible, setVisible] = useState(false);
  const [phase, setPhase] = useState<"running" | "intermediate" | "ready">("running");
  const [resultsReady, setResultsReady] = useState(true);
  const timersRef = useRef<number[]>([]);
  const animationsRef = useRef<Animation[]>([]);
  const sequenceRef = useRef(0);

  const clearSequence = useCallback(() => {
    timersRef.current.forEach((timer) => window.clearTimeout(timer));
    timersRef.current = [];
    animationsRef.current.forEach((animation) => animation.cancel());
    animationsRef.current = [];
  }, []);

  const schedule = useCallback((callback: () => void, delay: number) => {
    const timer = window.setTimeout(callback, delay);
    timersRef.current.push(timer);
  }, []);

  const playSequence = useCallback(() => {
    if (document.documentElement.dataset.polarisVideoTour !== "active") return;
    const copy = RUN_COPY[pathname];
    if (!copy) return;

    clearSequence();
    const sequence = ++sequenceRef.current;
    const animated = new WeakSet<Element>();
    setPhase("running");
    setVisible(true);
    if (RESULT_GATED_PATHS.has(pathname)) setResultsReady(false);

    const main = document.querySelector("main");
    if (main) {
      animationsRef.current.push(
        main.animate(
          [
            { opacity: 0.82, transform: "translateY(4px)" },
            { opacity: 1, transform: "translateY(0)" },
          ],
          { duration: 420, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "both" },
        ),
      );

      if (pathname === "/workflow") {
        const labels = ["Hypothesis", "Experiment", "Curve Fitting", "ML Models", "Analysis"];
        const textNodes = Array.from(
          main.querySelectorAll<HTMLElement>("button, a, li, h3, h4, p, span"),
        );
        const highlighted = new WeakSet<HTMLElement>();
        labels.forEach((label, index) => {
          const labelNode = textNodes
            .filter((node) => node.textContent?.trim() === label)
            .sort((a, b) => a.childElementCount - b.childElementCount)[0];
          const target =
            labelNode?.closest<HTMLElement>("button, a, li, [data-workflow-step]") ??
            labelNode?.parentElement;
          if (!target || highlighted.has(target)) return;
          highlighted.add(target);
          animationsRef.current.push(
            target.animate(
              [
                { opacity: 0.5, transform: "translateY(5px) scale(0.985)" },
                {
                  opacity: 1,
                  transform: "translateY(0) scale(1.015)",
                  boxShadow: "0 0 0 2px var(--st-primary)",
                },
                { opacity: 1, transform: "translateY(0) scale(1)", boxShadow: "none" },
              ],
              {
                duration: 760,
                delay: 250 + index * 650,
                easing: "cubic-bezier(0.22, 1, 0.36, 1)",
              },
            ),
          );
        });
      }

      if (pathname === "/settings") {
        schedule(() => {
          const reasoningTab = Array.from(
            main.querySelectorAll<HTMLElement>("button, [role='tab']"),
          ).find((element) => element.textContent?.trim() === "Reasoning");
          if (!reasoningTab) return;
          reasoningTab.focus({ preventScroll: true });
          animationsRef.current.push(
            reasoningTab.animate(
              [
                { transform: "scale(1)", boxShadow: "none" },
                { transform: "scale(1.06)", boxShadow: "0 0 0 3px var(--st-primary)" },
                { transform: "scale(1)", boxShadow: "none" },
              ],
              { duration: 620, easing: "ease-out" },
            ),
          );
          window.setTimeout(() => reasoningTab.click(), 120);
        }, 180);
      }
    }

    const revealResults = () => {
      if (sequence !== sequenceRef.current) return;
      const results = Array.from(document.querySelectorAll<HTMLElement>(RESULT_SELECTOR));
      results.forEach((element, index) => {
        if (animated.has(element)) return;
        animated.add(element);
        const delay = Math.min(index * 90, 540);
        const isImage = element instanceof HTMLImageElement;
        animationsRef.current.push(
          element.animate(
            isImage
              ? [
                  { opacity: 0.15, clipPath: "inset(0 100% 0 0)", transform: "translateY(5px)" },
                  { opacity: 1, clipPath: "inset(0 0 0 0)", transform: "translateY(0)" },
                ]
              : [
                  { opacity: 0.18, filter: "blur(2px)", transform: "translateY(8px) scale(0.995)" },
                  { opacity: 1, filter: "blur(0)", transform: "translateY(0) scale(1)" },
                ],
            {
              duration: isImage ? 820 : 560,
              delay,
              easing: "cubic-bezier(0.22, 1, 0.36, 1)",
              fill: "both",
            },
          ),
        );

        if (element instanceof SVGSVGElement) {
          element.querySelectorAll<SVGGeometryElement>("path, polyline, line").forEach((shape) => {
            try {
              const length = shape.getTotalLength();
              if (!Number.isFinite(length) || length <= 0) return;
              animationsRef.current.push(
                shape.animate(
                  [
                    { strokeDasharray: `${length}`, strokeDashoffset: `${length}` },
                    { strokeDasharray: `${length}`, strokeDashoffset: "0" },
                  ],
                  { duration: 780, delay: delay + 120, easing: "ease-out", fill: "both" },
                ),
              );
            } catch {
              // Some decorative SVG nodes do not expose a measurable path.
            }
          });
          element.querySelectorAll<SVGCircleElement>("circle").forEach((point, pointIndex) => {
            animationsRef.current.push(
              point.animate(
                [
                  { opacity: 0, transform: "scale(0.25)" },
                  { opacity: 1, transform: "scale(1)" },
                ],
                {
                  duration: 300,
                  delay: delay + 300 + pointIndex * 70,
                  easing: "cubic-bezier(0.34, 1.56, 0.64, 1)",
                  fill: "both",
                },
              ),
            );
          });
        }

        if (element instanceof HTMLTableElement) {
          element.querySelectorAll<HTMLTableRowElement>("tbody tr").forEach((row, rowIndex) => {
            animationsRef.current.push(
              row.animate(
                [
                  { opacity: 0, transform: "translateX(-8px)" },
                  { opacity: 1, transform: "translateX(0)" },
                ],
                {
                  duration: 280,
                  delay: delay + 180 + Math.min(rowIndex, 8) * 55,
                  easing: "ease-out",
                  fill: "both",
                },
              ),
            );
          });
        }
      });
    };

    const gatedResults = RESULT_GATED_PATHS.has(pathname);
    const firstRevealDelay = pathname === "/settings" ? 900 : gatedResults ? 2050 : 520;
    const secondRevealDelay = pathname === "/settings" ? 1380 : gatedResults ? 2750 : 1120;
    schedule(() => {
      if (sequence !== sequenceRef.current) return;
      if (gatedResults) setResultsReady(true);
      revealResults();
    }, firstRevealDelay);
    schedule(revealResults, secondRevealDelay);
    schedule(() => {
      if (sequence !== sequenceRef.current) return;
      setPhase("intermediate");
    }, 720);
    const readyDelay = pathname === "/workflow" ? 3650 : gatedResults ? 2700 : 1580;
    const hideDelay = pathname === "/workflow" ? 5000 : gatedResults ? 3900 : 2920;
    schedule(() => {
      if (sequence !== sequenceRef.current) return;
      setPhase("ready");
    }, readyDelay);
    schedule(() => {
      if (sequence !== sequenceRef.current) return;
      setVisible(false);
    }, hideDelay);
  }, [clearSequence, pathname, schedule]);

  useEffect(() => {
    const root = document.documentElement;
    const syncTourState = () => {
      const active = root.dataset.polarisVideoTour === "active";
      setTourActive(active);
      if (!active) {
        clearSequence();
        setVisible(false);
        setResultsReady(true);
      }
    };
    syncTourState();
    const observer = new MutationObserver(syncTourState);
    observer.observe(root, { attributes: true, attributeFilter: ["data-polaris-video-tour"] });
    return () => observer.disconnect();
  }, [clearSequence]);

  useEffect(() => {
    clearSequence();
    setVisible(false);
    setResultsReady(!tourActive || !RESULT_GATED_PATHS.has(pathname));
    if (!tourActive || pathname !== "/agents/experiment") return;

    const timer = window.setTimeout(() => {
      const analysisContext = Array.from(document.querySelectorAll<HTMLButtonElement>("button"))
        .find((button) => button.textContent?.includes("From Analysis Agent"));
      if (analysisContext?.getAttribute("aria-expanded") === "true") analysisContext.click();
    }, 650);
    return () => window.clearTimeout(timer);
  }, [clearSequence, pathname, tourActive]);

  useEffect(() => {
    if (!tourActive || pathname !== "/settings") return;
    const timer = window.setTimeout(playSequence, 620);
    return () => window.clearTimeout(timer);
  }, [pathname, playSequence, tourActive]);

  useEffect(() => {
    const replay = (event: Event) => {
      const detail = (event as CustomEvent<{ stageLabel?: string; phase?: string }>).detail;
      const replayPath = detail?.stageLabel ? REPLAY_PATHS[detail.stageLabel] : undefined;
      if (replayPath && replayPath !== pathname) return;
      playSequence();
    };
    window.addEventListener(VIDEO_DEMO_REPLAY_EVENT, replay);
    return () => window.removeEventListener(VIDEO_DEMO_REPLAY_EVENT, replay);
  }, [clearSequence, pathname, playSequence, schedule]);

  useEffect(() => {
    if (
      !tourActive ||
      (pathname !== "/home" && pathname !== "/dashboard")
    ) {
      return;
    }

    const originalScrollTo = window.scrollTo;
    originalScrollTo.call(window, 0, 0);
    const duration = pathname === "/dashboard" ? 2500 : 2300;
    let frame = 0;
    let pauseTimer = 0;
    let scrolling = false;
    let pendingTop: number | null = null;

    const animateTo = (requestedTop: number) => {
      const maxTop = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      const targetTop = Math.max(0, Math.min(requestedTop, maxTop));
      const startTop = window.scrollY;
      const startedAt = performance.now();
      scrolling = true;

      const step = (now: number) => {
        const progress = Math.min(1, (now - startedAt) / duration);
        const eased = progress < 0.5
          ? 4 * progress * progress * progress
          : 1 - Math.pow(-2 * progress + 2, 3) / 2;
        originalScrollTo.call(window, 0, startTop + (targetTop - startTop) * eased);
        if (progress < 1) {
          frame = window.requestAnimationFrame(step);
          return;
        }
        scrolling = false;
        if (pendingTop !== null) {
          const nextTop = pendingTop;
          pendingTop = null;
          pauseTimer = window.setTimeout(() => animateTo(nextTop), 700);
        }
      };
      frame = window.requestAnimationFrame(step);
    };

    window.scrollTo = ((first: number | ScrollToOptions, second?: number) => {
      const top = typeof first === "number" ? second ?? window.scrollY : first.top ?? window.scrollY;
      if (scrolling) {
        pendingTop = top;
        return;
      }
      animateTo(top);
    }) as typeof window.scrollTo;

    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(pauseTimer);
      window.scrollTo = originalScrollTo;
    };
  }, [pathname, tourActive]);

  useEffect(() => () => clearSequence(), [clearSequence]);

  if (!tourActive || !RUN_COPY[pathname]) return null;
  const copy = RUN_COPY[pathname];
  const pendingCopy = RESULT_PENDING_COPY[pathname] ?? "Run this agent to generate its output.";

  return (
    <>
      {!resultsReady && RESULT_GATED_PATHS.has(pathname) ? (
        <style jsx global>{`
          html[data-polaris-video-tour="active"] [data-video-scroll="output"] {
            position: relative;
          }
          html[data-polaris-video-tour="active"] [data-video-scroll="output"] > * {
            visibility: hidden !important;
            opacity: 0 !important;
          }
          html[data-polaris-video-tour="active"] [data-video-scroll="output"]::before {
            content: "${pendingCopy}";
            position: absolute;
            inset: 1rem;
            display: flex;
            align-items: flex-start;
            color: var(--st-muted);
            font-size: 0.875rem;
            line-height: 1.5;
          }
        `}</style>
      ) : null}
      {visible ? (
        <div
          aria-live="polite"
          className="pointer-events-none fixed right-5 top-4 z-[70] min-w-72 overflow-hidden rounded-lg border border-[var(--st-border)] bg-[var(--st-surface)]/95 px-4 py-3 shadow-[var(--st-shadow-lg)] backdrop-blur"
        >
          <div className="flex items-center gap-3">
            {phase !== "ready" ? (
              <span className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-[var(--st-border)] border-t-[var(--st-primary)]" />
            ) : (
              <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-[10px] font-bold text-white">
                <i className="bi bi-check" aria-hidden="true" />
              </span>
            )}
            <div>
              <p className="text-xs font-semibold text-[var(--st-text)]">
                {phase === "running"
                  ? copy.running
                  : phase === "intermediate"
                    ? copy.intermediate
                    : copy.ready}
              </p>
              <p className="mt-0.5 text-[10px] text-[var(--st-muted)]">
                {phase === "ready" ? "Workflow state updated" : "Processing workflow inputs"}
              </p>
            </div>
          </div>
          <div className="mt-2 h-0.5 overflow-hidden rounded-full bg-[var(--st-border)]">
            <div
              className={`h-full bg-[var(--st-primary)] transition-all duration-700 ease-out ${
                phase === "ready" ? "w-full" : phase === "intermediate" ? "w-4/5" : "w-1/3"
              }`}
            />
          </div>
        </div>
      ) : null}

    </>
  );
}
