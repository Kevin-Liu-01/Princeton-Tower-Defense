"use client";
import dynamic from "next/dynamic";
import React, {
  useRef,
  useState,
  useCallback,
  useEffect,
  useMemo,
} from "react";

import { useImagePreloader } from "../../hooks/useImagePreloader";
import { LANDING_THEME, getLandingImageUrls } from "./landingConstants";
import { LandingCreditsModal } from "./LandingCreditsModal";
import { SectionReveal } from "./SectionReveal";
import { HeroSection } from "./sections/HeroSection";

const ArsenalShowcase = dynamic(() =>
  import("./sections/ArsenalShowcase").then((mod) => mod.ArsenalShowcase)
);
const BottomCTA = dynamic(() =>
  import("./sections/BottomCTA").then((mod) => mod.BottomCTA)
);
const EnemyBestiary = dynamic(() =>
  import("./sections/EnemyBestiary").then((mod) => mod.EnemyBestiary)
);
const GameplayShowcase = dynamic(() =>
  import("./sections/GameplayShowcase").then((mod) => mod.GameplayShowcase)
);
const HeroCinematic = dynamic(() =>
  import("./sections/HeroCinematic").then((mod) => mod.HeroCinematic)
);

const T = LANDING_THEME;

interface LandingPageProps {
  onReady: () => void;
  onExit: () => void;
  exiting: boolean;
  onPlay: () => void;
  onPlayIntent?: () => void;
}

export function LandingPage({
  onReady,
  onExit,
  exiting,
  onPlay,
  onPlayIntent,
}: LandingPageProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [showCredits, setShowCredits] = useState(false);

  const landingImages = useMemo(() => getLandingImageUrls(), []);
  useImagePreloader(landingImages);
  useEffect(onReady, [onReady]);

  const handlePlay = useCallback(() => {
    if (exiting) {
      return;
    }
    onPlayIntent?.();
    onExit();
  }, [exiting, onExit, onPlayIntent]);

  useEffect(() => {
    if (!exiting) {
      return;
    }
    // A cancelled transition (including a backgrounded tab) must not strand Play.
    const timer = setTimeout(onPlay, 350);
    return () => clearTimeout(timer);
  }, [exiting, onPlay]);

  const handleOpenCredits = useCallback(() => setShowCredits(true), []);
  const handleCloseCredits = useCallback(() => setShowCredits(false), []);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Enter" && !exiting && !showCredits) {
        handlePlay();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [exiting, showCredits, handlePlay]);

  return (
    <div
      ref={scrollRef}
      onTransitionEnd={(event) => {
        if (
          exiting &&
          event.target === event.currentTarget &&
          event.propertyName === "opacity"
        ) {
          onPlay();
        }
      }}
      className="fixed inset-0 z-[9999] overflow-y-auto overflow-x-hidden no-scrollbar"
      style={{
        background: T.bg,
        opacity: exiting ? 0 : 1,
        transform: exiting ? "scale(1.02)" : "none",
        transition: "opacity 0.2s ease-out, transform 0.2s ease-out",
      }}
    >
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
