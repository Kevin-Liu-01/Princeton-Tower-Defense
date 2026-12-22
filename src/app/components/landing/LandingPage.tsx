"use client";
import dynamic from "next/dynamic";
import React, {
  useRef,
  useState,
  useCallback,
  useLayoutEffect,
  useMemo,
} from "react";

import { useImagePreloader } from "../../hooks/useImagePreloader";
import { LANDING_THEME, getLandingImageUrls } from "./landingConstants";
import { LandingCreditsModal } from "./LandingCreditsModal";
import { SectionReveal } from "./SectionReveal";
import { HeroSection } from "./sections/HeroSection";

const ArsenalShowcase = dynamic(async () => {
  const mod = await import("./sections/ArsenalShowcase");
  return mod.ArsenalShowcase;
});
const BottomCTA = dynamic(async () => {
  const mod = await import("./sections/BottomCTA");
  return mod.BottomCTA;
});
const EnemyBestiary = dynamic(async () => {
  const mod = await import("./sections/EnemyBestiary");
  return mod.EnemyBestiary;
});
const GameplayShowcase = dynamic(async () => {
  const mod = await import("./sections/GameplayShowcase");
  return mod.GameplayShowcase;
});
const HeroCinematic = dynamic(async () => {
  const mod = await import("./sections/HeroCinematic");
  return mod.HeroCinematic;
});

const T = LANDING_THEME;

// The static gate can be interactive seconds before the client bundle arrives.
// Keep the pending action on the script node, not in a save or the URL.
const captureEarlyPlay = `(() => {
  const node = document.currentScript;
  const capture = (event) => {
    if (event.type === "click"
      ? event.target.closest("[data-enter-realm]")
      : event.key === "Enter" && event.target === document.body) {
      node.pendingPlay = true;
    }
  };
  window.addEventListener("keydown", capture);
  window.addEventListener("click", capture);
  node.release = () => {
    window.removeEventListener("keydown", capture);
    window.removeEventListener("click", capture);
  };
})();`;

interface LandingPageProps {
  onExit: () => void;
  exiting: boolean;
  onPlayIntent?: () => void;
}

export function LandingPage({
  onExit,
  exiting,
  onPlayIntent,
}: LandingPageProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const earlyInput = useRef<
    HTMLScriptElement & {
      release?: () => void;
      pendingPlay?: boolean;
    }
  >(null);
  const [showCredits, setShowCredits] = useState(false);

  const landingImages = useMemo(() => getLandingImageUrls(), []);
  useImagePreloader(landingImages);

  const handlePlay = useCallback(() => {
    if (exiting) {
      return;
    }
    onPlayIntent?.();
    onExit();
  }, [exiting, onExit, onPlayIntent]);

  const handleOpenCredits = useCallback(() => setShowCredits(true), []);
  const handleCloseCredits = useCallback(() => setShowCredits(false), []);

  useLayoutEffect(() => {
    const input = earlyInput.current;
    input?.release?.();
    if (input?.pendingPlay) {
      input.pendingPlay = false;
      handlePlay();
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Enter" && e.target === document.body && !showCredits) {
        handlePlay();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [showCredits, handlePlay]);

  return (
    <div
      ref={scrollRef}
      inert={exiting}
      className="fixed inset-0 z-[9999] overflow-y-auto overflow-x-hidden no-scrollbar"
      style={{ background: T.bg }}
    >
      <script ref={earlyInput}>{captureEarlyPlay}</script>
      <HeroSection
        onPlay={handlePlay}
        onPlayIntent={onPlayIntent}
        exiting={exiting}
        onCredits={handleOpenCredits}
      />

      <SectionReveal scrollRoot={scrollRef} delay={100}>
        <GameplayShowcase />
      </SectionReveal>

      <SectionReveal scrollRoot={scrollRef}>
        <ArsenalShowcase />
      </SectionReveal>

      <SectionReveal scrollRoot={scrollRef}>
        <HeroCinematic />
      </SectionReveal>

      <SectionReveal scrollRoot={scrollRef}>
        <EnemyBestiary />
      </SectionReveal>

      <SectionReveal scrollRoot={scrollRef}>
        <BottomCTA onPlay={handlePlay} exiting={exiting} />
      </SectionReveal>

      {showCredits && <LandingCreditsModal onClose={handleCloseCredits} />}
    </div>
  );
}
