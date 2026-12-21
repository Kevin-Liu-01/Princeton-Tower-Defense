"use client";

import {
  Timer,
  Zap,
  ChevronsUp,
  CircleDollarSign,
  Users,
  X,
  Swords,
  Target,
  Gauge,
  Crosshair,
  CoinsIcon,
  Snowflake,
  Sparkles,
  Flame,
  TrendingUp,
  TrendingDown,
  BowArrow,
  Music,
  Focus,
  Mountain,
  Amphora,
  UserPlus,
  Repeat,
  CircleDot,
  Shield,
  Radar,
  EyeOff,
  AlertTriangle,
  Ban,
  Lock,
  Fence,
  Flag,
  Rocket,
} from "lucide-react";
import React from "react";

import {
  STATION_TROOP_RANGE,
  TOWER_DATA,
  TROOP_DATA,
  TOWER_TAGS,
  TOWER_ROLE_STYLES,
} from "../../constants";
import {
  calculateTowerStats,
  getUpgradeCost,
  TOWER_STATS,
} from "../../constants/towerStats";
import { getTowerGarrison } from "../../game/towerGarrison";
import { useMediaQuery } from "../../hooks/useMediaQuery";
import {
  getTowerFoundationSize,
  getTowerVisualMetrics,
} from "../../rendering/towers/towerHelpers";
import { TowerSprite, TroopSprite } from "../../sprites";
import type { Tower, Position } from "../../types";
import { CircleActionButton } from "./primitives/CircleActionButton";
import { TagBadge } from "./primitives/TagBadge";
import { useResponsiveSizes } from "./system/hooks";
import { PANEL, GOLD, panelGradient } from "./system/theme";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface TowerUpgradePanelProps {
  tower: Tower;
  screenPos: Position;
  pawPoints: number;
  cameraZoom?: number;
  upgradeTower: (towerId: string, choice?: "A" | "B") => void;
  sellTower: (towerId: string) => void;
  onClose: () => void;
  onRetargetMissile?: (towerId: string) => void;
  onToggleMissileAutoAim?: (towerId: string) => void;
  onRallyTroops?: (towerId: string) => void;
}

interface ActionButtonDef {
  id: string;
  angle: number;
  icon: React.ReactNode;
  label: string;
  subLabel?: string;
  tooltip?: string;
  onClick: () => void;
  disabled?: boolean;
  borderColor: string;
  glowColor: string;
  bgGradient: string;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const DEG_TO_RAD = Math.PI / 180;

function getUpgradeIcons(towerType: string): {
  A: React.ReactNode;
  B: React.ReactNode;
} {
  const map: Record<string, { A: React.ReactNode; B: React.ReactNode }> = {
    arch: { A: <BowArrow size={18} />, B: <Music size={18} /> },
    cannon: { A: <Repeat size={18} />, B: <Flame size={18} /> },
    club: { A: <Amphora size={18} />, B: <UserPlus size={18} /> },
    lab: { A: <Focus size={18} />, B: <Zap size={18} /> },
    library: { A: <Mountain size={18} />, B: <Snowflake size={18} /> },
    station: { A: <CircleDot size={18} />, B: <Shield size={18} /> },
  };
  return map[towerType] || { A: <Zap size={18} />, B: <Shield size={18} /> };
}

function buildActionButtons(
  tower: Tower,
  towerData: (typeof TOWER_DATA)[keyof typeof TOWER_DATA],
  upgradeCost: number,
  sellValue: number,
  pawPoints: number,
  upgradeTower: (id: string, choice?: "A" | "B") => void,
  sellTower: (id: string) => void,
  onToggleMissileAutoAim?: (id: string) => void,
  onRetargetMissile?: (id: string) => void,
  onRallyTroops?: (id: string) => void
): ActionButtonDef[] {
  const buttons: ActionButtonDef[] = [];
  const icons = getUpgradeIcons(tower.type);

  // --- Upgrade buttons ---
  if (tower.level <= 2) {
    buttons.push({
      angle: 30,
      bgGradient: "linear-gradient(180deg, #166534 0%, #14532d 100%)",
      borderColor: "rgba(34,197,94,0.7)",
      disabled: pawPoints < upgradeCost,
      glowColor: "rgba(34,197,94,0.3)",
      icon: <ChevronsUp size={22} className="text-green-200" />,
      id: "upgrade",
      label: `Level ${tower.level + 1}`,
      onClick: () => upgradeTower(tower.id),
      subLabel: `${upgradeCost} PP`,
    });
  }

  if (tower.level === 3) {
    buttons.push({
      angle: -140,
      bgGradient: "linear-gradient(180deg, #991b1b 0%, #7f1d1d 100%)",
      borderColor: "rgba(239,68,68,0.7)",
      disabled: pawPoints < upgradeCost,
      glowColor: "rgba(239,68,68,0.3)",
      icon: <span className="text-red-200">{icons.A}</span>,
      id: "upgradeA",
      label: towerData.upgrades.A.name,
      onClick: () => upgradeTower(tower.id, "A"),
      subLabel: `${upgradeCost} PP`,
      tooltip: towerData.upgrades.A.effect,
    });
    buttons.push({
      angle: -40,
      bgGradient: "linear-gradient(180deg, #1e3a8a 0%, #1e40af 100%)",
      borderColor: "rgba(59,130,246,0.7)",
      disabled: pawPoints < upgradeCost,
      glowColor: "rgba(59,130,246,0.3)",
      icon: <span className="text-blue-200">{icons.B}</span>,
      id: "upgradeB",
      label: towerData.upgrades.B.name,
      onClick: () => upgradeTower(tower.id, "B"),
      subLabel: `${upgradeCost} PP`,
      tooltip: towerData.upgrades.B.effect,
    });
  }

  if (tower.level === 4 && tower.upgrade && !tower.capstone) {
    const capstone = TOWER_STATS[tower.type]?.upgrades[tower.upgrade].capstone;
    if (capstone) {
      buttons.push({
        angle: -90,
        bgGradient: "linear-gradient(180deg, #92400e 0%, #451a03 100%)",
        borderColor: "rgba(251,191,36,0.85)",
        disabled: pawPoints < capstone.cost,
        glowColor: "rgba(251,191,36,0.4)",
        icon: <Sparkles size={20} className="text-amber-100" />,
        id: "capstone",
        label: capstone.name,
        onClick: () => upgradeTower(tower.id),
        subLabel: `${capstone.cost} PP`,
        tooltip: capstone.effect,
      });
    }
  }

  // --- Mortar special buttons (bottom-right quadrant) ---
  if (tower.type === "mortar" && tower.level === 4 && tower.upgrade === "A") {
    const isAutoAim = tower.mortarAutoAim !== false;
    const hasRetarget = onRetargetMissile && !isAutoAim;
    if (onToggleMissileAutoAim) {
      buttons.push({
        angle: hasRetarget ? -8 : 30,
        bgGradient: isAutoAim
          ? "linear-gradient(180deg, #3a2a1a 0%, #1a1008 100%)"
          : "linear-gradient(180deg, #1a3a1a 0%, #0a200a 100%)",
        borderColor: isAutoAim ? "rgba(180,140,60,0.5)" : "rgba(0,200,100,0.6)",
        glowColor: isAutoAim ? "rgba(180,140,60,0.2)" : "rgba(0,200,100,0.3)",
        icon: (
          <Focus
            size={18}
            className={isAutoAim ? "text-amber-300" : "text-green-300"}
          />
        ),
        id: "autoaim",
        label: isAutoAim ? "Manual" : "Auto-Aim",
        onClick: () => onToggleMissileAutoAim(tower.id),
      });
    }
    if (hasRetarget) {
      buttons.push({
        angle: 45,
        bgGradient: "linear-gradient(180deg, #4a2000 0%, #2a1000 100%)",
        borderColor: "rgba(255,100,0,0.6)",
        glowColor: "rgba(255,100,0,0.3)",
        icon: <Crosshair size={18} className="text-orange-300" />,
        id: "retarget",
        label: "Retarget",
        onClick: () => onRetargetMissile!(tower.id),
      });
    }
  }

  // Upgrades occupy the upper arc at levels 3 and 4.
  if (getTowerGarrison(tower)) {
    buttons.push({
      angle: buttons.some((button) => button.angle < 0) ? 30 : -90,
      bgGradient: "linear-gradient(180deg, #064e3b 0%, #022c22 100%)",
      borderColor: "rgba(52,211,153,0.65)",
      glowColor: "rgba(52,211,153,0.3)",
      icon: <Flag size={18} className="text-emerald-200" />,
      id: "deploy",
      label: "Rally",
      disabled: !tower.currentTroopCount,
      tooltip: tower.currentTroopCount
        ? "Select your defenders, then choose a road position."
        : "Your defenders are preparing to deploy.",
      onClick: () => onRallyTroops?.(tower.id),
    });
  }

  // --- Sell button (bottom-left) ---
  buttons.push({
    angle: 150,
    bgGradient: `linear-gradient(180deg, ${PANEL.bgWarmLight} 0%, ${PANEL.bgDark} 100%)`,
    borderColor: GOLD.border35,
    glowColor: "rgba(180,140,60,0.25)",
    icon: <CircleDollarSign size={18} className="text-amber-300" />,
    id: "sell",
    label: "Sell",
    onClick: () => sellTower(tower.id),
    subLabel: `+${sellValue} PP`,
  });

  return buttons;
}

// ---------------------------------------------------------------------------
// Elaborate Ring (SVG)
// ---------------------------------------------------------------------------

function ElaborateRing({
  cx,
  cy,
  radius,
  buttons,
}: {
  cx: number;
  cy: number;
  radius: number;
  buttons: ActionButtonDef[];
}) {
  const outerR = radius + 12;
  const pad = 4;
  const size = (outerR + pad) * 2;
  const c = size / 2;

  return (
    <svg
      className="fixed pointer-events-none"
      style={{
        height: size,
        left: cx - size / 2,
        top: cy - size / 2,
        width: size,
        zIndex: 199,
      }}
      viewBox={`0 0 ${size} ${size}`}
    >
      <defs>
        <filter id="ringGlow">
          <feGaussianBlur stdDeviation="4" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Glow halo behind main ring */}
      <circle
        cx={c}
        cy={c}
        r={radius}
        fill="none"
        stroke="rgba(255,215,0,0.12)"
        strokeWidth="8"
        filter="url(#ringGlow)"
      />

      {/* Outer spinning dashed ring */}
      <circle
        cx={c}
        cy={c}
        r={outerR}
        fill="none"
        stroke="rgba(255,215,0,0.18)"
        strokeWidth="1"
        strokeDasharray="10 6"
      >
        <animateTransform
          attributeName="transform"
          type="rotate"
          from={`0 ${c} ${c}`}
          to={`360 ${c} ${c}`}
          dur="30s"
          repeatCount="indefinite"
        />
      </circle>

      {/* Counter-rotating inner dashed ring */}
      <circle
        cx={c}
        cy={c}
        r={radius - 6}
        fill="none"
        stroke="rgba(255,215,0,0.1)"
        strokeWidth="0.75"
        strokeDasharray="4 8"
      >
        <animateTransform
          attributeName="transform"
          type="rotate"
          from={`360 ${c} ${c}`}
          to={`0 ${c} ${c}`}
          dur="20s"
          repeatCount="indefinite"
        />
      </circle>

      {/* Main solid ring */}
      <circle
        cx={c}
        cy={c}
        r={radius}
        fill="none"
        stroke="rgba(255,215,0,0.5)"
        strokeWidth="2.5"
      />

      {/* Inner subtle ring */}
      <circle
        cx={c}
        cy={c}
        r={radius - 4}
        fill="none"
        stroke="rgba(255,215,0,0.15)"
        strokeWidth="1"
      />

      {/* Decorative tick marks at button positions */}
      {buttons.map((btn) => {
        const rad = btn.angle * DEG_TO_RAD;
        const inner = radius - 5;
        const outer = radius + 5;
        return (
          <line
            key={btn.id}
            x1={c + Math.cos(rad) * inner}
            y1={c + Math.sin(rad) * inner}
            x2={c + Math.cos(rad) * outer}
            y2={c + Math.sin(rad) * outer}
            stroke="rgba(255,215,0,0.4)"
            strokeWidth="2"
            strokeLinecap="round"
          />
        );
      })}

      {/* Small ornamental dots between ticks */}
      {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
        const rad = deg * DEG_TO_RAD;
        return (
          <circle
            key={deg}
            cx={c + Math.cos(rad) * radius}
            cy={c + Math.sin(rad) * radius}
            r={1.5}
            fill="rgba(255,215,0,0.2)"
          />
        );
      })}
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Main Component
// ---------------------------------------------------------------------------

