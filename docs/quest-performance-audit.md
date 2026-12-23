# PTD Quest runtime and rendering audit

Baseline: fef8614. The game simulates combat locally. Next.js serves static routes and a dynamic share-image endpoint; there is no authoritative multiplayer server or database round trip in the battle loop.

## Findings and changes

- **Simulation ownership.** Functional React updates were running gameplay logic, including other state setters. A per-game battle store now executes entity transformations synchronously. Nested updates to the same collection queue behind the current transformation, so a Hex Ward ghost survives removal of the troop that spawned it. React receives a consistent snapshot via useSyncExternalStore at up to 20 Hz for ordinary simulation changes. Commands, critical hero changes and pause/outcome flushes bypass pacing. This is not a cap on all React renders.
- **Rendering and input.** The scene and hit testing read current entities rather than the last HUD snapshot. Projectiles and effects no longer trigger React updates. World positions are reused for depth sorting and painting. Offscreen troop and tower bodies are culled conservatively; towers with live beams or portal anchors are exempt.
- **Combat.** Buff geometry is invalidated on layout, branch, upgrade, special structure, inspiration or expiry changes instead of scanning every tower twice per recipient every tick. Tiger and Tenor use single-pass targeting. Movement and spells share segment lengths and unscaled suffix distances. Path arrays are weak keys; replacing a custom path invalidates its geometry even if the ID is reused.
- **Enemy drawing.** Enemy bodies advance every render, sharing only identical poses within that frame. At 60 FPS a 450 ms swing has 27 samples. Under pressure the worker prepares three display ticks ahead using the original attack timestamp; late poses draw locally. Facing, hit tint, motion, scale and attack effects remain live. Idle mounted units and golems share the same bounded storage during busy frames. Aimed swings draw directly. The 16 MiB body budget now avoids evicting artwork used in the same time slice. Full armored bars share up to 48 small bitmaps, each at most 16,384 pixels. Damaged bars retain exact HP and armor boundaries with cheaper fills under load. All buffers are released on loop cleanup. Peak scarab attacks no longer compute a fractional power of a negative rounding residual.
- **Frontend and server.** Landing content is split from direct game entry. The route metadata import chain no longer initializes the wave catalog via worldMapData. Warm OG workers share one origin's font requests and clear failed promises. The existing response cache policy is unchanged. No measured network speedup is claimed.
- **Towers.** All 14 final branches use family-specific dimensions and the shared 2:1 solid projection helpers in the shared battlefield and portrait renderer. Level 5 replaces the whole model, not just the roof. Animated bodies share artwork within a rendered frame, not across frames. Cannons and mortars draw their current aim, recoil and reload directly. Level 5 towers reuse pixel-aligned static bases (8 MiB limit) beneath moving parts. The separate 32 MiB sprite cache restores portal and beam anchors on each pan.

## Earlier isolated measurements

Two local runs alternating old/new draw order each frame. Each scenario uses 90 iterations, discards the first 10, and reports milliseconds. The first two workloads render 180 enemies of six types on a 1400 x 900 native CPU canvas, zoom 0.8, shadows disabled, synthetic 60 Hz timestamps. In the attack case every fourth enemy is 150 ms into a swing. The path case repeats 180 Poe Field lookups 100 times and compares checksums.

| Run | Workload            | Median before / after | p95 before / after |
| --- | ------------------- | --------------------: | -----------------: |
| 1   | Marching            |        11.607 / 8.191 |    14.612 / 10.717 |
| 2   | Marching            |        11.929 / 8.326 |    19.564 / 13.880 |
| 1   | 25% attacking       |       36.698 / 11.455 |    48.750 / 16.340 |
| 2   | 25% attacking       |       41.379 / 11.841 |    56.590 / 19.793 |
| 1   | 18,000 path queries |         3.390 / 0.415 |      3.901 / 0.544 |
| 2   | 18,000 path queries |         3.796 / 0.433 |      5.356 / 0.824 |

These are isolated CPU costs, not end-to-end FPS. Separate sequential runs were highly sensitive to system load, so use the paired runner. Real waves with mixed attack phases and damage flashes will share less artwork. Neither 100x overall speedup nor a locked frame rate is established. Even the isolated attack workload exceeds 16.7 ms at p95 in the second run.

## Late-game browser measurements

The follow-up baseline is the working tree after the earlier audit, before the crowded-scene changes, not fef8614. Chrome headless on an Apple M3 Pro, macOS 26.5.2, production Next.js webpack build. The script opens the actual sandbox, starts the game, skips the tutorial, seeds both paths and measures successive completed scene draws. This is not a synthetic canvas timing loop or a hardware display presentation count. No benchmark code is shipped in the app.

