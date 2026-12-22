# Princeton TD visual remaster

Reference: `6c7b8ec`. Preserve the 2:1 projection, region lighting, wave
markers, path data, gameplay stats and save format. The level 5 models are
the reference, not placeholders to replace.

## Coverage

- [x] Towers: retain the original 1/2/3/4A/4B artwork and portrait sizing
      across all seven families, plus both level 5 masterworks. Keep moving
      trains out of the idle sprite cache. Review all seven special buildings.
- [x] Characters: render 11 hero forms, 34 troop variants and 108 enemy
      types in ten poses each. Put rear details under the body, crest details
      under the eyes, and mount equipment on the animated parent.
- [x] Scenery: render all 129 decoration types and 19 hazard identifiers.
      Rebuild foliage, rocks and a selection of field props. Include fog,
      snow drifts and broken bridges even without their shadows. Check both
      branch joints on the three saguaro silhouettes shared with the world map.
- [x] Battlefields: independently seed roadside material and ground cover.
      Skip intersections. Compare every campaign map and Sandbox in Chrome.
      Capture the three battlefield layers, without the DOM HUD, as a separate
      WebP for each playable map. Keep legacy image URLs intact.
- [x] Interface: opening carousel, world map, Codex and build menu, shared
      frames, portraits, spell seals, transitions and mobile layouts.

Coverage means rendering and checking the registered variants. It does not
mean every asset was drawn from scratch. Existing detailed models, including
masterwork defenders and many landmarks, retain their underlying geometry.

## Reproducing the review

Run `pnpm models:check`, `pnpm models:audit coverage/models` and
`pnpm scenery:audit coverage/models`. The scenery audit accepts an optional
second argument pointing to a reference checkout, where missing models are
reported rather than failing the current build. Compare at gameplay scale
and at portrait size. See [model review](MODEL_REVIEW.md) for depth rules.

Run `node --test --test-concurrency=2 scripts/*.test.cjs`,
`pnpm exec tsc --noEmit`, `pnpm check`, `pnpm balance:audit` and
`pnpm exec next build --webpack` before shipping.

## Combat sample

Chrome with playwright-core available to Node:
`MASTERWORK=1 BENCH_MS=60000 node scripts/benchmark-gameplay.cjs`.
Start with 180 enemies, 20 masterwork towers and two golems. This fixture
does not benchmark every new model. Each column uses one 60-second run;
host contention can change the result. Mobile is browser emulation.

| Profile        | Average FPS, before / after | Missed ticks | Frame work p50 / p95, ms, before |     After |
| -------------- | --------------------------: | -----------: | -------------------------------: | --------: |
| Desktop, high  |               58.12 / 59.60 |     113 / 24 |                       6.6 / 12.0 | 6.0 / 7.5 |
| Mobile, medium |               59.82 / 59.95 |       11 / 3 |                        5.1 / 9.9 | 4.6 / 5.6 |

Not a locked 60 FPS. Check sustained combat on physical mobile hardware
before making device-specific claims.
