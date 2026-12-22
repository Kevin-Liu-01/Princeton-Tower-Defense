"use client";
import { useState, useEffect, useRef, useCallback } from "react";

export interface PreloaderState {
  loaded: number;
  total: number;
  progress: number;
  isComplete: boolean;
}

const imageCache = new Set<string>();
const pendingImages = new Map<string, Promise<void>>();
const IMAGE_LOAD_TIMEOUT_MS = 8000;

async function preloadSingleImage(src: string): Promise<void> {
  if (imageCache.has(src)) {
    return;
  }
  const pending = pendingImages.get(src);
  if (pending) {
    return pending;
  }
  const request = (async () => {
    const image = new Image();
    image.src = src;
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        image.decode(),
        new Promise<void>((resolve) => {
          timer = setTimeout(resolve, IMAGE_LOAD_TIMEOUT_MS);
        }),
      ]);
      if (image.complete && image.naturalWidth > 0) {
        imageCache.add(src);
      }
    } catch {
      // Missing artwork must not block navigation.
    } finally {
      clearTimeout(timer);
    }
  })();
  pendingImages.set(src, request);
  try {
    await request;
  } finally {
    pendingImages.delete(src);
  }
}

/** Share in-flight decodes between pages and limit concurrent image work. */
export async function preloadImagesWithProgress(
  urls: string[],
  onProgress: (loaded: number, total: number) => void
): Promise<void> {
  const unique = [...new Set(urls)];
  const total = unique.length;
  const uncached = unique.filter((url) => !imageCache.has(url));
  let loaded = total - uncached.length;
  let index = 0;
  onProgress(loaded, total);
  await Promise.all(
    Array.from({ length: Math.min(6, uncached.length) }, async () => {
      while (index < uncached.length) {
        const url = uncached[index++];
        await preloadSingleImage(url);
        onProgress(++loaded, total);
      }
    })
  );
}

export function useImagePreloader(urls: string[]): PreloaderState {
  // A value key prevents fresh but equivalent URL arrays from restarting work.
  const key = JSON.stringify([...new Set(urls)]);
  const [state, setState] = useState<PreloaderState>({
    loaded: 0,
    total: 0,
    progress: 0,
    isComplete: false,
  });
  useEffect(() => {
    let cancelled = false;
    void preloadImagesWithProgress(
      JSON.parse(key) as string[],
      (loaded, total) => {
        if (!cancelled) {
          setState({
            loaded,
            total,
            progress: total ? loaded / total : 1,
            isComplete: loaded === total,
          });
        }
      }
    );
    return () => {
      cancelled = true;
    };
  }, [key]);
  return state;
}

/** Asset-driven handoff with a bounded deadline and one paint before reveal. */
export function useBattleLoadingGate(
  getUrls: () => string[],
  maxWaitMs = 2200,
  onReady: () => void
) {
  const [active, setActive] = useState(false);
  const [covered, setCovered] = useState(false);
  const [assetsReady, setAssetsReady] = useState(false);
  const [counts, setCounts] = useState({ loaded: 0, total: 0 });
  const sessionRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clearPending = useCallback(() => {
    sessionRef.current++;
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
    }
  }, []);
  useEffect(() => clearPending, [clearPending]);

  const trigger = useCallback(() => {
    clearPending();
    const session = sessionRef.current;
    setCovered(false);
    setAssetsReady(false);
    setActive(true);
    const finish = () => {
      if (sessionRef.current === session) {
        clearPending();
        setAssetsReady(true);
      }
    };
    timerRef.current = setTimeout(finish, maxWaitMs);
    const load = async () => {
      await preloadImagesWithProgress(getUrls(), (loaded, total) => {
        if (sessionRef.current === session) {
          setCounts({ loaded, total });
        }
      });
      finish();
    };
    void load();
  }, [clearPending, getUrls, maxWaitMs]);

  useEffect(() => {
    if (!active || !covered || !assetsReady) {
      return;
    }
    onReady();
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => setActive(false));
    });
    return () => cancelAnimationFrame(frame);
  }, [active, covered, assetsReady, onReady]);

  const cancel = useCallback(() => {
    clearPending();
    setActive(false);
  }, [clearPending]);
  return {
    active,
    cancel,
    onCovered: () => setCovered(true),
    ...counts,
    progress: counts.total ? counts.loaded / counts.total : 0,
    trigger,
  };
}