Each sample runs 1x gameplay with a 2.5 s warm-up and 9 s capture, 20 towers, 180 moving enemies of six types with inflated HP to maintain load, plus live defenders, attacks, effects, UI and adaptive quality. The level 4 scenario uses the same placement and branch assignments before/after. The level 5 scenario deliberately includes all 14 variants and checks that two golems spawn. Combat RNG and host load vary. The phone profile emulates touch, a mobile viewport and DPR on this same Mac; it does not emulate a phone CPU or GPU. Fewer visible units and lower rendering budgets can make it faster than desktop.

| Profile                          | Level 4 baseline FPS, runs 1 / 2 | Level 4 final FPS | Final p95 frame interval | Level 5 final FPS | Level 5 p95 interval |
| -------------------------------- | -------------------------------: | ----------------: | -----------------------: | ----------------: | -------------------: |
| Desktop 1380 x 860 DPR 1         |                    15.13 / 12.46 |             48.49 |                  30.8 ms |             59.79 |              21.2 ms |
| Mobile emulation 390 x 800 DPR 3 |                    11.17 / 24.75 |             58.19 |                  22.8 ms |             56.99 |              30.4 ms |

Median draw time for level 4 fell from 50.1 / 59.9 ms to 14.9 ms on desktop, and 70.3 / 30.6 ms to 9.0 ms on mobile emulation. The final version also instruments per-category draw costs. An intermediate run before the idle defender cache measured 50.90 / 55.87 FPS on level 4 and 34.02 / 54.80 FPS on level 5 (desktop / emulated). Do not attribute the entire difference to one change or assume a locked frame rate. This stress fixture is not a full campaign playthrough.

## Level 5 combat

| Family    | A                                                  | B                                                  |
| --------- | -------------------------------------------------- | -------------------------------------------------- |
| Blair     | Every sixth toll stuns the area                    | Every eighth note echoes to four more targets      |
| Cannon    | Two ricochets every fifth shot                     | Spread ignition to four neighbors                  |
| Club      | Nearby enemies increase income                     | Knight plus healing on payouts                     |
| Lab       | Execute non-boss enemies at 12% HP                 | Every fourth chain stuns                           |
| Firestone | Two independently respawning golems                | Shatter frozen targets before the next freeze roll |
| Mortar    | Seventh precision missile in manual and auto modes | Double impact damage against burning enemies       |
| Station   | Split-shot centaurs                                | Stunning lancers                                   |

Deaths from melee, damage over time and projectiles now enter the same slot-based queue after tower updates. Rewards and effects continue through the existing combat callbacks. Visual chain and music-note counts can decrease under load independently of damage targets.

## Reproduce

Use the same Node and dependency versions in both checkouts. The baseline needs src/ and installed dependencies, not a running server.

```sh
pnpm install --frozen-lockfile
node scripts/benchmark-paired.cjs /absolute/path/to/fef8614-checkout
node --test --test-concurrency=2 scripts/*.test.cjs
pnpm run balance:audit
pnpm exec next build --webpack
pnpm exec tsc --noEmit
```

The independent TypeScript check now passes without suppressions, and Next.js checks types during production builds. The 34 tests include real battle ticks, all 14 portrait bounds, pan/attack cache invalidation and independent golem respawn timers. The balance audit covers 26 levels, 108 enemies, seven tower families, nine heroes and 13 troops. It checks invariants, not the difficulty of every branch combination.

Run the gameplay benchmark separately, with Chrome installed and no other build running. The optional dependency can live outside the game checkout:

```sh
tools_dir=$(mktemp -d)
npm install --prefix "$tools_dir" playwright-core@1.66.1
export NODE_PATH="$tools_dir/node_modules"
node scripts/benchmark-gameplay.cjs
MASTERWORK=1 node scripts/benchmark-gameplay.cjs
```

The script uses a temporary instrumented copy and port 3187 by default. Set BENCH_PORT if needed. BENCH_DIR can point to a fresh, empty scratch directory to keep the instrumented build for repeats. Use a new directory after source changes, since a retained build is reused.

## Remaining risks

The main tick and scene functions are still large. Wave scheduling, UI, event logs and progression still use React or timers. The game mixes simulation deltas and wall-clock cooldowns, so a fixed-step or worker migration needs replay tests for pause, speed, spawn timing and death processing first. Profile full late waves on real phones, GPU composition, memory under repeated zoom changes and menu transitions before setting an end-to-end frame budget. The benchmark does not exercise those paths or all 26 levels.
