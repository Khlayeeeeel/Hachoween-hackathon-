import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { WorkspaceFsService } from "./fsService.js";
import { PtySessionManager } from "./ptyService.js";

describe("Sandboxed Terminal PtySessionManager (Step 02C)", () => {
  let tmpRoot: string;
  let fsService: WorkspaceFsService;
  let ptyManager: PtySessionManager;

  beforeEach(() => {
    tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "mirage-pty-test-"));
    fsService = new WorkspaceFsService(fs.realpathSync(tmpRoot));
    ptyManager = new PtySessionManager(fsService);
  });

  afterEach(() => {
    ptyManager.closeAll();
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  });

  it("executes required workspace commands and synchronizes with Files", () => {
    expect(ptyManager.executeRestrictedCommand("pwd", "").output).toBe(
      "/workspace"
    );
    expect(ptyManager.executeRestrictedCommand("whoami", "").output).toBe(
      "mirage"
    );

    ptyManager.executeRestrictedCommand("mkdir DemoFolder", "");
    expect(fsService.list("").entries.map((e) => e.name)).toContain(
      "DemoFolder"
    );

    const cdRes = ptyManager.executeRestrictedCommand("cd DemoFolder", "");
    expect(cdRes.nextCwd).toBe("DemoFolder");

    ptyManager.executeRestrictedCommand("touch notes.txt", cdRes.nextCwd);
    fsService.writeText("DemoFolder/notes.txt", "beta\nalpha\n");
    expect(
      ptyManager.executeRestrictedCommand("sort notes.txt", cdRes.nextCwd).output
    ).toContain("alpha");
    expect(
      ptyManager.executeRestrictedCommand("grep beta notes.txt", cdRes.nextCwd)
        .output
    ).toBe("beta");
  });

  it("blocks sudo, systemctl, and host paths outside /workspace", () => {
    const sudoRes = ptyManager.executeRestrictedCommand("sudo id", "");
    expect(sudoRes.exitCode).toBe(126);
    expect(sudoRes.output).toContain("blocked");

    const sysRes = ptyManager.executeRestrictedCommand(
      "systemctl status ssh",
      ""
    );
    expect(sysRes.exitCode).toBe(126);

    const etcRes = ptyManager.executeRestrictedCommand("ls /etc", "");
    expect(etcRes.exitCode).toBe(1);
    expect(etcRes.output).toContain("blocked");

    const travRes = ptyManager.executeRestrictedCommand("cd ../../", "");
    expect(travRes.exitCode).toBe(1);
  });
});
