"use client";

import React, { useLayoutEffect, useRef } from "react";
import { gsap } from "gsap";

type MotionOrigin = "top" | "bottom" | "center" | "left" | "right";

interface MotionSurfaceProps extends React.HTMLAttributes<HTMLDivElement> {
  origin?: MotionOrigin;
  children: React.ReactNode;
}

const offsets: Record<MotionOrigin, { x: number; y: number; scale: number }> = {
  top: { x: 0, y: -12, scale: 0.99 },
  bottom: { x: 0, y: 14, scale: 0.99 },
  center: { x: 0, y: 8, scale: 0.975 },
  left: { x: -14, y: 0, scale: 0.99 },
  right: { x: 14, y: 0, scale: 0.99 },
};

export function MotionSurface({
  origin = "center",
  children,
  className = "",
  ...props
}: MotionSurfaceProps) {
  const ref = useRef<HTMLDivElement | null>(null);

  useLayoutEffect(() => {
    if (!ref.current) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const context = gsap.context(() => {
      gsap.fromTo(
        ref.current,
        { ...offsets[origin], opacity: 0 },
        {
          x: 0,
          y: 0,
          scale: 1,
          opacity: 1,
          duration: 0.22,
          ease: "power3.out",
          clearProps: "transform,opacity",
        }
      );
    }, ref);

    return () => context.revert();
  }, [origin]);

  return (
    <div ref={ref} className={className} {...props}>
      {children}
    </div>
  );
}
