"use client";
import { useEffect, useRef, useState } from "react";

/**
 * Swap scenes at full opacity, then release the curtain when the next
 * scene is ready. Direct links have no outgoing scene to cover.
 */
export function LoadingOverlay({
  visible,
  onCovered,
  children,
  fadeDurationMs = 600,
}: {
  visible: boolean;
  onCovered?: () => void;
  children: React.ReactNode;
  fadeDurationMs?: number;
}) {
  const [mounted, setMounted] = useState(visible);
  const covered = useRef(false);
  const callback = useRef(onCovered);
  callback.current = onCovered;

  function finishEntry() {
    if (!covered.current) {
      covered.current = true;
      callback.current?.();
    }
  }

  useEffect(() => {
    if (visible) {
      setMounted(true);
      // A backgrounded tab or a reversed transition may miss transitionend.
      const fallback = setTimeout(finishEntry, 300);
      return () => clearTimeout(fallback);
    } else if (mounted) {
      covered.current = false;
      // A cached scene may hide before the browser commits its first paint.
      const fallback = setTimeout(
        () => setMounted(false),
        fadeDurationMs + 100
      );
      return () => clearTimeout(fallback);
    }
  }, [visible, mounted, fadeDurationMs]);

  if (!mounted && !visible) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-[10002] scene-overlay"
      inert={!visible}
      data-cover={onCovered ? "" : undefined}
      onTransitionEnd={(event) => {
        if (
          event.target === event.currentTarget &&
          event.propertyName === "opacity"
        ) {
          if (visible) {
            finishEntry();
          } else {
            setMounted(false);
          }
        }
      }}
      style={{
        transitionDuration: visible ? "180ms" : `${fadeDurationMs}ms`,
      }}
    >
      {children}
    </div>
  );
}
