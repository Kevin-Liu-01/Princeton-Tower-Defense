const assert = require("node:assert/strict");
const { test } = require("node:test");
const { createCanvas } = require("@napi-rs/canvas");
require("./register-typescript.cjs");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const {
  TowerUpgradePanel,
} = require("../src/app/components/ui/TowerUpgradePanel.tsx");
const { drawTowerSprite } = require("../src/app/rendering/towers/index.ts");
const {
  drawCapstoneModel,
} = require("../src/app/rendering/towers/capstoneModels.ts");
const { project } = require("../src/app/rendering/towers/isometricSolids.ts");
const { cannonMuzzle } = require("../src/app/constants/masterworkGeometry.ts");
const {
  getTowerGarrison,
  advanceSummonRespawns,
} = require("../src/app/game/towerGarrison.ts");
const {
  issueTroopFormationMoveCommandImpl,
} = require("../src/app/hooks/runtime/unitCommandHelpers.ts");
const {
  getTroopMoveInfo,
  gridToWorld,
  getMortarBarrelOrigin,
  isoTileDiamondHalfH,
} = require("../src/app/utils/index.ts");
const { TOWER_STATS } = require("../src/app/constants/towerStats.ts");
const tower = {
  id: "guardian",
  type: "library",
  level: 4,
  upgrade: "A",
  capstone: true,
  pos: { x: 12, y: 7 },
  lastAttack: 0,
  rotation: 0,
};

test("all 14 final models are distinct, animate, and fit their portraits", () => {
  const fingerprints = new Set();
  for (const type of Object.keys(TOWER_STATS)) {
    for (const upgrade of ["A", "B"]) {
      const frames = [];
      for (const time of [0, 0.7, 2.3]) {
        const canvas = createCanvas(180, 180);
        const ctx = canvas.getContext("2d");
        drawTowerSprite(ctx, 90, 90, 160, type, 4, upgrade, time, true);
        const { data } = ctx.getImageData(0, 0, 180, 180);
        let pixels = 0;
        let top = 180;
        let bottom = 0;
        for (let y = 0; y < 180; y++) {
          for (let x = 0; x < 180; x++) {
            if (data[(y * 180 + x) * 4 + 3] > 8) {
              pixels++;
              top = Math.min(top, y);
              bottom = Math.max(bottom, y);
              assert.ok(
                x > 1 && x < 178 && y > 1 && y < 178,
                `${type}${upgrade} clips at ${x},${y}`
              );
            }
          }
        }
        assert.ok(pixels > 400, `${type}${upgrade} is visible`);
        assert.ok(
          Math.abs((top + bottom) / 2 - 90) < 7,
          `${type}${upgrade} is centered`
        );
        frames.push(canvas.toBuffer("image/png").toString("base64"));
      }
      assert.notEqual(frames[0], frames[1], `${type}${upgrade} must animate`);
      fingerprints.add(frames[0]);
    }
  }
  assert.equal(fingerprints.size, 14);
});

test("masterwork solids and gun barrels use the map's 2:1 projection", () => {
  assert.deepEqual(project(14, 0, 0), [14, 7]);
  assert.deepEqual(project(0, 14, 0), [-14, 7]);
  assert.deepEqual(project(14, 14, 40), [0, -26]);
  const ctx = createCanvas(180, 200).getContext("2d");
  for (const upgrade of ["A", "B"]) {
    for (let i = 0; i < 8; i++) {
      const rotation = (i * Math.PI) / 4;
      const muzzle = cannonMuzzle(rotation, upgrade === "B", 0);
      const length = upgrade === "A" ? 54 : 49;
      assert.equal(muzzle.x, Math.cos(rotation) * length);
      assert.equal(muzzle.y, (Math.sin(rotation) * length) / 2 - 77);
      ctx.clearRect(0, 0, 180, 200);
      drawCapstoneModel(
        ctx,
        { x: 90, y: 145 },
        { ...tower, type: "cannon", upgrade, rotation },
        1,
        0
      );
      const { data } = ctx.getImageData(88 + muzzle.x, 143 + muzzle.y, 5, 5);
      assert.ok(
        data.some((v, j) => j % 4 === 3 && v > 128),
        "shot starts on the barrel"
      );
    }
  }
});

test("masterwork mortar origins follow the inclined rack and pyre", () => {
  const pos = { x: 240, y: 370 };
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4;
    const cos = Math.cos(angle),
      sin = Math.sin(angle);
    const target = {
      x: pos.x + 100 * (sin + cos),
      y: pos.y + 100 * (sin - cos),
    };
    for (let j = 0; j < 8; j++) {
      const { from, elevation } = getMortarBarrelOrigin(
        pos,
        target,
        4,
        j === 7 ? "B" : "A",
        true,
        j
      );
      const dx = from.x - pos.x,
        dy = from.y - pos.y;
      const r = j < 6 ? 19 : 0;
      const lean = (j < 6 ? 13 : j === 6 ? 21 : 34) * 0.32;
      const bearing = angle + (j * Math.PI) / 3;
      assert.ok(
        Math.abs((dx - dy) / 2 - (r * Math.cos(bearing) + lean * cos)) < 1e-6
      );
      assert.ok(
        Math.abs((dx + dy) / 2 - (r * Math.sin(bearing) + lean * sin)) < 1e-6
      );
      assert.equal(
        elevation,
        isoTileDiamondHalfH(1) + (j < 6 ? 75 : j === 6 ? 83 : 77)
      );
    }
  }
});

