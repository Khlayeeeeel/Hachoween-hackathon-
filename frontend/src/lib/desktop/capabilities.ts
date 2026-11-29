export interface DesktopCapabilities {
  environment: "normal_browser" | "fullscreen";
  fullscreenSupported: boolean;
  isFullscreen: boolean;
  keyboardLockSupported: boolean;
  keyboardLockState: "granted" | "denied" | "unsupported" | "not_requested";
  kioskExpected: boolean;
}

export function detectDesktopCapabilities(
  keyboardLockState: DesktopCapabilities["keyboardLockState"] = "not_requested"
): DesktopCapabilities {
  if (typeof document === "undefined" || typeof navigator === "undefined") {
    return {
      environment: "normal_browser",
      fullscreenSupported: false,
      isFullscreen: false,
      keyboardLockSupported: false,
      keyboardLockState: "unsupported",
      kioskExpected: false,
    };
  }

  const isFullscreen = Boolean(document.fullscreenElement);
  const fullscreenSupported = Boolean(document.documentElement?.requestFullscreen);
  const navWithKeyboard = navigator as Navigator & {
    keyboard?: { lock?: (keys?: string[]) => Promise<void>; unlock?: () => void };
  };
  const keyboardLockSupported = typeof navWithKeyboard.keyboard?.lock === "function";

  const params =
    typeof window !== "undefined"
      ? new URLSearchParams(window.location.search)
      : null;
  const kioskExpected = params?.get("kiosk") === "1";

  return {
    environment: isFullscreen ? "fullscreen" : "normal_browser",
    fullscreenSupported,
    isFullscreen,
    keyboardLockSupported,
    keyboardLockState: keyboardLockSupported ? keyboardLockState : "unsupported",
    kioskExpected,
  };
}

export async function enterFullscreenWithOptionalLock(): Promise<{
  fullscreen: boolean;
  keyboardLockState: DesktopCapabilities["keyboardLockState"];
}> {
  if (typeof document === "undefined") {
    return { fullscreen: false, keyboardLockState: "unsupported" };
  }

  try {
    if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
      await document.documentElement.requestFullscreen();
    }
  } catch {
    return { fullscreen: false, keyboardLockState: "denied" };
  }

  const navWithKeyboard = navigator as Navigator & {
    keyboard?: { lock?: (keys?: string[]) => Promise<void> };
  };

  if (typeof navWithKeyboard.keyboard?.lock !== "function") {
    return { fullscreen: Boolean(document.fullscreenElement), keyboardLockState: "unsupported" };
  }

  try {
    await navWithKeyboard.keyboard.lock(["Escape", "Tab", "AltLeft", "F4"]);
    return { fullscreen: Boolean(document.fullscreenElement), keyboardLockState: "granted" };
  } catch {
    return { fullscreen: Boolean(document.fullscreenElement), keyboardLockState: "denied" };
  }
}

export async function exitFullscreenAndUnlock(): Promise<void> {
  if (typeof navigator !== "undefined") {
    const navWithKeyboard = navigator as Navigator & {
      keyboard?: { unlock?: () => void };
    };
    navWithKeyboard.keyboard?.unlock?.();
  }
  if (typeof document !== "undefined" && document.fullscreenElement) {
    try {
      await document.exitFullscreen();
    } catch {
      // ignore
    }
  }
}
