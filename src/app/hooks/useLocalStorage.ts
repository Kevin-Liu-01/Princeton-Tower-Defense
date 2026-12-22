"use client";
import { useState, useEffect, useCallback, useRef } from "react";

import {
  DEFAULT_SPELL_UPGRADES,
  normalizeSpellUpgradeLevels,
} from "../constants";
import type { SpellUpgradeLevels } from "../types";

function isGameProgressLike(value: unknown): value is GameProgress {
  if (!value || typeof value !== "object") {
    return false;
  }

  const candidate = value as Partial<GameProgress>;
  return (
    Array.isArray(candidate.unlockedMaps) &&
    typeof candidate.levelStars === "object" &&
    candidate.levelStars !== null &&
    typeof candidate.levelStats === "object" &&
    candidate.levelStats !== null
  );
}

function readAndMergeLocalStorage<T>(key: string, initialValue: T): T {
  try {
    const item = window.localStorage.getItem(key);
    if (!item) {
      return initialValue;
    }

    const parsed = JSON.parse(item);

    if (
      key === "princeton-td-progress" &&
      isGameProgressLike(initialValue) &&
      isGameProgressLike(parsed)
    ) {
      return mergeGameProgress(initialValue, parsed) as T;
    }

    return parsed;
  } catch (error) {
    console.warn(`Error reading localStorage key "${key}":`, error);
    return initialValue;
  }
}

function mergeGameProgress(
  defaults: GameProgress,
  loaded: GameProgress
): GameProgress {
  const loadedStars =
    loaded &&
    typeof loaded.levelStars === "object" &&
    loaded.levelStars !== null
      ? loaded.levelStars
      : {};

  const mergedLevelStars: Record<string, number> = {
    ...defaults.levelStars,
  };
  for (const [levelId, stars] of Object.entries(loadedStars)) {
    if (typeof stars === "number" && stars >= 0) {
      mergedLevelStars[levelId] = stars;
    }
  }

  const loadedMaps = Array.isArray(loaded?.unlockedMaps)
    ? loaded.unlockedMaps
    : [];
  const mergedMaps = [...new Set([...defaults.unlockedMaps, ...loadedMaps])];

  const loadedStats =
    loaded &&
    typeof loaded.levelStats === "object" &&
    loaded.levelStats !== null
      ? loaded.levelStats
      : {};

  const loadedSpellUpgrades =
    loaded &&
    typeof loaded.spellUpgrades === "object" &&
    loaded.spellUpgrades !== null
      ? (loaded.spellUpgrades as Partial<SpellUpgradeLevels>)
      : defaults.spellUpgrades;

  const mergedSpellUpgrades = normalizeSpellUpgradeLevels(loadedSpellUpgrades);

  return {
    ...defaults,
    ...loaded,
    levelStars: mergedLevelStars,
    levelStats: loadedStats,
    spellUpgrades: mergedSpellUpgrades,
    totalStarsEarned: Object.values(mergedLevelStars).reduce(
      (a, b) => a + b,
      0
    ),
    unlockedMaps: mergedMaps,
  };
}

/**
 * A hook that syncs state with localStorage.
 * Always initializes with `initialValue` to avoid SSR hydration mismatches,
 * then loads from localStorage in an effect after mount.
 */
export function useLocalStorage<T>(
  key: string,
  initialValue: T
): [T, (value: T | ((prev: T) => T)) => void] {
  const [storedValue, setStoredValue] = useState<T>(initialValue);
  const initialValueRef = useRef(initialValue);

  // Load from localStorage after mount to avoid hydration mismatch
  useEffect(() => {
    setStoredValue(readAndMergeLocalStorage(key, initialValueRef.current));
  }, [key]);

  const setValue = useCallback(
    (value: T | ((prev: T) => T)) => {
      try {
        setStoredValue((prev) => {
          const valueToStore =
            typeof value === "function"
              ? (value as (current: T) => T)(prev)
              : value;
          if (typeof window !== "undefined") {
            window.localStorage.setItem(key, JSON.stringify(valueToStore));
          }
          return valueToStore;
        });
      } catch (error) {
        console.warn(`Error setting localStorage key "${key}":`, error);
      }
    },
    [key]
  );

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === key && e.newValue !== null) {
        try {
          setStoredValue(JSON.parse(e.newValue));
        } catch (error) {
          console.warn(
            `Error parsing localStorage change for "${key}":`,
            error
          );
        }
      }
    };

    window.addEventListener("storage", handleStorageChange);
    return () => window.removeEventListener("storage", handleStorageChange);
  }, [key]);

  return [storedValue, setValue];
}

/**
 * Game progress interface for type safety
 */