export const TowerUpgradePanel: React.FC<TowerUpgradePanelProps> = ({
  tower,
  screenPos,
  pawPoints,
  cameraZoom = 1,
  upgradeTower,
  sellTower,
  onClose,
  onRetargetMissile,
  onToggleMissileAutoAim,
  onRallyTroops,
}) => {
  const sizes = useResponsiveSizes();
  const isMobile = useMediaQuery("(max-width: 639px)");
  const panelRef = React.useRef<HTMLDivElement>(null);
  const [measuredHeight, setMeasuredHeight] = React.useState(0);

  React.useEffect(() => {
    const el = panelRef.current;
    if (!el) {
      return;
    }
    const ro = new ResizeObserver(([entry]) => {
      const h = entry.contentRect.height;
      setMeasuredHeight((prev) => (Math.abs(h - prev) > 5 ? h : prev));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const towerData = TOWER_DATA[tower.type];
  const towerStatsDef = TOWER_STATS[tower.type];

  const upgradeCost = getUpgradeCost(
    tower.type,
    tower.level,
    tower.upgrade,
    tower.capstone
  );

  const baseCost = TOWER_DATA[tower.type].cost;
  const level2Cost =
    tower.level >= 2 ? TOWER_STATS[tower.type]?.levels[2]?.cost || 150 : 0;
  const level3Cost =
    tower.level >= 3 ? TOWER_STATS[tower.type]?.levels[3]?.cost || 250 : 0;
  const level4Cost =
    tower.level >= 4 ? TOWER_STATS[tower.type]?.level4Cost || 400 : 0;
  const capstoneCost =
    tower.capstone && tower.upgrade
      ? TOWER_STATS[tower.type]?.upgrades[tower.upgrade].capstone.cost || 0
      : 0;
  const totalInvested =
    baseCost + level2Cost + level3Cost + level4Cost + capstoneCost;
  const sellValue = Math.round(totalInvested * 0.7);

  const baseStats = calculateTowerStats(
    tower.type,
    tower.level,
    tower.upgrade,
    1,
    1,
    tower.capstone
  );
  const rangeBoost = tower.rangeBoost || 1;
  const damageBoost = tower.damageBoost || 1;
  const attackSpeedBoost = tower.attackSpeedBoost || 1;
  const buffedStats = calculateTowerStats(
    tower.type,
    tower.level,
    tower.upgrade,
    rangeBoost,
    damageBoost,
    tower.capstone
  );
  const nextStats =
    tower.level < 4
      ? calculateTowerStats(tower.type, tower.level + 1, undefined, 1, 1)
      : null;
  const hasRangeBuff = rangeBoost > 1;
  const hasDamageBuff = damageBoost > 1;
  const hasAttackSpeedBuff = attackSpeedBoost > 1;

  const now = Date.now();
  const activeDebuffs = tower.debuffs?.filter((d) => d.until > now) || [];
  let attackSpeedDebuff = 0;
  let damageDebuff = 0;
  let rangeDebuff = 0;
  for (const debuff of activeDebuffs) {
    switch (debuff.type) {
      case "slow": {
        attackSpeedDebuff = Math.max(attackSpeedDebuff, debuff.intensity);
        break;
      }
      case "weaken": {
        damageDebuff = Math.max(damageDebuff, debuff.intensity);
        break;
      }
      case "blind": {
        rangeDebuff = Math.max(rangeDebuff, debuff.intensity);
        break;
      }
    }
  }
  const hasSpeedDebuff = attackSpeedDebuff > 0;
  const hasDamageDebuff = damageDebuff > 0;
  const hasRangeDebuff = rangeDebuff > 0;

  // Stats already shown in the tower-specific upgrade detail section — skip in top grid
  const upgradeDetailKeys = new Set<string>();
  if (tower.level === 4 && tower.upgrade) {
    const t = tower.type;
    const u = tower.upgrade;
    if (t === "library" && u === "A") {
      upgradeDetailKeys.add("slow");
      upgradeDetailKeys.add("splash");
    }
    if (t === "library" && u === "B") {
      upgradeDetailKeys.add("slow");
      upgradeDetailKeys.add("stun");
    }
    if (t === "cannon" && u === "B") {
      upgradeDetailKeys.add("burn");
    }
    if (t === "lab" && u === "B") {
      upgradeDetailKeys.add("chain");
    }
    if (t === "arch" && u === "A") {
      upgradeDetailKeys.add("stun");
      upgradeDetailKeys.add("crescendo");
    }
    if (t === "arch" && u === "B") {
      upgradeDetailKeys.add("crescendo");
    }
    if (t === "mortar" && u === "A") {
      upgradeDetailKeys.add("splash");
    }
    if (t === "mortar" && u === "B") {
      upgradeDetailKeys.add("burn");
      upgradeDetailKeys.add("splash");
    }
  }

  // ---- Stats array ----
  const statsToShow: {
    key: string;
    label: string;
    icon: React.ReactNode;
    value: number | string;
    buffedValue?: number | string;
    debuffedValue?: number | string;
    nextValue?: number | string;
    isBoosted?: boolean;
    isDebuffed?: boolean;
    boostAmount?: number;
    debuffAmount?: number;
    colSpan?: number;
    colorClass: string;
    buffColorClass: string;
    debuffColorClass: string;
  }[] = [];

  if (baseStats.damage > 0) {
    const debuffedDamage = hasDamageDebuff
      ? Math.floor(buffedStats.damage * (1 - damageDebuff))
      : undefined;
    statsToShow.push({
      boostAmount: hasDamageBuff
        ? Math.round((damageBoost - 1) * 100)
        : undefined,
      buffColorClass: "bg-orange-950/60 border-orange-500/70 text-orange-400",
      buffedValue: hasDamageBuff ? Math.floor(buffedStats.damage) : undefined,
      colorClass: "bg-red-950/60 border-red-800/50 text-red-400",
      debuffAmount: hasDamageDebuff
        ? Math.round(damageDebuff * 100)
        : undefined,
      debuffColorClass: "bg-rose-950/60 border-rose-500/70 text-rose-400",
      debuffedValue: debuffedDamage,
      icon: <Swords size={14} />,
      isBoosted: hasDamageBuff,
      isDebuffed: hasDamageDebuff,
      key: "damage",
      label: "Damage",
      nextValue:
        nextStats && nextStats.damage > baseStats.damage
          ? Math.floor(nextStats.damage)
          : undefined,
      value: Math.floor(baseStats.damage),
    });
  }

  if (baseStats.range > 0 && tower.type !== "club") {
    const debuffedRange = hasRangeDebuff
      ? Math.floor(buffedStats.range * (1 - rangeDebuff))
      : undefined;
    statsToShow.push({
      boostAmount: hasRangeBuff
        ? Math.round((rangeBoost - 1) * 100)
        : undefined,
      buffColorClass: "bg-cyan-950/60 border-cyan-500/70 text-cyan-400",
      buffedValue: hasRangeBuff ? Math.floor(buffedStats.range) : undefined,
      colorClass: "bg-blue-950/60 border-blue-800/50 text-blue-400",
      debuffAmount: hasRangeDebuff ? Math.round(rangeDebuff * 100) : undefined,
      debuffColorClass: "bg-purple-950/60 border-purple-500/70 text-purple-400",
      debuffedValue: debuffedRange,
      icon: <Radar size={14} />,
      isBoosted: hasRangeBuff,
      isDebuffed: hasRangeDebuff,
      key: "range",
      label: "Range",
      nextValue:
        nextStats && nextStats.range > baseStats.range
          ? Math.floor(nextStats.range)
          : undefined,
      value: Math.floor(baseStats.range),
    });
  }

  if (baseStats.attackSpeed > 0) {
    const buffedAttackSpeedMs = hasAttackSpeedBuff
      ? Math.max(60, Math.floor(baseStats.attackSpeed / attackSpeedBoost))
      : undefined;
    const speedBaseForDebuff = buffedAttackSpeedMs ?? baseStats.attackSpeed;
    const debuffedSpeed = hasSpeedDebuff
      ? Math.floor(speedBaseForDebuff / (1 - attackSpeedDebuff))
      : undefined;
    statsToShow.push({
      boostAmount: hasAttackSpeedBuff
        ? Math.round((attackSpeedBoost - 1) * 100)
        : undefined,
      buffColorClass: "bg-indigo-950/60 border-indigo-500/70 text-indigo-300",
      buffedValue: buffedAttackSpeedMs
        ? `${(buffedAttackSpeedMs / 1000).toFixed(2)}s`
        : undefined,
      colorClass: "bg-green-950/60 border-green-800/50 text-green-400",
      debuffAmount: hasSpeedDebuff
        ? Math.round(attackSpeedDebuff * 100)
        : undefined,
      debuffColorClass: "bg-blue-950/60 border-blue-500/70 text-blue-400",
      debuffedValue: debuffedSpeed
        ? `${(debuffedSpeed / 1000).toFixed(1)}s`
        : undefined,
      icon: <Gauge size={14} />,
      isBoosted: hasAttackSpeedBuff,
      isDebuffed: hasSpeedDebuff,
      key: "speed",
      label: "Speed",
      nextValue:
        nextStats &&
        nextStats.attackSpeed !== baseStats.attackSpeed &&
        nextStats.attackSpeed > 0
          ? `${(nextStats.attackSpeed / 1000).toFixed(1)}s`
          : undefined,
      value: `${(baseStats.attackSpeed / 1000).toFixed(1)}s`,
    });
  }

  if (
    baseStats.slowAmount &&
    baseStats.slowAmount > 0 &&
    !upgradeDetailKeys.has("slow")
  ) {
    statsToShow.push({
      buffColorClass: "bg-purple-950/60 border-purple-500/70 text-purple-400",
      colorClass: "bg-purple-950/60 border-purple-800/50 text-purple-400",
      debuffColorClass: "bg-rose-950/60 border-rose-500/70 text-rose-400",
      icon: <Snowflake size={14} />,
      key: "slow",
      label: "Slow",
      nextValue:
        nextStats &&
        nextStats.slowAmount &&
        nextStats.slowAmount > baseStats.slowAmount
          ? `${Math.round(nextStats.slowAmount * 100)}%`
          : undefined,
      value: `${Math.round(baseStats.slowAmount * 100)}%`,
    });
  }

  if (
    baseStats.chainTargets &&
    baseStats.chainTargets > 1 &&
    !upgradeDetailKeys.has("chain")
  ) {
    const isLabChain = tower.type === "lab";
    statsToShow.push({
      buffColorClass: isLabChain
        ? "bg-cyan-950/60 border-cyan-500/70 text-cyan-400"
        : "bg-yellow-950/60 border-yellow-500/70 text-yellow-400",
      colorClass: isLabChain
        ? "bg-cyan-950/60 border-cyan-800/50 text-cyan-400"
        : "bg-yellow-950/60 border-yellow-800/50 text-yellow-400",
      debuffColorClass: "bg-rose-950/60 border-rose-500/70 text-rose-400",
      icon: isLabChain ? <Zap size={14} /> : <Users size={14} />,
      key: "chain",
      label: isLabChain ? "Chains" : "Targets",
      nextValue:
        nextStats &&
        nextStats.chainTargets &&
        nextStats.chainTargets > baseStats.chainTargets
          ? `${nextStats.chainTargets}`
          : undefined,
      value: `${baseStats.chainTargets}`,
    });
  }

  if (
    baseStats.splashRadius &&
    baseStats.splashRadius > 0 &&
    !upgradeDetailKeys.has("splash")
  ) {
    statsToShow.push({
      buffColorClass: "bg-orange-950/60 border-orange-500/70 text-orange-400",
      colorClass: "bg-orange-950/60 border-orange-800/50 text-orange-400",
      debuffColorClass: "bg-rose-950/60 border-rose-500/70 text-rose-400",
      icon: <Target size={14} />,
      key: "splash",
      label: "Splash",
      value: Math.floor(baseStats.splashRadius),
    });
  }

  if (
    baseStats.stunChance &&
    baseStats.stunChance > 0 &&
    !upgradeDetailKeys.has("stun")
  ) {
    statsToShow.push({
      buffColorClass: "bg-indigo-950/60 border-indigo-500/70 text-indigo-400",
      colorClass: "bg-indigo-950/60 border-indigo-800/50 text-indigo-400",
      debuffColorClass: "bg-rose-950/60 border-rose-500/70 text-rose-400",
      icon: <Snowflake size={14} />,
      key: "stun",
      label: "Freeze",
      value: `${Math.round(baseStats.stunChance * 100)}%`,
    });
  }

  if (
    baseStats.burnDamage &&
    baseStats.burnDamage > 0 &&
    !upgradeDetailKeys.has("burn")
  ) {
    statsToShow.push({
      buffColorClass: "bg-red-950/60 border-red-500/70 text-red-400",
      colorClass: "bg-red-950/60 border-red-800/50 text-red-400",
      debuffColorClass: "bg-rose-950/60 border-rose-500/70 text-rose-400",
      icon: <Flame size={14} />,
      key: "burn",
      label: "Burn",
      value: `${baseStats.burnDamage}/s`,
    });
  }

  if (
    baseStats.crescendoMaxStacks &&
    baseStats.crescendoMaxStacks > 0 &&
    !upgradeDetailKeys.has("crescendo")
  ) {
    const currentStacks = tower.crescendoStacks || 0;
    statsToShow.push({
      buffColorClass:
        "bg-emerald-950/60 border-emerald-500/70 text-emerald-400",
      colorClass: "bg-emerald-950/60 border-emerald-800/50 text-emerald-400",
      debuffColorClass: "bg-rose-950/60 border-rose-500/70 text-rose-400",
      icon: <Music size={14} />,
      key: "crescendo",
      label: "Crescendo",
      nextValue:
        nextStats &&
        nextStats.crescendoMaxStacks &&
        nextStats.crescendoMaxStacks > baseStats.crescendoMaxStacks
          ? `${nextStats.crescendoMaxStacks}`
          : undefined,
      value: `${currentStacks}/${baseStats.crescendoMaxStacks}`,
    });
  }

  if (tower.type === "station") {
    const baseDeployRange =
      TOWER_DATA.station.spawnRange || STATION_TROOP_RANGE;
    const boostedDeployRange = Math.floor(baseDeployRange * rangeBoost);
    statsToShow.push({
      boostAmount: hasRangeBuff
        ? Math.round((rangeBoost - 1) * 100)
        : undefined,
      buffColorClass: "bg-cyan-950/60 border-cyan-500/70 text-cyan-400",
      buffedValue: hasRangeBuff ? boostedDeployRange : undefined,
      colSpan: 2,
      colorClass: "bg-orange-950/60 border-orange-800/50 text-orange-400",
      debuffColorClass: "bg-rose-950/60 border-rose-500/70 text-rose-400",
      icon: <Fence size={14} />,
      isBoosted: hasRangeBuff,
      key: "deployRange",
      label: "Deploy",
      value: baseDeployRange,
    });
  }

  const activeUpgradePath =
    tower.level === 4 && tower.upgrade
      ? towerStatsDef?.upgrades?.[tower.upgrade]
      : null;
  const activeUpgradeStats = activeUpgradePath
    ? {
        ...activeUpgradePath.stats,
        ...(tower.capstone ? activeUpgradePath.capstone.stats : {}),
      }
    : null;

  if (tower.type !== "club") {
    if (activeUpgradeStats?.rangeBuff) {
      statsToShow.push({
        buffColorClass: "bg-cyan-950/60 border-cyan-500/70 text-cyan-400",
        colorClass: "bg-cyan-950/60 border-cyan-800/50 text-cyan-400",
        debuffColorClass: "bg-rose-950/60 border-rose-500/70 text-rose-400",
        icon: <Radar size={14} />,
        key: "rangeBuff",
        label: "Range Aura",
        value: `+${Math.round(activeUpgradeStats.rangeBuff * 100)}%`,
      });
    }
    if (activeUpgradeStats?.damageBuff) {
      statsToShow.push({
        buffColorClass: "bg-orange-950/60 border-orange-500/70 text-orange-400",
        colorClass: "bg-orange-950/60 border-orange-800/50 text-orange-400",
        debuffColorClass: "bg-rose-950/60 border-rose-500/70 text-rose-400",
        icon: <TrendingUp size={14} />,
        key: "damageBuff",
        label: "DMG Aura",
        value: `+${Math.round(activeUpgradeStats.damageBuff * 100)}%`,
      });
    }
  }

  const gridCols =
    statsToShow.length <= 2 ? 2 : statsToShow.length <= 3 ? 3 : 4;
  const lastRowRemainder =
    statsToShow.length > gridCols ? statsToShow.length % gridCols : 0;
  const lastRowStartIdx =
    lastRowRemainder > 0 ? statsToShow.length - lastRowRemainder : -1;

  // ---- Circle geometry (derived from foundation size + visual height, scales with type + level + zoom) ----
  const fndSize = getTowerFoundationSize(tower);
  const towerFootprint = Math.max(fndSize.w, fndSize.d);
  const visual = getTowerVisualMetrics(tower);
  const horizontalOrbit = towerFootprint * 0.9 + 20;
  const verticalOrbit = visual.visualHeight * 0.55 + 20;
  const baseOrbit = Math.max(horizontalOrbit, verticalOrbit);
  const circleCenterX = screenPos.x;
  const circleCenterY = screenPos.y - visual.centerOffsetY * cameraZoom;
  // The tower scales with zoom, but action targets and labels stay in CSS pixels.
  const circleRadius = Math.max(100, Math.round(baseOrbit * cameraZoom));
  const btnOrbitRadius = circleRadius;
  const btnSize = 44;
  const panelCircleGap = 8;

  // ---- Action buttons ----
  const circleButtons = buildActionButtons(
    tower,
    towerData as (typeof TOWER_DATA)[keyof typeof TOWER_DATA],
    upgradeCost,
    sellValue,
    pawPoints,
    upgradeTower,
    sellTower,
    onToggleMissileAutoAim,
    onRetargetMissile,
    onRallyTroops
  );

  // ---- Panel positioning ----
  const panelWidth = isMobile ? Math.max(280, window.innerWidth - 16) : 260;
  let panelX = screenPos.x - panelWidth / 2;
  panelX = Math.max(10, Math.min(panelX, window.innerWidth - panelWidth - 10));

  const aboveAnchorY = circleCenterY - circleRadius - panelCircleGap - 28;
  const belowAnchorY = circleCenterY + circleRadius + panelCircleGap + 28;
  const estimatedHeight = measuredHeight || 280;
  const fitsAbove = aboveAnchorY - estimatedHeight >= 10;
  const flipBelow = !fitsAbove;
  const panelY = flipBelow ? belowAnchorY : aboveAnchorY;
  const panelTransform = flipBelow ? "none" : "translateY(-100%)";
  const maxPanelH = flipBelow
    ? window.innerHeight - belowAnchorY - 10
    : aboveAnchorY - 10;
  const mobileActionRows = Math.ceil(circleButtons.length / 3);
  const mobileActionTrayHeight = mobileActionRows * 58 + 12;

  // =========================================================================
  // RENDER
  // =========================================================================
  return (
    <>
      {isMobile ? (
        <button
          type="button"
          aria-label="Close tower details"
          onClick={onClose}
          className="fixed inset-0 cursor-default bg-black/35 backdrop-blur-[1px]"
          style={{ zIndex: 198 }}
        />
      ) : null}

      {/* Semi-transparent overlay with circular cutout */}
      <div
        className="fixed inset-0"
        style={{
          background: isMobile
            ? "transparent"
            : `radial-gradient(circle at ${circleCenterX}px ${circleCenterY}px, transparent ${circleRadius - 2}px, rgba(0, 0, 0, 0.35) ${circleRadius + 6}px)`,
          pointerEvents: "none",
          zIndex: 199,
        }}
      />

      {/* Elaborate SVG ring */}
      {!isMobile ? (
        <ElaborateRing
          cx={circleCenterX}
          cy={circleCenterY}
          radius={circleRadius}
          buttons={circleButtons}
        />
      ) : null}

      {/* Circle action buttons */}
      {isMobile ? (
        <div
          className="fixed inset-x-2 bottom-2 grid gap-2 rounded-2xl p-2 shadow-2xl backdrop-blur-md"
          style={{
            background:
              "linear-gradient(160deg, rgba(31,22,10,0.98), rgba(13,8,4,0.98))",
            border: `1.5px solid ${GOLD.border35}`,
            gridTemplateColumns: `repeat(${Math.min(circleButtons.length, 3)}, minmax(0, 1fr))`,
            paddingBottom: "max(0.5rem, env(safe-area-inset-bottom))",
            zIndex: 202,
          }}
        >
          {circleButtons.map((button) => (
            <button
              key={button.id}
              type="button"
              onClick={button.onClick}
              disabled={button.disabled}
              className="flex min-h-[3.125rem] items-center justify-center gap-1.5 rounded-xl px-2 py-1.5 text-left transition-transform active:scale-95 disabled:opacity-40"
              style={{
                background: button.bgGradient,
                border: `1.5px solid ${button.borderColor}`,
                boxShadow: `0 0 12px ${button.glowColor}, inset 0 1px 0 rgba(255,255,255,0.06)`,
              }}
            >
              <span className="shrink-0">{button.icon}</span>
              <span className="min-w-0">
                <span className="block truncate text-[10px] font-black text-amber-100">
                  {button.label}
                </span>
                {button.subLabel ? (
                  <span className="block text-[9px] font-bold text-amber-300/80">
                    {button.subLabel}
                  </span>
                ) : null}
              </span>
            </button>
          ))}
        </div>
      ) : (
        circleButtons.map((btn) => {
          const rad = btn.angle * DEG_TO_RAD;
          const bx = circleCenterX + Math.cos(rad) * btnOrbitRadius;
          const by = circleCenterY + Math.sin(rad) * btnOrbitRadius;
          return (
            <CircleActionButton
              key={btn.id}
              x={bx}
              y={by}
              size={btnSize}
              icon={btn.icon}
              label={btn.label}
              subLabel={btn.subLabel}
              tooltip={btn.tooltip}
              onClick={btn.onClick}
              disabled={btn.disabled}
              borderColor={btn.borderColor}
              glowColor={btn.glowColor}
              bgGradient={btn.bgGradient}
            />
          );
        })
      )}

      {/* Info panel (stats only) */}
      <div
        ref={panelRef}
        className="fixed pointer-events-none"
        style={{
          bottom: isMobile
            ? `calc(${mobileActionTrayHeight}px + max(0.75rem, env(safe-area-inset-bottom)))`
            : undefined,
          left: panelX,
          top: isMobile ? undefined : panelY,
          transform: isMobile ? "none" : panelTransform,
          width: panelWidth,
          zIndex: 200,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="px-2 pt-2 pb-0.5 pointer-events-auto rounded-lg backdrop-blur-sm relative"
          style={{
            background: panelGradient,
            border: `2px solid ${GOLD.border35}`,
            boxShadow: `0 0 30px ${GOLD.glow07}, inset 0 0 15px ${GOLD.glow04}`,
            maxHeight: isMobile ? "min(54dvh, 31rem)" : maxPanelH,
            overflowY: "auto",
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Inner ghost border */}
          <div
            className="absolute inset-[2px] rounded-[7px] pointer-events-none"
            style={{ border: "1px solid " + GOLD.innerBorder10 }}
          />

          <button
            type="button"
            onClick={() => onClose()}
            className={`absolute right-1.5 top-1.5 z-20 flex items-center justify-center rounded-md transition-all hover:scale-110 ${isMobile ? "h-11 w-11" : "p-0.5"}`}
            style={{
              background: PANEL.bgWarmMid,
              border: "1px solid " + GOLD.border25,
            }}
          >
            <X size={isMobile ? 20 : 12} className="text-amber-400" />
          </button>

          {/* Header */}
          <div
            className="flex items-center gap-2 mb-1.5 pb-1.5"
            style={{ borderBottom: "1px solid " + GOLD.border25 }}
          >
            <div
              className="rounded-md flex items-center justify-center flex-shrink-0 relative"
              style={{
                background: PANEL.bgDeep,
                border: "1.5px solid " + GOLD.border30,
                height: sizes.towerIconLarge,
                width: sizes.towerIconLarge,
              }}
            >
              <div
                className="absolute inset-0 rounded-md blur-[6px] opacity-60 z-0"
                style={{
                  background: `radial-gradient(circle, ${TOWER_ROLE_STYLES[tower.type as keyof typeof TOWER_ROLE_STYLES].accent}, transparent 70%)`,
                }}
              />
              <div className="relative z-10">
                <TowerSprite
                  type={tower.type}
                  size={sizes.towerIconLarge}
                  level={tower.level}
                  upgrade={tower.upgrade}
                  capstone={tower.capstone}
                  animated={tower.capstone}
                />
              </div>
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold text-amber-300 truncate">
                  {towerData.name}
                </span>
                <div className="flex">
                  {[...Array(tower.capstone ? 5 : tower.level)].map((_, i) => (
                    <span key={i} className="text-yellow-400 text-[9px]">
                      ★
                    </span>
                  ))}
                </div>
              </div>
              {tower.level === 4 && tower.upgrade && (
                <div className="text-[9px] text-amber-400 font-medium">
                  {tower.capstone
                    ? TOWER_STATS[tower.type].upgrades[tower.upgrade].capstone
                        .name
                    : towerData.upgrades[tower.upgrade].name}
                </div>
              )}
              <div className="text-[8px] text-amber-500/80 mt-0.5 line-clamp-2">
                {tower.level === 4 && tower.upgrade
                  ? tower.capstone
                    ? TOWER_STATS[tower.type].upgrades[tower.upgrade].capstone
                        .description
                    : towerData.upgrades[tower.upgrade].desc
                  : towerData.desc}
              </div>
              {tower.capstone ? (
                <div className="mt-1 inline-flex items-center gap-1 rounded-full border border-amber-300/50 bg-amber-950/70 px-1.5 py-0.5 text-[7px] font-bold uppercase tracking-[0.18em] text-amber-200">
                  <Sparkles size={8} /> Masterwork
                </div>
              ) : null}
              <div className="flex flex-wrap gap-0.5 mt-1">
                {TOWER_TAGS[tower.type].map((tag) => (
                  <TagBadge key={tag} tag={tag} size={8} />
                ))}
              </div>
            </div>
          </div>

          {tower.capstone && activeUpgradePath && (
            <div className="mb-1.5 rounded-md border border-amber-400/35 bg-amber-950/60 px-2 py-1.5 text-[10px] leading-snug text-amber-100">
              <strong className="text-amber-300">Level 5 </strong>
              {activeUpgradePath.capstone.effect}
            </div>
          )}
          {/* Buff Banner */}
          {(hasRangeBuff || hasDamageBuff || hasAttackSpeedBuff) && (
            <div className="mb-1.5 p-1 bg-gradient-to-r from-cyan-950/70 to-orange-950/70 rounded-md border border-yellow-600/40 flex items-center justify-center gap-1.5 flex-wrap">
              <Sparkles size={10} className="text-yellow-400" />
              <span className="text-[8px] text-yellow-300 font-bold">
                BUFFED
              </span>
              {hasRangeBuff && tower.type !== "station" && (
                <span className="flex items-center gap-0.5 px-1 py-0.5 bg-cyan-900/60 rounded text-cyan-300 text-[8px]">
                  <Radar size={9} /> +{Math.round((rangeBoost - 1) * 100)}%
                </span>
              )}
              {hasRangeBuff && tower.type === "station" && (
                <span className="flex items-center gap-0.5 px-1 py-0.5 bg-cyan-900/60 rounded text-cyan-300 text-[8px]">
                  <Fence size={9} /> +{Math.round((rangeBoost - 1) * 100)}%
                </span>
              )}
              {hasDamageBuff && (
                <span className="flex items-center gap-0.5 px-1 py-0.5 bg-orange-900/60 rounded text-orange-300 text-[8px]">
                  <Swords size={9} /> +{Math.round((damageBoost - 1) * 100)}%
                </span>
              )}
              {hasAttackSpeedBuff && (
                <span className="flex items-center gap-0.5 px-1 py-0.5 bg-indigo-900/60 rounded text-indigo-300 text-[8px]">
                  <Timer size={9} /> +{Math.round((attackSpeedBoost - 1) * 100)}
                  %
                </span>
              )}
            </div>
          )}

          {/* Debuff Banner */}
          {tower.debuffs &&
            tower.debuffs.some((d) => d.until > Date.now()) &&
            (() => {
              const liveDebuffs = tower.debuffs!.filter(
                (d) => d.until > Date.now()
              );
              const disableDebuff = liveDebuffs.find(
                (d) => d.type === "disable"
              );
              const otherDebuffs = liveDebuffs.filter(
                (d) => d.type !== "disable"
              );

              const consolidatedDebuffs = new Map<
                string,
                { type: string; intensity: number; until: number }
              >();
              for (const d of otherDebuffs) {
                const existing = consolidatedDebuffs.get(d.type);
                if (!existing || d.intensity > existing.intensity) {
                  consolidatedDebuffs.set(d.type, d);
                }
              }

              const disableThemes = {
                freeze: {
                  barGradient: "linear-gradient(90deg, #22d3ee, #3b82f6)",
                  bgClass: "bg-gradient-to-r from-cyan-950/80 to-blue-950/80",
                  borderClass: "border-cyan-500/60",
                  headerColor: "text-cyan-300",
                  icon: <Snowflake size={12} />,
                  label: "FROZEN",
                  tagClass: "bg-cyan-900/60 text-cyan-200 border-cyan-600/40",
                },
                hold: {
                  barGradient: "linear-gradient(90deg, #fbbf24, #f59e0b)",
                  bgClass: "bg-gradient-to-r from-amber-950/80 to-red-950/80",
                  borderClass: "border-amber-500/60",
                  headerColor: "text-amber-300",
                  icon: <Lock size={12} />,
                  label: "ON HOLD",
                  tagClass:
                    "bg-amber-900/60 text-amber-200 border-amber-600/40",
                },
                petrify: {
                  barGradient: "linear-gradient(90deg, #a8a29e, #78716c)",
                  bgClass: "bg-gradient-to-r from-stone-900/80 to-gray-900/80",
                  borderClass: "border-stone-400/60",
                  headerColor: "text-stone-300",
                  icon: <Mountain size={12} />,
                  label: "PETRIFIED",
                  tagClass:
                    "bg-stone-800/60 text-stone-200 border-stone-600/40",
                },
                stun: {
                  barGradient: "linear-gradient(90deg, #facc15, #f97316)",
                  bgClass:
                    "bg-gradient-to-r from-yellow-950/80 to-orange-950/80",
                  borderClass: "border-yellow-500/60",
                  headerColor: "text-yellow-300",
                  icon: <Zap size={12} />,
                  label: "STUNNED",
                  tagClass:
                    "bg-yellow-900/60 text-yellow-200 border-yellow-600/40",
                },
              };

              return (
                <>
                  {disableDebuff &&
                    (() => {
                      const flavor = ((
                        disableDebuff as typeof disableDebuff & {
                          disableFlavor?: string;
                        }
                      ).disableFlavor || "stun") as keyof typeof disableThemes;
                      const theme = disableThemes[flavor] || disableThemes.stun;
                      const remaining = Math.max(
                        0,
                        (disableDebuff.until - Date.now()) / 1000
                      );
                      const { abilityName } =
                        disableDebuff as typeof disableDebuff & {
                          abilityName?: string;
                        };
                      return (
                        <div
                          className={`mb-1.5 p-2 rounded-md border-2 ${theme.bgClass} ${theme.borderClass}`}
                        >
                          <div className="flex items-center justify-between mb-1">
                            <div
                              className={`flex items-center gap-1.5 ${theme.headerColor}`}
                            >
                              <div className="animate-pulse">{theme.icon}</div>
                              <div>
                                <div className="text-[10px] font-black tracking-wider">
                                  {theme.label}
                                </div>
                                {abilityName && (
                                  <div className="text-[7px] opacity-60">
                                    {abilityName}
                                  </div>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-1 text-xs text-white/90 font-mono font-bold tabular-nums">
                              <Timer size={10} className="opacity-70" />
                              <span>{remaining.toFixed(1)}s</span>
                            </div>
                          </div>
                          <div className="w-full h-1 rounded-full bg-black/50 overflow-hidden mb-1">
                            <div
                              className="h-full rounded-full"
                              style={{
                                background: theme.barGradient,
                                transition: "width 0.15s linear",
                                width: `${Math.min(100, (remaining / 5) * 100)}%`,
                              }}
                            />
                          </div>
                          <div
                            className={`flex items-center justify-center gap-1 text-[8px] px-1.5 py-0.5 rounded border ${theme.tagClass}`}
                          >
                            <Ban size={8} />
                            <span className="font-medium">Tower disabled</span>
                          </div>
                        </div>
                      );
                    })()}

                  {consolidatedDebuffs.size > 0 && (
                    <div className="mb-1.5 p-1 bg-gradient-to-r from-red-950/70 to-rose-950/70 rounded-md border border-red-600/50">
                      <div className="flex items-center justify-center gap-1.5 mb-1">
                        <AlertTriangle
                          size={10}
                          className="text-red-400 animate-pulse"
                        />
                        <span className="text-[8px] text-red-300 font-bold">
                          DEBUFFED
                        </span>
                      </div>
                      <div className="flex flex-wrap justify-center gap-1">
                        {[...consolidatedDebuffs.values()].map((debuff, i) => {
                          const remaining = Math.ceil(
                            (debuff.until - Date.now()) / 1000
                          );
                          const debuffInfo: Record<
                            string,
                            {
                              icon: React.ReactNode;
                              label: string;
                              color: string;
                              desc: string;
                            }
                          > = {
                            blind: {
                              color:
                                "bg-purple-900/60 text-purple-300 border-purple-700/50",
                              desc: `-${Math.round(debuff.intensity * 100)}% Range`,
                              icon: <EyeOff size={9} />,
                              label: "Blinded",
                            },
                            slow: {
                              color:
                                "bg-blue-900/60 text-blue-300 border-blue-700/50",
                              desc: `-${Math.round(debuff.intensity * 100)}% Atk Spd`,
                              icon: <Timer size={9} />,
                              label: "Slowed",
                            },
                            weaken: {
                              color:
                                "bg-red-900/60 text-red-300 border-red-700/50",
                              desc: `-${Math.round(debuff.intensity * 100)}% Damage`,
                              icon: <TrendingDown size={9} />,
                              label: "Weakened",
                            },
                          };
                          const info = debuffInfo[debuff.type];
                          if (!info) {
                            return null;
                          }
                          return (
                            <div
                              key={i}
                              className={`flex items-center gap-0.5 px-1.5 py-0.5 rounded border text-[8px] ${info.color}`}
                            >
                              {info.icon}
                              <span className="font-medium">{info.desc}</span>
                              <span className="opacity-60">({remaining}s)</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </>
              );
            })()}

          {/* Stats Grid */}
          {statsToShow.length > 0 && (
            <div
              className="grid gap-1 mb-1.5"
              style={{ gridTemplateColumns: `repeat(${gridCols * 2}, 1fr)` }}
            >
              {statsToShow.map((stat, idx) => {
                const isDebuffed =
                  stat.isDebuffed && stat.debuffedValue !== undefined;
                const isBoosted =
                  stat.isBoosted && stat.buffedValue !== undefined;
                const colorClass = isDebuffed
                  ? stat.debuffColorClass
                  : isBoosted
                    ? stat.buffColorClass
                    : stat.colorClass;

                let gridStyle: React.CSSProperties;
                if (lastRowRemainder > 0 && idx >= lastRowStartIdx) {
                  const posInLastRow = idx - lastRowStartIdx;
                  const totalGridCols = gridCols * 2;
                  const itemSpan =
                    lastRowRemainder === 1
                      ? Math.min(4, totalGridCols)
                      : Math.floor(totalGridCols / lastRowRemainder);
                  const totalUsed = itemSpan * lastRowRemainder;
                  const offset = Math.floor((totalGridCols - totalUsed) / 2);
                  gridStyle = {
                    gridColumn: `${offset + 1 + posInLastRow * itemSpan} / span ${itemSpan}`,
                  };
                } else if (stat.colSpan) {
                  gridStyle = { gridColumn: `span ${stat.colSpan * 2}` };
                } else {
                  gridStyle = { gridColumn: `span 2` };
                }

                return (
                  <div
                    key={stat.key}
                    className={`p-1 rounded-md border text-center ${colorClass}`}
                    style={gridStyle}
                  >
                    <div className="flex items-center justify-center gap-0.5">
                      {stat.icon}
                      <span className="text-[7px] opacity-80">
                        {stat.label}
                      </span>
                      {isBoosted && !isDebuffed && (
                        <TrendingUp size={8} className="text-yellow-400" />
                      )}
                      {isDebuffed && (
                        <TrendingDown size={8} className="text-red-400" />
                      )}
                    </div>
                    {isDebuffed ? (
                      <>
                        <div className="font-bold text-sm leading-tight">
                          <span className="text-white/40 line-through text-xs mr-0.5">
                            {isBoosted ? stat.buffedValue : stat.value}
                          </span>
                          <span className="text-red-300">
                            {stat.debuffedValue}
                          </span>
                        </div>
                        <div className="text-[7px] text-red-400">
                          -{stat.debuffAmount}%
                        </div>
                      </>
                    ) : isBoosted ? (
                      <>
                        <div className="font-bold text-sm leading-tight">
                          <span className="text-white/40 line-through text-xs mr-0.5">
                            {stat.value}
                          </span>
                          <span>{stat.buffedValue}</span>
                        </div>
                        <div className="text-[7px] text-yellow-400">
                          +{stat.boostAmount}%
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="font-bold text-[11px]">
                          {stat.value}
                        </div>
                        {stat.nextValue && (
                          <div className="text-green-400 text-[7px]">
                            → {stat.nextValue}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Eating Club Special Display */}
          {tower.type === "club" && (
            <div className="mb-1.5 bg-amber-950/40 rounded-md p-1.5 border border-amber-700/50">
              <div className="flex items-center gap-1 mb-1">
                <CoinsIcon size={12} className="text-amber-400" />
                <span className="text-[9px] font-bold text-amber-300">
                  Paw Points Generation
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1.5 mb-1">
                <div className="bg-amber-900/40 p-1 rounded border border-amber-700/40 text-center">
                  <CoinsIcon size={10} className="mx-auto text-amber-400" />
                  <div className="text-[7px] text-amber-500">PP/Tick</div>
                  <div className="text-amber-300 font-bold text-[10px]">
                    +{baseStats.income || 8}
                  </div>
                  {nextStats &&
                    nextStats.income &&
                    nextStats.income > (baseStats.income || 0) && (
                      <div className="text-green-400 text-[8px]">
                        → +{nextStats.income}
                      </div>
                    )}
                </div>
                <div className="bg-amber-900/40 p-1 rounded border border-amber-700/40 text-center">
                  <Timer size={10} className="mx-auto text-amber-400" />
                  <div className="text-[7px] text-amber-500">Interval</div>
                  <div className="text-amber-300 font-bold text-[10px]">
                    {(baseStats.incomeInterval || 8000) / 1000}s
                  </div>
                  {nextStats &&
                    nextStats.incomeInterval &&
                    nextStats.incomeInterval <
                      (baseStats.incomeInterval || 0) && (
                      <div className="text-green-400 text-[8px]">
                        → {nextStats.incomeInterval / 1000}s
                      </div>
                    )}
                </div>
                <div className="bg-amber-900/40 p-1 rounded border border-amber-700/40 text-center col-span-2">
                  <TrendingUp size={10} className="mx-auto text-amber-400" />
                  <div className="text-[7px] text-amber-500">PP/sec</div>
                  <div className="text-amber-300 font-bold text-[10px]">
                    {(
                      (baseStats.income || 8) /
                      ((baseStats.incomeInterval || 8000) / 1000)
                    ).toFixed(1)}
                  </div>
                </div>
              </div>
              <div className="text-[7px] text-amber-400/80 text-center mb-1">
                Earns{" "}
                <span className="font-bold text-amber-300">
                  +{baseStats.income || 8} PP
                </span>{" "}
                every{" "}
                <span className="font-bold text-amber-300">
                  {(baseStats.incomeInterval || 8000) / 1000}s
                </span>
              </div>

              {tower.level === 4 &&
                tower.upgrade &&
                activeUpgradeStats &&
                (activeUpgradeStats.rangeBuff ||
                  activeUpgradeStats.damageBuff) && (
                  <div className="pt-1 border-t border-amber-700/40">
                    <div className="grid grid-cols-1 gap-1.5">
                      {activeUpgradeStats.rangeBuff && (
                        <div className="bg-cyan-900/40 p-1 rounded border border-cyan-700/40 text-center">
                          <div className="flex items-center justify-center gap-0.5">
                            <Radar size={10} className="text-cyan-400" />
                            <span className="text-[7px] text-cyan-500">
                              Range Aura
                            </span>
                          </div>
                          <div className="text-cyan-300 font-bold text-xs">
                            +{Math.round(activeUpgradeStats.rangeBuff * 100)}%
                          </div>
                        </div>
                      )}
                      {activeUpgradeStats.damageBuff && (
                        <div className="bg-orange-900/40 p-1 rounded border border-orange-700/40 text-center">
                          <div className="flex items-center justify-center gap-0.5">
                            <TrendingUp size={10} className="text-orange-400" />
                            <span className="text-[7px] text-orange-500">
                              Damage Aura
                            </span>
                          </div>
                          <div className="text-orange-300 font-bold text-xs">
                            +{Math.round(activeUpgradeStats.damageBuff * 100)}%
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}
            </div>
          )}

          {(() => {
            const garrison = getTowerGarrison(tower);
            if (!garrison) {
              return null;
            }
            const cooldown = tower.pendingRespawns?.reduce(
              (min, item) => Math.min(min, item.timer),
              Infinity
            );
            return (
              <section
                className="mb-2 rounded-md border border-emerald-700/40 bg-emerald-950/30 p-2"
                aria-label="Tower defenders"
              >
                <div className="flex items-center justify-between gap-2 text-xs font-bold text-emerald-200">
                  <span className="flex items-center gap-1">
                    {garrison.visualTier === 5 && (
                      <TroopSprite
                        type={garrison.type}
                        visualTier={garrison.visualTier}
                        size={36}
                      />
                    )}
                    {garrison.name}
                  </span>
                  <span>
                    {tower.currentTroopCount ?? 0}/{garrison.maxTroops} active
                  </span>
                </div>
                <dl className="mt-2 grid grid-cols-2 gap-1 text-[10px] text-stone-200">
                  <div>
                    <dt className="text-stone-400">Health</dt>
                    <dd>{garrison.hp.toLocaleString()} HP</dd>
                  </div>
                  <div>
                    <dt className="text-stone-400">Attack</dt>
                    <dd>
                      {garrison.damage} every{" "}
                      {(garrison.attackSpeed / 1000).toFixed(2)}s
                    </dd>
                  </div>
                  <div>
                    <dt className="text-stone-400">Rally range</dt>
                    <dd>{Math.round(garrison.moveRadius)}</dd>
                  </div>
                  <div>
                    <dt className="text-stone-400">Deployment interval</dt>
                    <dd>{garrison.spawnInterval / 1000}s</dd>
                  </div>
                </dl>
                <p className="mt-1 text-[10px] text-emerald-300" role="status">
                  {cooldown !== undefined && Number.isFinite(cooldown)
                    ? `Returning in ${Math.ceil(cooldown / 1000)}s`
                    : (tower.currentTroopCount ?? 0) > 0
                      ? "Defenders ready"
                      : "Preparing to deploy"}
                </p>
                <button
                  type="button"
                  disabled={!tower.currentTroopCount}
                  onClick={() => onRallyTroops?.(tower.id)}
                  className="mt-2 w-full rounded border border-emerald-600/50 bg-emerald-900/50 px-2 py-1.5 text-xs font-semibold text-emerald-100 disabled:opacity-40"
                >
                  Relocate defenders
                </button>
                <p className="mt-1 text-[10px] leading-relaxed text-stone-400">
                  Select a road inside the rally circle. Returning defenders
                  remember this position.{" "}
                  {garrison.type === "campus_golem"
                    ? "Golems block and punch ground enemies. They cannot hit flying enemies."
                    : garrison.description}
                </p>
              </section>
            );
          })()}

          {/* Cannon Special Display (level 4 only) */}
          {tower.type === "cannon" &&
            tower.level === 4 &&
            tower.upgrade &&
            (() => {
              const isGatling = tower.upgrade === "A";
              const dps =
                baseStats.attackSpeed > 0
                  ? Math.floor(
                      (baseStats.damage * 1000) / baseStats.attackSpeed
                    )
                  : 0;

              return (
                <div className="mb-1.5 bg-stone-900/50 rounded-md p-1.5 border border-stone-700/40">
                  <div className="flex items-center gap-1 mb-1">
                    {isGatling ? (
                      <Crosshair size={12} className="text-stone-400" />
                    ) : (
                      <Flame size={12} className="text-orange-400" />
                    )}
                    <span className="text-[9px] font-bold text-stone-300">
                      {isGatling ? "Gatling Gun" : "Flamethrower"}
                    </span>
                    <span className="text-[7px] bg-stone-800 px-1 py-0.5 rounded text-stone-400 ml-auto">
                      {isGatling ? "Rapid Fire" : "Continuous"}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1 mb-1">
                    {isGatling ? (
                      <>
                        <div className="bg-red-950/40 p-1 rounded border border-red-900/30 text-center">
                          <Gauge size={10} className="mx-auto text-red-400" />
                          <div className="text-[7px] text-red-500">
                            Rounds/s
                          </div>
                          <span className="text-red-200 font-bold text-[10px]">
                            {(1000 / baseStats.attackSpeed).toFixed(1)}
                          </span>
                        </div>
                        <div className="bg-orange-950/40 p-1 rounded border border-orange-900/30 text-center">
                          <Swords
                            size={10}
                            className="mx-auto text-orange-400"
                          />
                          <div className="text-[7px] text-orange-500">DPS</div>
                          <span className="text-orange-200 font-bold text-[10px]">
                            {dps}
                          </span>
                        </div>
                        <div className="bg-amber-950/40 p-1 rounded border border-amber-900/30 text-center">
                          <Target
                            size={10}
                            className="mx-auto text-amber-400"
                          />
                          <div className="text-[7px] text-amber-500">
                            Caliber
                          </div>
                          <span className="text-amber-200 font-bold text-[10px]">
                            Light
                          </span>
                        </div>
                        <div className="bg-stone-900/40 p-1 rounded border border-stone-700/30 text-center">
                          <Repeat
                            size={10}
                            className="mx-auto text-stone-400"
                          />
                          <div className="text-[7px] text-stone-500">
                            Fire Mode
                          </div>
                          <span className="text-stone-200 font-bold text-[10px]">
                            Auto
                          </span>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="bg-orange-950/40 p-1 rounded border border-orange-900/30 text-center">
                          <Flame
                            size={10}
                            className="mx-auto text-orange-400"
                          />
                          <div className="text-[7px] text-orange-500">
                            Stream
                          </div>
                          <span className="text-orange-200 font-bold text-[10px]">
                            Cont.
                          </span>
                        </div>
                        <div className="bg-red-950/40 p-1 rounded border border-red-900/30 text-center">
                          <Flame size={10} className="mx-auto text-red-400" />
                          <div className="text-[7px] text-red-500">Burn</div>
                          <span className="text-red-200 font-bold text-[10px]">
                            {baseStats.burnDamage}/s
                          </span>
                        </div>
                        <div className="bg-amber-950/40 p-1 rounded border border-amber-900/30 text-center">
                          <Timer size={10} className="mx-auto text-amber-400" />
                          <div className="text-[7px] text-amber-500">
                            Burn Dur
                          </div>
                          <span className="text-amber-200 font-bold text-[10px]">
                            {(baseStats.burnDuration || 3000) / 1000}s
                          </span>
                        </div>
                        <div className="bg-red-950/40 p-1 rounded border border-red-900/30 text-center">
                          <TrendingUp
                            size={10}
                            className="mx-auto text-red-400"
                          />
                          <div className="text-[7px] text-red-500">
                            Total DPS
                          </div>
                          <span className="text-red-200 font-bold text-[10px]">
                            {dps + (baseStats.burnDamage || 0)}
                          </span>
                        </div>
                      </>
                    )}
                  </div>
                  <div className="text-[7px] text-stone-400 text-center italic">
                    {isGatling
                      ? "Rapid-fire suppression with high sustained DPS"
                      : "Continuous fire stream that sets enemies ablaze"}
                  </div>
                </div>
              );
            })()}

          {/* Lab Special Display (level 4 only) */}
          {tower.type === "lab" &&
            tower.level === 4 &&
            tower.upgrade &&
            (() => {
              const isFocusedBeam = tower.upgrade === "A";
              const dps =
                baseStats.attackSpeed > 0
                  ? Math.floor(
                      (baseStats.damage * 1000) / baseStats.attackSpeed
                    )
                  : 0;

              return (
                <div className="mb-1.5 bg-cyan-950/40 rounded-md p-1.5 border border-cyan-700/50">
                  <div className="flex items-center gap-1 mb-1">
                    <Zap size={12} className="text-cyan-400" />
                    <span className="text-[9px] font-bold text-cyan-300">
                      {isFocusedBeam ? "Focused Beam" : "Chain Lightning"}
                    </span>
                    <span className="text-[7px] bg-cyan-900 px-1 py-0.5 rounded text-cyan-400 ml-auto">
                      {isFocusedBeam ? "Lock" : "Chain"}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1 mb-1">
                    {isFocusedBeam ? (
                      <>
                        <div className="bg-purple-950/40 p-1 rounded border border-purple-900/30 text-center">
                          <Focus
                            size={10}
                            className="mx-auto text-purple-400"
                          />
                          <div className="text-[7px] text-purple-500">Mode</div>
                          <span className="text-purple-200 font-bold text-[10px]">
                            Lock
                          </span>
                        </div>
                        <div className="bg-cyan-950/40 p-1 rounded border border-cyan-900/30 text-center">
                          <TrendingUp
                            size={10}
                            className="mx-auto text-cyan-400"
                          />
                          <div className="text-[7px] text-cyan-500">Ramp</div>
                          <span className="text-cyan-200 font-bold text-[10px]">
                            +DMG/s
                          </span>
                        </div>
                        <div className="bg-blue-950/40 p-1 rounded border border-blue-900/30 text-center">
                          <Crosshair
                            size={10}
                            className="mx-auto text-blue-400"
                          />
                          <div className="text-[7px] text-blue-500">Target</div>
                          <span className="text-blue-200 font-bold text-[10px]">
                            Single
                          </span>
                        </div>
                        <div className="bg-indigo-950/40 p-1 rounded border border-indigo-900/30 text-center">
                          <Swords
                            size={10}
                            className="mx-auto text-indigo-400"
                          />
                          <div className="text-[7px] text-indigo-500">
                            Base DPS
                          </div>
                          <span className="text-indigo-200 font-bold text-[10px]">
                            {dps}
                          </span>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="bg-cyan-950/40 p-1 rounded border border-cyan-900/30 text-center">
                          <Zap size={10} className="mx-auto text-cyan-400" />
                          <div className="text-[7px] text-cyan-500">Chains</div>
                          <span className="text-cyan-200 font-bold text-[10px]">
                            {baseStats.chainTargets}
                          </span>
                        </div>
                        <div className="bg-blue-950/40 p-1 rounded border border-blue-900/30 text-center">
                          <Radar size={10} className="mx-auto text-blue-400" />
                          <div className="text-[7px] text-blue-500">
                            Chain Rng
                          </div>
                          <span className="text-blue-200 font-bold text-[10px]">
                            {baseStats.chainRange}
                          </span>
                        </div>
                        <div className="bg-purple-950/40 p-1 rounded border border-purple-900/30 text-center">
                          <Swords
                            size={10}
                            className="mx-auto text-purple-400"
                          />
                          <div className="text-[7px] text-purple-500">DPS</div>
                          <span className="text-purple-200 font-bold text-[10px]">
                            {dps}
                          </span>
                        </div>
                        <div className="bg-indigo-950/40 p-1 rounded border border-indigo-900/30 text-center">
                          <TrendingUp
                            size={10}
                            className="mx-auto text-indigo-400"
                          />
                          <div className="text-[7px] text-indigo-500">
                            Total DPS
                          </div>
                          <span className="text-indigo-200 font-bold text-[10px]">
                            {dps * (baseStats.chainTargets || 1)}
                          </span>
                        </div>
                      </>
                    )}
                  </div>
                  <div className="text-[7px] text-cyan-400/80 text-center italic">
                    {isFocusedBeam
                      ? "Continuous lock-on beam that ramps damage over time"
                      : `Lightning hits up to ${baseStats.chainTargets} enemies`}
                  </div>
                </div>
              );
            })()}

          {/* Arch Crescendo Display (level 4 only) */}
          {tower.type === "arch" &&
            tower.level === 4 &&
            tower.upgrade &&
            (() => {
              const isShockwave = tower.upgrade === "A";
              const speedMult = baseStats.crescendoSpeedMult || 0.92;
              const dmgMult = baseStats.crescendoDamageMult || 0.05;
              const decayTime = baseStats.crescendoDecayTime || 2500;
              const maxStacks = baseStats.crescendoMaxStacks || 4;

              return (
                <div className="mb-1.5 bg-emerald-950/40 rounded-md p-1.5 border border-emerald-700/50">
                  <div className="flex items-center gap-1 mb-1">
                    <Music size={12} className="text-emerald-400" />
                    <span className="text-[9px] font-bold text-emerald-300">
                      {isShockwave ? "Shockwave Siren" : "Symphony Hall"}
                    </span>
                    <span className="text-[7px] bg-emerald-900 px-1 py-0.5 rounded text-emerald-400 ml-auto">
                      {isShockwave ? "Stun" : `${maxStacks} Stacks`}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1 mb-1">
                    <div className="bg-emerald-900/40 p-1 rounded border border-emerald-800/30 text-center">
                      <Gauge size={10} className="mx-auto text-emerald-400" />
                      <div className="text-[7px] text-emerald-500">
                        Spd/Stack
                      </div>
                      <span className="text-emerald-200 font-bold text-[10px]">
                        +{Math.round((1 - speedMult) * 100)}%
                      </span>
                    </div>
                    <div className="bg-orange-950/40 p-1 rounded border border-orange-900/30 text-center">
                      <TrendingUp
                        size={10}
                        className="mx-auto text-orange-400"
                      />
                      <div className="text-[7px] text-orange-500">
                        DMG/Stack
                      </div>
                      <span className="text-orange-200 font-bold text-[10px]">
                        +{Math.round(dmgMult * 100)}%
                      </span>
                    </div>
                    <div className="bg-amber-950/40 p-1 rounded border border-amber-900/30 text-center">
                      <Timer size={10} className="mx-auto text-amber-400" />
                      <div className="text-[7px] text-amber-500">Decay</div>
                      <span className="text-amber-200 font-bold text-[10px]">
                        {(decayTime / 1000).toFixed(1)}s
                      </span>
                    </div>
                    {isShockwave ? (
                      <div className="bg-yellow-950/40 p-1 rounded border border-yellow-900/30 text-center">
                        <Zap size={10} className="mx-auto text-yellow-400" />
                        <div className="text-[7px] text-yellow-500">Stun</div>
                        <span className="text-yellow-200 font-bold text-[10px]">
                          {Math.round((baseStats.stunChance || 0.35) * 100)}%
                        </span>
                      </div>
                    ) : (
                      <div className="bg-purple-950/40 p-1 rounded border border-purple-900/30 text-center">
                        <Sparkles
                          size={10}
                          className="mx-auto text-purple-400"
                        />
                        <div className="text-[7px] text-purple-500">
                          Max Spd
                        </div>
                        <span className="text-purple-200 font-bold text-[10px]">
                          {Math.round(speedMult ** maxStacks * 100)}%
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="text-[7px] text-emerald-400/80 text-center italic">
                    {isShockwave
                      ? "Crescendo attacks with a chance to stun enemies"
                      : "Ultimate crescendo with enhanced per-stack bonuses"}
                  </div>
                </div>
              );
            })()}

          {/* Library Control Display (level 4 only) */}
          {tower.type === "library" &&
            tower.level === 4 &&
            tower.upgrade &&
            (() => {
              const isEQ = tower.upgrade === "A";
              const dps =
                baseStats.attackSpeed > 0
                  ? Math.floor(
                      (baseStats.damage * 1000) / baseStats.attackSpeed
                    )
                  : 0;

              return (
                <div className="mb-1.5 bg-indigo-950/40 rounded-md p-1.5 border border-indigo-700/50">
                  <div className="flex items-center gap-1 mb-1">
                    {isEQ ? (
                      <Mountain size={12} className="text-amber-400" />
                    ) : (
                      <Snowflake size={12} className="text-blue-400" />
                    )}
                    <span className="text-[9px] font-bold text-indigo-300">
                      {isEQ ? "EQ Smasher" : "Blizzard"}
                    </span>
                    <span className="text-[7px] bg-indigo-900 px-1 py-0.5 rounded text-indigo-400 ml-auto">
                      {isEQ ? "AoE" : "Freeze"}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1 mb-1">
                    {isEQ ? (
                      <>
                        <div className="bg-amber-950/40 p-1 rounded border border-amber-900/30 text-center">
                          <Mountain
                            size={10}
                            className="mx-auto text-amber-400"
                          />
                          <div className="text-[7px] text-amber-500">Type</div>
                          <span className="text-amber-200 font-bold text-[10px]">
                            Seismic
                          </span>
                        </div>
                        <div className="bg-purple-950/40 p-1 rounded border border-purple-900/30 text-center">
                          <Snowflake
                            size={10}
                            className="mx-auto text-purple-400"
                          />
                          <div className="text-[7px] text-purple-500">Slow</div>
                          <span className="text-purple-200 font-bold text-[10px]">
                            {Math.round((baseStats.slowAmount || 0) * 100)}%
                          </span>
                        </div>
                        <div className="bg-red-950/40 p-1 rounded border border-red-900/30 text-center">
                          <Target size={10} className="mx-auto text-red-400" />
                          <div className="text-[7px] text-red-500">Splash</div>
                          <span className="text-red-200 font-bold text-[10px]">
                            {Math.floor(baseStats.splashRadius || 80)}
                          </span>
                        </div>
                        <div className="bg-orange-950/40 p-1 rounded border border-orange-900/30 text-center">
                          <Swords
                            size={10}
                            className="mx-auto text-orange-400"
                          />
                          <div className="text-[7px] text-orange-500">DPS</div>
                          <span className="text-orange-200 font-bold text-[10px]">
                            {dps}
                          </span>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="bg-blue-950/40 p-1 rounded border border-blue-900/30 text-center">
                          <Snowflake
                            size={10}
                            className="mx-auto text-blue-400"
                          />
                          <div className="text-[7px] text-blue-500">Freeze</div>
                          <span className="text-blue-200 font-bold text-[10px]">
                            {Math.round((baseStats.stunChance || 0) * 100)}%
                          </span>
                        </div>
                        <div className="bg-cyan-950/40 p-1 rounded border border-cyan-900/30 text-center">
                          <Timer size={10} className="mx-auto text-cyan-400" />
                          <div className="text-[7px] text-cyan-500">
                            Freeze Dur
                          </div>
                          <span className="text-cyan-200 font-bold text-[10px]">
                            {(baseStats.stunDuration || 2000) / 1000}s
                          </span>
                        </div>
                        <div className="bg-purple-950/40 p-1 rounded border border-purple-900/30 text-center">
                          <Snowflake
                            size={10}
                            className="mx-auto text-purple-400"
                          />
                          <div className="text-[7px] text-purple-500">Slow</div>
                          <span className="text-purple-200 font-bold text-[10px]">
                            {Math.round((baseStats.slowAmount || 0) * 100)}%
                          </span>
                        </div>
                        <div className="bg-indigo-950/40 p-1 rounded border border-indigo-900/30 text-center">
                          <Radar
                            size={10}
                            className="mx-auto text-indigo-400"
                          />
                          <div className="text-[7px] text-indigo-500">
                            Coverage
                          </div>
                          <span className="text-indigo-200 font-bold text-[10px]">
                            Wide
                          </span>
                        </div>
                      </>
                    )}
                  </div>
                  <div className="text-[7px] text-indigo-400/80 text-center italic">
                    {isEQ
                      ? "Seismic waves deal AoE damage and slow enemies"
                      : "Freezing winds slow and freeze nearby enemies"}
                  </div>
                </div>
              );
            })()}

          {/* Mortar / Missile Display (level 4 only) */}
          {tower.type === "mortar" &&
            tower.level === 4 &&
            tower.upgrade &&
            (() => {
              const isMissileBattery = tower.upgrade === "A";
              const isAutoAim = tower.mortarAutoAim !== false;

              return (
                <div className="mb-1.5 bg-red-950/40 rounded-md p-1.5 border border-red-700/50">
                  <div className="flex items-center gap-1 mb-1">
                    {isMissileBattery ? (
                      <Rocket size={12} className="text-orange-400" />
                    ) : (
                      <Flame size={12} className="text-red-400" />
                    )}
                    <span className="text-[9px] font-bold text-red-300">
                      {isMissileBattery ? "Missile Battery" : "Ember Foundry"}
                    </span>
                    <span className="text-[7px] bg-red-900 px-1 py-0.5 rounded text-red-400 ml-auto">
                      {isMissileBattery ? "Guided" : "Incendiary"}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1 mb-1">
                    {isMissileBattery ? (
                      <>
                        <div className="bg-orange-950/40 p-1 rounded border border-orange-900/30 text-center">
                          <Rocket
                            size={10}
                            className="mx-auto text-orange-400"
                          />
                          <div className="text-[7px] text-orange-500">
                            Missiles
                          </div>
                          <span className="text-orange-200 font-bold text-[10px]">
                            {tower.capstone ? 7 : 6}
                          </span>
                        </div>
                        <div className="bg-amber-950/40 p-1 rounded border border-amber-900/30 text-center">
                          <Focus size={10} className="mx-auto text-amber-400" />
                          <div className="text-[7px] text-amber-500">
                            Tracking
                          </div>
                          <span className="text-amber-200 font-bold text-[10px]">
                            {isAutoAim ? "Auto" : "Manual"}
                          </span>
                        </div>
                        <div className="bg-red-950/40 p-1 rounded border border-red-900/30 text-center">
                          <Target size={10} className="mx-auto text-red-400" />
                          <div className="text-[7px] text-red-500">Blast</div>
                          <span className="text-red-200 font-bold text-[10px]">
                            {Math.floor(baseStats.splashRadius || 150)}
                          </span>
                        </div>
                        <div className="bg-blue-950/40 p-1 rounded border border-blue-900/30 text-center">
                          <Crosshair
                            size={10}
                            className="mx-auto text-blue-400"
                          />
                          <div className="text-[7px] text-blue-500">Strike</div>
                          <span className="text-blue-200 font-bold text-[10px]">
                            {Math.floor(baseStats.range)}
                          </span>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="bg-orange-950/40 p-1 rounded border border-orange-900/30 text-center">
                          <Flame
                            size={10}
                            className="mx-auto text-orange-400"
                          />
                          <div className="text-[7px] text-orange-500">
                            Barrels
                          </div>
                          <span className="text-orange-200 font-bold text-[10px]">
                            3
                          </span>
                        </div>
                        <div className="bg-red-950/40 p-1 rounded border border-red-900/30 text-center">
                          <Flame size={10} className="mx-auto text-red-400" />
                          <div className="text-[7px] text-red-500">Burn</div>
                          <span className="text-red-200 font-bold text-[10px]">
                            {baseStats.burnDamage}/s
                          </span>
                        </div>
                        <div className="bg-amber-950/40 p-1 rounded border border-amber-900/30 text-center">
                          <Timer size={10} className="mx-auto text-amber-400" />
                          <div className="text-[7px] text-amber-500">
                            Duration
                          </div>
                          <span className="text-amber-200 font-bold text-[10px]">
                            {(baseStats.burnDuration || 4000) / 1000}s
                          </span>
                        </div>
                        <div className="bg-red-950/40 p-1 rounded border border-red-900/30 text-center">
                          <Target size={10} className="mx-auto text-red-400" />
                          <div className="text-[7px] text-red-500">Blast</div>
                          <span className="text-red-200 font-bold text-[10px]">
                            {Math.floor(baseStats.splashRadius || 170)}
                          </span>
                        </div>
                      </>
                    )}
                  </div>
                  <div className="text-[7px] text-red-400/80 text-center italic">
                    {isMissileBattery
                      ? "Fires guided missiles at targeted areas"
                      : "Rains burning embers across the field"}
                  </div>
                </div>
              );
            })()}

          {/* Arrow pointer */}
          {!flipBelow ? (
            <div className="absolute left-1/2 -bottom-2 transform -translate-x-1/2">
              <div
                className="w-3 h-3 transform rotate-45"
                style={{
                  background: PANEL.bgDark,
                  borderBottom: `1px solid ${GOLD.border35}`,
                  borderRight: `1px solid ${GOLD.border35}`,
                }}
              />
            </div>
          ) : (
            <div className="absolute left-1/2 -top-2 transform -translate-x-1/2">
              <div
                className="w-3 h-3 transform rotate-45"
                style={{
                  background: PANEL.bgDark,
                  borderLeft: `1px solid ${GOLD.border35}`,
                  borderTop: `1px solid ${GOLD.border35}`,
                }}
              />
            </div>
          )}
        </div>
      </div>
    </>
  );
};
