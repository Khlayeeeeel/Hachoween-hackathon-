"use client";

import React, { useEffect, useRef } from "react";
import Lenis from "lenis";
import { gsap } from "gsap";

interface SmoothScrollAreaProps {
  children: React.ReactNode;
  className?: string;
  contentClassName?: string;
  ariaLabel?: string;
}

/**
 * Lenis is intentionally scoped to application content. The desktop surface,
 * terminal viewport, window dragging, menus, and dialogs retain native input.
 */
export function SmoothScrollArea({
  children,
  className = "",
  contentClassName = "",
  ariaLabel,
}: SmoothScrollAreaProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    const content = contentRef.current;
    if (!wrapper || !content) return;

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (reduceMotion) return;

    const lenis = new Lenis({
      wrapper,
      content,
      autoRaf: false,
      duration: 0.85,
      smoothWheel: true,
      syncTouch: false,
      wheelMultiplier: 0.85,
      gestureOrientation: "vertical",
    });

    const onTick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(onTick);

    const resizeObserver = new ResizeObserver(() => lenis.resize());
    resizeObserver.observe(wrapper);
    resizeObserver.observe(content);

    return () => {
      resizeObserver.disconnect();
      gsap.ticker.remove(onTick);
      lenis.destroy();
    };
  }, []);

  return (
    <div
      ref={wrapperRef}
      aria-label={ariaLabel}
      className={`mirage-scroll-shell ${className}`}
    >
      <div ref={contentRef} className={contentClassName}>
        {children}
      </div>
    </div>
  );
}
