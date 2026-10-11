"use client";

import { useEffect, useState } from "react";

import {
  VIDEO_DEMO_PROMPTS,
  VIDEO_DEMO_REPLAY_EVENT,
  type VideoDemoReplayEventDetail,
} from "@/lib/video-demo";

type Point = { x: number; y: number };

const ACTION_LABELS: Partial<Record<string, RegExp>> = {
  Workflow: /^Start workflow$/i,
  Literature: /^Search$/i,
  Hypothesis: /^Submit question$/i,
  Experiment: /^Run experiment agent$/i,
  "Curve Fitting": /^Run curve fitting$/i,
  "ML Models": /^Run ML automation$/i,
  Analysis: /^Analyze results$/i,
};

type ScrollTarget = "main" | "chat" | "output";

const SCROLL_PLAN: Partial<
  Record<string, Array<{ delay: number; target: ScrollTarget; fraction: number; duration?: number }>>
> = {
  Home: [
    { delay: 1400, target: "main", fraction: 1 },
    { delay: 5200, target: "main", fraction: 0 },
  ],
  Analytics: [
    { delay: 1400, target: "main", fraction: 1 },
    { delay: 5400, target: "main", fraction: 0 },
  ],
  Workflow: [
    { delay: 5600, target: "main", fraction: 0.55, duration: 700 },
    { delay: 9800, target: "main", fraction: 0, duration: 650 },
  ],
  Literature: [
    { delay: 7800, target: "output", fraction: 1, duration: 650 },
    { delay: 16300, target: "output", fraction: 0, duration: 650 },
  ],
  Hypothesis: [
    { delay: 12400, target: "output", fraction: 1, duration: 700 },
    { delay: 18500, target: "output", fraction: 0, duration: 700 },
  ],
  Experiment: [
    { delay: 8200, target: "output", fraction: 1, duration: 700 },
    { delay: 18300, target: "output", fraction: 0, duration: 700 },
  ],
  "Curve Fitting": [
    { delay: 8200, target: "output", fraction: 0.45, duration: 700 },
    { delay: 18300, target: "output", fraction: 0, duration: 700 },
  ],
  "ML Models": [
    { delay: 8200, target: "output", fraction: 1, duration: 700 },
    { delay: 18300, target: "output", fraction: 0, duration: 700 },
  ],
  Analysis: [
    { delay: 8500, target: "output", fraction: 1, duration: 700 },
    { delay: 20300, target: "output", fraction: 0, duration: 700 },
  ],
  Watcher: [
    { delay: 700, target: "main", fraction: 1, duration: 450 },
    { delay: 1900, target: "main", fraction: 0, duration: 450 },
  ],
  MCP: [
    { delay: 700, target: "main", fraction: 1, duration: 450 },
    { delay: 1900, target: "main", fraction: 0, duration: 450 },
  ],
  Settings: [
    { delay: 700, target: "main", fraction: 1, duration: 450 },
    { delay: 1900, target: "main", fraction: 0, duration: 450 },
  ],
  History: [
    { delay: 700, target: "main", fraction: 1, duration: 450 },
    { delay: 1900, target: "main", fraction: 0, duration: 450 },
  ],
};

function isVisible(element: Element): element is HTMLElement {
  const rect = element.getBoundingClientRect();
  return element instanceof HTMLElement && rect.width > 0 && rect.height > 0;
}

function findInput(stageLabel: string): HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | null {
  const selectors: Partial<Record<string, string>> = {
    Workflow: 'select',
    Literature: 'textarea[placeholder*="Search mined"]',
    Hypothesis: 'textarea[placeholder*="research question"], textarea',
    "Curve Fitting": 'input[placeholder*="luminescence"]',
    "ML Models": 'select',
    Analysis: 'textarea',
  };
  const selector = selectors[stageLabel];
  if (!selector) return null;
  return Array.from(
    document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(selector),
  ).find(isVisible) ?? null;
}

function findAction(stageLabel: string, secondary = false): HTMLButtonElement | null {
  const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>("button")).filter(isVisible);
  if (secondary) {
    if (stageLabel === "Hypothesis") {
      return buttons.find((button) => /^1\./.test(button.innerText.trim())) ?? null;
    }
    if (stageLabel !== "Workflow") return null;
  }
  const pattern = ACTION_LABELS[stageLabel];
  return pattern ? buttons.find((button) => pattern.test(button.innerText.trim())) ?? null : null;
}

