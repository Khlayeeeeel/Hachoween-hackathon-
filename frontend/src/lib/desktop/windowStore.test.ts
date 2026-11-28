import { beforeEach, describe, expect, it } from "vitest";
import { clampWindowToBounds, useDesktopStore } from "@/lib/desktop/windowStore";

describe("Desktop window manager store (Step 02A)", () => {
  beforeEach(() => {
    useDesktopStore.getState().resetLayout();
    useDesktopStore.getState().setBounds({ width: 1200, height: 800 });
  });

  it("enforces single-instance vs multi-instance rules", () => {
    const store = useDesktopStore.getState();
    const docWin1 = store.openApp("documents");
    const docWin2 = store.openApp("documents", undefined, true);
    expect(docWin1).toBe(docWin2);

    const term1 = store.openApp("terminal");
    const term2 = store.openApp("terminal", undefined, true);
    expect(term1).not.toBe(term2);
  });

  it("maintains deterministic z-index ordering and focus return on close", () => {
    const store = useDesktopStore.getState();
    const w1 = store.openApp("documents");
    const w2 = store.openApp("investigations");
    expect(useDesktopStore.getState().activeWindowId).toBe(w2);

    store.focusWindow(w1);
    const sAfterFocus = useDesktopStore.getState();
    expect(sAfterFocus.activeWindowId).toBe(w1);
    const z1 = sAfterFocus.windows.find((w) => w.windowId === w1)!.zIndex;
    const z2 = sAfterFocus.windows.find((w) => w.windowId === w2)!.zIndex;
    expect(z1).toBeGreaterThan(z2);

    store.closeWindow(w1);
    expect(useDesktopStore.getState().activeWindowId).toBe(w2);
  });

  it("supports minimize, maximize, snap, and bounds clamping", () => {
    const store = useDesktopStore.getState();
    const w1 = store.openApp("knowledge");
    store.snapWindow(w1, "left");
    expect(useDesktopStore.getState().windows[0].snap).toBe("left");

    store.toggleMaximizeWindow(w1);
    expect(useDesktopStore.getState().windows[0].snap).toBe("maximized");

    store.minimizeWindow(w1);
    expect(useDesktopStore.getState().windows[0].minimized).toBe(true);
    expect(useDesktopStore.getState().activeWindowId).toBeNull();

    const clamped = clampWindowToBounds(
      { x: 5000, y: -40, width: 100, height: 100, minWidth: 400, minHeight: 300 },
      { width: 1024, height: 768 }
    );
    expect(clamped.width).toBe(400);
    expect(clamped.height).toBe(300);
    expect(clamped.y).toBe(0);
    expect(clamped.x).toBe(624);
  });
});
