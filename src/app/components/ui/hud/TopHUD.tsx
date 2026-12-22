"use client";
import {
  PawPrint,
  Heart,
  Skull,
  Pause,
  Play,
  RefreshCcw,
  FastForward,
  Rewind,
  Activity,
  Sparkles,
  Landmark,
  Settings,
  Camera,
  Lock,
  TerminalSquare,
  LogOut,
  Shield,
  RotateCcw,
} from "lucide-react";
import React, { useState, useEffect, useRef, useMemo } from "react";

import { useMediaQuery } from "../../../hooks/useMediaQuery";
import { useSettings } from "../../../hooks/useSettings";
import { SettingsModal } from "../../menus/SettingsModal";
import { HexWardNotification, PaydayNotification } from "../PaydayNotification";
import { ConfirmModal } from "../primitives/ConfirmModal";
import PrincetonTDLogo from "../primitives/PrincetonTDLogo";
import { GOLD, SELECTED } from "../system/theme";
import { HudTooltip } from "../tooltips/HudTooltip";
import { GameTimer } from "./GameTimer";
import { HudSurface } from "./HudSurface";
import { PRESET_SPEEDS, getLivesTheme } from "./livesTheme";
import { useAutoPerformanceMode } from "./useAutoPerformanceMode";

// =============================================================================
// TOP HUD COMPONENT
// =============================================================================

interface TopHUDProps {
  pawPoints: number;
  lives: number;
  maxLives: number;
  currentWave: number;
  totalWaves: number;
  isSandbox?: boolean;

  gameSpeed: number;
  setGameSpeed: (speed: number | ((prev: number) => number)) => void;
  retryLevel: () => void;
  quitLevel: () => void;
  goldSpellActive?: boolean;
  paydayEndTime?: number | null;
  paydayPawPointsEarned?: number;
  hexWardEndTime?: number | null;
  hexWardTargetCount?: number;
  hexWardRaiseCap?: number;
  hexWardRaisesRemaining?: number;
  hexWardDamageAmpPct?: number;
  hexWardBlocksHealing?: boolean;
  eatingClubIncomeEvents?: { id: string; amount: number }[];
  onEatingClubEventComplete?: (id: string) => void;
  bountyIncomeEvents?: {
    id: string;
    amount: number;
    isGoldBoosted: boolean;
  }[];
  onBountyEventComplete?: (id: string) => void;
  leakedBountyEvents?: { id: string; amount: number }[];
  onLeakedBountyEventComplete?: (id: string) => void;
  inspectorActive?: boolean;
  setInspectorActive?: (active: boolean) => void;
  setSelectedInspectEnemy?: (enemy: null) => void;
  cameraModeActive?: boolean;
  onTogglePhotoMode?: () => void;
  pauseLocked?: boolean;
  onToggleDevMenu?: () => void;
  devMenuOpen?: boolean;
  levelStartTime?: number;
  totalPausedTimeRef?: React.RefObject<number>;
}

