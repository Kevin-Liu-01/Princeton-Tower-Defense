"use client";

import { useEffect, useState } from "react";

import {
  getPerformanceSettings,
  setPerformanceSettings,
} from "../../../rendering/performance";

// Publish every 15 frames, averaging the last two blocks. A capped array's
// length stops advancing at 30, so it cannot double as the publish counter.
export function createHudFpsSampler() {
  let start: number | undefined;
  let frames = 0;
  let previous = 0;
  return (now: number) => {
    if (start === undefined) {
      start = now;
      return;
    }
    frames++;
    if (frames < 15) {
      return;
    }
    const duration = now - start;
    const fps = Math.round(
      (previous ? 30_000 : 15_000) / (duration + previous)
    );
    previous = duration;
    start = now;
    frames = 0;
    return fps;
  };
}

export function useAutoPerformanceMode() {
  const [performanceMode, setPerformanceMode] = useState(() => {
    const settings = getPerformanceSettings();
    return settings.disableShadows;
  });
  const [currentFps, setCurrentFps] = useState(60);

  useEffect(() => {
    let animationFrameId: number;

    let sample = createHudFpsSampler();
    const reset = () => {
      sample = createHudFpsSampler();
    };
    const measureFps = (now: number) => {
      const fps = sample(now);
      if (fps !== undefined) {
        setCurrentFps(fps);
      }

      animationFrameId = requestAnimationFrame(measureFps);
    };

    animationFrameId = requestAnimationFrame(measureFps);
    document.addEventListener("visibilitychange", reset);
    return () => {
      document.removeEventListener("visibilitychange", reset);
      cancelAnimationFrame(animationFrameId);
    };
  }, []);

  const togglePerformanceMode = () => {
    const nextMode = !performanceMode;
    setPerformanceMode(nextMode);
    setPerformanceSettings({
      disableShadows: nextMode,
      reducedFogQuality: nextMode,
      reducedParticles: nextMode,
      simplifiedGradients: nextMode,
    });
  };

  return {
    currentFps,
    performanceMode,
    togglePerformanceMode,
  };
}
