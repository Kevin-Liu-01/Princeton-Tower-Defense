const test = require("node:test");
const assert = require("node:assert/strict");
require("./register-typescript.cjs");
const { createElement } = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const { useUrlNavigation } = require("../src/app/hooks/useUrlNavigation.ts");
const {
  prepareLayer,
} = require("../src/app/components/menus/world-map/rendering/prepareLayer.ts");
const {
  preloadImagesWithProgress,
} = require("../src/app/hooks/useImagePreloader.ts");

const {
  createMapPainter,
} = require("../src/app/components/menus/world-map/mapPainter.ts");

test("a returning map reads the replaced URL once, without reopening the level", (t) => {
  const original = global.window;
  const location = { pathname: "/sandbox" };
  global.window = {
    location,
    history: {
      replaceState(_data, _title, path) {
        location.pathname = path;
      },
    },
  };
  t.after(() => {
    global.window = original;
  });
  let navigation;
  function MapProbe() {
    navigation = useUrlNavigation();
    return null;
  }
  renderToStaticMarkup(createElement(MapProbe));
  assert.equal(navigation.getInitialNavigation().level, "sandbox");
  renderToStaticMarkup(createElement(MapProbe));
  navigation.resetUrl();
  assert.equal(navigation.getInitialNavigation().level, null);
  assert.equal(navigation.getInitialNavigation(), null);
});

test("map layers reuse dimensions and reset drawing state on every redraw", () => {
  let writes = 0,
    resets = 0,
    width = 100,
    height = 50;
  const canvas = {
    get width() {
      return width;
    },
    set width(v) {
      width = v;
      writes++;
    },
    get height() {
      return height;
    },
    set height(v) {
      height = v;
      writes++;
    },
    getContext: () => ({ reset: () => resets++ }),
  };
  for (let i = 0; i < 60; i++) {
    prepareLayer(canvas, 100, 50);
  }
  assert.equal(writes, 0);
  assert.equal(resets, 60);
  prepareLayer(canvas, 200, 100);
  assert.equal(writes, 2);
  assert.equal(canvas.width, 200);
  assert.equal(canvas.height, 100);
});

test("image requests deduplicate URLs, share in-flight decodes, and reuse successful assets", async () => {
  const original = global.Image;
  let decodes = 0;
  global.Image = class {
    complete = true;
    naturalWidth = 20;
    async decode() {
      decodes++;
      await new Promise((resolve) => {
        setTimeout(resolve, 5);
      });
    }
  };
  try {
    const progress = [];
    await Promise.all([
      preloadImagesWithProgress(["one", "one", "two"], (l, t) =>
        progress.push([l, t])
      ),
      preloadImagesWithProgress(["one"], () => {}),
    ]);
    assert.equal(decodes, 2);
    assert.deepEqual(progress.at(-1), [2, 2]);
    await preloadImagesWithProgress(["one", "two"], () => {});
    assert.equal(decodes, 2);
  } finally {
    global.Image = original;
  }
});

test("failed images advance progress and can be retried; empty lists complete", async () => {
  const original = global.Image;
  let attempts = 0;
  let final;
  global.Image = function FailedImage() {
    return {
      decode: () => {
        attempts++;
        return Promise.reject(new Error("missing image"));
      },
    };
  };
  try {
    await preloadImagesWithProgress(["missing"], (l, t) => (final = [l, t]));
    assert.deepEqual(final, [1, 1]);
    await preloadImagesWithProgress(["missing"], () => {});
    assert.equal(attempts, 2);
    await preloadImagesWithProgress([], (l, t) => (final = [l, t]));
    assert.deepEqual(final, [0, 0]);
  } finally {
    global.Image = original;
  }
});

test("map worker coalesces requests, rejects stale sizes and releases every frame", (t) => {
  const globals = {
    Worker: global.Worker,
    OffscreenCanvas: global.OffscreenCanvas,
  };
  global.Worker = EventTarget;
  global.OffscreenCanvas = Object;
  t.after(() => Object.assign(global, globals));
  const calls = [];
  let closed = 0,
    presented = 0,
    ready = 0,
    terminated = 0;
  const worker = new EventTarget();
  worker.postMessage = (frame) => calls.push(frame.width);
  worker.terminate = () => terminated++;
  const respond = (width) =>
    worker.dispatchEvent(
      new MessageEvent("message", {
        data: { width, height: 100, close: () => closed++ },
      })
    );
  const canvas = { getContext: () => ({ drawImage: () => presented++ }) };
  const painter = createMapPainter(
    canvas,
    () => worker,
    () => ready++
  );
  const request = (width, time) =>
    painter.request({
      width,
      height: 100,
      mapHeight: 100,
      scale: 1,
      levels: [],
      unlockedMaps: [],
      isMobile: false,
      mobile: false,
      time,
    });
  request(100, 0);
  request(150, 0.1);
  request(200, 0.2);
  assert.deepEqual(calls, [100]);
  respond(100);
  assert.equal(ready, 0);
  assert.deepEqual(calls, [100, 200]);
  respond(200);
  request(200, 0.21);
  assert.equal(calls.length, 2);
  request(200, 0.3);
  painter.dispose();
  respond(200);
  assert.equal(terminated, 1);
  assert.equal(ready, 1);
  assert.equal(presented, 1);
  assert.equal(closed, 3);
});
