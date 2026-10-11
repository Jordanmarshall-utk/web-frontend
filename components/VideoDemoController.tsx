"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";

import { AutomatedDemoCursor } from "@/components/AutomatedDemoCursor";
import { PresentationOpening } from "@/components/PresentationOpening";

import {
  loadVideoDemoState,
  persistVideoDemoState,
  VIDEO_DEMO_EVENT,
  videoDemoStages,
  type VideoDemoState,
} from "@/lib/video-demo";
import {
  presentationVideoDemoDuration,
  presentationVideoDemoTotalDuration,
  presentationVoiceoverCue,
} from "@/lib/video-presentation";

export function VideoDemoController() {
  const pathname = usePathname();
  const router = useRouter();
  const [tour, setTour] = useState<VideoDemoState | null>(null);
  const [remainingMs, setRemainingMs] = useState(0);

  const stopTour = useCallback(() => {
    persistVideoDemoState(null);
    setTour(null);
    setRemainingMs(0);
  }, []);

  const setStage = useCallback(
    (current: VideoDemoState, stageIndex: number) => {
      const stages = videoDemoStages(current.preset);
      if (stageIndex >= stages.length) {
        stopTour();
        return;
      }
      const safeIndex = Math.max(0, stageIndex);
      const stage = stages[safeIndex];
      const durationMs = presentationVideoDemoDuration(stage, current.preset) * 1000;
      const next: VideoDemoState = {
        ...current,
        stageIndex: safeIndex,
        paused: false,
        endsAt: Date.now() + durationMs,
        remainingMs: durationMs,
      };
      persistVideoDemoState(next);
      setTour(next);
      setRemainingMs(durationMs);
    },
    [stopTour],
  );

  const moveStage = useCallback(
    (delta: number) => {
      if (!tour) return;
      setStage(tour, tour.stageIndex + delta);
    },
    [setStage, tour],
  );

  const togglePause = useCallback(() => {
    if (!tour) return;
    const now = Date.now();
    const next = tour.paused
      ? { ...tour, paused: false, endsAt: now + tour.remainingMs }
      : {
          ...tour,
          paused: true,
          remainingMs: Math.max(0, tour.endsAt - now),
        };
    persistVideoDemoState(next);
    setTour(next);
    setRemainingMs(next.remainingMs);
  }, [tour]);

  useEffect(() => {
    const restored = loadVideoDemoState();
    if (restored) {
      const stage = videoDemoStages(restored.preset)[restored.stageIndex];
      const durationMs = presentationVideoDemoDuration(stage, restored.preset) * 1000;
      const normalized =
        !restored.paused && restored.endsAt <= Date.now()
          ? { ...restored, endsAt: Date.now() + durationMs, remainingMs: durationMs }
          : restored;
      setTour(normalized);
      setRemainingMs(
        normalized.paused
          ? normalized.remainingMs
          : Math.max(0, normalized.endsAt - Date.now()),
      );
    }

    const onStart = (event: Event) => {
      const state = (event as CustomEvent<VideoDemoState>).detail;
      const stage = videoDemoStages(state.preset)[state.stageIndex];
      const durationMs = presentationVideoDemoDuration(stage, state.preset) * 1000;
      const normalized = {
        ...state,
        endsAt: Date.now() + durationMs,
        remainingMs: durationMs,
      };
      persistVideoDemoState(normalized);
      setTour(normalized);
      setRemainingMs(durationMs);
      router.push(stage.href);
    };
    window.addEventListener(VIDEO_DEMO_EVENT, onStart);
    return () => window.removeEventListener(VIDEO_DEMO_EVENT, onStart);
  }, [router]);

  useEffect(() => {
    if (!tour) return;
    const stage = videoDemoStages(tour.preset)[tour.stageIndex];
    const navigationTimer =
      pathname !== stage.href
        ? window.setTimeout(() => router.push(stage.href), 620)
        : undefined;
    const scrollTimer = window.setTimeout(() => {
      document.getElementById("main-content")?.scrollTo({ top: 0, behavior: "auto" });
    }, 700);
    return () => {
      if (navigationTimer) window.clearTimeout(navigationTimer);
      window.clearTimeout(scrollTimer);
    };
  }, [pathname, router, tour]);

  useEffect(() => {
    if (!tour) return;
    document.documentElement.dataset.polarisVideoTour = "active";
    const hideDevelopmentIndicators = () => {
      document.querySelectorAll<HTMLElement>("nextjs-portal").forEach((portal) => {
        portal.dataset.polarisVideoHidden = "true";
        portal.style.display = "none";
      });
    };
    hideDevelopmentIndicators();
    const observer = new MutationObserver(hideDevelopmentIndicators);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      delete document.documentElement.dataset.polarisVideoTour;
      document
        .querySelectorAll<HTMLElement>('nextjs-portal[data-polaris-video-hidden="true"]')
        .forEach((portal) => {
          portal.style.removeProperty("display");
          delete portal.dataset.polarisVideoHidden;
        });
    };
  }, [tour]);

  useEffect(() => {
    if (!tour || tour.paused) return;
    const tick = () => {
      const nextRemaining = Math.max(0, tour.endsAt - Date.now());
      setRemainingMs(nextRemaining);
      if (nextRemaining === 0) setStage(tour, tour.stageIndex + 1);
    };
    tick();
    const interval = window.setInterval(tick, 250);
    return () => window.clearInterval(interval);
  }, [setStage, tour]);

  useEffect(() => {
    if (!tour) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        stopTour();
      } else if (event.key === " " && !(event.target instanceof HTMLInputElement)) {
        event.preventDefault();
        togglePause();
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        moveStage(1);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        moveStage(-1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [moveStage, stopTour, togglePause, tour]);

  const progress = useMemo(() => {
    if (!tour) return 0;
    const stages = videoDemoStages(tour.preset);
    const completed = stages.slice(0, tour.stageIndex).reduce(
      (total, stage) => total + presentationVideoDemoDuration(stage, tour.preset),
      0,
    );
    const currentDuration = presentationVideoDemoDuration(stages[tour.stageIndex], tour.preset);
    const currentElapsed = currentDuration - remainingMs / 1000;
    return Math.min(100, ((completed + currentElapsed) / presentationVideoDemoTotalDuration(tour.preset)) * 100);
  }, [remainingMs, tour]);

  if (!tour) return null;

  const stages = videoDemoStages(tour.preset);
  const stage = stages[tour.stageIndex];
  const stageDurationMs = presentationVideoDemoDuration(stage, tour.preset) * 1000;
  const elapsedSeconds = Math.max(0, stageDurationMs - remainingMs) / 1000;
  const voiceoverCue = presentationVoiceoverCue(stage.label, stage.cue, elapsedSeconds);
  const displayedStageLabel = stage.asset && elapsedSeconds < 8 ? "POLARIS introduction" : stage.label;
  return (
    <>
      {stage.asset ? (
        <PresentationOpening
          phase={elapsedSeconds < 8 ? "title" : "workflow"}
          mode={tour.preset === "literature" ? "literature" : "platform"}
        />
      ) : null}
      <style jsx global>{`
        html[data-polaris-video-tour="active"] [data-video-demo-controls="true"] {
          display: none !important;
        }
        ${stage.asset
          ? `html[data-polaris-video-tour="active"],
             html[data-polaris-video-tour="active"] body,
             html[data-polaris-video-tour="active"] #main-content {
               overflow: hidden !important;
             }`
          : ""}
      `}</style>
      <AutomatedDemoCursor
        targetHref={stage.href}
        stageLabel={stage.label}
        replayLabel={stage.replayLabel}
        visible={!stage.asset && !tour.paused}
      />
      {tour.showOverlay ? (
        <aside
          aria-live="polite"
          className="fixed right-4 top-4 z-[100] w-72 rounded-lg border border-[var(--st-border)] bg-[var(--st-surface)] p-3 shadow-[var(--st-shadow-lg)]"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--st-primary)]">
                Video presentation
              </p>
              <p className="text-sm font-semibold text-[var(--st-text)]">
                {tour.stageIndex + 1}/{stages.length} - {displayedStageLabel}
              </p>
            </div>
            <span className="rounded bg-[var(--st-bg)] px-2 py-1 font-mono text-xs">
              {Math.ceil(remainingMs / 1000)}s
            </span>
          </div>
          <p className="mt-1 text-xs text-[var(--st-muted)]">{voiceoverCue}</p>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[var(--st-bg)]">
            <div
              className="h-full bg-[var(--st-primary)] transition-[width] duration-200"
              style={{ width: `${progress}%` }}
            />
          </div>
          <div className="mt-3 grid grid-cols-4 gap-1">
            <button type="button" className="rounded border border-[var(--st-border)] px-2 py-1 text-xs" onClick={() => moveStage(-1)}>
              Back
            </button>
            <button type="button" className="rounded border border-[var(--st-border)] px-2 py-1 text-xs" onClick={togglePause}>
              {tour.paused ? "Resume" : "Pause"}
            </button>
            <button type="button" className="rounded border border-[var(--st-border)] px-2 py-1 text-xs" onClick={() => moveStage(1)}>
              Next
            </button>
            <button type="button" className="rounded border border-[var(--st-border)] px-2 py-1 text-xs" onClick={stopTour}>
              Exit
            </button>
          </div>
          <p className="mt-2 text-[10px] text-[var(--st-muted)]">Space pauses - arrows step - Esc exits</p>
        </aside>
      ) : null}
    </>
  );
}
