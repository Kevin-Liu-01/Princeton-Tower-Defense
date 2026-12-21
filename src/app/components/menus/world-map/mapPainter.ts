import { createBackdrop } from "./rendering/mapBackdrop";
import type { MapFrame } from "./rendering/mapBackdrop";

const geometry = (f: MapFrame) =>
  [
    f.width,
    f.height,
    f.mapHeight,
    f.scale,
    f.isMobile,
    f.mobile,
    f.levels.length,
    ...f.unlockedMaps,
  ].join(":");

export function createMapPainter(
  canvas: HTMLCanvasElement,
  createWorker: () => Worker,
  onReady: () => void
) {
  let worker: Worker | undefined;
  let pending = false;
  let disposed = false;
  let lastKey = "";
  let latest: MapFrame | undefined;
  let activeGeometry = "";
  let painted = false;
  let watchdog: ReturnType<typeof setTimeout> | undefined;
  const local = createBackdrop((w, h) => {
    const surface = document.createElement("canvas");
    surface.width = w;
    surface.height = h;
    return surface;
  });
  const ready = () => {
    if (!painted) {
      painted = true;
      onReady();
    }
  };
  const fallback = () => {
    clearTimeout(watchdog);
    worker?.terminate();
    worker = undefined;
    pending = false;
    if (latest && !disposed) {
      local(canvas, latest);
      ready();
    }
  };
  function request(frame: MapFrame) {
    if (disposed) {
      return;
    }
    latest = frame;
    const shape = geometry(frame);
    const key = shape + ":" + Math.floor(frame.time * (frame.mobile ? 0 : 15));
    if (pending || key === lastKey) {
      return;
    }
    lastKey = key;
    if (!worker) {
      local(canvas, frame);
      ready();
      return;
    }
    pending = true;
    activeGeometry = shape;
    watchdog = setTimeout(fallback, 4000);
    try {
      worker.postMessage(frame, []);
    } catch {
      fallback();
    }
  }

  if (typeof OffscreenCanvas !== "undefined" && typeof Worker !== "undefined") {
    try {
      worker = createWorker();
      worker.addEventListener("error", fallback);
      worker.addEventListener("messageerror", fallback);
      worker.addEventListener(
        "message",
        ({ data }: MessageEvent<ImageBitmap | null>) => {
          clearTimeout(watchdog);
          pending = false;
          if (!worker || !latest || disposed) {
            data?.close();
            return;
          }
          if (!data) {
            fallback();
            return;
          }
          // Never present old coordinates after a resize or a progress change.
          if (geometry(latest) !== activeGeometry) {
            data.close();
            request(latest);
            return;
          }
          if (canvas.width !== data.width || canvas.height !== data.height) {
            canvas.width = data.width;
            canvas.height = data.height;
          }
          const ctx = canvas.getContext("2d");
          ctx?.drawImage(data, 0, 0);
          data.close();
          ready();
        }
      );
    } catch {
      fallback();
    }
  }
  return {
    request,
    dispose() {
      disposed = true;
      clearTimeout(watchdog);
      worker?.terminate();
      worker = undefined;
    },
  };
}