test("all moving masterworks turn and return to the same pose after one revolution", () => {
  for (const type of ["cannon", "mortar"]) {
    for (const upgrade of ["A", "B"]) {
      const frame = (rotation, mortarCycleMs) => {
        const canvas = createCanvas(180, 200);
        drawCapstoneModel(
          canvas.getContext("2d"),
          { x: 90, y: 150 },
          { ...tower, type, upgrade, rotation, mortarCycleMs },
          1,
          2
        );
        return canvas.toBuffer("image/png").toString("base64");
      };
      const poses = new Set(
        Array.from({ length: 8 }, (_, i) => frame((i * Math.PI) / 4))
      );
      assert.equal(poses.size, 8, type + upgrade);
      assert.equal(frame(0.27), frame(0.27 + Math.PI * 2));
      if (type === "mortar") {
        assert.notEqual(frame(0.27, 50), frame(0.27));
        assert.equal(frame(0.27, 2400), frame(0.27));
      }
    }
  }
});

test("beam anchors scale with the camera", () => {
  const ctx = createCanvas(480, 480).getContext("2d");
  const pos = { x: 240, y: 370 };
  for (const upgrade of ["A", "B"]) {
    for (const zoom of [0.5, 2]) {
      const arch = { ...tower, type: "arch", upgrade };
      const lab = { ...tower, type: "lab", upgrade };
      drawCapstoneModel(ctx, pos, arch, zoom, 0);
      drawCapstoneModel(ctx, pos, lab, zoom, 0);
      assert.equal(
        arch._portalScreenY,
        pos.y - zoom * (upgrade === "A" ? 92 : 98)
      );
      assert.equal(
        lab._orbScreenY,
        pos.y - zoom * (upgrade === "A" ? 108 : 119)
      );
    }
  }
});

test("golem and knight use the normal tower rally range and persist relocation", () => {
  for (const type of ["library", "club", "station"]) {
    const owner = { ...tower, type, upgrade: type === "club" ? "B" : "A" };
    const profile = getTowerGarrison(owner);
    assert.ok(profile);
    let troops = [
      {
        id: "unit",
        ownerId: owner.id,
        type: profile.type,
        pos: { x: 10, y: 20 },
        spawnPoint: { x: 10, y: 20 },
        selected: true,
      },
    ];
    let towers = [owner];
    const destination = { x: 140, y: 220 };
    const moveInfo = getTroopMoveInfo(troops[0], towers);
    assert.deepEqual(moveInfo.anchorPos, gridToWorld(owner.pos));
    assert.equal(moveInfo.moveRadius, profile.moveRadius);
    issueTroopFormationMoveCommandImpl(
      owner.id,
      destination,
      towers,
      (fn) => {
        troops = fn(troops);
      },
      () => {},
      (fn) => {
        towers = fn(towers);
      }
    );
    assert.deepEqual(towers[0].rallyPoint, destination);
    assert.deepEqual(troops[0].spawnPoint, troops[0].targetPos);
    assert.deepEqual(troops[0].userTargetPos, troops[0].targetPos);
    assert.equal(troops[0].moving, true);
    assert.equal(troops[0].selected, false);
  }
});

test("summon cooldown consumes simulation time and never goes negative", () => {
  const pending = {
    ...tower,
    pendingRespawns: [
      {
        slot: 0,
        timer: 14_000,
        troopType: "campus_golem",
        respawnPos: { x: 2, y: 3 },
      },
    ],
  };
  assert.equal(advanceSummonRespawns(pending, 0)[0].timer, 14_000);
  assert.equal(advanceSummonRespawns(pending, 3000)[0].timer, 11_000);
  assert.equal(advanceSummonRespawns(pending, 20_000)[0].timer, 0);
  assert.equal(pending.pendingRespawns[0].timer, 14_000);
  const golem = getTowerGarrison(tower);
  assert.equal(golem.hp, 4200);
  assert.equal(golem.damage, 105);
  assert.equal(golem.spawnInterval, 14_000);
  assert.equal(getTowerGarrison({ ...tower, capstone: false }), null);
});

test("station and missile upgrade wheels keep actions in separate slots", (t) => {
  const original = global.window;
  t.after(() => {
    global.window = original;
  });
  global.window = {
    innerWidth: 1280,
    innerHeight: 860,
    matchMedia: () => ({ matches: false }),
  };
  const noop = () => {};
  for (const [type, upgrade, level, count] of [
    ["station", "B", 4, 3],
    ["station", "A", 4, 3],
    ["station", undefined, 3, 4],
    ["mortar", "A", 4, 4],
  ]) {
    const markup = renderToStaticMarkup(
      React.createElement(TowerUpgradePanel, {
        tower: {
          ...tower,
          type,
          upgrade,
          level,
          capstone: false,
          currentTroopCount: 2,
          mortarAutoAim: false,
        },
        cameraZoom: 0.4,
        screenPos: { x: 640, y: 430 },
        pawPoints: 5000,
        onRallyTroops: noop,
        onToggleMissileAutoAim: noop,
        onRetargetMissile: noop,
        upgradeTower: noop,
        sellTower: noop,
        onClose: noop,
      })
    );
    const slots = [
      ...markup.matchAll(
        /left:([\d.]+)px;top:([\d.]+)px;transform:translateX\(-50%\)/g
      ),
    ];
    assert.equal(slots.length, count);
    for (const [i, [, x, y]] of slots.entries()) {
      for (const [, otherX, otherY] of slots.slice(i + 1)) {
        assert.ok(
          Math.abs(y - otherY) >= 78 || Math.abs(x - otherX) >= 110,
          type + " action overlap"
        );
      }
    }
  }
});