function typingDuration(prompt: string | undefined): number {
  if (!prompt) return 0;
  return Array.from(prompt).reduce(
    (delay, char) => delay + (char === " " ? 42 : /[.,/?]/.test(char) ? 75 : 19),
    520,
  );
}

function setNativeValue(element: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const prototype = element instanceof HTMLTextAreaElement
    ? HTMLTextAreaElement.prototype
    : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(prototype, "value")?.set;
  setter?.call(element, value);
  element.dispatchEvent(new Event("input", { bubbles: true }));
}

export function AutomatedDemoCursor({
  targetHref,
  stageLabel,
  replayLabel,
  visible,
}: {
  targetHref: string;
  stageLabel: string;
  replayLabel?: string;
  visible: boolean;
}) {
  const [position, setPosition] = useState<Point>({ x: 32, y: 160 });
  const [clicking, setClicking] = useState(false);
  const [shown, setShown] = useState(false);
  const [walkthroughActive, setWalkthroughActive] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    const syncWalkthroughState = () => {
      setWalkthroughActive(root.dataset.polarisVideoTour === "active");
    };
    syncWalkthroughState();
    const observer = new MutationObserver(syncWalkthroughState);
    observer.observe(root, {
      attributes: true,
      attributeFilter: ["data-polaris-video-tour"],
    });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!visible || !walkthroughActive) {
      setShown(false);
      return;
    }

    const timers: number[] = [];
    const interactionLabel = replayLabel ?? stageLabel;
    const prompt = VIDEO_DEMO_PROMPTS[interactionLabel];
    const actionMoveDelay = Math.max(3300, 900 + typingDuration(prompt) + 220);
    const activeScrolls = new Map<HTMLElement, number>();
    const pendingScrolls = new Map<HTMLElement, { fraction: number; duration: number }>();
    const centerOf = (element: Element): Point => {
      const rect = element.getBoundingClientRect();
      return {
        x: rect.left + Math.min(Math.max(rect.width * 0.72, 18), rect.width - 18),
        y: rect.top + rect.height / 2,
      };
    };
    const pulse = (element: HTMLElement) => {
      setClicking(true);
      element.animate(
        [
          { transform: "scale(1)" },
          { transform: "scale(0.97)" },
          { transform: "scale(1)" },
        ],
        { duration: 280, easing: "ease-out" },
      );
      timers.push(window.setTimeout(() => setClicking(false), 280));
    };
    const dispatchReplay = (phase: VideoDemoReplayEventDetail["phase"]) => {
      window.dispatchEvent(
        new CustomEvent<VideoDemoReplayEventDetail>(VIDEO_DEMO_REPLAY_EVENT, {
          detail: { stageLabel: interactionLabel, phase, context: stageLabel },
        }),
      );
    };
    const scrollRange = (element: HTMLElement) =>
      Math.max(0, element.scrollHeight - element.clientHeight);
    const scrollElement = (target: ScrollTarget): HTMLElement | null => {
      const seed =
        target === "main"
          ? document.getElementById("main-content")
          : Array.from(
              document.querySelectorAll<HTMLElement>(`[data-video-scroll="${target}"]`),
            ).find(isVisible) ?? null;
      const candidates: HTMLElement[] = [];
      let current: HTMLElement | null = seed;
      while (current) {
        candidates.push(current);
        current = current.parentElement;
      }
      if (document.scrollingElement instanceof HTMLElement) {
        candidates.push(document.scrollingElement);
      }
      const unique = Array.from(new Set(candidates));
      return unique.sort((a, b) => scrollRange(b) - scrollRange(a))[0] ?? seed;
    };
    const animateScroll = (element: HTMLElement, fraction: number, duration: number) => {
      const max = scrollRange(element);
      if (max < 4) return;
      if (activeScrolls.has(element)) {
        pendingScrolls.set(element, { fraction, duration });
        return;
      }
      const startTop = element.scrollTop;
      const targetTop = Math.max(0, Math.min(max, max * fraction));
      const startedAt = performance.now();
      const frame = (now: number) => {
        const progress = Math.min(1, (now - startedAt) / duration);
        const eased = progress * progress * (3 - 2 * progress);
        element.scrollTop = startTop + (targetTop - startTop) * eased;
        if (progress < 1) {
          activeScrolls.set(element, window.requestAnimationFrame(frame));
        } else {
          activeScrolls.delete(element);
          const pending = pendingScrolls.get(element);
          if (pending) {
            pendingScrolls.delete(element);
            const pause = interactionLabel === "Home" || interactionLabel === "Analytics" ? 700 : 320;
            timers.push(
              window.setTimeout(
                () => animateScroll(element, pending.fraction, pending.duration),
                pause,
              ),
            );
          }
        }
      };
      activeScrolls.set(element, window.requestAnimationFrame(frame));
    };

    timers.push(
      window.setTimeout(() => {
        const resetTargets = new Set<HTMLElement>();
        (["main", "chat", "output"] as ScrollTarget[]).forEach((target) => {
          const element = scrollElement(target);
          if (element) resetTargets.add(element);
        });
        resetTargets.forEach((element) => {
          const frame = activeScrolls.get(element);
          if (frame != null) window.cancelAnimationFrame(frame);
          activeScrolls.delete(element);
          element.scrollTop = 0;
        });
      }, 760),
    );

    for (const step of SCROLL_PLAN[interactionLabel] ?? []) {
      timers.push(
        window.setTimeout(() => {
          const element = scrollElement(step.target);
          if (element) {
            const requestedDuration = step.duration ?? 1400;
            const duration =
              interactionLabel === "Home"
                ? 3000
                : interactionLabel === "Analytics"
                  ? 3200
                  : Math.max(requestedDuration, 1100);
            animateScroll(element, step.fraction, duration);
          }
        }, step.delay),
      );
    }
    setClicking(false);
    timers.push(
      window.setTimeout(() => {
        const navLink = Array.from(document.querySelectorAll<HTMLAnchorElement>("a[href]")).find(
          (link) => link.getAttribute("href") === targetHref && link.getBoundingClientRect().width > 0,
        );
        if (navLink) {
          setPosition(centerOf(navLink));
          timers.push(window.setTimeout(() => pulse(navLink), 420));
        }
        setShown(true);
      }, 80),
    );

    timers.push(
      window.setTimeout(() => {
        const input = findInput(interactionLabel);
        if (!input) return;
        setPosition(centerOf(input));
        timers.push(window.setTimeout(() => pulse(input), 350));

        if (!prompt || input instanceof HTMLSelectElement) return;
        setNativeValue(input, "");
        let delay = 520;
        for (let index = 0; index < prompt.length; index += 1) {
          const char = prompt[index];
          delay += char === " " ? 42 : /[.,/?]/.test(char) ? 75 : 19;
          timers.push(
            window.setTimeout(() => setNativeValue(input, prompt.slice(0, index + 1)), delay),
          );
        }
      }, 900),
    );

    timers.push(
      window.setTimeout(() => {
        const action = findAction(interactionLabel);
        if (!action) return;
        setPosition(centerOf(action));
        timers.push(
          window.setTimeout(() => {
            action.focus({ preventScroll: true });
            pulse(action);
            dispatchReplay("primary");
          }, 800),
        );
      }, actionMoveDelay),
    );

    timers.push(
      window.setTimeout(() => {
        const documentTab = Array.from(
          document.querySelectorAll<HTMLButtonElement>('button[role="tab"]'),
        ).find((button) => button.innerText.trim() === "Document" && isVisible(button));
        if (!documentTab) return;
        setPosition(centerOf(documentTab));
        timers.push(
          window.setTimeout(() => {
            pulse(documentTab);
            documentTab.click();
          }, 650),
        );
      }, 5400),
    );

    timers.push(
      window.setTimeout(() => {
        const secondary = findAction(interactionLabel, true);
        if (!secondary) return;
        setPosition(centerOf(secondary));
        timers.push(
          window.setTimeout(() => {
            pulse(secondary);
            dispatchReplay("secondary");
          }, 1000),
        );
      }, 9100),
    );

    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      activeScrolls.forEach((frame) => window.cancelAnimationFrame(frame));
      activeScrolls.clear();
      pendingScrolls.clear();
    };
  }, [replayLabel, stageLabel, targetHref, visible, walkthroughActive]);

  if (!visible || !shown || !walkthroughActive) return null;
  return (
    <div
      aria-hidden="true"
      data-polaris-video-cursor="true"
      className="pointer-events-none fixed z-[120] transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
      style={{ transform: `translate3d(${position.x}px, ${position.y}px, 0)` }}
    >
      {clicking ? (
        <span className="absolute -left-4 -top-4 h-10 w-10 animate-ping rounded-full border-2 border-cyan-400 opacity-70" />
      ) : null}
      <svg width="27" height="33" viewBox="0 0 27 33" fill="none">
        <path
          d="M2 2L23.5 19.2L14.2 20.5L19.2 29.2L14.4 31.8L9.5 22.9L3 29L2 2Z"
          fill="white"
          stroke="#0f172a"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}
