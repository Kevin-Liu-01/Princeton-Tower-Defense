const fs = require("node:fs");
const path = require("node:path");

// Use the renderer from the benchmark target, including pre-worker checkouts.
exports.mapScenery = (root) => {
  const file = path.join(
    root,
    "src/app/components/menus/world-map/mapPainter.ts"
  );
  if (!fs.existsSync(file)) {
    return {
      staticBgCache: { current: {} },
      decorationCache: { current: {} },
      pathCache: { current: {} },
    };
  }
  // oxlint-disable-next-line node/global-require -- the benchmark accepts a checkout path.
  const { createMapPainter } = require(file);
  return {
    background: createMapPainter(
      document.createElement("canvas"),
      () => {
        throw new Error("CPU benchmark");
      },
      () => {}
    ),
  };
};
