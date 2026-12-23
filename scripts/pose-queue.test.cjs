const assert = require("node:assert/strict");
const { test } = require("node:test");
require("./register-typescript.cjs");
const {
  startPoseQueue,
  nextPose,
  preparePose,
  discardPose,
} = require("../src/app/rendering/poseQueue.ts");

test("a missed or evicted pose never replaces current artwork", async () => {
  const oldCanvas = global.OffscreenCanvas;
  const oldWorker = global.Worker;
  const sent = [];
  let closed = 0;
  let terminated = false;
  const worker = {
    addEventListener(event, handler) {
      this["on" + event] = handler;
    },
    postMessage: (requests) => sent.push(...requests),
    terminate() {
      terminated = true;
    },
  };
  const owner = {};
  const advance = (frame) =>
    nextPose(owner, frame, frame / 12, 128, 1, { kind: "enemy" });
  const reply = (i) => {
    const bitmap = {
      width: 128,
      height: 128,
      close() {
        closed++;
      },
    };
    worker.onmessage({ data: [{ id: sent[i].id, bitmap }] });
    return bitmap;
  };
  global.Worker = Object;
  global.OffscreenCanvas = Object;
  const stop = startPoseQueue(() => worker);
  try {
    assert.equal(advance(0), undefined);
    assert.equal(advance(1), undefined);
    await Promise.resolve();
    reply(0);
    assert.equal(closed, 1);
    const ready = reply(1);
    assert.equal(advance(2), ready);
    ready.close();
    await Promise.resolve();
    reply(2);
    assert.equal(advance(4), undefined);
    discardPose(owner);
    await Promise.resolve();
    reply(3);
    assert.equal(closed, 4);
    advance(5);
    await Promise.resolve();
    reply(4);
    stop();
    assert.equal(closed, 5);
    for (let i = 0; i < 200; i++) {
      advance(i);
    }
    await Promise.resolve();
    assert.equal(sent.length, 5, "stopped worker stays idle");
    startPoseQueue(() => worker);
    for (let i = 0; i < 200; i++) {
      advance(i);
    }
    await Promise.resolve();
    assert.equal(
      sent.length,
      69,
      "unanswered requests are bounded even on eviction"
    );
    worker.onerror();
    assert.ok(terminated);
    assert.equal(advance(6), undefined);
    startPoseQueue(() => worker);
    const art = { kind: "enemy" };
    preparePose("swing", 1, 0, 128, 1, art);
    preparePose("swing", 3, 0, 128, 1, art);
    preparePose("swing", 2, 0, 128, 1, art);
    await Promise.resolve();
    assert.equal(sent.length, 71);
    reply(69);
    const pose = reply(70);
    assert.equal(nextPose("swing", 2, 0, 128, 1, art), undefined);
    assert.equal(nextPose("swing", 3, 0, 128, 1, art), pose);
    pose.close();
    startPoseQueue(() => worker);
    const prop = {};
    const scenery = { kind: "scenery" };
    const base = sent.length;
    preparePose(prop, 4, 0, 128, 1, scenery);
    await Promise.resolve();
    const next = reply(base);
    for (let wave = 0; wave < 3; wave++) {
      const first = sent.length;
      for (let i = 0; i < 40; i++) {
        preparePose(`unit:${wave}:${i}`, 4, 0, 128, 1, art);
      }
      await Promise.resolve();
      assert.equal(sent.length, first + 40);
      for (let i = first; i < sent.length; i++) {
        reply(i);
      }
    }
    assert.equal(nextPose(prop, 4, 0, 128, 1, scenery), next);
    next.close();
  } finally {
    stop();
    global.Worker = oldWorker;
    global.OffscreenCanvas = oldCanvas;
  }
});

test("saturating unit jobs does not delay predictable desktop frames", async () => {
  const oldCanvas = global.OffscreenCanvas;
  const oldWorker = global.Worker;
  global.Worker = Object;
  global.OffscreenCanvas = Object;
  const workers = [];
  const stop = startPoseQueue(
    () => {
      const mock = {
        sent: [],
        postMessage(batch) {
          this.sent.push(...batch);
        },
        addEventListener(event, handler) {
          this[event] = handler;
        },
        terminate() {
          this.stopped = true;
        },
      };
      workers.push(mock);
      return mock;
    },
    true,
    true
  );
  try {
    const swing = { kind: "enemy", attackStart: 1000 };
    preparePose("starting", 1, 1.05, 100, 1, swing);
    preparePose("finished", 1, 1.45, 100, 1, swing);
    await Promise.resolve();
    assert.equal(workers[2].sent.length, 1);
    assert.equal(workers[0].sent.length, 0);
    for (let i = 0; i < 80; i++) {
      preparePose("attack" + i, 1, 0, 100, 1, { kind: "enemy" });
    }
    assert.ok(
      workers[0].sent.length > 0,
      "start painting before the frame ends"
    );
    const prop = {};
    nextPose(prop, 10, 0.6, 100, 1, { kind: "scenery" }, 2);
    await Promise.resolve();
    assert.equal(workers[0].sent.length, 63);
    workers[2].message({
      data: [{ id: workers[2].sent[0].id, pixels: 10_000 }],
    });
    assert.equal(workers[1].sent.length, 1);
    assert.equal(workers[1].sent[0].deadline, performance.timeOrigin + 600);
    const expired = workers[0].sent.map(({ id, side }) => ({
      id,
      pixels: side * side,
    }));
    workers[0].message({ data: expired });
    const now = Date.now();
    for (let i = 0; i < 64; i++) {
      preparePose("attack" + i, 1, now / 1000, 100, 1, { kind: "enemy" });
    }
    await Promise.resolve();
    assert.equal(workers[0].sent.length, 127);
    assert.ok(Math.abs(workers[0].sent.at(-1).deadline - now) < 1);
    const bitmap = { width: 100, height: 100, close() {} };
    workers[1].message({ data: [{ id: workers[1].sent[0].id, bitmap }] });
    assert.equal(
      nextPose(prop, 12, 0.7, 100, 1, { kind: "scenery" }, 2),
      bitmap
    );
  } finally {
    stop();
    global.Worker = oldWorker;
    global.OffscreenCanvas = oldCanvas;
  }
  assert.ok(workers.every((w) => w.stopped));
});

test("unavailable worker leaves synchronous rendering enabled", () => {
  const stop = startPoseQueue(() => {
    throw new Error("unsupported");
  });
  assert.equal(nextPose({}, 1, 0, 128, 1, { kind: "enemy" }), undefined);
  stop();
});
