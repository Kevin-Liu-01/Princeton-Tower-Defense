"use client";

import dynamic from "next/dynamic";
import { useState, useCallback } from "react";

import { OpeningScreen } from "../components/menus/OpeningScreen";

const LandingPage = dynamic(() =>
  import("../components/landing/LandingPage").then((mod) => mod.LandingPage)
);

const preloadGame = () => import("./GameRuntime");
const GameRuntime = dynamic(preloadGame, {
  loading: () => <OpeningScreen label="Opening the realm" />,
});

export function GamePage({ showLanding = false }: { showLanding?: boolean }) {
  const [phase, setPhase] = useState<
    "opening" | "ready" | "exiting" | "playing"
  >("opening");
  const handleReady = useCallback(() => setPhase("ready"), []);
  const handleExit = useCallback(() => setPhase("exiting"), []);
  const handlePlay = useCallback(() => setPhase("playing"), []);

  if (showLanding && phase !== "playing") {
    return (
      <>
        {phase === "opening" && <OpeningScreen />}
        {phase === "exiting" && (
          <OpeningScreen behindLanding label="Opening the realm" />
        )}
        <LandingPage
          onReady={handleReady}
          onExit={handleExit}
          exiting={phase === "exiting"}
          onPlay={handlePlay}
          onPlayIntent={preloadGame}
        />
      </>
    );
  }

  return <GameRuntime />;
}
