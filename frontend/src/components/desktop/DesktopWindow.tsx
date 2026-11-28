"use client";

import React, { useRef } from "react";
import {
  Maximize2,
  Minimize2,
  Minus,
  PanelLeft,
  PanelRight,
  X,
} from "lucide-react";
import { DesktopAppContent } from "@/components/desktop/DesktopAppContent";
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

  const handleTitleMouseDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("button")) return;
    focusWindow(win.windowId);
    if (win.snap === "maximized") return;

    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: computedRect.x,
      origY: computedRect.y,
    };

    const onMove = (ev: PointerEvent) => {
      if (!dragRef.current) return;
      const dx = ev.clientX - dragRef.current.startX;
      const dy = ev.clientY - dragRef.current.startY;
      moveWindow(win.windowId, dragRef.current.origX + dx, dragRef.current.origY + dy);
    };
    const onUp = () => {
      dragRef.current = null;
      saveLayout();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const handleResizePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    focusWindow(win.windowId);
    resizeRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origW: computedRect.width,
      origH: computedRect.height,
    };

    const onMove = (ev: PointerEvent) => {
      if (!resizeRef.current) return;
      const dx = ev.clientX - resizeRef.current.startX;
      const dy = ev.clientY - resizeRef.current.startY;
      resizeWindow(
        win.windowId,
        resizeRef.current.origW + dx,
        resizeRef.current.origH + dy
      );
    };
    const onUp = () => {
      resizeRef.current = null;
      saveLayout();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  return (
    <section
      role="dialog"
      aria-label={`${win.title} window`}
      tabIndex={-1}
      data-window-id={win.windowId}
      data-app-id={win.appId}
      onMouseDown={() => focusWindow(win.windowId)}
      style={{
        left: computedRect.x,
        top: computedRect.y,
        width: computedRect.width,
        height: computedRect.height,
        zIndex: win.zIndex,
      }}
      className={`absolute flex flex-col overflow-hidden rounded border bg-mirage-surface shadow-2xl transition-none focus:outline-none ${
        isActive
          ? "border-mirage-accent ring-1 ring-mirage-accent/40"
          : "border-mirage-border"
      }`}
    >
      {/* Titlebar */}
      <div
        onPointerDown={handleTitleMouseDown}
        onDoubleClick={() => toggleMaximizeWindow(win.windowId)}
        className={`flex shrink-0 cursor-move select-none items-center justify-between border-b px-3 py-2 ${
          isActive
            ? "border-mirage-border bg-mirage-bg text-mirage-ivory"
            : "border-mirage-border/80 bg-mirage-surface text-mirage-muted"
        }`}
      >
        <div className="flex items-center gap-2 truncate">
          <span
            className={`inline-block h-2 w-2 rounded-sm ${
              isActive ? "bg-mirage-accent" : "bg-mirage-border"
            }`}
          />
          <span className="truncate text-xs font-semibold">{win.title}</span>
          <span className="hidden font-mono text-[10px] text-mirage-muted sm:inline">
            {win.windowId}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() =>
              snapWindow(win.windowId, win.snap === "left" ? "none" : "left")
            }
            title="Snap left"
            aria-label={`Snap ${win.title} left`}
            className="rounded p-1 text-mirage-muted hover:bg-mirage-surface hover:text-mirage-ivory focus-visible:outline focus-visible:outline-2 focus-visible:outline-mirage-accent"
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
            className="rounded p-1 text-mirage-muted hover:bg-mirage-surface hover:text-mirage-ivory focus-visible:outline focus-visible:outline-2 focus-visible:outline-mirage-accent"
          >
            <PanelRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => minimizeWindow(win.windowId)}
            title="Minimize"
            aria-label={`Minimize ${win.title}`}
            className="rounded p-1 text-mirage-muted hover:bg-mirage-surface hover:text-mirage-ivory focus-visible:outline focus-visible:outline-2 focus-visible:outline-mirage-accent"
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
            className="rounded p-1 text-mirage-muted hover:bg-mirage-surface hover:text-mirage-ivory focus-visible:outline focus-visible:outline-2 focus-visible:outline-mirage-accent"
          >
            {win.snap === "maximized" ? (
              <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              closeWindow(win.windowId);
              onCloseReturnFocus?.();
            }}
            title="Close window"
            aria-label={`Close ${win.title}`}
            className="rounded p-1 text-mirage-muted hover:bg-mirage-critical/20 hover:text-mirage-critical focus-visible:outline focus-visible:outline-2 focus-visible:outline-mirage-accent"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* App body */}
      <div className="flex-1 overflow-auto p-4">
        <DesktopAppContent win={win} />
      </div>

      {/* Resize handle */}
      {win.snap === "none" && (
        <div
          role="separator"
          aria-label={`Resize ${win.title}`}
          onPointerDown={handleResizePointerDown}
          className="absolute bottom-0 right-0 h-3.5 w-3.5 cursor-nwse-resize border-b-2 border-r-2 border-mirage-accent/60"
        />
      )}
    </section>
  );
}