export const TopHUD: React.FC<TopHUDProps> = ({
  pawPoints,
  lives,
  maxLives,
  currentWave,
  totalWaves,
  isSandbox = false,

  gameSpeed,
  setGameSpeed,
  retryLevel,
  quitLevel,
  goldSpellActive = false,
  paydayEndTime = null,
  paydayPawPointsEarned = 0,
  hexWardEndTime = null,
  hexWardTargetCount = 0,
  hexWardRaiseCap = 0,
  hexWardRaisesRemaining = 0,
  hexWardDamageAmpPct = 0,
  hexWardBlocksHealing = false,
  eatingClubIncomeEvents = [],
  onEatingClubEventComplete,
  bountyIncomeEvents = [],
  onBountyEventComplete,
  leakedBountyEvents = [],
  onLeakedBountyEventComplete,
  inspectorActive = false,
  setInspectorActive,
  setSelectedInspectEnemy,
  cameraModeActive = false,
  onTogglePhotoMode,
  pauseLocked = false,
  onToggleDevMenu,
  devMenuOpen = false,
  levelStartTime = 0,
  totalPausedTimeRef,
}) => {
  const [showSettings, setShowSettings] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState<"restart" | "quit" | null>(
    null
  );
  const {
    settings: gameSettings,
    updateCategory,
    applyPreset,
    resetToDefaults,
    resetCategory,
  } = useSettings();
  const { performanceMode, currentFps, togglePerformanceMode } =
    useAutoPerformanceMode();

  const prevPawPoints = useRef(pawPoints);
  const prevLives = useRef(lives);

  const [ppPulse, setPpPulse] = useState(false);
  const [livesShake, setLivesShake] = useState(false);
  const [livesFlash, setLivesFlash] = useState(false);
  const livesShakeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const livesFlashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [activeEatingClubFloaters, setActiveEatingClubFloaters] = useState<
    { id: string; amount: number; startTime: number }[]
  >([]);
  const [eatingClubFlash, setEatingClubFlash] = useState(false);
  const processedEatingClubEventsRef = useRef<Set<string>>(new Set());

  const [activeBountyFloaters, setActiveBountyFloaters] = useState<
    {
      id: string;
      amount: number;
      isGoldBoosted: boolean;
      startTime: number;
    }[]
  >([]);
  const processedBountyEventsRef = useRef<Set<string>>(new Set());

  const [activeLeakedFloaters, setActiveLeakedFloaters] = useState<
    { id: string; amount: number; startTime: number }[]
  >([]);
  const processedLeakedEventsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const currentIds = new Set(eatingClubIncomeEvents.map((e) => e.id));
    [...processedEatingClubEventsRef.current].forEach((id) => {
      if (!currentIds.has(id)) {
        processedEatingClubEventsRef.current.delete(id);
      }
    });

    const newEvents = eatingClubIncomeEvents.filter(
      (e) => !processedEatingClubEventsRef.current.has(e.id)
    );

    if (newEvents.length > 0) {
      setEatingClubFlash(true);
      setTimeout(() => setEatingClubFlash(false), 400);

      const now = Date.now();
      const newFloaters = newEvents.map((event, idx) => {
        processedEatingClubEventsRef.current.add(event.id);
        return {
          amount: event.amount,
          id: event.id,
          startTime: now + idx * 80,
        };
      });
      setActiveEatingClubFloaters((prev) => [...prev, ...newFloaters]);
    }
  }, [eatingClubIncomeEvents]);

  useEffect(() => {
    if (activeEatingClubFloaters.length === 0) {
      return;
    }
    const timers = activeEatingClubFloaters.map((floater) => {
      const elapsed = Date.now() - floater.startTime;
      const remaining = Math.max(0, 1200 - elapsed);
      return setTimeout(() => {
        setActiveEatingClubFloaters((prev) =>
          prev.filter((f) => f.id !== floater.id)
        );
        onEatingClubEventComplete?.(floater.id);
      }, remaining);
    });
    return () => timers.forEach((t) => clearTimeout(t));
  }, [activeEatingClubFloaters, onEatingClubEventComplete]);

  useEffect(() => {
    const currentIds = new Set(bountyIncomeEvents.map((e) => e.id));
    [...processedBountyEventsRef.current].forEach((id) => {
      if (!currentIds.has(id)) {
        processedBountyEventsRef.current.delete(id);
      }
    });

    const newEvents = bountyIncomeEvents.filter(
      (e) => !processedBountyEventsRef.current.has(e.id)
    );

    if (newEvents.length > 0) {
      setPpPulse(true);
      setTimeout(() => setPpPulse(false), 300);

      const now = Date.now();
      const newFloaters = newEvents.map((event, idx) => {
        processedBountyEventsRef.current.add(event.id);
        return {
          amount: event.amount,
          id: event.id,
          isGoldBoosted: event.isGoldBoosted,
          startTime: now + idx * 50,
        };
      });
      setActiveBountyFloaters((prev) => [...prev, ...newFloaters]);
    }
  }, [bountyIncomeEvents]);

  useEffect(() => {
    if (activeBountyFloaters.length === 0) {
      return;
    }
    const timers = activeBountyFloaters.map((floater) => {
      const elapsed = Date.now() - floater.startTime;
      const remaining = Math.max(0, 1000 - elapsed);
      return setTimeout(() => {
        setActiveBountyFloaters((prev) =>
          prev.filter((f) => f.id !== floater.id)
        );
        onBountyEventComplete?.(floater.id);
      }, remaining);
    });
    return () => timers.forEach((t) => clearTimeout(t));
  }, [activeBountyFloaters, onBountyEventComplete]);

  useEffect(() => {
    const currentIds = new Set(leakedBountyEvents.map((e) => e.id));
    [...processedLeakedEventsRef.current].forEach((id) => {
      if (!currentIds.has(id)) {
        processedLeakedEventsRef.current.delete(id);
      }
    });

    const newEvents = leakedBountyEvents.filter(
      (e) => !processedLeakedEventsRef.current.has(e.id)
    );

    if (newEvents.length > 0) {
      setPpPulse(true);
      setTimeout(() => setPpPulse(false), 300);

      const now = Date.now();
      const newFloaters = newEvents.map((event, idx) => {
        processedLeakedEventsRef.current.add(event.id);
        return {
          amount: event.amount,
          id: event.id,
          startTime: now + idx * 50,
        };
      });
      setActiveLeakedFloaters((prev) => [...prev, ...newFloaters]);
    }
  }, [leakedBountyEvents]);

  useEffect(() => {
    if (activeLeakedFloaters.length === 0) {
      return;
    }
    const timers = activeLeakedFloaters.map((floater) => {
      const elapsed = Date.now() - floater.startTime;
      const remaining = Math.max(0, 1200 - elapsed);
      return setTimeout(() => {
        setActiveLeakedFloaters((prev) =>
          prev.filter((f) => f.id !== floater.id)
        );
        onLeakedBountyEventComplete?.(floater.id);
      }, remaining);
    });
    return () => timers.forEach((t) => clearTimeout(t));
  }, [activeLeakedFloaters, onLeakedBountyEventComplete]);

  useEffect(() => {
    prevPawPoints.current = pawPoints;
  }, [pawPoints]);

  useEffect(() => {
    if (lives < prevLives.current) {
      setLivesShake(true);
      setLivesFlash(true);
      if (livesShakeTimerRef.current !== null) {
        clearTimeout(livesShakeTimerRef.current);
      }
      if (livesFlashTimerRef.current !== null) {
        clearTimeout(livesFlashTimerRef.current);
      }
      livesShakeTimerRef.current = setTimeout(() => setLivesShake(false), 500);
      livesFlashTimerRef.current = setTimeout(() => setLivesFlash(false), 300);
    }
    prevLives.current = lives;
  }, [lives]);

  useEffect(
    () => () => {
      if (livesShakeTimerRef.current !== null) {
        clearTimeout(livesShakeTimerRef.current);
      }
      if (livesFlashTimerRef.current !== null) {
        clearTimeout(livesFlashTimerRef.current);
      }
    },
    []
  );

  const livesPercent = maxLives > 0 ? (lives / maxLives) * 100 : 100;
  const livesTheme = useMemo(
    () => getLivesTheme(livesPercent, livesFlash),
    [livesPercent, livesFlash]
  );

  const waveProgress = isSandbox
    ? 0
    : totalWaves > 0
      ? (currentWave / totalWaves) * 100
      : 0;

  const fallbackPausedRef = useRef(0);
  const isDesktop = useMediaQuery("(min-width: 845px)");

  const exitInspectorOnSpeed = () => {
    if (inspectorActive && setInspectorActive) {
      setInspectorActive(false);
      if (setSelectedInspectEnemy) {
        setSelectedInspectEnemy(null);
      }
    }
  };

  const ICON_BADGE_BASE =
    "absolute left-0 top-1/2 z-20 flex h-7 w-7 -translate-x-1/3 -translate-y-1/2 items-center justify-center rounded-full sm:h-8 sm:w-8";
  const ICON_BADGE_SHADOW =
    "0 2px 8px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.06)";

  const leftStatsContent = (
    <div className="flex items-center gap-4 min-w-0 shrink-0">
      {/* Paw Points */}
      <div
        className={`relative shrink-0 transition-transform duration-200 ${ppPulse ? "scale-110" : "scale-100"}`}
      >
        <div
          className="relative flex h-9 items-center gap-1.5 rounded-lg pl-6 pr-3 sm:h-10 sm:pl-7 sm:pr-4"
          style={{
            background: goldSpellActive
              ? "linear-gradient(135deg, rgba(90,65,10,0.95), rgba(60,40,5,0.95))"
              : eatingClubFlash
                ? "linear-gradient(135deg, rgba(6,35,18,0.95), rgba(3,25,12,0.95))"
                : "linear-gradient(135deg, rgba(28,20,10,0.95), rgba(16,11,6,0.95))",
            border: goldSpellActive
              ? "1.5px solid rgba(250,204,21,0.5)"
              : eatingClubFlash
                ? "1.5px solid rgba(52,211,153,0.5)"
                : `1.5px solid ${GOLD.border25}`,
            boxShadow: goldSpellActive
              ? "inset 0 2px 6px rgba(0,0,0,0.5), inset 0 0 15px rgba(250,204,21,0.1)"
              : eatingClubFlash
                ? "inset 0 2px 6px rgba(0,0,0,0.5), inset 0 0 15px rgba(52,211,153,0.1)"
                : "inset 0 2px 6px rgba(0,0,0,0.5), inset 0 0 8px rgba(0,0,0,0.2)",
          }}
        >
          <div
            className="absolute inset-[2px] rounded-[6px] pointer-events-none"
            style={{
              border: goldSpellActive
                ? "1px solid rgba(250,204,21,0.15)"
                : eatingClubFlash
                  ? "1px solid rgba(52,211,153,0.15)"
                  : `1px solid ${GOLD.innerBorder08}`,
            }}
          />
          {activeBountyFloaters.map((floater, index) => (
            <div
              key={floater.id}
              className="absolute left-1/2 whitespace-nowrap font-bold text-xs sm:text-sm pointer-events-none"
              style={{
                animation: "bountyFloat 1s ease-out forwards",
                animationDelay: `${index * 30}ms`,
                bottom: -8,
                zIndex: 100 - index,
              }}
            >
              <span
                className={
                  floater.isGoldBoosted
                    ? "text-yellow-300 drop-shadow-[0_0_8px_rgba(250,204,21,0.9)]"
                    : "text-amber-300 drop-shadow-[0_0_6px_rgba(217,119,6,0.7)]"
                }
              >
                +{floater.amount}
              </span>
              {floater.isGoldBoosted && (
                <Sparkles
                  size={10}
                  className="ml-0.5 inline-block text-yellow-300"
                />
              )}
            </div>
          ))}
          {activeEatingClubFloaters.map((floater, index) => (
            <div
              key={floater.id}
              className="absolute left-1/2 whitespace-nowrap font-bold text-xs sm:text-sm pointer-events-none"
              style={{
                animation: "eatingClubFloat 1.2s ease-out forwards",
                animationDelay: `${index * 50}ms`,
                bottom: -8,
                zIndex: 90 - index,
              }}
            >
              <span className="text-emerald-300 drop-shadow-[0_0_8px_rgba(52,211,153,0.9)]">
                +{floater.amount}
              </span>
              <Landmark
                size={10}
                className="ml-0.5 inline-block text-emerald-400"
              />
            </div>
          ))}
          {activeLeakedFloaters.map((floater, index) => (
            <div
              key={floater.id}
              className="absolute left-1/2 whitespace-nowrap font-bold text-xs sm:text-sm pointer-events-none"
              style={{
                animation: "leakedFloat 1.2s ease-out forwards",
                animationDelay: `${index * 40}ms`,
                bottom: -8,
                zIndex: 80 - index,
              }}
            >
              <span className="text-red-400 drop-shadow-[0_0_8px_rgba(239,68,68,0.9)]">
                +{floater.amount}
              </span>
              <Skull size={10} className="ml-0.5 inline-block text-red-400" />
            </div>
          ))}
          <span
            className={`relative z-10 text-sm font-black tabular-nums transition-colors duration-200 sm:text-base ${
              goldSpellActive
                ? "text-yellow-200"
                : eatingClubFlash
                  ? "text-emerald-200"
                  : "text-amber-200"
            }`}
          >
            {Math.round(pawPoints)}
          </span>
          {goldSpellActive && (
            <div className="absolute inset-0 rounded-lg bg-yellow-400/15 pointer-events-none animate-pulse" />
          )}
          {eatingClubFlash && (
            <div
              className="absolute inset-0 rounded-lg bg-emerald-400/25 pointer-events-none"
              style={{ animation: "eatingClubGlow 0.4s ease-out forwards" }}
            />
          )}
        </div>
        <div
          className={ICON_BADGE_BASE}
          style={{
            background: goldSpellActive
              ? "linear-gradient(135deg, rgba(120,90,20,0.98), rgba(80,58,10,0.98))"
              : eatingClubFlash
                ? "linear-gradient(135deg, rgba(10,60,35,0.98), rgba(5,40,22,0.98))"
                : "linear-gradient(135deg, rgba(48,35,16,0.98), rgba(30,22,10,0.98))",
            border: goldSpellActive
              ? "2px solid rgba(250,204,21,0.6)"
              : eatingClubFlash
                ? "2px solid rgba(52,211,153,0.6)"
                : "2px solid rgba(180,140,60,0.5)",
            boxShadow: ICON_BADGE_SHADOW,
          }}
        >
          <PawPrint
            size={14}
            className={`transition-colors duration-200 ${
              goldSpellActive
                ? "text-yellow-300"
                : eatingClubFlash
                  ? "text-emerald-300"
                  : "text-amber-400"
            }`}
          />
        </div>
      </div>

      {/* Lives */}
      <div
        className="relative shrink-0"
        style={{ animation: livesShake ? "shake 0.5s ease-in-out" : "none" }}
      >
        <div
          className="relative flex h-9 items-center gap-1 overflow-hidden rounded-lg pl-6 pr-3 sm:h-10 sm:pl-7 sm:pr-4"
          style={{
            background: livesTheme.bg,
            border: livesTheme.border,
            boxShadow: livesTheme.shadow,
          }}
        >
          <div
            className="absolute inset-0 pointer-events-none transition-all duration-500 ease-out"
            style={{
              background: `linear-gradient(90deg, ${livesTheme.barColor}25, ${livesTheme.barColor}15)`,
              clipPath: `inset(0 ${100 - livesPercent}% 0 0)`,
            }}
          />
          <div
            className="absolute inset-[2px] rounded-[6px] pointer-events-none"
            style={{ border: livesTheme.innerBorder }}
          />
          <div className="relative z-10 flex items-center gap-1">
            <span
              className={`text-sm font-black leading-none tabular-nums transition-colors sm:text-base ${livesTheme.textClass}`}
            >
              {lives}
            </span>
            <span
              className={`text-[9px] font-medium sm:text-[10px] ${livesTheme.subText}`}
            >
              /{maxLives}
            </span>
          </div>
          {livesFlash && (
            <div className="absolute inset-0 bg-red-500/30 pointer-events-none" />
          )}
        </div>
        <div
          className={ICON_BADGE_BASE}
          style={{
            background:
              "linear-gradient(135deg, rgba(55,16,16,0.98), rgba(35,10,10,0.98))",
            border: `2px solid ${livesTheme.iconFill}88`,
            boxShadow: ICON_BADGE_SHADOW,
          }}
        >
          <Heart
            size={14}
            className={livesTheme.iconClass}
            fill={livesTheme.iconFill}
            style={{
              animation:
                livesPercent <= 60
                  ? `heartbeat ${
                      livesPercent <= 15
                        ? "0.6s"
                        : livesPercent <= 30
                          ? "0.9s"
                          : "1.4s"
                    } ease-in-out infinite`
                  : "none",
            }}
          />
        </div>
      </div>

      {/* Wave */}
      <div className="relative shrink-0">
        <div
          className="relative flex h-9 items-center gap-1 overflow-hidden rounded-lg pl-6 pr-3 sm:h-10 sm:pl-7 sm:pr-4"
          style={{
            background:
              "linear-gradient(135deg, rgba(28,20,10,0.95), rgba(16,11,6,0.95))",
            border: `1.5px solid ${GOLD.border25}`,
            boxShadow:
              "inset 0 2px 6px rgba(0,0,0,0.5), inset 0 0 8px rgba(0,0,0,0.2)",
          }}
        >
          <div
            className="absolute inset-0 pointer-events-none transition-all duration-700 ease-out"
            style={{
              background:
                "linear-gradient(90deg, rgba(251,191,36,0.2), rgba(245,158,11,0.12))",
              clipPath: `inset(0 ${100 - waveProgress}% 0 0)`,
            }}
          />
          <div
            className="absolute inset-[2px] rounded-[6px] pointer-events-none"
            style={{ border: `1px solid ${GOLD.innerBorder08}` }}
          />
          <div className="relative z-10 flex items-center gap-1">
            <span className="text-sm font-black leading-none tabular-nums text-amber-200 sm:text-base">
              {isSandbox
                ? currentWave + 1
                : Math.min(currentWave + 1, totalWaves)}
            </span>
            {!isSandbox && (
              <span className="text-[9px] font-medium text-amber-500/50 sm:text-[10px]">
                / {totalWaves}
              </span>
            )}
            {isSandbox && (
              <span className="text-[9px] font-medium text-amber-500/50 sm:text-[10px]">
                &#x221E;
              </span>
            )}
          </div>
        </div>
        <div
          className={ICON_BADGE_BASE}
          style={{
            background:
              "linear-gradient(135deg, rgba(48,35,16,0.98), rgba(30,22,10,0.98))",
            border: "2px solid rgba(180,140,60,0.5)",
            boxShadow: ICON_BADGE_SHADOW,
          }}
        >
          <Skull size={13} className="text-amber-400" />
        </div>
      </div>
    </div>
  );

  const isPresetSpeed = PRESET_SPEEDS.includes(gameSpeed);

  const speedControlsContent = (
    <div className="relative">
      <div
        className="relative flex items-center rounded-lg sm:h-10 h-9"
        style={{
          background:
            "linear-gradient(135deg, rgba(18,22,10,0.95), rgba(12,14,6,0.95))",
          border: "1.5px solid rgba(90,110,40,0.3)",
          boxShadow:
            "inset 0 2px 6px rgba(0,0,0,0.5), inset 0 0 8px rgba(0,0,0,0.2)",
        }}
      >
        <div
          className="absolute inset-[2px] rounded-[6px] pointer-events-none"
          style={{ border: "1px solid rgba(90,110,40,0.08)" }}
        />

        <HudTooltip
          label={pauseLocked ? "Speed locked" : "Decrease speed (−0.5)"}
        >
          <button
            type="button"
            onClick={() => {
              if (pauseLocked) {
                return;
              }
              setGameSpeed((prev) => Math.max(prev - 0.5, 0));
              exitInspectorOnSpeed();
            }}
            disabled={pauseLocked}
            className={`relative z-10 flex h-full w-9 items-center justify-center rounded-l-lg transition-all sm:w-10 ${
              pauseLocked
                ? "cursor-not-allowed opacity-40"
                : "hover:bg-green-800/40 active:bg-green-700/50 active:scale-95"
            }`}
            style={{
              background:
                "linear-gradient(180deg, rgba(35,50,18,0.35), rgba(22,32,10,0.25))",
              borderRight: "1px solid rgba(90,110,40,0.2)",
            }}
          >
            <Rewind size={14} className="text-green-400/80 sm:scale-110" />
          </button>
        </HudTooltip>

        <div className="relative z-10 flex items-center gap-0.5 px-1 sm:px-1.5 py-1">
          {PRESET_SPEEDS.map((speed) => {
            const isActive = gameSpeed === speed;
            return (
              <HudTooltip
                key={speed}
                label={pauseLocked ? "Speed locked" : `${speed}× speed`}
              >
                <button
                  type="button"
                  onClick={() => {
                    if (pauseLocked) {
                      return;
                    }
                    setGameSpeed(speed);
                    exitInspectorOnSpeed();
                  }}
                  disabled={pauseLocked}
                  className={`relative z-10 w-[38px] rounded-md py-1.5 text-center text-[11px] font-black tabular-nums transition-all sm:w-[42px] sm:text-xs ${
                    pauseLocked
                      ? "cursor-not-allowed opacity-40"
                      : "hover:brightness-125 active:scale-95"
                  }`}
                  style={{
                    background: isActive
                      ? "linear-gradient(135deg, rgba(80,110,30,0.8), rgba(55,75,20,0.6))"
                      : "rgba(20,26,12,0.4)",
                    border: isActive
                      ? "1px solid rgba(130,180,50,0.55)"
                      : "1px solid rgba(60,80,30,0.2)",
                    boxShadow: isActive
                      ? "0 0 8px rgba(130,180,50,0.2), inset 0 0 6px rgba(130,180,50,0.1)"
                      : "none",
                    color: isActive ? "#bef264" : "rgba(163,230,53,0.45)",
                  }}
                >
                  {speed}x
                </button>
              </HudTooltip>
            );
          })}
        </div>

        <HudTooltip
          label={pauseLocked ? "Speed locked" : "Increase speed (+0.5)"}
        >
          <button
            type="button"
            onClick={() => {
              if (pauseLocked) {
                return;
              }
              setGameSpeed((prev) => Math.min(prev + 0.5, 5));
              exitInspectorOnSpeed();
            }}
            disabled={pauseLocked}
            className={`relative z-10 flex h-full w-9 items-center justify-center rounded-r-lg transition-all sm:w-10 ${
              pauseLocked
                ? "cursor-not-allowed opacity-40"
                : "hover:bg-green-800/40 active:bg-green-700/50 active:scale-95"
            }`}
            style={{
              background:
                "linear-gradient(180deg, rgba(35,50,18,0.35), rgba(22,32,10,0.25))",
              borderLeft: "1px solid rgba(90,110,40,0.2)",
            }}
          >
            <FastForward size={14} className="text-green-400/80 sm:scale-110" />
          </button>
        </HudTooltip>
      </div>

      {!isPresetSpeed && gameSpeed > 0 && (
        <div className="pointer-events-none absolute -right-1 -top-2 z-30">
          <span
            className="inline-block rounded-full px-1.5 py-px text-[8px] font-extrabold tabular-nums leading-tight"
            style={{
              background:
                "linear-gradient(135deg, rgba(55,80,20,0.97), rgba(35,55,12,0.97))",
              border: "1.5px solid rgba(160,220,60,0.55)",
              boxShadow:
                "0 1px 6px rgba(0,0,0,0.5), 0 0 6px rgba(130,180,50,0.25)",
              color: "#d9f99d",
            }}
          >
            {gameSpeed}x
          </span>
        </div>
      )}
    </div>
  );

  const CIRCLE_BTN =
    "relative z-10 flex h-7 w-7 items-center justify-center rounded-full transition-all hover:brightness-130 active:scale-95";
  const CIRCLE_BTN_SHADOW =
    "0 1px 4px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.05)";

  const utilityControlsContent = (
    <div
      className="relative hidden h-9 items-center gap-1.5 rounded-lg px-2 sm:flex sm:h-10"
      style={{
        background:
          "linear-gradient(135deg, rgba(28,20,10,0.95), rgba(16,11,6,0.95))",
        border: `1.5px solid ${GOLD.border25}`,
        boxShadow:
          "inset 0 2px 6px rgba(0,0,0,0.5), inset 0 0 8px rgba(0,0,0,0.2)",
      }}
    >
      <div
        className="absolute inset-[2px] rounded-[6px] pointer-events-none"
        style={{ border: `1px solid ${GOLD.innerBorder08}` }}
      />
      <HudTooltip
        label={`Performance mode: ${performanceMode ? "ON" : "OFF"} · ${currentFps} FPS`}
      >
        <button
          type="button"
          onClick={togglePerformanceMode}
          className={`${CIRCLE_BTN} ${currentFps < 45 && !performanceMode ? "animate-pulse" : ""}`}
          style={{
            background: performanceMode
              ? "linear-gradient(180deg, rgba(30,140,140,0.6), rgba(15,90,90,0.4))"
              : currentFps < 45
                ? "linear-gradient(180deg, rgba(140,35,35,0.6), rgba(90,18,18,0.4))"
                : "linear-gradient(180deg, rgba(65,35,90,0.6), rgba(42,22,60,0.4))",
            border: performanceMode
              ? "1.5px solid rgba(34,211,238,0.45)"
              : currentFps < 45
                ? "1.5px solid rgba(248,113,113,0.45)"
                : "1.5px solid rgba(140,80,180,0.35)",
            boxShadow: CIRCLE_BTN_SHADOW,
          }}
        >
          <Activity
            size={14}
            className={
              performanceMode
                ? "text-cyan-300"
                : currentFps < 45
                  ? "text-red-300"
                  : "text-purple-300"
            }
          />
          {gameSettings.ui.showFpsCounter && (
            <span
              className={`absolute -bottom-1 -right-1 rounded-full px-1 text-[7px] font-bold leading-tight ${
                currentFps >= 55
                  ? "bg-green-700/90 text-green-100"
                  : currentFps >= 45
                    ? "bg-yellow-700/90 text-yellow-100"
                    : "bg-red-700/90 text-red-100"
              }`}
            >
              {currentFps}
            </span>
          )}
        </button>
      </HudTooltip>
      <HudTooltip label="Game settings">
        <button
          type="button"
          onClick={() => setShowSettings(true)}
          className={CIRCLE_BTN}
          style={{
            background:
              "linear-gradient(180deg, rgba(150,75,12,0.6), rgba(100,48,6,0.4))",
            border: "1.5px solid rgba(217,119,6,0.45)",
            boxShadow: CIRCLE_BTN_SHADOW,
          }}
        >
          <Settings size={14} className="text-orange-300" />
        </button>
      </HudTooltip>
      {onTogglePhotoMode && (
        <HudTooltip
          label={cameraModeActive ? "Exit photo mode (F2)" : "Photo mode (F2)"}
        >
          <button
            type="button"
            onClick={onTogglePhotoMode}
            className={CIRCLE_BTN}
            style={{
              background: cameraModeActive
                ? "linear-gradient(180deg, rgba(110,90,200,0.65), rgba(75,55,150,0.45))"
                : "linear-gradient(180deg, rgba(60,60,110,0.55), rgba(38,38,75,0.4))",
              border: cameraModeActive
                ? "1.5px solid rgba(160,140,255,0.5)"
                : "1.5px solid rgba(120,120,200,0.35)",
              boxShadow: cameraModeActive
                ? `${CIRCLE_BTN_SHADOW}, 0 0 10px rgba(140,120,255,0.25)`
                : CIRCLE_BTN_SHADOW,
            }}
          >
            <Camera
              size={14}
              className={
                cameraModeActive ? "text-indigo-200" : "text-indigo-300"
              }
            />
          </button>
        </HudTooltip>
      )}
      {onToggleDevMenu && (
        <HudTooltip label={devMenuOpen ? "Close event log" : "Event log"}>
          <button
            type="button"
            onClick={onToggleDevMenu}
            className={CIRCLE_BTN}
            style={{
              background: devMenuOpen
                ? "linear-gradient(180deg, rgba(35,80,135,0.65), rgba(22,55,100,0.45))"
                : "linear-gradient(180deg, rgba(32,55,90,0.55), rgba(22,38,65,0.4))",
              border: devMenuOpen
                ? "1.5px solid rgba(96,165,250,0.5)"
                : "1.5px solid rgba(80,120,200,0.35)",
              boxShadow: devMenuOpen
                ? `${CIRCLE_BTN_SHADOW}, 0 0 10px rgba(96,165,250,0.2)`
                : CIRCLE_BTN_SHADOW,
            }}
          >
            <TerminalSquare
              size={14}
              className={devMenuOpen ? "text-blue-200" : "text-blue-300"}
            />
          </button>
        </HudTooltip>
      )}
    </div>
  );

  const gameControlsContent = (
    <div
      className="relative flex h-9 items-center gap-1.5 rounded-lg px-2 sm:h-10"
      style={{
        background:
          "linear-gradient(135deg, rgba(28,20,10,0.95), rgba(16,11,6,0.95))",
        border: `1.5px solid ${GOLD.border25}`,
        boxShadow:
          "inset 0 2px 6px rgba(0,0,0,0.5), inset 0 0 8px rgba(0,0,0,0.2)",
      }}
    >
      <div
        className="absolute inset-[2px] rounded-[6px] pointer-events-none"
        style={{ border: `1px solid ${GOLD.innerBorder08}` }}
      />
      <HudTooltip
        label={
          pauseLocked
            ? "Locked — exit photo/inspect mode first"
            : gameSpeed === 0
              ? "Resume game (Space)"
              : "Pause game (Space)"
        }
      >
        <button
          type="button"
          onClick={() => {
            if (pauseLocked) {
              return;
            }
            if (gameSpeed === 0) {
              setGameSpeed(1);
              exitInspectorOnSpeed();
            } else {
              setGameSpeed(0);
            }
          }}
          disabled={pauseLocked}
          className={`${CIRCLE_BTN} ${pauseLocked ? "cursor-not-allowed opacity-40" : ""}`}
          style={{
            background: `linear-gradient(180deg, ${SELECTED.bgLight}, ${SELECTED.bgDark})`,
            border: `1.5px solid ${GOLD.border35}`,
            boxShadow: `${CIRCLE_BTN_SHADOW}, 0 0 8px rgba(180,140,60,0.1)`,
          }}
        >
          {pauseLocked ? (
            <Lock size={14} className="text-amber-300/60" />
          ) : gameSpeed === 0 ? (
            <Play size={14} className="text-amber-300" />
          ) : (
            <Pause size={14} className="text-amber-300" />
          )}
        </button>
      </HudTooltip>
      <HudTooltip label="Restart level">
        <button
          type="button"
          onClick={() => setConfirmAction("restart")}
          className={CIRCLE_BTN}
          style={{
            background:
              "linear-gradient(180deg, rgba(25,95,48,0.6), rgba(12,60,28,0.4))",
            border: "1.5px solid rgba(60,140,80,0.4)",
            boxShadow: CIRCLE_BTN_SHADOW,
          }}
        >
          <RefreshCcw size={14} className="text-emerald-300" />
        </button>
      </HudTooltip>
      <HudTooltip label="Quit to world map">
        <button
          type="button"
          onClick={() => setConfirmAction("quit")}
          className={CIRCLE_BTN}
          style={{
            background:
              "linear-gradient(180deg, rgba(110,22,22,0.6), rgba(75,12,12,0.4))",
            border: "1.5px solid rgba(200,60,60,0.45)",
            boxShadow: CIRCLE_BTN_SHADOW,
          }}
        >
          <LogOut size={14} className="text-red-300" />
        </button>
      </HudTooltip>
    </div>
  );

  return (
    <>
      <div
        data-tutorial="top-hud"
        className="pointer-events-none relative z-[70]"
      >
        {isDesktop ? (
          <HudSurface contentClassName="relative px-3 py-2.5">
            <div className="grid grid-cols-[minmax(max-content,1fr)_auto_minmax(max-content,1fr)] items-center gap-2.5">
              <div className="flex items-center gap-3 min-w-0 shrink-0 pl-1">
                <div className="hidden lg:flex items-center shrink-0">
                  <PrincetonTDLogo size="h-10 w-10" />
                  <div
                    className="ml-1.5 mr-2 h-7 w-px"
                    style={{
                      background: `linear-gradient(180deg, transparent, ${GOLD.border35}, transparent)`,
                    }}
                  />
                </div>
                {leftStatsContent}
              </div>
              <div className="flex items-center gap-1.5 pointer-events-auto">
                {speedControlsContent}
              </div>
              <div className="flex items-center gap-2 justify-self-end">
                {utilityControlsContent}
                {gameControlsContent}
              </div>
            </div>
          </HudSurface>
        ) : (
          <HudSurface contentClassName="relative px-2 py-1.5">
            <div className="flex items-center justify-between gap-1">
              <div className="flex items-center gap-1 min-w-0 flex-shrink">
                {/* Paw Points — compact */}
                <div
                  className={`relative flex h-8 min-w-[52px] shrink-0 items-center justify-center gap-1 rounded-lg px-2 py-1 transition-all duration-200 ${ppPulse ? "scale-110" : "scale-100"}`}
                  style={{
                    background: goldSpellActive
                      ? "linear-gradient(135deg, rgba(90,65,10,0.95), rgba(60,40,5,0.95))"
                      : eatingClubFlash
                        ? "linear-gradient(135deg, rgba(6,35,18,0.95), rgba(3,25,12,0.95))"
                        : "linear-gradient(135deg, rgba(28,20,10,0.95), rgba(16,11,6,0.95))",
                    border: `1.5px solid ${GOLD.border25}`,
                    boxShadow:
                      "inset 0 2px 6px rgba(0,0,0,0.5), inset 0 0 8px rgba(0,0,0,0.2)",
                  }}
                >
                  {activeBountyFloaters.map((floater, index) => (
                    <div
                      key={floater.id}
                      className="absolute left-1/2 whitespace-nowrap font-bold text-xs pointer-events-none"
                      style={{
                        animation: "bountyFloat 1s ease-out forwards",
                        animationDelay: `${index * 30}ms`,
                        bottom: -8,
                        zIndex: 100 - index,
                      }}
                    >
                      <span
                        className={
                          floater.isGoldBoosted
                            ? "text-yellow-300 drop-shadow-[0_0_8px_rgba(250,204,21,0.9)]"
                            : "text-amber-300 drop-shadow-[0_0_6px_rgba(217,119,6,0.7)]"
                        }
                      >
                        +{floater.amount}
                      </span>
                    </div>
                  ))}
                  {activeEatingClubFloaters.map((floater, index) => (
                    <div
                      key={floater.id}
                      className="absolute left-1/2 whitespace-nowrap font-bold text-xs pointer-events-none"
                      style={{
                        animation: "eatingClubFloat 1.2s ease-out forwards",
                        animationDelay: `${index * 50}ms`,
                        bottom: -8,
                        zIndex: 90 - index,
                      }}
                    >
                      <span className="text-emerald-300 drop-shadow-[0_0_8px_rgba(52,211,153,0.9)]">
                        +{floater.amount}
                      </span>
                    </div>
                  ))}
                  {activeLeakedFloaters.map((floater, index) => (
                    <div
                      key={floater.id}
                      className="absolute left-1/2 whitespace-nowrap font-bold text-xs pointer-events-none"
                      style={{
                        animation: "leakedFloat 1.2s ease-out forwards",
                        animationDelay: `${index * 40}ms`,
                        bottom: -8,
                        zIndex: 80 - index,
                      }}
                    >
                      <span className="text-red-400 drop-shadow-[0_0_8px_rgba(239,68,68,0.9)]">
                        +{floater.amount}
                      </span>
                      <Skull
                        size={9}
                        className="ml-0.5 inline-block text-red-400"
                      />
                    </div>
                  ))}
                  <PawPrint
                    size={12}
                    className={`shrink-0 ${goldSpellActive ? "text-yellow-300" : eatingClubFlash ? "text-emerald-300" : "text-amber-400"}`}
                  />
                  <span
                    className={`text-sm font-black tabular-nums ${goldSpellActive ? "text-yellow-200" : eatingClubFlash ? "text-emerald-200" : "text-amber-200"}`}
                  >
                    {Math.round(pawPoints)}
                  </span>
                </div>
                {/* Lives — compact */}
                <div
                  className="relative flex h-8 min-w-[48px] shrink-0 items-center justify-center gap-1 overflow-hidden rounded-lg px-2 py-1"
                  style={{
                    animation: livesShake ? "shake 0.5s ease-in-out" : "none",
                    background: livesTheme.bg,
                    border: livesTheme.border,
                    boxShadow: livesTheme.shadow,
                  }}
                >
                  <div
                    className="absolute inset-0 pointer-events-none transition-all duration-500 ease-out"
                    style={{
                      background: `linear-gradient(90deg, ${livesTheme.barColor}25, ${livesTheme.barColor}15)`,
                      clipPath: `inset(0 ${100 - livesPercent}% 0 0)`,
                    }}
                  />
                  <Heart
                    size={12}
                    className={`relative z-10 shrink-0 ${livesTheme.iconClass}`}
                    fill={livesTheme.iconFill}
                  />
                  <span
                    className={`relative z-10 text-sm font-black tabular-nums ${livesTheme.textClass}`}
                  >
                    {lives}
                  </span>
                  {livesFlash && (
                    <div className="absolute inset-0 bg-red-500/30 pointer-events-none" />
                  )}
                </div>
                {/* Wave — compact */}
                <div
                  className="relative flex h-8 min-w-[48px] shrink-0 items-center justify-center gap-1 overflow-hidden rounded-lg px-2 py-1"
                  style={{
                    background:
                      "linear-gradient(135deg, rgba(28,20,10,0.95), rgba(16,11,6,0.95))",
                    border: `1.5px solid ${GOLD.border25}`,
                    boxShadow:
                      "inset 0 2px 6px rgba(0,0,0,0.5), inset 0 0 8px rgba(0,0,0,0.2)",
                  }}
                >
                  <div
                    className="absolute inset-0 pointer-events-none transition-all duration-700 ease-out"
                    style={{
                      background:
                        "linear-gradient(90deg, rgba(251,191,36,0.2), rgba(245,158,11,0.12))",
                      clipPath: `inset(0 ${100 - waveProgress}% 0 0)`,
                    }}
                  />
                  <Skull
                    size={11}
                    className="relative z-10 shrink-0 text-amber-400"
                  />
                  <span className="relative z-10 text-sm font-black tabular-nums text-amber-200">
                    {isSandbox
                      ? currentWave + 1
                      : Math.min(currentWave + 1, totalWaves)}
                  </span>
                  {isSandbox && (
                    <span className="relative z-10 text-[8px] font-medium text-amber-500/50">
                      &#x221E;
                    </span>
                  )}
                </div>
              </div>
              <div className="relative flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  aria-label={gameSpeed === 0 ? "Resume game" : "Pause game"}
                  onClick={() => {
                    if (pauseLocked) {
                      return;
                    }
                    if (gameSpeed === 0) {
                      setGameSpeed(1);
                      exitInspectorOnSpeed();
                    } else {
                      setGameSpeed(0);
                    }
                  }}
                  disabled={pauseLocked}
                  className={`flex h-11 w-11 items-center justify-center rounded-xl active:scale-95 ${pauseLocked ? "cursor-not-allowed opacity-40" : ""}`}
                  style={{
                    background: `linear-gradient(135deg, ${SELECTED.bgLight}, ${SELECTED.bgDark})`,
                    border: `1.5px solid ${GOLD.border35}`,
                  }}
                >
                  {pauseLocked ? (
                    <Lock size={18} className="text-amber-300/60" />
                  ) : gameSpeed === 0 ? (
                    <Play size={18} className="text-amber-300" />
                  ) : (
                    <Pause size={18} className="text-amber-300" />
                  )}
                </button>
                <button
                  type="button"
                  aria-label="Increase game speed"
                  onClick={() => {
                    if (pauseLocked) {
                      return;
                    }
                    setGameSpeed((speed) =>
                      speed <= 0 || speed >= 3 ? 1 : Math.floor(speed) + 1
                    );
                    exitInspectorOnSpeed();
                  }}
                  disabled={pauseLocked}
                  className={`flex h-11 min-w-12 flex-col items-center justify-center rounded-xl px-1 active:scale-95 ${pauseLocked ? "cursor-not-allowed opacity-40" : ""}`}
                  style={{
                    background:
                      "linear-gradient(135deg, rgba(32,47,15,0.96), rgba(15,24,7,0.96))",
                    border: "1.5px solid rgba(130,180,50,0.42)",
                  }}
                >
                  <FastForward size={15} className="text-lime-300" />
                  <span className="text-[10px] font-black tabular-nums text-lime-200">
                    {gameSpeed}x
                  </span>
                </button>
                <button
                  type="button"
                  aria-expanded={mobileMenuOpen}
                  aria-label="Open game menu"
                  onClick={() => setMobileMenuOpen((open) => !open)}
                  className="flex h-11 w-11 items-center justify-center rounded-xl text-orange-300 active:scale-95"
                  style={{
                    background:
                      "linear-gradient(135deg, rgba(74,39,9,0.96), rgba(32,17,5,0.96))",
                    border: `1.5px solid ${GOLD.border35}`,
                  }}
                >
                  <Settings size={19} />
                </button>

                {mobileMenuOpen ? (
                  <div
                    className="pointer-events-auto absolute right-0 top-[3.25rem] grid w-44 gap-1.5 rounded-2xl p-2 shadow-2xl backdrop-blur-md"
                    style={{
                      background:
                        "linear-gradient(160deg, rgba(36,25,12,0.98), rgba(14,9,4,0.98))",
                      border: `1.5px solid ${GOLD.border35}`,
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setShowSettings(true);
                        setMobileMenuOpen(false);
                      }}
                      className="flex min-h-11 items-center gap-2 rounded-xl px-3 text-xs font-bold text-orange-200 active:scale-[0.98]"
                      style={{ background: "rgba(120,60,12,0.28)" }}
                    >
                      <Settings size={17} /> Settings
                    </button>
                    {onTogglePhotoMode ? (
                      <button
                        type="button"
                        onClick={() => {
                          onTogglePhotoMode();
                          setMobileMenuOpen(false);
                        }}
                        className="flex min-h-11 items-center gap-2 rounded-xl px-3 text-xs font-bold text-indigo-200 active:scale-[0.98]"
                        style={{ background: "rgba(66,58,132,0.28)" }}
                      >
                        <Camera size={17} /> Photo mode
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmAction("restart");
                        setMobileMenuOpen(false);
                      }}
                      className="flex min-h-11 items-center gap-2 rounded-xl px-3 text-xs font-bold text-emerald-200 active:scale-[0.98]"
                      style={{ background: "rgba(20,100,50,0.25)" }}
                    >
                      <RefreshCcw size={17} /> Restart level
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmAction("quit");
                        setMobileMenuOpen(false);
                      }}
                      className="flex min-h-11 items-center gap-2 rounded-xl px-3 text-xs font-bold text-red-200 active:scale-[0.98]"
                      style={{ background: "rgba(120,25,25,0.28)" }}
                    >
                      <LogOut size={17} /> Quit to map
                    </button>
                  </div>
                ) : null}
              </div>
            </div>
          </HudSurface>
        )}

        <GameTimer
          levelStartTime={levelStartTime}
          totalPausedTimeRef={totalPausedTimeRef ?? fallbackPausedRef}
          gameSpeed={gameSpeed}
        />

        <div className="absolute left-0 right-0 top-full z-[70] pt-3">
          <PaydayNotification
            active={goldSpellActive}
            endTime={paydayEndTime}
            pawPointsEarned={paydayPawPointsEarned}
          />
          <HexWardNotification
            endTime={hexWardEndTime}
            targetCount={hexWardTargetCount}
            raiseCap={hexWardRaiseCap}
            raisesRemaining={hexWardRaisesRemaining}
            damageAmpPct={hexWardDamageAmpPct}
            blocksHealing={hexWardBlocksHealing}
          />
        </div>

        <style jsx>{`
          @keyframes floatUp {
            0% {
              opacity: 1;
              transform: translateX(-50%) translateY(0);
            }
            100% {
              opacity: 0;
              transform: translateX(-50%) translateY(-20px);
            }
          }
          @keyframes bountyFloat {
            0% {
              opacity: 0;
              transform: translateX(-50%) translateY(0) scale(0.5);
            }
            15% {
              opacity: 1;
              transform: translateX(-50%) translateY(-18px) scale(1.15);
            }
            30% {
              transform: translateX(-50%) translateY(-24px) scale(1);
            }
            100% {
              opacity: 0;
              transform: translateX(-50%) translateY(-45px) scale(0.85);
            }
          }
          @keyframes eatingClubFloat {
            0% {
              opacity: 0;
              transform: translateX(-50%) translateY(0) scale(0.6);
            }
            12% {
              opacity: 1;
              transform: translateX(-50%) translateY(-20px) scale(1.2);
            }
            25% {
              transform: translateX(-50%) translateY(-28px) scale(1);
            }
            100% {
              opacity: 0;
              transform: translateX(-50%) translateY(-55px) scale(0.9);
            }
          }
          @keyframes leakedFloat {
            0% {
              opacity: 0;
              transform: translateX(-50%) translateY(0) scale(0.5);
            }
            12% {
              opacity: 1;
              transform: translateX(-50%) translateY(-16px) scale(1.2);
            }
            25% {
              transform: translateX(-50%) translateY(-22px) scale(1);
            }
            100% {
              opacity: 0;
              transform: translateX(-50%) translateY(-50px) scale(0.85);
            }
          }
          @keyframes eatingClubGlow {
            0% {
              opacity: 0.8;
              transform: scale(1);
            }
            50% {
              opacity: 0.5;
              transform: scale(1.05);
            }
            100% {
              opacity: 0;
              transform: scale(1);
            }
          }
          @keyframes shake {
            0%,
            100% {
              transform: translateX(0);
            }
            10%,
            30%,
            50%,
            70%,
            90% {
              transform: translateX(-3px);
            }
            20%,
            40%,
            60%,
            80% {
              transform: translateX(3px);
            }
          }
          @keyframes heartbeat {
            0%,
            100% {
              transform: scale(1);
            }
            12% {
              transform: scale(1.25);
            }
            24% {
              transform: scale(1);
            }
            36% {
              transform: scale(1.15);
            }
            48% {
              transform: scale(1);
            }
          }
        `}</style>
      </div>

      {showSettings && (
        <SettingsModal
          onClose={() => setShowSettings(false)}
          settings={gameSettings}
          updateCategory={updateCategory}
          applyPreset={applyPreset}
          resetToDefaults={resetToDefaults}
          resetCategory={resetCategory}
        />
      )}

      <ConfirmModal
        isOpen={confirmAction === "restart"}
        onClose={() => setConfirmAction(null)}
        onConfirm={retryLevel}
        title="Restart Level?"
        description="All progress on this level will be lost. Are you sure you want to restart?"
        confirmLabel="Restart"
        cancelLabel="Cancel"
        variant="warning"
        titleIcon={RotateCcw}
        confirmIcon={RefreshCcw}
        cancelIcon={Shield}
      />

      <ConfirmModal
        isOpen={confirmAction === "quit"}
        onClose={() => setConfirmAction(null)}
        onConfirm={quitLevel}
        title="Quit to World Map?"
        description="You will lose all progress on this level and return to the world map."
        confirmLabel="Quit"
        cancelLabel="Continue"
        variant="danger"
        titleIcon={LogOut}
        confirmIcon={LogOut}
        cancelIcon={Play}
      />
    </>
  );
};
