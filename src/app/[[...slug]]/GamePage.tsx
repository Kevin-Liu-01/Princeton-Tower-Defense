"use client";

import dynamic from "next/dynamic";
import { useState, useCallback } from "react";

import { LoadingOverlay } from "../components/menus/LoadingOverlay";
import { OpeningScreen } from "../components/menus/OpeningScreen";

const LandingPage = dynamic(() =>
  import("../components/landing/LandingPage").then((mod) => mod.LandingPage)
);

const preloadGame = () => import("./GameRuntime");
const GameRuntime = dynamic(preloadGame);

export function GamePage({ showLanding = false }: { showLanding?: boolean }) {
  const [phase, setPhase] = useState<
    "opening" | "ready" | "exiting" | "playing"
  >("opening");
  const [gameReady, setGameReady] = useState(false);
  const handleGameReady = useCallback(() => setGameReady(true), []);
  const handleReady = useCallback(() => setPhase("ready"), []);
  const handleExit = useCallback(() => setPhase("exiting"), []);
  const handlePlay = useCallback(() => setPhase("playing"), []);

  const landing = showLanding && phase !== "playing";
  const openingGame = !landing || phase === "exiting";

  return (
    <>
      {/* Keep one status and progress animation across the chunk/first-paint boundary. */}
      <LoadingOverlay visible={openingGame && !gameReady} fadeDurationMs={350}>
        <OpeningScreen label="Opening the realm" />
      </LoadingOverlay>
      {landing && phase === "opening" && <OpeningScreen />}
      {landing ? (
        <LandingPage
          onReady={handleReady}
          onExit={handleExit}
          exiting={phase === "exiting"}
          onPlay={handlePlay}
          onPlayIntent={preloadGame}
        />
      ) : (
        <GameRuntime onReady={handleGameReady} />
      )}
    </>
  );
}
