"use client";
import { useEffect, useState } from "react";

/**
 * Overlays children (typically a LoadingScreen) on top of content.
 * When `visible` transitions to false, fades out over `fadeDurationMs`
 * then unmounts entirely so it no longer blocks interaction.
 */
export function LoadingOverlay({
  visible,
  children,
  fadeDurationMs = 600,
}: {
  visible: boolean;
  children: React.ReactNode;
  fadeDurationMs?: number;
}) {
  const [mounted, setMounted] = useState(visible);

  useEffect(() => {
    if (visible) {
      setMounted(true);
    } else if (mounted) {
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
      className="fixed inset-0 z-[9999] scene-overlay"
      onTransitionEnd={(event) => {
        if (
          !visible &&
          event.target === event.currentTarget &&
          event.propertyName === "opacity"
        ) {
          setMounted(false);
        }
      }}
      style={{
        opacity: visible ? 1 : 0,
        pointerEvents: visible ? "auto" : "none",
        transition: `opacity ${fadeDurationMs}ms ease-out`,
      }}
    >
      {children}
    </div>
  );
}
