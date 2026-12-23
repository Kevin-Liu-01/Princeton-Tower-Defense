"use client";
import React, {
  useState,
  useSyncExternalStore,
  useEffect,
  useRef,
  useCallback,
  useMemo,
} from "react";

import { FreeplayDisclaimer } from "../components/menus/FreeplayDisclaimer";
import { LoadingOverlay } from "../components/menus/LoadingOverlay";
import {
  LoadingScreen,
  SceneTransitionOverlay,
} from "../components/menus/LoadingScreen";
// Components
import { WorldMap } from "../components/menus/WorldMap";
// Constants
import {
  LEVEL_DATA,
  HERO_OPTIONS,
  SPELL_OPTIONS,
  HERO_AUTO_ABILITY_HP_THRESHOLD,
  normalizeSpellUpgradeLevels,
  getSpentSpellUpgradeStars,
  getLevelPathKeys,
  INITIAL_PAW_POINTS,
  INITIAL_LIVES,
  WAVE_TIMER_BASE,
} from "../constants";
import {
  getWorldMapAssets,
  getBattleAssets,
  resolveLoadingTheme,
} from "../constants/loadingAssets";
import {
  STORAGE_KEY_SELECTED_HERO,
  STORAGE_KEY_SELECTED_SPELLS,
  STORAGE_KEY_SPELL_AUTOAIM,
} from "../constants/storage";
import { createBattleStore } from "../game/battleStore";
import {
  DEFAULT_CAMERA_OFFSET,
  DEFAULT_CAMERA_ZOOM,
  getBlockedPositionsForMap,
  getLevelWaves,
} from "../game/setup";
import { initParticlePool, getActiveParticleCount } from "../rendering";
import type { RuntimeDecoration } from "../rendering/decorations/decorationHelpers";
import { usesMobileRenderBudget } from "../rendering/deviceProfile";
import { startPoseQueue } from "../rendering/poseQueue";
import { getWaveStartBubblesScreenData as computeWaveStartBubbles } from "../rendering/ui/waveStartBubble";
// Types
import type {
  Position,
  Enemy,
  Troop,
  Particle,
  TowerType,
  HeroType,
  SpellType,
  GameState,
  LevelStars,
  DraggingTower,
  Decoration,
  HoveredLandmarkInfo,
  SpecialTower,
} from "../types";
// Utils
import type { TroopMoveInfo } from "../utils";
import { resetGameImpl, retryLevelImpl } from "./runtime/battleReset";
import type { BattleResetDeps } from "./runtime/battleReset";
import { computeBattleTheme } from "./runtime/battleTheme";
import { BattleUI } from "./runtime/BattleUI";
import {
  handleBuildTouchDragMoveImpl,
  handleBuildTouchDragEndImpl,
} from "./runtime/buildDragHandlers";
import {
  handleCameraKeyDown,
  enterCameraModeImpl,
  exitCameraModeImpl,
  handleF2Key,
  handleSpacePause,
  captureScreenshotImpl,
  computePauseLocked,
  loadDevPerfSetting,
  saveDevPerfSetting,
  loadPhotoModeSetting,
  savePhotoModeSetting,
  handleDevPerfHotkey,
  enforceBattleOutcomePause,
} from "./runtime/cameraAndKeyboard";
import {
  handlePointerDownImpl,
  handleCanvasClickImpl,
  handleMouseMoveImpl,
} from "./runtime/canvasEventHandlers";
import type { CanvasEventParams } from "./runtime/canvasEventHandlers";
import { setupResizeListener } from "./runtime/canvasResize";
import { computePendingChallengeUnlocks } from "./runtime/challengeUnlocks";
import {
  resetGameStateImpl,
  initTutorialEncountersImpl,
  cleanupOnLeavePlayingImpl,
  validateWaveStartConfirmImpl,
  shouldClearWaveHover,
  initHeroAndSpellsImpl,
  extendStatusEffectsAfterResume,
  buildSpellsFromSelection,
  startWaveInnerImpl,
  startWaveImpl,
} from "./runtime/gameLifecycle";
import { startGameLoop } from "./runtime/gameLoop";
import type { GameLoopRefs, DevPerfSnapshot } from "./runtime/gameLoop";
import { triggerHeroAbilityImpl } from "./runtime/heroAbilities";
import { syncReinforcementTroops } from "./runtime/reinforcementSync";
import { renderScene } from "./runtime/renderScene";
import type {
  StaticMapLayerCache,
  StaticDecorationLayerCache,
  FogLayerCache,
  BackdropCache,
  AmbientLayerCache,
  DraggingUnitState,
  WavePreviewEnemyEntry,
} from "./runtime/renderScene";
import {
  DEV_CONFIG_MENU_ENABLED,
  QUALITY_DPR_CAP,
  QUALITY_TRANSITION_COOLDOWN_MS,
  readDevModeUnlocked,
} from "./runtime/runtimeConfig";
import type { RenderQuality } from "./runtime/runtimeConfig";
import {
  castSpellImpl,
  executeTargetedSpellImpl,
} from "./runtime/spellExecution";
import type { SpellExecutionParams } from "./runtime/spellExecution";
import { upgradeSpellImpl, downgradeSpellImpl } from "./runtime/spellUpgrades";
import { upgradeTowerImpl, sellTowerImpl } from "./runtime/towerActions";
import type {
  UpgradeTowerParams,
  SellTowerParams,
} from "./runtime/towerActions";
import {
  queueLevelEncountersImpl,
  handleTutorialHeroChangeImpl,
  handleTutorialSpellToggleImpl,
  handleEncounterAcknowledgeImpl,
  startWithRandomLoadoutImpl,
  ENCOUNTER_AUTO_DISMISS_MS,
  ENCOUNTER_EXIT_DURATION_MS,
} from "./runtime/tutorialCallbacks";
import {
  resolveHeroCommandTargetImpl,
  resolveTroopCommandTargetImpl,
  issueHeroMoveCommandImpl,
  issueTroopFormationMoveCommandImpl,
} from "./runtime/unitCommandHelpers";
import { updateGameTick } from "./runtime/updateGame";
import { useDevMenuSetup } from "./runtime/useDevMenuSetup";
import { useParticleAndCombat } from "./runtime/useParticleAndCombat";
import { useTimerSystem } from "./runtime/useTimerSystem";
import { useZoomSetup } from "./runtime/useZoomSetup";
import {
  getSpecialTowerKeyImpl,
  clampWorldToMapBoundsImpl,
  getRandomMapTargetImpl,
  getRenderDprImpl,
  getCanvasDimensionsImpl,
} from "./runtime/viewMath";
import { computeWavePreviewByPath } from "./runtime/wavePreview";
import type { WaveStartConfirmState } from "./runtime/waveStartBubbles";
import { useCustomLevels } from "./useCustomLevels";
import { useGameEventLog } from "./useGameEventLog";
import {
  preloadImagesWithProgress,
  useBattleLoadingGate,
} from "./useImagePreloader";
// Hooks
import { useGameProgress, useLocalStorage } from "./useLocalStorage";
import { usePawPoints } from "./usePawPoints";
import { useTutorial } from "./useTutorial";
import type { EncounterQueueItem } from "./useTutorial";

type BattleOutcome = "victory" | "defeat";

