"use client";
import React, { useRef, useState, useEffect } from "react";

interface SectionRevealProps {
  children: React.ReactNode;
  scrollRoot: React.RefObject<HTMLDivElement | null>;
  delay?: number;
  className?: string;
}

export function SectionReveal({
  children,
  scrollRoot,
  delay = 0,
  className,
}: SectionRevealProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) {
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setMounted(true);
          observer.disconnect();
        }
      },
      { root: scrollRoot.current, rootMargin: "300px 0px", threshold: 0.01 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [scrollRoot]);

  return (
    <div
      ref={ref}
      className={
        mounted ? `${className ?? ""} scene-enter scene-section` : className
      }
      style={{
        minHeight: mounted ? undefined : 300,
        animationDelay: `${delay}ms`,
      }}
    >
      {mounted ? children : null}
    </div>
  );
}
