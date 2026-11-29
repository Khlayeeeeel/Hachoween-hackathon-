import { describe, expect, it } from "vitest";
import {
  detectFocusLayer,
  resolveKeyboardShortcut,
} from "@/lib/desktop/keyboardRouter";

describe("Desktop keyboard router (Step 02D)", () => {
  it("prioritizes modal dialogs and active terminals over global shortcuts", () => {
    const modalLayer = detectFocusLayer({
      hasModalOpen: true,
      activeAppId: "files",
      targetTagName: "DIV",
      isContentEditable: false,
      inXtermContainer: false,
    });
    expect(modalLayer).toBe("permission_modal");
    expect(
      resolveKeyboardShortcut(
        { key: "t", ctrlKey: true, altKey: true, shiftKey: false, metaKey: false },
        modalLayer,
        "files"
      ).type
    ).toBe("passthrough");

    const termLayer = detectFocusLayer({
      hasModalOpen: false,
      activeAppId: "terminal",
      targetTagName: "TEXTAREA",
      isContentEditable: false,
      inXtermContainer: true,
    });
    expect(termLayer).toBe("terminal");
    expect(
      resolveKeyboardShortcut(
        { key: "c", ctrlKey: true, altKey: false, shiftKey: false, metaKey: false },
        termLayer,
        "terminal"
      ).type
    ).toBe("passthrough");
  });

  it("prevents Delete/F2 from triggering file actions while typing in an input", () => {
    const inputLayer = detectFocusLayer({
      hasModalOpen: false,
      activeAppId: "files",
      targetTagName: "INPUT",
      isContentEditable: false,
      inXtermContainer: false,
    });
    expect(inputLayer).toBe("input_editor");
    expect(
      resolveKeyboardShortcut(
        { key: "Delete", ctrlKey: false, altKey: false, shiftKey: false, metaKey: false },
        inputLayer,
        "files"
      ).type
    ).toBe("passthrough");
  });

  it("routes desktop and Files shortcuts accurately when focused", () => {
    expect(
      resolveKeyboardShortcut(
        { key: " ", ctrlKey: true, altKey: false, shiftKey: false, metaKey: false },
        "desktop",
        null
      ).type
    ).toBe("toggle_command_palette");

    expect(
      resolveKeyboardShortcut(
        { key: "F1", ctrlKey: false, altKey: false, shiftKey: false, metaKey: false },
        "desktop",
        null
      ).type
    ).toBe("toggle_shortcut_help");

    expect(
      resolveKeyboardShortcut(
        { key: "F8", ctrlKey: false, altKey: false, shiftKey: false, metaKey: false },
        "desktop",
        null
      ).type
    ).toBe("toggle_switcher");

    expect(
      resolveKeyboardShortcut(
        { key: "F2", ctrlKey: false, altKey: false, shiftKey: false, metaKey: false },
        "focused_app",
        "files"
      ).type
    ).toBe("file_rename");

    expect(
      resolveKeyboardShortcut(
        { key: "Delete", ctrlKey: false, altKey: false, shiftKey: true, metaKey: false },
        "focused_app",
        "files"
      ).type
    ).toBe("file_permanent_delete");
  });
});