export function usePrincetonTowerDefenseRuntime(onReady: () => void) {
  // Game state
  const [gameState, setGameState] = useState<GameState>("menu");
  const [selectedMap, setSelectedMap] = useState<string>("poe");
  const [selectedHero, setSelectedHero] = useLocalStorage<HeroType | null>(
    STORAGE_KEY_SELECTED_HERO,
    "tiger"
  );
  const [selectedSpells, setSelectedSpells] = useLocalStorage<SpellType[]>(
    STORAGE_KEY_SELECTED_SPELLS,
    []
  );

  // Freeplay: true when accessing a locked level via URL (no campaign credit on victory)
  const [isFreeplay, setIsFreeplay] = useState(false);
  // Level landing page: shown for any direct URL level access
  const [showFreeplayDisclaimer, setShowFreeplayDisclaimer] = useState(false);

  // ── Loading screens ──
  // Preview images are optional; don't gate the map on every level thumbnail.
  useEffect(() => {
    void preloadImagesWithProgress(getWorldMapAssets(), () => {});
  }, []);
  useEffect(() => {
    if (showFreeplayDisclaimer) {
      onReady();
    }
  }, [showFreeplayDisclaimer, onReady]);

  const getBattleUrlsForMap = useCallback(
    () => getBattleAssets(selectedMap),
    [selectedMap]
  );
  const [returnToMap, setReturnToMap] = useState<
    "menu" | "setup" | "brief" | "painting" | null
  >(null);
  const handleMapReady = useCallback(() => {
    setReturnToMap(null);
    onReady();
  }, [onReady]);
  const battleLoading = useBattleLoadingGate(
    getBattleUrlsForMap,
    1400,
    useCallback(() => {
      setShowFreeplayDisclaimer(false);
      setGameState("playing");
    }, [setGameState])
  );

  const startBattle = battleLoading.trigger;
  const cancelBattle = battleLoading.cancel;

  const handleFreeplayRequest = useCallback(
    (levelId: string, isUnlocked: boolean) => {
      setSelectedMap(levelId);
      setIsFreeplay(!isUnlocked);
      setShowFreeplayDisclaimer(true);
    },
    []
  );

  // Persistent progress (saved to localStorage)
  const {
    progress,
    setProgress,
    updateLevelStars,
    updateLevelStats,
    unlockLevel,
  } = useGameProgress();
  const { customLevels, upsertCustomLevel, deleteCustomLevel } =
    useCustomLevels();

  // Tutorial system
  const tutorial = useTutorial();
  const [showTutorial, setShowTutorial] = useState(false);
  const [encounterQueue, setEncounterQueue] = useState<EncounterQueueItem[]>(
    []
  );
  const [encounterIndex, setEncounterIndex] = useState(0);
  const [encounterExiting, setEncounterExiting] = useState(false);
  const tutorialBlockingRef = useRef(false);
  tutorialBlockingRef.current = showTutorial;

  const { unlockedMaps } = progress;
  const levelStars = progress.levelStars as LevelStars;
  const { levelStats } = progress;
  const spellUpgradeLevels = useMemo(
    () => normalizeSpellUpgradeLevels(progress.spellUpgrades),
    [progress.spellUpgrades]
  );
  const totalStarsEarned =
    progress.totalStarsEarned ??
    Object.values(levelStars).reduce((sum, stars) => sum + stars, 0);
  const spentSpellStars = getSpentSpellUpgradeStars(spellUpgradeLevels);
  const availableSpellStars = Math.max(0, totalStarsEarned - spentSpellStars);

  useEffect(() => {
    const pending = computePendingChallengeUnlocks(levelStars, unlockedMaps);
    if (pending.length > 0) {
      pending.forEach((levelId) => unlockLevel(levelId));
    }
  }, [levelStars, unlockedMaps, unlockLevel]);

  const [starsEarned, setStarsEarned] = useState(0);
  const [levelStartTime, setLevelStartTime] = useState<number>(0);
  const [timeSpent, setTimeSpent] = useState<number>(0);
  const [battleOutcome, setBattleOutcome] = useState<BattleOutcome | null>(
    null
  );
  // Game resources
  const {
    pawPoints,
    setPawPoints,
    canAfford: canAffordPawPoints,
    addPawPoints,
    removePawPoints,
    spendPawPoints,
    resetPawPoints,
  } = usePawPoints(INITIAL_PAW_POINTS);
  const [lives, setLives] = useState(INITIAL_LIVES);
  const [currentWave, setCurrentWave] = useState(0);
  const nextWaveTimerRef = useRef(WAVE_TIMER_BASE);
  const setNextWaveTimer = useCallback(
    (action: React.SetStateAction<number>) => {
      nextWaveTimerRef.current =
        typeof action === "function"
          ? action(nextWaveTimerRef.current)
          : action;
    },
    []
  );
  const [waveInProgress, setWaveInProgress] = useState(false);
  const [devMenuOpen, setDevMenuOpen] = useState(false);
  const gameEventLog = useGameEventLog();
  const gameEventLogRef = useRef(gameEventLog);
  gameEventLogRef.current = gameEventLog;
  const [waveStartConfirm, setWaveStartConfirm] =
    useState<WaveStartConfirmState | null>(null);
  const [hoveredWaveBubblePathKey, setHoveredWaveBubblePathKey] = useState<
    string | null
  >(null);
  const [gameSpeed, setGameSpeed] = useState(1);
  const battleRef = useRef<ReturnType<typeof createBattleStore> | null>(null);
  const battle = (battleRef.current ??= createBattleStore());
  const { towers, enemies, troops, hero, spells } = useSyncExternalStore(
    battle.subscribe,
    battle.getSnapshot,
    battle.getSnapshot
  );
  const {
    set: setTowers,
    addItem: addTowerEntity,
    clearItems: clearTowers,
    removeById: removeTowerEntity,
  } = battle.towers;
  const {
    set: setEnemies,
    addItem: addEnemyEntity,
    clearItems: clearEnemies,
  } = battle.enemies;
  const {
    set: setTroops,
    addItem: addTroopEntity,
    addItems: addTroopEntities,
    clearItems: clearTroops,
    removeWhere: removeTroopsWhere,
  } = battle.troops;
  const { set: setHero } = battle.hero;
  const { set: setSpells } = battle.spells;
  const {
    set: setProjectiles,
    addItems: addProjectileEntities,
    clearItems: clearProjectiles,
  } = battle.projectiles;
  const {
    set: setEffects,
    addItem: addEffectEntity,
    addItems: addEffectEntities,
    clearItems: clearEffects,
  } = battle.effects;
  useEffect(() => {
    syncReinforcementTroops(spellUpgradeLevels.reinforcements, setTroops);
  }, [spellUpgradeLevels.reinforcements, setTroops]);
  useEffect(() => {
    if (gameSpeed === 0 || battleOutcome) {
      battle.flush();
    }
  }, [battle, gameSpeed, battleOutcome]);
  // Particles use a ref-based object pool instead of React state to avoid
  // GC pressure and unnecessary re-renders. The pool is a module-level
  // singleton; we just snapshot active particles into a ref each frame.
  const particlesRef = useRef<Particle[]>([]);
  const particlePoolInitRef = useRef(false);
  if (!particlePoolInitRef.current) {
    initParticlePool();
    particlePoolInitRef.current = true;
  }
  // Special Objectives State – keyed by vault position (e.g. "3,5")
  const [specialTowerHp, setSpecialTowerHp] = useState<Record<string, number>>(
    {}
  );
  const [vaultFlash, setVaultFlash] = useState<Record<string, number>>({});
  // HUD Animation state
  const [goldSpellActive, setGoldSpellActive] = useState(false);
  const [paydayEndTime, setPaydayEndTime] = useState<number | null>(null);
  const [paydayPawPointsEarned, setPaydayPawPointsEarned] = useState(0);
  const [hexWardEndTime, setHexWardEndTime] = useState<number | null>(null);
  const [hexWardTargetCount, setHexWardTargetCount] = useState(0);
  const [hexWardRaiseCap, setHexWardRaiseCap] = useState(0);
  const [hexWardRaisesRemaining, setHexWardRaisesRemaining] = useState(0);
  const [hexWardDamageAmpPct, setHexWardDamageAmpPct] = useState(0);
  const [hexWardBlocksHealing, setHexWardBlocksHealing] = useState(false);
  // Eating club income events for stacking floaters
  const [eatingClubIncomeEvents, setEatingClubIncomeEvents] = useState<
    { id: string; amount: number }[]
  >([]);
  // Bounty income events (from enemy kills)
  const [bountyIncomeEvents, setBountyIncomeEvents] = useState<
    { id: string; amount: number; isGoldBoosted: boolean }[]
  >([]);
  // Leaked enemy bounty events (enemies that reached the end still award paw points)
  const [leakedBountyEvents, setLeakedBountyEvents] = useState<
    { id: string; amount: number }[]
  >([]);
  // UI state
  const [selectedTower, setSelectedTower] = useState<string | null>(null);
  const [hoveredTower, setHoveredTower] = useState<string | null>(null);
  const [, setHoveredBuildTower] = useState<TowerType | null>(null);
  const [hoveredHero, setHoveredHero] = useState(false);
  const [publishedMousePos, setPublishedMousePos] = useState<Position>({
    x: 0,
    y: 0,
  });
  const lastMousePublishRef = useRef(0);
  const setMousePos = useCallback((position: Position) => {
    mousePosRef.current = position;
  }, []);
  const [buildingTower, setBuildingTower] = useState<TowerType | null>(null);
  const [draggingTower, setDraggingTower] = useState<DraggingTower | null>(
    null
  );
  const [placingTroop, setPlacingTroop] = useState(false);
  const [targetingSpell, setTargetingSpell] = useState<SpellType | null>(null);
  const targetingSpellRef = useRef<SpellType | null>(null);
  const [spellAutoAim, setSpellAutoAim] = useLocalStorage<
    Partial<Record<SpellType, boolean>>
  >(STORAGE_KEY_SPELL_AUTOAIM, {
    fireball: false,
    lightning: false,
  });
  const placingTroopRef = useRef(false);
  const mousePosRef = useRef<Position>({ x: 0, y: 0 });
  const executeTargetedSpellRef = useRef<
    (spellType: SpellType, pos: Position) => void
  >(() => {});
  const [hoveredSpecialTower, setHoveredSpecialTower] =
    useState<SpecialTower | null>(null);
  const [hoveredLandmark, setHoveredLandmark] =
    useState<HoveredLandmarkInfo | null>(null);
  const [hoveredHazardType, setHoveredHazardType] = useState<string | null>(
    null
  );
  const [activeSentinelTargetKey, setActiveSentinelTargetKey] = useState<
    string | null
  >(null);
  const [missileMortarTargetingId, setMissileMortarTargetingId] = useState<
    string | null
  >(null);
  const missileMortarTargetingIdRef = useRef<string | null>(null);
  const [sentinelTargets, setSentinelTargets] = useState<
    Record<string, Position>
  >({});
  // Unit Inspector state (enemies, troops, heroes)
  const [inspectorActive, setInspectorActive] = useState(false);
  const [selectedInspectEnemy, setSelectedInspectEnemy] =
    useState<Enemy | null>(null);
  const [selectedInspectTroop, setSelectedInspectTroop] =
    useState<Troop | null>(null);
  const [selectedInspectHero, setSelectedInspectHero] = useState(false);
  const [previousGameSpeed, setPreviousGameSpeed] = useState(1);
  const [hoveredInspectEnemy, setHoveredInspectEnemy] = useState<string | null>(
    null
  );
  const [hoveredInspectTroop, setHoveredInspectTroop] = useState<string | null>(
    null
  );
  const [hoveredInspectHero, setHoveredInspectHero] = useState(false);
  const [hoveredInspectDecoration, setHoveredInspectDecoration] =
    useState<Decoration | null>(null);
  // Troop/Hero movement target indicator state
  const [moveTargetPos, setMoveTargetPos] = useState<Position | null>(null);
  const [moveTargetValid, setMoveTargetValid] = useState(false);
  const [selectedUnitMoveInfo, setSelectedUnitMoveInfo] =
    useState<TroopMoveInfo | null>(null);
  const [draggingUnit, setDraggingUnit] = useState<DraggingUnitState | null>(
    null
  );
  const [unitDragStart, setUnitDragStart] = useState<Position | null>(null);
  const [unitDragMoved, setUnitDragMoved] = useState(false);
  // Camera panning state
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState<Position | null>(null);
  const [panStartOffset, setPanStartOffset] = useState<Position | null>(null);
  const activeTouchPointersRef = useRef<Map<number, Position>>(new Map());
  const suppressedTouchPointersRef = useRef<Set<number>>(new Set());
  const pinchGestureRef = useRef<{
    active: boolean;
    distance: number;
    midpoint: Position | null;
  }>({ active: false, distance: 0, midpoint: null });
  const [isBuildDragging, setIsBuildDragging] = useState(false);
  // Tower repositioning state (drag existing towers to move them)
  const [repositioningTower, setRepositioningTower] = useState<string | null>(
    null
  );
  const [repositionPreviewPos, setRepositionPreviewPos] =
    useState<Position | null>(null);
  // Camera stored in refs to avoid React re-renders on every pan/zoom frame.
  // The game loop reads these at 60fps via renderRef/updateGameRef.
  const cameraOffsetRef = useRef<Position>(DEFAULT_CAMERA_OFFSET);
  const cameraZoomRef = useRef(DEFAULT_CAMERA_ZOOM);

  const cameraZoom = cameraZoomRef.current;

  const setCameraOffset = useCallback(
    (val: Position | ((prev: Position) => Position)) => {
      cameraOffsetRef.current =
        typeof val === "function" ? val(cameraOffsetRef.current) : val;
    },
    []
  );

  const setCameraZoom = useCallback(
    (val: number | ((prev: number) => number)) => {
      cameraZoomRef.current =
        typeof val === "function" ? val(cameraZoomRef.current) : val;
    },
    []
  );
  const [cameraModeActive, setCameraModeActive] = useState(false);
  const [renderDprCap, setRenderDprCap] = useState<number>(
    () => QUALITY_DPR_CAP[usesMobileRenderBudget() ? "medium" : "high"]
  );
  const [isDevModeUnlocked, setIsDevModeUnlocked] =
    useState(readDevModeUnlocked);
  const isDevMode = DEV_CONFIG_MENU_ENABLED || isDevModeUnlocked;
  const [devPerfEnabled, setDevPerfEnabled] = useState<boolean>(
    () => DEV_CONFIG_MENU_ENABLED
  );
  const [photoModeEnabled, setPhotoModeEnabled] = useState<boolean>(false);
  const [devPerfSnapshot, setDevPerfSnapshot] = useState<DevPerfSnapshot>({
    effects: 0,
    enemies: 0,
    fps: 0,
    frameMs: 16.7,
    frameP95Ms: 0,
    particles: 0,
    projectiles: 0,
    quality: "high",
    renderMs: 0,
    renderP95Ms: 0,
    sampleCount: 0,
    towers: 0,
    troops: 0,
    updateMs: 0,
    updateP95Ms: 0,
  });
  // Refs
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const bgCanvasRef = useRef<HTMLCanvasElement>(null);
  const backdropCanvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const lastTouchTimeRef = useRef<number>(0); // Track touch to prevent duplicate click events
  const isTouchDeviceRef = useRef<boolean>(false); // Track if user is using touch input
  const gameLoopRef = useRef<number | undefined>(0);
  const lastTimeRef = useRef<number>(0);
  const lastGestureScaleRef = useRef<number | null>(null);
  const renderQualityRef = useRef<RenderQuality>(
    usesMobileRenderBudget() ? "medium" : "high"
  );
  const rollingFrameMsRef = useRef<number>(16.7);
  const qualityLastChangedAtRef = useRef<number>(0);
  const qualityCooldownMsRef = useRef<number>(QUALITY_TRANSITION_COOLDOWN_MS);
  const qualityThresholdSustainedSinceRef = useRef<number>(0);
  const renderFrameIndexRef = useRef<number>(0);
  const devPerfEnabledRef = useRef<boolean>(devPerfEnabled);
  const devPerfLastPublishedAtRef = useRef<number>(0);
  const devPerfUpdateMsRef = useRef<number>(0);
  const devPerfRenderMsRef = useRef<number>(0);
  const entityCountsRef = useRef({
    effects: 0,
    enemies: 0,
    particles: 0,
    projectiles: 0,
    towers: 0,
    troops: 0,
  });

  // PERFORMANCE FIX: Use refs for game loop callbacks to prevent loop restart on state changes
  // Without this, selecting a troop/hero causes the game loop useEffect to re-run,
  // which cancels the animation frame and causes a noticeable freeze on mobile devices
  const updateGameRef = useRef<(deltaTime: number) => void>(() => {});
  const renderRef = useRef<() => void>(() => {});
  const flushParticleQueueRef = useRef<() => void>(() => {});
  const enemySortOffsetCacheRef = useRef<Map<string, number>>(new Map());
  // Guard ref to prevent duplicate defeat/victory handling across animation frames
  const gameEndHandledRef = useRef(false);

  // PERFORMANCE FIX: Cache decorations to avoid regenerating them every frame
  // This was causing major performance issues on mobile - generating 500+ decorations per frame
  const cachedCanvasRectRef = useRef<DOMRect | null>(null);
  const cachedDecorationsRef = useRef<{
    mapKey: string;
    decorations: RuntimeDecoration[];
  } | null>(null);
  const cachedStaticMapLayerRef = useRef<StaticMapLayerCache | null>(null);
  const cachedStaticDecorationLayerRef =
    useRef<StaticDecorationLayerCache | null>(null);
  const cachedFogLayerRef = useRef<FogLayerCache | null>(null);
  const cachedBackdropRef = useRef<BackdropCache | null>(null);
  const cachedAmbientLayerRef = useRef<AmbientLayerCache | null>(null);
  devPerfEnabledRef.current = devPerfEnabled;
  // Timer system (wave management + pausable timeouts + zoom debounce refs)
  const {
    clearAllTimers,
    setPausableTimeout,
    pauseAllTimeouts,
    resumeAllTimeouts,
    spawnIntervalsRef,
    activeTimeoutsRef,
    pausableTimeoutsRef,
    gameSpeedRef,
    pausedAtRef,
    totalPausedTimeRef,
    zoomSettleTimerRef,
    isZoomDebouncingRef,
  } = useTimerSystem(gameSpeed);

  // Refs for current state values to avoid stale closures in callbacks
  const towersRef = battle.towers;
  const pawPointsRef = useRef(pawPoints);
  pawPointsRef.current = pawPoints;

  // Track per-barracks spawn time to prevent double-spawning on restart
  const lastBarracksSpawnRef = useRef<Map<string, number>>(new Map());
  // Track per-structure strike cooldowns for sentinel nexus challenge towers
  const lastSentinelStrikeRef = useRef<Map<string, number>>(new Map());
  // Track per-structure cadence for orange sunforge offensive barrages.
  const lastSunforgeBarrageRef = useRef<Map<string, number>>(new Map());
  // Track the sunforge orrery's current aim position (for non-interactable reticle)
  const sunforgeAimRef = useRef<Map<string, Position>>(new Map());
  // Track the missile battery auto-aim position per tower (for non-interactable reticle)
  const missileAutoAimRef = useRef<Map<string, Position>>(new Map());
  // Track when enemies first appeared on the field (for special tower warmup delay)
  const enemiesFirstAppearedRef = useRef<number>(0);
  const sentinelTargetsRef = useRef<Record<string, Position>>({});
  // Track when game was reset to prevent stale state race conditions
  const gameResetTimeRef = useRef<number>(0);
  sentinelTargetsRef.current = sentinelTargets;

  const getSpecialTowerKey = useCallback(
    (tower: Pick<SpecialTower, "type" | "pos">): string =>
      getSpecialTowerKeyImpl(selectedMap, tower),
    [selectedMap]
  );

  const clampWorldToMapBounds = useCallback(
    (worldPos: Position): Position => clampWorldToMapBoundsImpl(worldPos),
    []
  );

  const getRandomMapTarget = useCallback(
    (): Position => getRandomMapTargetImpl(),
    []
  );

  const currentLevelWaves = getLevelWaves(selectedMap);
  const totalWaves = currentLevelWaves.length;
  const activeWaveSpawnPaths = React.useMemo<string[]>(
    () => getLevelPathKeys(selectedMap),
    [selectedMap]
  );

  const incomingWavePreviewByPath = React.useMemo<
    Map<string, WavePreviewEnemyEntry[]>
  >(
    () =>
      computeWavePreviewByPath(selectedMap, currentWave, activeWaveSpawnPaths),
    [selectedMap, currentWave, activeWaveSpawnPaths]
  );

  const blockedPositions = React.useMemo(
    () => getBlockedPositionsForMap(selectedMap),
    [selectedMap]
  );

  const getRenderDpr = useCallback(
    () => getRenderDprImpl(renderDprCap),
    [renderDprCap]
  );

  const getCanvasDimensions = useCallback(
    () => getCanvasDimensionsImpl(canvasRef, renderDprCap),
    [renderDprCap]
  );

  const { stableZoomRef, zoomCameraAtClientPoint } = useZoomSetup(
    {
      battleOutcome,
      cachedAmbientLayerRef,
      cachedCanvasRectRef,
      cachedFogLayerRef,
      cachedStaticDecorationLayerRef,
      cachedStaticMapLayerRef,
      canvasRef,
      gameState,
      getCanvasDimensions,
      isZoomDebouncingRef,
      lastGestureScaleRef,
      selectedMap,
      setCameraOffset,
      setCameraZoom,
      zoomSettleTimerRef,
    },
    cameraZoom,
    cameraZoomRef
  );

  // Timer callbacks come from useTimerSystem above

  // Particle & combat system (refs + callbacks in sub-hook)
  const {
    addParticles,
    flushQueuedParticles,
    awardBounty,
    killHero,
    onEnemyKill,
    onTroopDeath,
    raiseHexWardGhostFromTroopDeath,
    pendingParticleBurstsRef,
    pendingDeathEffectsRef,
    handledEnemyIdsRef,
    handledHexGhostSourceIdsRef,
    hexWardRaisesRemainingRef,
    handledWaveCompletionRef,
    projectileUpdateAccumulator,
    particleUpdateAccumulator,
    effectsUpdateAccumulator,
  } = useParticleAndCombat({
    activeWaveSpawnPaths,
    addEffectEntity,
    addPawPoints,
    addTroopEntities,
    entityCountsRef,
    gameEventLogRef,
    hexWardEndTime,
    selectedMap,
    setBountyIncomeEvents,
    setHexWardRaisesRemaining,
    setPaydayPawPointsEarned,
  });

  // Keyboard controls for camera panning, zoom, and escape
  useEffect(() => {
    if (gameState !== "playing" || battleOutcome) {
      return;
    }
    const handleKeyDown = (e: KeyboardEvent) =>
      handleCameraKeyDown(e, {
        addPawPoints,
        placingTroopRef,
        setActiveSentinelTargetKey,
        setBuildingTower,
        setCameraOffset,
        setCameraZoom,
        setDraggingTower,
        setHero,
        setIsBuildDragging,
        setMissileMortarTargetingId,
        setPlacingTroop,
        setSelectedTower,
        setTargetingSpell,
        setTroops,
        targetingSpellRef,
      });
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    setCameraZoom,
    setHero,
    setCameraOffset,
    gameState,
    battleOutcome,
    setTroops,
    addPawPoints,
  ]);

  const preLockSpeedRef = useRef<number | null>(null);

  const enterCameraMode = useCallback(
    () =>
      enterCameraModeImpl(
        cameraModeActive,
        gameSpeed,
        preLockSpeedRef,
        setGameSpeed,
        setCameraModeActive
      ),
    [cameraModeActive, gameSpeed]
  );

  const exitCameraMode = useCallback(
    () =>
      exitCameraModeImpl(
        cameraModeActive,
        preLockSpeedRef,
        setGameSpeed,
        setCameraModeActive
      ),
    [cameraModeActive]
  );

  const toggleCameraMode = useCallback(() => {
    if (cameraModeActive) {
      exitCameraMode();
    } else {
      enterCameraMode();
    }
  }, [cameraModeActive, enterCameraMode, exitCameraMode]);

  useEffect(() => {
    if (gameState !== "playing") {
      return;
    }
    const handler = (e: KeyboardEvent) => handleF2Key(e, toggleCameraMode);
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [gameState, toggleCameraMode]);

  useEffect(() => {
    if (gameState !== "playing") {
      return;
    }
    const handler = (e: KeyboardEvent) =>
      handleSpacePause(
        e,
        cameraModeActive,
        inspectorActive,
        battleOutcome,
        setGameSpeed
      );
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [gameState, cameraModeActive, inspectorActive, battleOutcome]);

  const handleCameraModeCapture = useCallback(
    () =>
      captureScreenshotImpl({
        backdropCanvasRef,
        bgCanvasRef,
        cachedStaticMapLayerRef,
        cameraOffset: cameraOffsetRef.current,
        cameraZoom: cameraZoomRef.current,
        canvasRef,
        getRenderDpr,
      }),
    [getRenderDpr]
  );

  const pauseLocked = computePauseLocked(cameraModeActive, inspectorActive);

  useEffect(() => {
    loadDevPerfSetting(setDevPerfEnabled);
  }, []);
  useEffect(() => {
    saveDevPerfSetting(devPerfEnabled);
  }, [devPerfEnabled]);

  useEffect(() => {
    loadPhotoModeSetting(setPhotoModeEnabled);
  }, []);
  useEffect(() => {
    savePhotoModeSetting(photoModeEnabled);
  }, [photoModeEnabled]);

  useEffect(() => {
    if (!DEV_CONFIG_MENU_ENABLED || gameState !== "playing") {
      return;
    }
    const handler = (e: KeyboardEvent) =>
      handleDevPerfHotkey(e, setDevPerfEnabled);
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [gameState]);

  useEffect(() => {
    enforceBattleOutcomePause(battleOutcome, gameSpeed, setGameSpeed);
  }, [battleOutcome, gameSpeed]);

  // Reset game state when starting a new game (entering "playing" state)
  useEffect(() => {
    if (gameState === "playing") {
      resetGameStateImpl({
        clearAllTimers,
        clearEffects,
        clearEnemies,
        clearProjectiles,
        clearTowers,
        clearTroops,
        photoModeEnabled,
        refs: {
          enemiesFirstAppearedRef,
          gameResetTimeRef,
          hexWardRaisesRemainingRef,
          lastBarracksSpawnRef,
          lastSentinelStrikeRef,
          lastSunforgeBarrageRef,
          missileAutoAimRef,
          pausableTimeoutsRef,
          pausedAtRef,
          prevGameSpeedRef,
          sunforgeAimRef,
          totalPausedTimeRef,
        },
        resetPawPoints,
        selectedMap,
        setActiveSentinelTargetKey,
        setBattleOutcome,
        setBuildingTower,
        setCurrentWave,
        setDraggingTower,
        setGameSpeed,
        setGoldSpellActive,
        setHero,
        setHexWardBlocksHealing,
        setHexWardDamageAmpPct,
        setHexWardEndTime,
        setHexWardRaiseCap,
        setHexWardRaisesRemaining,
        setHexWardTargetCount,
        setHoveredWaveBubblePathKey,
        setLives,
        setMissileMortarTargetingId,
        setNextWaveTimer,
        setPaydayEndTime,
        setPaydayPawPointsEarned,
        setPlacingTroop,
        setSelectedTower,
        setSentinelTargets,
        setSpecialTowerHp,
        setSpells,
        setTargetingSpell,
        setTowers,
        setWaveInProgress,
      });
    }
  }, [
    setHero,
    pausedAtRef,
    pausableTimeoutsRef,
    totalPausedTimeRef,
    setNextWaveTimer,
    setSpells,
    hexWardRaisesRemainingRef,
    gameState,
    clearAllTimers,
    selectedMap,
    resetPawPoints,
    clearTowers,
    setTowers,
    clearEnemies,
    clearTroops,
    clearProjectiles,
    clearEffects,
    photoModeEnabled,
  ]);

  // Tutorial & encounter check when entering playing state
  useEffect(() => {
    if (gameState !== "playing") {
      return;
    }
    initTutorialEncountersImpl({
      selectedMap,
      setEncounterExiting,
      setEncounterIndex,
      setEncounterQueue,
      setShowTutorial,
      tutorial: {
        hasCompletedTutorial: tutorial.hasCompletedTutorial,
        getLevelEncounters: tutorial.getLevelEncounters,
      },
    });
  }, [
    gameState,
    selectedMap,
    tutorial.hasCompletedTutorial,
    tutorial.getLevelEncounters,
  ]);

  // Clear all timers when leaving the playing state (defeat, victory, quit)
  useEffect(() => {
    if (gameState !== "playing") {
      cleanupOnLeavePlayingImpl({
        clearAllTimers,
        refs: { pendingParticleBurstsRef },
        setEncounterExiting,
        setEncounterIndex,
        setEncounterQueue,
        setHoveredWaveBubblePathKey,
        setShowTutorial,
      });
    }
  }, [pendingParticleBurstsRef, gameState, clearAllTimers]);

  useEffect(() => {
    setWaveStartConfirm((prev) =>
      validateWaveStartConfirmImpl(
        prev,
        gameState,
        waveInProgress,
        selectedMap,
        currentWave,
        activeWaveSpawnPaths
      )
    );
  }, [
    gameState,
    waveInProgress,
    selectedMap,
    currentWave,
    activeWaveSpawnPaths,
  ]);

  useEffect(() => {
    if (
      shouldClearWaveHover(
        hoveredWaveBubblePathKey,
        gameState,
        waveInProgress,
        gameSpeed,
        currentWave,
        totalWaves,
        nextWaveTimerRef.current,
        activeWaveSpawnPaths
      )
    ) {
      setHoveredWaveBubblePathKey(null);
    }
  }, [
    hoveredWaveBubblePathKey,
    gameState,
    waveInProgress,
    gameSpeed,
    currentWave,
    totalWaves,
    activeWaveSpawnPaths,
  ]);

  // Initialize hero and spells when game starts
  useEffect(() => {
    if (gameState === "playing" && selectedHero && !hero) {
      initHeroAndSpellsImpl({
        activeWaveSpawnPaths,
        refs: { gameEventLogRef },
        selectedHero,
        selectedMap,
        selectedSpells,
        setCameraOffset,
        setCameraZoom,
        setHero,
        setLevelStartTime,
        setNextWaveTimer,
        setSpells,
        setTimeSpent,
      });
    }
  }, [
    setCameraZoom,
    setHero,
    setNextWaveTimer,
    setCameraOffset,
    setSpells,
    gameState,
    selectedHero,
    hero,
    selectedSpells,
    selectedMap,
    activeWaveSpawnPaths,
  ]);
  useEffect(
    () =>
      setupResizeListener(
        canvasRef,
        bgCanvasRef,
        backdropCanvasRef,
        containerRef,
        cachedStaticMapLayerRef,
        cachedBackdropRef,
        cachedFogLayerRef,
        getRenderDpr,
        cachedCanvasRectRef
      ),
    [gameState, getRenderDpr, cameraModeActive]
  );

  // Handle pause/resume of spawn timers when gameSpeed changes
  const prevGameSpeedRef = useRef(gameSpeed);
  useEffect(() => {
    const prevSpeed = prevGameSpeedRef.current;
    prevGameSpeedRef.current = gameSpeed;

    if (prevSpeed !== 0 && gameSpeed === 0) {
      pauseAllTimeouts();
    } else if (prevSpeed === 0 && gameSpeed !== 0) {
      extendStatusEffectsAfterResume({
        gameSpeed,
        pauseAllTimeouts,
        refs: { pausedAtRef, totalPausedTimeRef },
        resumeAllTimeouts,
        setEnemies,
        setHero,
        setHexWardEndTime,
        setTowers,
        setTroops,
      });
      resumeAllTimeouts();
    }
  }, [
    pausedAtRef,
    totalPausedTimeRef,
    gameSpeed,
    pauseAllTimeouts,
    resumeAllTimeouts,
    setTroops,
    setHero,
    setEnemies,
    setTowers,
  ]);

  // --- Tutorial & encounter callbacks ---

  const startWaveInnerRef = useRef<() => void>(() => {});

  const queueLevelEncounters = useCallback(
    (mapKey: string) =>
      queueLevelEncountersImpl(
        mapKey,
        tutorial,
        setEncounterExiting,
        setEncounterQueue,
        setEncounterIndex
      ),
    [tutorial]
  );

  const handleTutorialComplete = useCallback(() => {
    tutorial.markTutorialComplete();
    setShowTutorial(false);
    queueLevelEncounters(selectedMap);
  }, [tutorial, selectedMap, queueLevelEncounters]);

  const handleTutorialSkip = useCallback(() => {
    tutorial.skipTutorial();
    setShowTutorial(false);
    queueLevelEncounters(selectedMap);
  }, [tutorial, selectedMap, queueLevelEncounters]);

  const handleTutorialHeroChange = useCallback(
    (heroType: HeroType) =>
      handleTutorialHeroChangeImpl(heroType, setSelectedHero, setHero),
    [setHero, setSelectedHero]
  );

  const handleTutorialSpellToggle = useCallback(
    (spellType: SpellType) =>
      handleTutorialSpellToggleImpl(spellType, setSelectedSpells),
    [setSelectedSpells]
  );

  // Keep live spells in sync when selectedSpells changes during tutorial
  useEffect(() => {
    if (!showTutorial) {
      return;
    }
    setSpells(buildSpellsFromSelection(selectedSpells));
  }, [setSpells, selectedSpells, showTutorial]);

  const encounterQueueRef = useRef(encounterQueue);
  encounterQueueRef.current = encounterQueue;
  const encounterIndexRef = useRef(encounterIndex);
  encounterIndexRef.current = encounterIndex;
  const tutorialRef = useRef(tutorial);
  tutorialRef.current = tutorial;

  const handleEncounterAcknowledge = useCallback(
    () =>
      handleEncounterAcknowledgeImpl(
        encounterQueueRef,
        encounterIndexRef,
        tutorialRef,
        setEncounterExiting,
        setEncounterIndex
      ),
    []
  );

  useEffect(() => {
    if (!encounterExiting) {
      return;
    }
    const timer = setTimeout(() => {
      setEncounterQueue([]);
      setEncounterIndex(0);
      setEncounterExiting(false);
    }, ENCOUNTER_EXIT_DURATION_MS);
    return () => clearTimeout(timer);
  }, [encounterExiting]);

  // Start wave function
  const startWaveInner = useCallback(() => {
    startWaveInnerImpl({
      activeWaveSpawnPaths,
      addEnemyEntity,
      currentWave,
      refs: {
        gameEventLogRef,
        gameSpeedRef,
        handledWaveCompletionRef,
        spawnIntervalsRef,
      },
      selectedMap,
      setCurrentWave,
      setNextWaveTimer,
      setPausableTimeout,
      setWaveInProgress,
      waveInProgress,
    });
  }, [
    handledWaveCompletionRef,
    setNextWaveTimer,
    gameSpeedRef,
    spawnIntervalsRef,
    waveInProgress,
    currentWave,
    selectedMap,
    setPausableTimeout,
    addEnemyEntity,
    activeWaveSpawnPaths,
  ]);

  startWaveInnerRef.current = startWaveInner;

  // Wrapper that checks for new enemy encounters before spawning
  const startWave = useCallback(() => {
    startWaveImpl({
      currentWave,
      refs: { tutorialBlockingRef },
      selectedMap,
      setEncounterExiting,
      setEncounterIndex,
      setEncounterQueue,
      startWaveInner,
      tutorial,
      waveInProgress,
    });
  }, [startWaveInner, selectedMap, waveInProgress, currentWave, tutorial]);

  // updateGame is only accessed through updateGameRef, so no useMemo/useCallback needed
  const updateGame = (deltaTime: number) =>
    updateGameTick(
      {
        towerBuffs: battle.towerBuffs,
        activeTimeoutsRef,
        activeWaveSpawnPaths,
        addEffectEntities,
        addParticles,
        addPawPoints,
        addProjectileEntities,
        addTroopEntities,
        awardBounty,
        battleOutcome,
        cameraOffset: cameraOffsetRef.current,
        cameraZoom: cameraZoomRef.current,
        clearAllTimers,
        currentWave,
        effectsUpdateAccumulator,
        enemies: battle.enemies.current,
        enemiesFirstAppearedRef,
        entityCountsRef,
        gameEndHandledRef,
        gameEventLogRef,
        gameResetTimeRef,
        gameSpeed,
        gameState,
        getCanvasDimensions,
        getRandomMapTarget,
        getSpecialTowerKey,
        handledEnemyIdsRef,
        handledHexGhostSourceIdsRef,
        hero: battle.hero.current,
        isFreeplay,
        killHero,
        lastBarracksSpawnRef,
        lastSentinelStrikeRef,
        lastSunforgeBarrageRef,
        levelStars,
        levelStartTime,
        lives,
        missileAutoAimRef,
        missileMortarTargetingIdRef,
        mousePosRef,
        nextWaveTimer: nextWaveTimerRef.current,
        onEnemyKill,
        onTroopDeath,
        particleUpdateAccumulator,
        projectileUpdateAccumulator,
        raiseHexWardGhostFromTroopDeath,
        selectedMap,
        sentinelTargetsRef,
        setBattleOutcome,
        setEatingClubIncomeEvents,
        setEffects,
        setEnemies,
        setGameSpeed,
        setHero,
        setHoveredWaveBubblePathKey,
        setLeakedBountyEvents,
        setLives,
        setNextWaveTimer,
        setProjectiles,
        setSentinelTargets,
        setSpecialTowerHp,
        setSpells,
        setStarsEarned,
        setTimeSpent,
        setTowers,
        setTroops,
        setVaultFlash,
        setWaveInProgress,
        specialTowerHp,
        startWave,
        sunforgeAimRef,
        totalPausedTimeRef,
        totalWaves,
        towers: battle.towers.current,
        troops: battle.troops.current,
        tutorialBlockingRef,
        unlockLevel,
        unlockedMaps,
        updateLevelStars,
        updateLevelStats,
        vaultFlash,
        waveInProgress,
      },
      deltaTime
    );
  const getWaveStartBubblesScreenData = useCallback(
    (canvasWidth: number, canvasHeight: number, dpr: number) =>
      computeWaveStartBubbles(
        {
          activeWaveSpawnPaths,
          battleOutcome,
          cameraOffset: cameraOffsetRef.current,
          cameraZoom: cameraZoomRef.current,
          currentWave,
          gameSpeed,
          gameState,
          nextWaveTimer: nextWaveTimerRef.current,
          totalWaves,
          waveInProgress,
        },
        canvasWidth,
        canvasHeight,
        dpr
      ),
    [
      gameState,
      battleOutcome,
      gameSpeed,
      waveInProgress,
      currentWave,
      totalWaves,
      activeWaveSpawnPaths,
    ]
  );

  // PERFORMANCE FIX: Keep refs updated with latest callbacks
  // The game loop uses these refs, so the actual identity of render/updateGame doesn't matter.
  updateGameRef.current = (delta) =>
    battle.tick(performance.now(), () => updateGame(delta));
  renderRef.current = () => {
    entityCountsRef.current = {
      effects: battle.effects.current.length,
      enemies: battle.enemies.current.length,
      particles: getActiveParticleCount(),
      projectiles: battle.projectiles.current.length,
      towers: battle.towers.current.length,
      troops: battle.troops.current.length,
    };

    const now = performance.now();
    if (
      mousePosRef.current !== publishedMousePos &&
      now - lastMousePublishRef.current >= 1000 / 30
    ) {
      lastMousePublishRef.current = now;
      setPublishedMousePos(mousePosRef.current);
    }
    renderScene({
      animationTimestamp: lastTimeRef.current,
      activeSentinelTargetKey,
      activeWaveSpawnPaths,
      backdropCanvasRef,
      bgCanvasRef,
      blockedPositions,
      cachedAmbientLayerRef,
      cachedBackdropRef,
      cachedDecorationsRef,
      cachedFogLayerRef,
      cachedStaticDecorationLayerRef,
      cachedStaticMapLayerRef,
      cameraOffset: cameraOffsetRef.current,
      cameraZoom: cameraZoomRef.current,
      canvasRef,
      currentWave,
      draggingTower,
      draggingUnit,
      effects: battle.effects.current,
      enemies: battle.enemies.current,
      enemiesFirstAppearedRef,
      enemySortOffsetCacheRef,
      entityCountsRef,
      gameSpeedRef,
      getRenderDpr,
      getSpecialTowerKey,
      getWaveStartBubblesScreenData,
      hero: battle.hero.current,
      hoveredInspectEnemy,
      hoveredInspectHero,
      hoveredInspectTroop,
      hoveredSpecialTower,
      hoveredTower,
      hoveredWaveBubblePathKey,
      incomingWavePreviewByPath,
      inspectorActive,
      isZoomDebouncingRef,
      lastSentinelStrikeRef,
      lastSunforgeBarrageRef,
      missileAutoAimRef,
      missileMortarTargetingIdRef,
      mousePosRef,
      moveTargetPos,
      moveTargetValid,
      particlesRef,
      pausedAtRef,
      pendingDeathEffectsRef,
      placingTroopRef,
      projectiles: battle.projectiles.current,
      renderFrameIndexRef,
      renderQualityRef,
      repositionPreviewPos,
      repositioningTower,
      selectedInspectEnemy,
      selectedInspectHero,
      selectedInspectTroop,
      selectedMap,
      selectedTower,
      selectedUnitMoveInfo,
      sentinelTargets,
      specialTowerHp,
      stableZoomRef,
      sunforgeAimRef,
      targetingSpellRef,
      towers: battle.towers.current,
      troops: battle.troops.current,
      vaultFlash,
      waveStartConfirm,
    });
  };
  targetingSpellRef.current = targetingSpell;
  placingTroopRef.current = placingTroop;
  missileMortarTargetingIdRef.current = missileMortarTargetingId;
  flushParticleQueueRef.current = flushQueuedParticles;

  useEffect(() => {
    if (gameState !== "playing" || battleOutcome) {
      return;
    }
    const loopRefs: GameLoopRefs = {
      devPerfEnabledRef,
      devPerfLastPublishedAtRef,
      devPerfRenderMsRef,
      devPerfUpdateMsRef,
      entityCountsRef,
      flushParticleQueueRef,
      gameLoopRef,
      gameSpeedRef,
      lastTimeRef,
      qualityCooldownMsRef,
      qualityLastChangedAtRef,
      qualityThresholdSustainedSinceRef,
      renderQualityRef,
      renderRef,
      rollingFrameMsRef,
      updateGameRef,
    };
    const stopPoses = startPoseQueue(
      () =>
        new Worker(new URL("../rendering/pose.worker.ts", import.meta.url), {
          type: "module",
        }),
      !usesMobileRenderBudget(),
      navigator.hardwareConcurrency >= 6
    );
    const stopLoop = startGameLoop(
      loopRefs,
      setRenderDprCap,
      setDevPerfSnapshot
    );
    return () => {
      stopLoop();
      stopPoses();
    };
  }, [gameSpeedRef, gameState, battleOutcome]);

  const resolveHeroCommandTarget = useCallback(
    (clickWorldPos: Position): Position | null =>
      resolveHeroCommandTargetImpl(
        clickWorldPos,
        moveTargetPos,
        moveTargetValid,
        selectedMap
      ),
    [moveTargetPos, moveTargetValid, selectedMap]
  );

  const resolveTroopCommandTarget = useCallback(
    (clickWorldPos: Position, moveInfo: TroopMoveInfo): Position | null =>
      resolveTroopCommandTargetImpl(
        clickWorldPos,
        moveInfo,
        moveTargetPos,
        moveTargetValid,
        selectedMap
      ),
    [moveTargetPos, moveTargetValid, selectedMap]
  );

  const issueHeroMoveCommand = useCallback(
    (heroId: string, targetPos: Position) =>
      issueHeroMoveCommandImpl(heroId, targetPos, setHero, addParticles),
    [setHero, addParticles]
  );

  const issueTroopFormationMoveCommand = useCallback(
    (ownerId: string, targetPos: Position) =>
      issueTroopFormationMoveCommandImpl(
        ownerId,
        targetPos,
        towers,
        setTroops,
        addParticles,
        setTowers
      ),
    [addParticles, setTroops, setTowers, towers]
  );

  const clearUnitMoveInteraction = useCallback(() => {
    setMoveTargetPos(null);
    setMoveTargetValid(false);
    setSelectedUnitMoveInfo(null);
    setDraggingUnit(null);
    setUnitDragStart(null);
    setUnitDragMoved(false);
  }, []);

  // Canvas event params updated via ref each render (handlers use ref to avoid stale closures)
  const canvasEventParamsRef = useRef<CanvasEventParams>(
    null as unknown as CanvasEventParams
  );
  canvasEventParamsRef.current = {
    activeSentinelTargetKey,
    addParticles,
    addTowerEntity,
    addTroopEntities,
    blockedPositions,
    buildingTower,
    cachedCanvasRectRef,
    cachedDecorationsRef,
    get cameraOffset() {
      return cameraOffsetRef.current;
    },
    get cameraZoom() {
      return cameraZoomRef.current;
    },
    canAffordPawPoints,
    canvasRef,
    clampWorldToMapBounds,
    clearUnitMoveInteraction,
    currentWave,
    draggingTower,
    draggingUnit,
    get enemies() {
      return battle.enemies.current;
    },
    executeTargetedSpellRef,
    gameEventLogRef,
    gameSpeed,
    getCanvasDimensions,
    getSpecialTowerKey,
    getWaveStartBubblesScreenData,
    get hero() {
      return battle.hero.current;
    },
    inspectorActive,
    isBuildDragging,
    isPanning,
    isTouchDeviceRef,
    issueHeroMoveCommand,
    issueTroopFormationMoveCommand,
    lastTouchTimeRef,
    missileAutoAimRef,
    missileMortarTargetingId,
    moveTargetPos,
    moveTargetValid,
    panStart,
    panStartOffset,
    placingTroop,
    repositionPreviewPos,
    repositioningTower,
    resolveHeroCommandTarget,
    resolveTroopCommandTarget,
    selectedMap,
    selectedTower,
    selectedUnitMoveInfo,
    sentinelTargetsRef,
    setActiveSentinelTargetKey,
    setBuildingTower,
    setCameraOffset,
    setDraggingTower,
    setDraggingUnit,
    setEffects,
    setHero,
    setHoveredHazardType,
    setHoveredHero,
    setHoveredInspectDecoration,
    setHoveredInspectEnemy,
    setHoveredInspectHero,
    setHoveredInspectTroop,
    setHoveredLandmark,
    setHoveredSpecialTower,
    setHoveredTower,
    setHoveredWaveBubblePathKey,
    setIsBuildDragging,
    setIsPanning,
    setMissileMortarTargetingId,
    setMousePos,
    setMoveTargetPos,
    setMoveTargetValid,
    setNextWaveTimer,
    setPanStart,
    setPanStartOffset,
    setPlacingTroop,
    setRepositionPreviewPos,
    setRepositioningTower,
    setSelectedInspectEnemy,
    setSelectedInspectHero,
    setSelectedInspectTroop,
    setSelectedTower,
    setSelectedUnitMoveInfo,
    setSentinelTargets,
    setSpells,
    setTargetingSpell,
    setTowers,
    setTroops,
    setUnitDragMoved,
    setUnitDragStart,
    setWaveStartConfirm,
    spellUpgradeLevels,
    spendPawPoints,
    startWave,
    targetingSpell,
    get towers() {
      return battle.towers.current;
    },
    get troops() {
      return battle.troops.current;
    },
    unitDragMoved,
    unitDragStart,
    waveStartConfirm,
  };

  const clearTouchCameraInteraction = useCallback(() => {
    setIsPanning(false);
    setPanStart(null);
    setPanStartOffset(null);
    setDraggingUnit(null);
    setUnitDragStart(null);
    setUnitDragMoved(false);
    setMoveTargetPos(null);
    setMoveTargetValid(false);
    setSelectedUnitMoveInfo(null);
  }, []);

  const getPinchMetrics = useCallback(() => {
    const [first, second] = [...activeTouchPointersRef.current.values()];
    if (!first || !second) {
      return null;
    }
    return {
      distance: Math.hypot(second.x - first.x, second.y - first.y),
      midpoint: {
        x: (first.x + second.x) / 2,
        y: (first.y + second.y) / 2,
      },
    };
  }, []);

  const handlePointerDown = useCallback(
    (event: React.PointerEvent<HTMLCanvasElement>) => {
      if (event.pointerType !== "touch") {
        handlePointerDownImpl(canvasEventParamsRef.current, event);
        return;
      }

      activeTouchPointersRef.current.set(event.pointerId, {
        x: event.clientX,
        y: event.clientY,
      });
      event.currentTarget.setPointerCapture(event.pointerId);

      const cameraGestureAllowed =
        !buildingTower &&
        !placingTroop &&
        !targetingSpell &&
        !repositioningTower;
      const metrics = getPinchMetrics();
      if (!cameraGestureAllowed || !metrics || metrics.distance < 8) {
        handlePointerDownImpl(canvasEventParamsRef.current, event);
        return;
      }

      for (const pointerId of activeTouchPointersRef.current.keys()) {
        suppressedTouchPointersRef.current.add(pointerId);
      }
      pinchGestureRef.current = {
        active: true,
        distance: metrics.distance,
        midpoint: metrics.midpoint,
      };
      clearTouchCameraInteraction();
      event.preventDefault();
    },
    [
      buildingTower,
      clearTouchCameraInteraction,
      getPinchMetrics,
      placingTroop,
      repositioningTower,
      targetingSpell,
    ]
  );

  const handleCanvasClick = useCallback(
    (event: React.PointerEvent<HTMLCanvasElement>) => {
      if (event.pointerType === "touch") {
        activeTouchPointersRef.current.delete(event.pointerId);
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
          event.currentTarget.releasePointerCapture(event.pointerId);
        }
        const shouldSuppressClick =
          pinchGestureRef.current.active ||
          suppressedTouchPointersRef.current.has(event.pointerId);
        suppressedTouchPointersRef.current.delete(event.pointerId);

        if (shouldSuppressClick) {
          if (activeTouchPointersRef.current.size < 2) {
            pinchGestureRef.current = {
              active: false,
              distance: 0,
              midpoint: null,
            };
            clearTouchCameraInteraction();
          }
          event.preventDefault();
          return;
        }
      }

      handleCanvasClickImpl(canvasEventParamsRef.current, event);
    },
    [clearTouchCameraInteraction]
  );

  const handleMouseMove = useCallback(
    (event: React.PointerEvent<HTMLCanvasElement>) => {
      if (
        event.pointerType === "touch" &&
        activeTouchPointersRef.current.has(event.pointerId)
      ) {
        activeTouchPointersRef.current.set(event.pointerId, {
          x: event.clientX,
          y: event.clientY,
        });

        if (pinchGestureRef.current.active) {
          const metrics = getPinchMetrics();
          const previous = pinchGestureRef.current;
          if (metrics && previous.midpoint && previous.distance >= 8) {
            const zoomFactor = metrics.distance / previous.distance;
            const deltaX = metrics.midpoint.x - previous.midpoint.x;
            const deltaY = metrics.midpoint.y - previous.midpoint.y;
            setCameraOffset((offset) => ({
              x: offset.x + deltaX / cameraZoomRef.current,
              y: offset.y + deltaY / cameraZoomRef.current,
            }));
            zoomCameraAtClientPoint(
              metrics.midpoint.x,
              metrics.midpoint.y,
              zoomFactor
            );
            pinchGestureRef.current = {
              active: true,
              distance: metrics.distance,
              midpoint: metrics.midpoint,
            };
          }
          event.preventDefault();
          return;
        }
      }

      handleMouseMoveImpl(canvasEventParamsRef.current, event);
    },
    [getPinchMetrics, setCameraOffset, zoomCameraAtClientPoint]
  );

  const handleCanvasPointerCancel = useCallback(
    (event: React.PointerEvent<HTMLCanvasElement>) => {
      activeTouchPointersRef.current.delete(event.pointerId);
      suppressedTouchPointersRef.current.delete(event.pointerId);
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
      if (activeTouchPointersRef.current.size < 2) {
        pinchGestureRef.current = {
          active: false,
          distance: 0,
          midpoint: null,
        };
        clearTouchCameraInteraction();
      }
    },
    [clearTouchCameraInteraction]
  );

  const handleCanvasPointerLeave = useCallback(() => {
    setHoveredWaveBubblePathKey(null);
  }, []);

  const handleBuildTouchDragMove = useCallback(
    (clientX: number, clientY: number, towerType: TowerType) =>
      handleBuildTouchDragMoveImpl(
        clientX,
        clientY,
        towerType,
        canvasRef,
        setDraggingTower,
        cachedCanvasRectRef
      ),
    []
  );

  const handleBuildTouchDragEnd = useCallback(
    (clientX: number, clientY: number) =>
      handleBuildTouchDragEndImpl(
        clientX,
        clientY,
        canvasRef,
        setDraggingTower,
        cachedCanvasRectRef
      ),
    []
  );

  const upgradeTowerParams = useMemo<UpgradeTowerParams>(
    () => ({
      activeWaveSpawnPaths,
      addParticles,
      gameEventLogRef,
      pawPointsRef,
      removePawPoints,
      selectedMap,
      setSelectedTower,
      setTowers,
      setTroops,
      towersRef,
    }),
    [
      towersRef,
      addParticles,
      removePawPoints,
      setTowers,
      setTroops,
      activeWaveSpawnPaths,
      selectedMap,
    ]
  );

  const upgradeTower = useCallback(
    (towerId: string, choice?: "A" | "B") =>
      upgradeTowerImpl(towerId, choice, upgradeTowerParams),
    [upgradeTowerParams]
  );

  const sellTowerParams = useMemo<SellTowerParams>(
    () => ({
      addParticles,
      addPawPoints,
      gameEventLogRef,
      removeTowerEntity,
      removeTroopsWhere,
      setSelectedTower,
      towers,
    }),
    [towers, addParticles, addPawPoints, removeTowerEntity, removeTroopsWhere]
  );

  const sellTower = useCallback(
    (towerId: string) => sellTowerImpl(towerId, sellTowerParams),
    [sellTowerParams]
  );
  const spellExecParams: SpellExecutionParams = useMemo(
    () => ({
      addParticles,
      addPawPoints,
      canAffordPawPoints,
      get enemies() {
        return battle.enemies.current;
      },
      executeTargetedSpellRef,
      gameEventLogRef,
      gameSpeed,
      hexWardRaisesRemainingRef,
      onEnemyKill,
      placingTroop,
      selectedMap,
      setEffects,
      setEnemies,
      setGoldSpellActive,
      setHexWardBlocksHealing,
      setHexWardDamageAmpPct,
      setHexWardEndTime,
      setHexWardRaiseCap,
      setHexWardRaisesRemaining,
      setHexWardTargetCount,
      setPaydayEndTime,
      setPaydayPawPointsEarned,
      setPlacingTroop,
      setSpells,
      setTargetingSpell,
      spellAutoAim,
      spellUpgradeLevels,
      get spells() {
        return battle.spells.current;
      },
      spendPawPoints,
      targetingSpell,
    }),
    [
      setSpells,
      hexWardRaisesRemainingRef,
      battle,
      selectedMap,
      gameSpeed,
      targetingSpell,
      placingTroop,
      spellUpgradeLevels,
      spellAutoAim,
      addParticles,
      canAffordPawPoints,
      spendPawPoints,
      addPawPoints,
      onEnemyKill,
      setEnemies,
      setEffects,
    ]
  );

  const castSpell = useCallback(
    (spellType: SpellType) => {
      castSpellImpl(spellExecParams, spellType);
    },
    [spellExecParams]
  );

  const toggleSpellAutoAim = useCallback(
    (spellType: SpellType) => {
      setSpellAutoAim((prev) => ({ ...prev, [spellType]: !prev[spellType] }));
    },
    [setSpellAutoAim]
  );

  const executeTargetedSpell = useCallback(
    (spellType: SpellType, centerWorldPos: Position) => {
      executeTargetedSpellImpl(spellExecParams, spellType, centerWorldPos);
    },
    [spellExecParams]
  );
  executeTargetedSpellRef.current = executeTargetedSpell;

  const upgradeSpell = useCallback(
    (spellType: SpellType) => upgradeSpellImpl(spellType, setProgress),
    [setProgress]
  );
  const downgradeSpell = useCallback(
    (spellType: SpellType) => downgradeSpellImpl(spellType, setProgress),
    [setProgress]
  );

  const toggleHeroSelection = useCallback(() => {
    setHero((prev) =>
      prev && !prev.dead ? { ...prev, selected: !prev.selected } : prev
    );
  }, [setHero]);
  const triggerHeroAbility = useCallback(() => {
    const activeHero = battle.hero.current;
    if (!activeHero) {
      return;
    }
    triggerHeroAbilityImpl({
      addParticles,
      addTroopEntities,
      addTroopEntity,
      enemies: battle.enemies.current,
      gameSpeed,
      hero: activeHero,
      onEnemyKill,
      selectedMap,
      setEffects,
      setEnemies,
      setHero,
      setTowers,
      setTroops,
    });
  }, [
    setHero,
    battle,
    selectedMap,
    addParticles,
    gameSpeed,
    onEnemyKill,
    addTroopEntities,
    addTroopEntity,
    setEffects,
    setEnemies,
    setTowers,
    setTroops,
  ]);

  // Auto-trigger hero ability when HP drops below 25% while actively attacking
  useEffect(() => {
    if (!hero?.abilityReady || hero.dead || hero.hp <= 0) {
      return;
    }
    if (!hero.aggroTarget) {
      return;
    }
    if (hero.hp < hero.maxHp * HERO_AUTO_ABILITY_HP_THRESHOLD) {
      triggerHeroAbility();
    }
  }, [
    hero?.hp,
    hero?.maxHp,
    hero?.abilityReady,
    hero?.dead,
    hero?.aggroTarget,
    triggerHeroAbility,
  ]);

  const battleResetDeps = useMemo<BattleResetDeps>(
    () => ({
      clearAllTimers,
      enemiesFirstAppearedRef,
      gameEndHandledRef,
      gameResetTimeRef,
      lastBarracksSpawnRef,
      lastSentinelStrikeRef,
      lastSunforgeBarrageRef,
      missileAutoAimRef,
      pausableTimeoutsRef,
      pausedAtRef,
      prevGameSpeedRef,
      setActiveSentinelTargetKey,
      setBattleOutcome,
      setBuildingTower,
      setCameraOffset,
      setCameraZoom,
      setCurrentWave,
      setDraggingTower,
      setEffects,
      setEnemies,
      setGameSpeed,
      setGameState,
      setGoldSpellActive,
      setHero,
      setInspectorActive,
      setIsPanning,
      setLevelStartTime,
      setLives,
      setNextWaveTimer,
      setPanStart,
      setPanStartOffset,
      setPawPoints,
      setPlacingTroop,
      setPreviousGameSpeed,
      setProjectiles,
      setRepositionPreviewPos,
      setRepositioningTower,
      setSelectedInspectEnemy,
      setSelectedTower,
      setSentinelTargets,
      setSpecialTowerHp,
      setSpells,
      setStarsEarned,
      setTargetingSpell,
      setTimeSpent,
      setTowers,
      setTroops,
      setWaveInProgress,
      sunforgeAimRef,
      totalPausedTimeRef,
    }),
    [
      setCameraZoom,
      setHero,
      pausedAtRef,
      pausableTimeoutsRef,
      setNextWaveTimer,
      totalPausedTimeRef,
      setSpells,
      setCameraOffset,
      clearAllTimers,
      setPawPoints,
      setEffects,
      setEnemies,
      setProjectiles,
      setTowers,
      setTroops,
    ]
  );

  const resetGame = useCallback(
    () => resetGameImpl(battleResetDeps, selectedMap),
    [battleResetDeps, selectedMap]
  );

  const retryLevel = useCallback(
    () => retryLevelImpl(battleResetDeps, selectedMap),
    [battleResetDeps, selectedMap]
  );

  const resetGameWithTransition = useCallback(() => setReturnToMap("menu"), []);
  const quitLevel = useCallback(() => setReturnToMap("setup"), []);
  const revealMap = () => {
    if (returnToMap === "brief") {
      setShowFreeplayDisclaimer(false);
      setSelectedMap("poe");
    } else {
      resetGame();
      if (returnToMap === "setup") {
        setGameState("setup");
      }
    }
    setReturnToMap("painting");
    setIsFreeplay(false);
    if (window.location.pathname !== "/") {
      window.history.replaceState(null, "", "/");
    }
  };

  const { devConfigMenu, handleDevModeChange } = useDevMenuSetup({
    addPawPoints,
    battleOutcome,
    clearAllTimers,
    clearEnemies,
    currentWave,
    devPerfEnabled,
    devPerfSnapshot,
    enemies,
    gameState,
    isDevMode,
    onEnemyKill,
    photoModeEnabled,
    progress,
    selectedMap,
    setCurrentWave,
    setDevPerfEnabled,
    setHoveredWaveBubblePathKey,
    setIsDevModeUnlocked,
    setLives,
    setNextWaveTimer,
    setPhotoModeEnabled,
    setProgress,
    setWaveInProgress,
    totalWaves,
    unlockLevel,
    waveInProgress,
  });

  const pendingStartWithRandomRef = useRef(false);
  const startWithRandomLoadout = useCallback(
    () =>
      startWithRandomLoadoutImpl(
        selectedHero,
        selectedSpells,
        setSelectedHero,
        setSelectedSpells,
        pendingStartWithRandomRef,
        HERO_OPTIONS,
        SPELL_OPTIONS
      ),
    [selectedHero, selectedSpells, setSelectedHero, setSelectedSpells]
  );

  const startFreeplay = () => {
    if (!selectedHero || selectedSpells.length < 3) {
      startWithRandomLoadout();
    } else {
      startBattle();
    }
  };

  useEffect(() => {
    if (
      pendingStartWithRandomRef.current &&
      selectedHero &&
      selectedSpells.length === 3
    ) {
      pendingStartWithRandomRef.current = false;
      startBattle();
    }
  }, [selectedHero, selectedSpells, startBattle]);

  // Wrap setGameState to intercept "playing" transitions through loading screen
  const setGameStateWithLoading = useCallback(
    (state: GameState) => {
      if (state === "playing") {
        startBattle();
      } else {
        setGameState(state);
      }
    },
    [startBattle, setGameState]
  );

  // Keep these siblings in the same slots so a handoff never restarts a loader.
  const selectedLevelData = LEVEL_DATA[selectedMap];
  const transitions = (
    <>
      <SceneTransitionOverlay
        visible={returnToMap !== null}
        onCovered={
          returnToMap && returnToMap !== "painting" ? revealMap : undefined
        }
      />
      <LoadingOverlay
        visible={battleLoading.active}
        fadeDurationMs={350}
        onCovered={battleLoading.onCovered}
      >
        <LoadingScreen
          progress={battleLoading.progress}
          levelId={selectedMap}
          levelName={selectedLevelData?.name}
          theme={resolveLoadingTheme(
            selectedLevelData?.theme,
            selectedLevelData?.levelKind
          )}
          onBack={gameState === "playing" ? undefined : cancelBattle}
        />
      </LoadingOverlay>
    </>
  );

  if (
    showFreeplayDisclaimer &&
    (gameState === "menu" || gameState === "setup")
  ) {
    return (
      <>
        {transitions}
        <FreeplayDisclaimer
          levelId={selectedMap}
          isFreeplay={isFreeplay}
          onStart={startFreeplay}
          onBack={() => setReturnToMap("brief")}
        />
      </>
    );
  }

  // The page shell covers the initial map render until its first frame.
  if (gameState === "menu" || gameState === "setup") {
    return (
      <>
        {transitions}
        <WorldMap
          onReady={handleMapReady}
          setGameState={setGameStateWithLoading}
          setSelectedMap={setSelectedMap}
          selectedHero={selectedHero}
          setSelectedHero={setSelectedHero}
          selectedSpells={selectedSpells}
          setSelectedSpells={setSelectedSpells}
          availableSpellStars={availableSpellStars}
          totalSpellStarsEarned={totalStarsEarned}
          spentSpellStars={spentSpellStars}
          spellUpgradeLevels={spellUpgradeLevels}
          upgradeSpell={upgradeSpell}
          downgradeSpell={downgradeSpell}
          spellAutoAim={spellAutoAim}
          onToggleSpellAutoAim={toggleSpellAutoAim}
          unlockedMaps={unlockedMaps}
          levelStars={levelStars}
          levelStats={levelStats}
          customLevels={customLevels}
          onSaveCustomLevel={upsertCustomLevel}
          onDeleteCustomLevel={deleteCustomLevel}
          gameState={gameState}
          onStartWithRandomLoadout={startWithRandomLoadout}
          isDevMode={isDevMode}
          onDevModeChange={handleDevModeChange}
          onFreeplayRequest={handleFreeplayRequest}
        />
        {devConfigMenu}
      </>
    );
  }
  // Main game view (battle overlay stays on top without leaving this view)
  const { width, height, dpr } = getCanvasDimensions();
  const { fadeOverlayBackground, levelAllowedTowers } =
    computeBattleTheme(selectedMap);
  const currentLevelStats = levelStats?.[selectedMap] || {};

  return (
    <>
      {transitions}
      <BattleUI
        canvasRef={canvasRef}
        bgCanvasRef={bgCanvasRef}
        backdropCanvasRef={backdropCanvasRef}
        containerRef={containerRef}
        isTouchDeviceRef={isTouchDeviceRef}
        width={width}
        height={height}
        dpr={dpr}
        handlePointerDown={handlePointerDown}
        handleCanvasClick={handleCanvasClick}
        handleMouseMove={handleMouseMove}
        handleCanvasPointerCancel={handleCanvasPointerCancel}
        handleCanvasPointerLeave={handleCanvasPointerLeave}
        fadeOverlayBackground={fadeOverlayBackground}
        isPanning={isPanning}
        repositioningTower={repositioningTower}
        hoveredWaveBubblePathKey={hoveredWaveBubblePathKey}
        selectedMap={selectedMap}
        battleOutcome={battleOutcome}
        isFreeplay={isFreeplay}
        pauseLocked={pauseLocked}
        cameraModeActive={cameraModeActive}
        pawPoints={pawPoints}
        lives={lives}
        currentWave={currentWave}
        totalWaves={totalWaves}
        gameSpeed={gameSpeed}
        setGameSpeed={setGameSpeed}
        goldSpellActive={goldSpellActive}
        paydayEndTime={paydayEndTime}
        paydayPawPointsEarned={paydayPawPointsEarned}
        hexWardEndTime={hexWardEndTime}
        hexWardTargetCount={hexWardTargetCount}
        hexWardRaiseCap={hexWardRaiseCap}
        hexWardRaisesRemaining={hexWardRaisesRemaining}
        hexWardDamageAmpPct={hexWardDamageAmpPct}
        hexWardBlocksHealing={hexWardBlocksHealing}
        eatingClubIncomeEvents={eatingClubIncomeEvents}
        onEatingClubEventComplete={(id) =>
          setEatingClubIncomeEvents((prev) => prev.filter((e) => e.id !== id))
        }
        bountyIncomeEvents={bountyIncomeEvents}
        onBountyEventComplete={(id) =>
          setBountyIncomeEvents((prev) => prev.filter((e) => e.id !== id))
        }
        leakedBountyEvents={leakedBountyEvents}
        onLeakedBountyEventComplete={(id) =>
          setLeakedBountyEvents((prev) => prev.filter((e) => e.id !== id))
        }
        inspectorActive={inspectorActive}
        setInspectorActive={setInspectorActive}
        selectedInspectEnemy={selectedInspectEnemy}
        setSelectedInspectEnemy={setSelectedInspectEnemy}
        selectedInspectTroop={selectedInspectTroop}
        setSelectedInspectTroop={setSelectedInspectTroop}
        selectedInspectHero={selectedInspectHero}
        setSelectedInspectHero={setSelectedInspectHero}
        hoveredInspectDecoration={hoveredInspectDecoration}
        quitLevel={quitLevel}
        retryLevel={retryLevel}
        onTogglePhotoMode={toggleCameraMode}
        onToggleDevMenu={() => setDevMenuOpen((p) => !p)}
        devMenuOpen={devMenuOpen}
        setCameraOffset={setCameraOffset}
        setCameraZoom={setCameraZoom}
        cameraOffsetRef={cameraOffsetRef}
        cameraZoomRef={cameraZoomRef}
        selectedLevelData={selectedLevelData}
        handleCameraModeCapture={handleCameraModeCapture}
        exitCameraMode={exitCameraMode}
        towers={towers}
        setTowers={setTowers}
        enemies={enemies}
        troops={troops}
        setTroops={setTroops}
        hero={hero}
        spells={spells}
        spellUpgradeLevels={spellUpgradeLevels}
        selectedTower={selectedTower}
        setSelectedTower={setSelectedTower}
        hoveredTower={hoveredTower}
        setHoveredTower={setHoveredTower}
        hoveredHero={hoveredHero}
        mousePos={publishedMousePos}
        upgradeTower={upgradeTower}
        sellTower={sellTower}
        setMissileMortarTargetingId={setMissileMortarTargetingId}
        placingTroop={placingTroop}
        targetingSpell={targetingSpell}
        activeSentinelTargetKey={activeSentinelTargetKey}
        missileMortarTargetingId={missileMortarTargetingId}
        hoveredSpecialTower={hoveredSpecialTower}
        specialTowerHp={specialTowerHp}
        sentinelTargets={sentinelTargets}
        getSpecialTowerKey={getSpecialTowerKey}
        hoveredLandmark={hoveredLandmark}
        hoveredHazardType={hoveredHazardType}
        previousGameSpeed={previousGameSpeed}
        setPreviousGameSpeed={setPreviousGameSpeed}
        showTutorial={showTutorial}
        encounterQueue={encounterQueue}
        encounterIndex={encounterIndex}
        encounterExiting={encounterExiting}
        encounterAutoDismissMs={ENCOUNTER_AUTO_DISMISS_MS}
        handleEncounterAcknowledge={handleEncounterAcknowledge}
        devConfigMenu={devConfigMenu}
        gameEventLog={gameEventLog}
        setDevMenuOpen={setDevMenuOpen}
        spellAutoAim={spellAutoAim}
        toggleSpellAutoAim={toggleSpellAutoAim}
        toggleHeroSelection={toggleHeroSelection}
        triggerHeroAbility={triggerHeroAbility}
        castSpell={castSpell}
        buildingTower={buildingTower}
        setBuildingTower={setBuildingTower}
        setIsBuildDragging={setIsBuildDragging}
        setHoveredBuildTower={setHoveredBuildTower}
        setDraggingTower={setDraggingTower}
        handleBuildTouchDragMove={handleBuildTouchDragMove}
        handleBuildTouchDragEnd={handleBuildTouchDragEnd}
        levelAllowedTowers={levelAllowedTowers}
        levelStartTime={levelStartTime}
        totalPausedTimeRef={totalPausedTimeRef}
        starsEarned={starsEarned}
        timeSpent={timeSpent}
        currentLevelStats={currentLevelStats}
        resetGame={resetGameWithTransition}
        progress={progress}
        handleTutorialComplete={handleTutorialComplete}
        handleTutorialSkip={handleTutorialSkip}
        selectedHero={selectedHero}
        selectedSpells={selectedSpells}
        handleTutorialHeroChange={handleTutorialHeroChange}
        handleTutorialSpellToggle={handleTutorialSpellToggle}
      />
    </>
  );
}
