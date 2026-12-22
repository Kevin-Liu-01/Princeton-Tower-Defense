"use client";

import dynamic from "next/dynamic";
import { lazy, useState, useCallback } from "react";

import { LoadingOverlay } from "../components/menus/LoadingOverlay";
import { OpeningScreen } from "../components/menus/OpeningScreen";

// Prerender the actual gate. A local Suspense fallback flashes during hydration.
const LandingPage = lazy(async () => {
  const mod = await import("../components/landing/LandingPage");
  return { default: mod.LandingPage };
});

const preloadGame = () => import("./GameRuntime");
const GameRuntime = dynamic(preloadGame);

export function GamePage({ showLanding = false }: { showLanding?: boolean }) {
  const [phase, setPhase] = useState<"ready" | "exiting" | "playing">("ready");
  const [gameReady, setGameReady] = useState(false);
  const handleGameReady = useCallback(() => setGameReady(true), []);
  const handleExit = useCallback(() => setPhase("exiting"), []);
  const handlePlay = useCallback(() => setPhase("playing"), []);

  const landing = showLanding && phase !== "playing";
  const openingGame = !landing || phase === "exiting";

  return (
    <>
      {/* Keep one status and progress animation across the chunk/first-paint boundary. */}
      <LoadingOverlay
        visible={openingGame && !gameReady}
        fadeDurationMs={350}
        onCovered={phase === "exiting" ? handlePlay : undefined}
      >
        <OpeningScreen label="Opening the realm" />
      </LoadingOverlay>
      {landing ? (
        <LandingPage
          onExit={handleExit}
          exiting={phase === "exiting"}
          onPlayIntent={preloadGame}
        />
      ) : (
        <GameRuntime onReady={handleGameReady} />
      )}
    </>
  );
}
