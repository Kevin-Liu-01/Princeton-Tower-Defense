import type { EnemyType, MapTheme } from "../types";
import { ENEMY_SWING_MS } from "./actorPose";
import type { DecorationRenderParams } from "./decorations/renderDecorationItem";

type Artwork =
  | {
      kind: "enemy";
      type: EnemyType;
      region: MapTheme;
      size: number;
      zoom: number;
      attackStart: number;
      center: number;
    }
  | { kind: "rider"; type: string; size: number; zoom: number; center: number }
  | {
      kind: "scenery";
      params: Omit<DecorationRenderParams, "ctx" | "decorTime">;
    };

export interface PoseRequest {
  id: number;
  deadline: number;
  side: number;
  resolution: number;
  time: number;
  art: Artwork;
}

export type PoseResult =
  | { id: number; bitmap: ImageBitmap }
  | { id: number; pixels: number };

interface Pending {
  frame: number;
  id: number;
  pixels: number;
  bitmap?: ImageBitmap;
}

interface Painter {
  worker: Worker;
  batch: PoseRequest[];
  inFlight: number;
  inFlightPixels: number;
}
let sequence = 0;
// Scenery owns stable animation objects. Units use variant keys, including
// distinct swing start times. A new wave must not evict the next frame of every prop.
type Owner = object | string;
const MAX_PIXELS = 2 * 1024 * 1024;
function createLane(frames: number) {
  return {
    pending: new Map<Owner, Pending>(),
    painter: undefined as Painter | undefined,
    reserved: 0,
    limit: frames * 96,
    pixels: frames * MAX_PIXELS,
  };
}
const units = createLane(1);
let swings: Painter | undefined;
const scenery = createLane(2);
function lane(owner: Owner) {
  return typeof owner === "string" ? units : scenery;
}
const recipients = new Map<number, Owner>();
// At most 8 MiB per prepared frame and 8 MiB in flight per painter.
function flush(painter: Painter) {
  const jobs = painter.batch;
  if (!jobs.length) {
    return;
  }
  painter.batch = [];
  try {
    painter.worker.postMessage(jobs, []);
  } catch {
    stop();
  }
}

export function discardPose(owner: Owner) {
  const queue = lane(owner);
  const slot = queue.pending.get(owner);
  if (slot) {
    queue.reserved -= slot.pixels;
    recipients.delete(slot.id);
    slot.bitmap?.close();
    queue.pending.delete(owner);
  }
}

function stop() {
  if (swings) {
    swings.worker.terminate();
    swings.batch = [];
    swings = undefined;
  }
  if (scenery.painter === units.painter) {
    scenery.painter = undefined;
  }
  for (const queue of [units, scenery]) {
    if (queue.painter) {
      queue.painter.worker.terminate();
      queue.painter.batch = [];
      queue.painter = undefined;
    }
    for (const key of queue.pending.keys()) {
      discardPose(key);
    }
  }
}

function createPainter(current: Worker): Painter {
  const painter: Painter = {
    worker: current,
    batch: [],
    inFlight: 0,
    inFlightPixels: 0,
  };
  const onError = () => {
    if (
      units.painter === painter ||
      scenery.painter === painter ||
      swings === painter
    ) {
      stop();
    }
  };
  current.addEventListener("error", onError);
  current.addEventListener("messageerror", onError);
  current.addEventListener(
    "message",
    ({ data }: MessageEvent<PoseResult[]>) => {
      for (const result of data) {
        const { id } = result;
        painter.inFlight--;
        const owner = recipients.get(id);
        recipients.delete(id);
        const slot =
          owner !== undefined ? lane(owner).pending.get(owner) : undefined;
        if ("pixels" in result) {
          painter.inFlightPixels -= result.pixels;
          if (owner !== undefined && slot?.id === id) {
            discardPose(owner);
          }
          continue;
        }
        const { bitmap } = result;
        painter.inFlightPixels -= bitmap.width * bitmap.height;
        if (!slot || slot.id !== id) {
          bitmap.close();
        } else {
          slot.bitmap = bitmap;
        }
      }
    }
  );
  return painter;
}

export function startPoseQueue(
  create: () => Worker,
  dedicatedScenery = false,
  dedicatedSwings = false
) {
  stop();
  if (typeof OffscreenCanvas === "undefined" || typeof Worker === "undefined") {
    return stop;
  }
  try {
    units.painter = createPainter(create());
    scenery.painter = dedicatedScenery
      ? createPainter(create())
      : units.painter;
    if (dedicatedSwings) {
      swings = createPainter(create());
    }
  } catch {
    stop();
  }
  return stop;
}

// Never wait on a worker. A late result cannot replace a newer pose.
export function nextPose(
  owner: Owner,
  frame: number,
  time: number,
  side: number,
  resolution: number,
  art: Artwork,
  lookahead = 1
): ImageBitmap | undefined {
  if (!lane(owner).painter) {
    return;
  }
  const previous = lane(owner).pending.get(owner);
  let ready: ImageBitmap | undefined;
  if (previous) {
    // The following tick may already be queued on a fast display.
    // Draw the current pose locally without throwing away that prediction.
    if (previous.frame > frame && previous.frame <= frame + lookahead) {
      return;
    }
    if (previous.frame === frame && previous.bitmap) {
      ready = previous.bitmap;
      previous.bitmap = undefined;
    }
    discardPose(owner);
  }
  preparePose(owner, frame + lookahead, time, side, resolution, art);
  return ready;
}

export function preparePose(
  owner: Owner,
  frame: number,
  time: number,
  side: number,
  resolution: number,
  art: Artwork
) {
  const queue = lane(owner);
  const { pending } = queue;
  // Swing bursts may use a second painter, but share the same queue and
  // in-flight budget as the predictable walk and rider layers.
  const attack = art.kind === "enemy" && art.attackStart;
  if (attack && time * 1000 >= attack + ENEMY_SWING_MS) {
    return;
  }
  const painter = attack && swings ? swings : queue.painter;
  if (!painter || (pending.get(owner)?.frame ?? -Infinity) >= frame) {
    return;
  }
  discardPose(owner);
  // Expired requests still count until the worker actually replies.
  const other =
    painter === swings
      ? units.painter
      : painter === units.painter
        ? swings
        : undefined;
  if (
    side * side > MAX_PIXELS / 4 ||
    painter.inFlight + (other?.inFlight ?? 0) >= 64 ||
    painter.inFlightPixels + (other?.inFlightPixels ?? 0) + side * side >
      MAX_PIXELS
  ) {
    return;
  }
  while (
    pending.size >= queue.limit ||
    queue.reserved + side * side > queue.pixels
  ) {
    const oldest = pending.keys().next().value;
    if (!oldest) {
      break;
    }
    discardPose(oldest);
  }
  const id = ++sequence;
  pending.set(owner, { frame, id, pixels: side * side });
  recipients.set(id, owner);
  queue.reserved += side * side;
  if (!painter.batch.length) {
    queueMicrotask(() => flush(painter));
  }
  // Decorations use performance.now(); actors use the epoch clock. Convert
  // before posting since the worker has a different performance.timeOrigin.
  const deadline =
    time * 1000 + (art.kind === "scenery" ? performance.timeOrigin : 0);
  painter.batch.push({ id, side, resolution, time, art, deadline });
  painter.inFlight++;
  painter.inFlightPixels += side * side;
  // Start painting during scene traversal rather than waiting for the end
  // of a costly frame. The microtask still drains any partial batch.
  if (queue === units && painter.batch.length >= 5) {
    flush(painter);
  }
}
