# Canvas model review

Use these prompts with [the style guide](STYLE_GUIDE.md). Substitute the
model, tier and action. The same rules apply to towers, special buildings,
defenders and other multi-part sprites.

## Creation prompt

> Build [model and tier] for [action] in the existing Canvas renderer.
> Match its family's silhouette, materials and lighting. Use the map's 2:1
> projection and one local origin. For each join, name the supporting face,
> the part that obscures it and the rim that remains visible. Construct
> shared sections, not a pile of complete boxes. Split rear and near parts
> around the body; use a projected clip where the order changes across a
> face. Keep projectile anchors, motion, sprite bounds and caches working.
> Demonstrate idle, motion extremes and the reverse view. Add a regression
> check for the most likely depth error and inspect the rendered results.

## Audit prompt

> Audit [model or roster] for surfaces visible through their owners. Render
> the actual game code, not a mockup. At normal size and enlarged, inspect
> roof/wall joins, belts and collars, hinges, openings, crystals, turrets
> and orbiting pieces. Which pixels should be hidden? Which details must
> remain? Check both halves of the motion, including behind the body, and
> compare live, cached and portrait paths. Fix confirmed defects at the
> join. Show before/after evidence at matching angle, scale and time.
> List the views checked, tests run and gaps. Do not equate a clean bounds
> test with correct occlusion.

## Actor prompt

> Render [unit, hero or enemy] moving both ways, winding up, striking high,
> level and low on either side, then recovering. Include transformed forms,
> mounts, loadouts and summons. Mark the planted foot and the shoulder,
> grip, string, shield and emission points that must stay connected. Which
> parts pass behind the torso? Check a target crossing the actor, a target
> lost mid-swing and a flying target. Keep a fixed camera for comparisons;
> don't rotate the whole character or add per-angle shared body bitmaps.

## Review steps

1. Run `pnpm models:audit` before and after editing. It writes PNGs to
   `coverage/models/` by default. Pass a separate output directory to
   keep a baseline, for example `pnpm models:audit coverage/before`.
2. Inspect `roster.png` for levels 1, 2, 3, 4A/B and 5A/B and every special
   portrait. Tier 5 is level 4 with a branch and `capstone: true`. The
   roster reads `TOWER_STATS` and `SPECIAL_TOWER_ENCOUNTERS`. Extend the
   tier list and weapon views when adding branches or aiming families.
3. Inspect `cannon.png` and `mortar.png` at all eight headings. The barrel
   must swap sides of the housing, not reverse its shape. Check recoil,
   reload and muzzle alignment in combat when changing those parts.
4. Inspect `specials.png` for deployment, boost and damage states. Check
   the actual opening as a raised object emerges. Keep gameplay HUD and
   map-wide effects out of portraits. For defenders, check both facings,
   stride extremes and high/low attacks. Verify at gameplay zoom and 4x.
5. Inspect `heroes-*.png`, `troops-*.png` and `enemies-*.png`. The rows
   come from the live data registries plus variants in `scripts/audit-actors.cjs`.
   Columns are two moving poses, left and right strikes at three elevations,
   wind-up and recovery. The sheet uses scene renderers, not portraits.
   Inspect orbit transitions, rear limbs, weapon reach, muzzle and impact
   alignment. Check turns and retargeting in play; sheets sample discrete
   times and do not simulate pathfinding, projectile flight or worker timing.
6. Run `pnpm models:check` and `pnpm exec tsc --noEmit`. Add a targeted
   test to `scripts/model-depth.test.cjs` or the related renderer suite.
   Confirm the old art fails and the corrected pose passes. Sample both
   the hidden face and a surviving detail away from antialiased edges.
   Prefer relative color/coverage or projected coordinates to PNG hashes.

## Examples

| Symptom                              | Repair                                                                                                          |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------- |
| Gold diamonds interrupt a moving leg | End each segment at the band, then start the next inside its rim. See `stationVeterans.ts`.                     |
| A spire appears pasted over the hall | Clip the embedded portion at the projected wall and eaves. See `besideHall` in `capstoneModels.ts`.             |
| A crystal looks sliced into layers   | Share facet vertices and trace only near ridges. Keep the terminal cap, not interior lids.                      |
| A coil looks like stacked coins      | Draw open rear arcs, shaft, then open front arcs. A filled semicircle still seals the center.                   |
| A marker crosses an opaque body      | Classify it by signed depth before adding height or bob. Draw each marker exactly once, including at the split. |

Keep pixel reads, review grids and diagnostic instrumentation out of the
game loop. A contact sheet samples poses; it cannot certify every frame,
camera scale or cache transition.
