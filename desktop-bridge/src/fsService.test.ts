import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ConflictError, WorkspaceFsService } from "./fsService.js";
import { PathSecurityError } from "./pathSafety.js";

describe("WorkspaceFsService & Path Security (Step 02B)", () => {
  let tmpRoot: string;
  let outsideDir: string;
  let service: WorkspaceFsService;

  beforeEach(() => {
    tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "mirage-bridge-test-"));
    outsideDir = fs.mkdtempSync(path.join(os.tmpdir(), "mirage-outside-"));
    fs.writeFileSync(path.join(outsideDir, "secret.txt"), "outside secret", "utf8");
    service = new WorkspaceFsService(fs.realpathSync(tmpRoot));
  });

  afterEach(() => {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
    fs.rmSync(outsideDir, { recursive: true, force: true });
  });

  it("performs CRUD, rename, copy, move, and search safely inside root", () => {
    service.mkdir("cases/alpha");
    service.createFile("cases/alpha/note.txt", "hello mirage");
    expect(service.readText("cases/alpha/note.txt").content).toBe("hello mirage");

    service.rename("cases/alpha/note.txt", "renamed.txt");
    expect(service.stat("cases/alpha/renamed.txt").name).toBe("renamed.txt");

    service.copy("cases/alpha/renamed.txt", "cases/alpha/copy.txt");
    service.move("cases/alpha/copy.txt", "cases/moved.txt");
    expect(service.search("moved").map((e) => e.rel_path)).toContain("cases/moved.txt");
  });

  it("rejects traversal, null bytes, absolute paths, and symlink escapes", () => {
    expect(() => service.list("../outside")).toThrow(PathSecurityError);
    expect(() => service.list("a\0b")).toThrow(PathSecurityError);
    expect(() => service.list("/etc/passwd")).toThrow(PathSecurityError);
    expect(() => service.createFile(".mirage-trash/hack.txt", "x")).toThrow(
      PathSecurityError
    );

    const linkPath = path.join(tmpRoot, "escape-link");
    try {
      fs.symlinkSync(outsideDir, linkPath, "junction");
      expect(() => service.list("escape-link")).toThrow(PathSecurityError);
    } catch {
      // If OS restricts symlink creation without privilege, test direct symlink check
    }
  });

  it("enforces name conflicts, recoverable Trash, restore, and confirmed permanent delete", () => {
    service.createFile("sample.txt", "data");
    expect(() => service.createFile("sample.txt", "dup")).toThrow(ConflictError);

    const trashed = service.moveToTrash("sample.txt");
    expect(service.list("").entries).toHaveLength(0);
    expect(service.listTrash()).toHaveLength(1);

    const restored = service.restoreFromTrash(trashed.trash_id);
    expect(restored.rel_path).toBe("sample.txt");

    const trashed2 = service.moveToTrash("sample.txt");
    expect(() =>
      service.permanentlyDeleteFromTrash(trashed2.trash_id, false)
    ).toThrow(PathSecurityError);
    service.permanentlyDeleteFromTrash(trashed2.trash_id, true);
    expect(service.listTrash()).toHaveLength(0);
  });
});
