"use client";

import React, { useLayoutEffect, useRef } from "react";
import { gsap } from "gsap";
import {
  Maximize2,
  Minimize2,
  Minus,
  PanelLeft,
  PanelRight,
  X,
} from "lucide-react";
import { DesktopAppContent } from "@/components/desktop/DesktopAppContent";
import { DesktopAppIcon } from "@/components/desktop/DesktopAppIcon";
import { SmoothScrollArea } from "@/components/desktop/SmoothScrollArea";
import {
  useDesktopStore,
  type DesktopBounds,
  type DesktopWindowInstance,
} from "@/lib/desktop/windowStore";

interface DesktopWindowProps {
  win: DesktopWindowInstance;
  isActive: boolean;
  bounds: DesktopBounds;
  onCloseReturnFocus?: () => void;
}
export function DesktopWindow({
  win,
  isActive,
  bounds,
  onCloseReturnFocus,
}: DesktopWindowProps) {
  const {
    focusWindow,
    closeWindow,
    minimizeWindow,
    toggleMaximizeWindow,
    snapWindow,
    moveWindow,
    resizeWindow,
    saveLayout,
  } = useDesktopStore();

  const windowRef = useRef<HTMLElement | null>(null);
  const dragRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);
  const resizeRef = useRef<{
    startX: number;
    startY: number;
    origW: number;
    origH: number;
  } | null>(null);

  useLayoutEffect(() => {
    if (!windowRef.current) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const context = gsap.context(() => {
      gsap.fromTo(
        windowRef.current,
        { opacity: 0, scale: 0.97, y: 12 },
        {
          opacity: 1,
          scale: 1,
          y: 0,
          duration: 0.24,
          ease: "power3.out",
          clearProps: "opacity,transform",
        }
      );
    }, windowRef);
    return () => context.revert();
  }, []);

  if (win.minimized) return null;

  const computedRect = (() => {
    if (win.snap === "maximized") {
      return { x: 0, y: 0, width: bounds.width, height: bounds.height };
    }
    if (win.snap === "left") {
      return {
        x: 0,
        y: 0,
        width: Math.max(win.minWidth, Math.floor(bounds.width / 2)),
        height: bounds.height,
      };
    }
    if (win.snap === "right") {
      const half = Math.max(win.minWidth, Math.floor(bounds.width / 2));
      return {
        x: Math.max(0, bounds.width - half),
        y: 0,
        width: half,
        height: bounds.height,
      };
    }
    return {
      x: win.x,
      y: win.y,
      width: win.width,
      height: win.height,
    };
  })();

  const animateOut = (kind: "minimize" | "close", done: () => void) => {
    const node = windowRef.current;
    if (!node || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      done();
      return;
    }
    gsap.to(node, {
      opacity: 0,
      scale: kind === "minimize" ? 0.88 : 0.97,
      y: kind === "minimize" ? 34 : 8,
      duration: kind === "minimize" ? 0.18 : 0.14,
      ease: "power2.in",
      onComplete: done,
    });
  };

  const handleTitlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("button")) return;
    focusWindow(win.windowId);
    if (win.snap === "maximized") return;

    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: computedRect.x,
      origY: computedRect.y,
    };

    const onMove = (ev: PointerEvent) => {
      if (!dragRef.current) return;
      moveWindow(
        win.windowId,
        dragRef.current.origX + ev.clientX - dragRef.current.startX,
        dragRef.current.origY + ev.clientY - dragRef.current.startY
      );
    };
    const onUp = () => {
      dragRef.current = null;
      saveLayout();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp, { once: true });
  };

  const handleResizePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    focusWindow(win.windowId);
    e.currentTarget.setPointerCapture(e.pointerId);
    resizeRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origW: computedRect.width,
      origH: computedRect.height,
    };

    const onMove = (ev: PointerEvent) => {
      if (!resizeRef.current) return;
      resizeWindow(
        win.windowId,
        resizeRef.current.origW + ev.clientX - resizeRef.current.startX,
        resizeRef.current.origH + ev.clientY - resizeRef.current.startY
      );
    };
    const onUp = () => {
      resizeRef.current = null;
      saveLayout();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp, { once: true });
  };

  const windowControlClass =
    "inline-flex h-7 w-7 items-center justify-center rounded-md text-mirage-muted transition-colors hover:bg-mirage-elevated hover:text-mirage-ivory focus-visible:outline focus-visible:outline-2 focus-visible:outline-mirage-accent";

  const appBody = (
    <div className="min-h-full p-4 sm:p-5">
      <DesktopAppContent win={win} />
    </div>
  );

  return (
    <section
      ref={windowRef}
      aria-label={`${win.title} window`}
      tabIndex={-1}
      data-window-id={win.windowId}
      data-app-id={win.appId}
      data-active={String(isActive)}
      onPointerDown={() => focusWindow(win.windowId)}
      style={{
        left: computedRect.x,
        top: computedRect.y,
        width: computedRect.width,
        height: computedRect.height,
        zIndex: win.zIndex,
      }}
      className="mirage-window-frame absolute flex flex-col overflow-hidden focus:outline-none"
    >
      <div
        onPointerDown={handleTitlePointerDown}
        onDoubleClick={() => toggleMaximizeWindow(win.windowId)}
        className="mirage-window-titlebar relative flex h-10 shrink-0 cursor-move select-none items-center justify-between border-b border-mirage-border px-2.5"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-mirage-border bg-mirage-bg text-mirage-accent">
            <DesktopAppIcon appId={win.appId} className="h-3.5 w-3.5" />
          </span>
          <div className="min-w-0">
            <div className="truncate text-[13px] font-semibold leading-none text-mirage-ivory">
              {win.title}
            </div>
            {win.params && Object.keys(win.params).length > 0 && (
              <div className="mt-1 truncate font-mono text-[9px] leading-none text-mirage-subtle">
                {Object.values(win.params)[0]}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() =>
              snapWindow(win.windowId, win.snap === "left" ? "none" : "left")
            }
            title="Snap left"
            aria-label={`Snap ${win.title} left`}
            className={windowControlClass}
          >
            <PanelLeft className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() =>
              snapWindow(win.windowId, win.snap === "right" ? "none" : "right")
            }
            title="Snap right"
            aria-label={`Snap ${win.title} right`}
            className={windowControlClass}
          >
            <PanelRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <span className="mx-1 h-4 w-px bg-mirage-border" aria-hidden="true" />
          <button
            type="button"
            onClick={() =>
              animateOut("minimize", () => minimizeWindow(win.windowId))
            }
            title="Minimize"
            aria-label={`Minimize ${win.title}`}
            className={windowControlClass}
          >
            <Minus className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => toggleMaximizeWindow(win.windowId)}
            title={win.snap === "maximized" ? "Restore" : "Maximize"}
            aria-label={
              win.snap === "maximized"
                ? `Restore ${win.title}`
                : `Maximize ${win.title}`
            }
            className={windowControlClass}
          >
            {win.snap === "maximized" ? (
              <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={() =>
              animateOut("close", () => {
                closeWindow(win.windowId);
                onCloseReturnFocus?.();
              })
            }
            title="Close window"
            aria-label={`Close ${win.title}`}
            className={`${windowControlClass} hover:bg-mirage-critical/15 hover:text-mirage-critical`}
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1 bg-mirage-surface">
        {win.appId === "terminal" ? (
          <div className="h-full overflow-hidden p-4">{appBody}</div>
        ) : (
          <SmoothScrollArea
            ariaLabel={`${win.title} content`}
            className="h-full"
          >
            {appBody}
          </SmoothScrollArea>
        )}
      </div>

      {win.snap === "none" && (
        <div
          role="separator"
          aria-label={`Resize ${win.title}`}
          aria-orientation="horizontal"
          tabIndex={0}
          onPointerDown={handleResizePointerDown}
          onKeyDown={(event) => {
            const delta = event.shiftKey ? 40 : 12;
            if (event.key === "ArrowRight") {
              event.preventDefault();
              resizeWindow(win.windowId, win.width + delta, win.height);
            } else if (event.key === "ArrowLeft") {
              event.preventDefault();
              resizeWindow(win.windowId, win.width - delta, win.height);
            } else if (event.key === "ArrowDown") {
              event.preventDefault();
              resizeWindow(win.windowId, win.width, win.height + delta);
            } else if (event.key === "ArrowUp") {
              event.preventDefault();
              resizeWindow(win.windowId, win.width, win.height - delta);
            }
          }}
          className="absolute bottom-0 right-0 h-5 w-5 cursor-nwse-resize rounded-tl border-l border-t border-mirage-accent/45 bg-mirage-bg/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-mirage-accent"
        />
      )}
    </section>
  );
}