export interface LevelStats {
  bestTime?: number; // Best completion time in seconds
  lastTime?: number; // Last completion time in seconds
  bestHearts?: number; // Best hearts remaining (lives)
  lastHearts?: number; // Last hearts remaining
  timesPlayed?: number; // Number of attempts
  timesWon?: number; // Number of victories
  lastPlayedAt?: number; // Epoch ms of the most recent attempt
}

export interface GameProgress {
  unlockedMaps: string[];
  levelStars: Record<string, number>;
  levelStats: Record<string, LevelStats>; // Track time and hearts per level
  spellUpgrades: SpellUpgradeLevels;
  lastPlayedLevel?: string;
  totalStarsEarned?: number;
}

/**
 * Default game progress
 */
export const DEFAULT_GAME_PROGRESS: GameProgress = {
  lastPlayedLevel: undefined,
  levelStars: {
    ashen_spiral: 0,
    blight_basin: 0,
    bog: 0,
    cannon_crest: 0,
    carnegie: 0,
    crater: 0,
    fortress: 0,
    frist_outpost: 0,
    glacier: 0,
    ivy_crossroads: 0,
    lava: 0,
    nassau: 0,
    oasis: 0,
    peak: 0,
    poe: 0,
    pyramid: 0,
    sphinx: 0,
    sunken_temple: 0,
    sunscorch_labyrinth: 0,
    throne: 0,
    triad_keep: 0,
    whiteout_pass: 0,
    witch_hut: 0,
  },
  levelStats: {},
  spellUpgrades: { ...DEFAULT_SPELL_UPGRADES },
  totalStarsEarned: 0,
  unlockedMaps: ["poe", "dev_enemy_showcase", "sandbox"],
};

/**
 * Hook specifically for game progress with helper functions
 */
export function useGameProgress() {
  const [progress, setProgress] = useLocalStorage<GameProgress>(
    "princeton-td-progress",
    DEFAULT_GAME_PROGRESS
  );

  // Update stars for a level (only if higher than current)
  const updateLevelStars = useCallback(
    (levelId: string, stars: number) => {
      if (!levelId || stars < 1) {
        return;
      } // Guard against invalid inputs

      setProgress((prev) => {
        // Ensure levelStars object exists
        const currentLevelStars = prev.levelStars || {};
        const currentStars = currentLevelStars[levelId] ?? 0; // Use nullish coalescing

        // Only update if new stars are higher
        if (stars <= currentStars) {
          return prev;
        }

        const newLevelStars = { ...currentLevelStars, [levelId]: stars };
        const totalStars = Object.values(newLevelStars).reduce(
          (a, b) => a + b,
          0
        );

        const newProgress = {
          ...prev,
          lastPlayedLevel: levelId,
          levelStars: newLevelStars,
          totalStarsEarned: totalStars,
        };

        return newProgress;
      });
    },
    [setProgress]
  );

  // Update stats for a level (time, hearts, play counts)
  const updateLevelStats = useCallback(
    (levelId: string, timeSpent: number, hearts: number, won: boolean) => {
      if (!levelId) {
        return;
      }

      setProgress((prev) => {
        const currentStats = prev.levelStats?.[levelId] || {};
        const timesPlayed = (currentStats.timesPlayed || 0) + 1;
        const timesWon = (currentStats.timesWon || 0) + (won ? 1 : 0);

        const newStats: LevelStats = {
          ...currentStats,
          lastHearts: hearts,
          lastPlayedAt: Date.now(),
          lastTime: timeSpent,
          timesPlayed,
          timesWon,
        };

        // Only update best time/hearts on victory
        if (won) {
          if (!currentStats.bestTime || timeSpent < currentStats.bestTime) {
            newStats.bestTime = timeSpent;
          }
          if (!currentStats.bestHearts || hearts > currentStats.bestHearts) {
            newStats.bestHearts = hearts;
          }
        }

        return {
          ...prev,
          lastPlayedLevel: levelId,
          levelStats: {
            ...prev.levelStats,
            [levelId]: newStats,
          },
        };
      });
    },
    [setProgress]
  );

  // Unlock a new level
  const unlockLevel = useCallback(
    (levelId: string) => {
      setProgress((prev) => {
        if (prev.unlockedMaps.includes(levelId)) {
          return prev;
        }
        return {
          ...prev,
          unlockedMaps: [...prev.unlockedMaps, levelId],
        };
      });
    },
    [setProgress]
  );

  // Reset all progress
  const resetProgress = useCallback(() => {
    setProgress(DEFAULT_GAME_PROGRESS);
  }, [setProgress]);

  // Get total stars earned
  const getTotalStars = useCallback(
    () => Object.values(progress.levelStars).reduce((a, b) => a + b, 0),
    [progress.levelStars]
  );

  return {
    getTotalStars,
    progress,
    resetProgress,
    setProgress,
    unlockLevel,
    updateLevelStars,
    updateLevelStats,
  };
}
