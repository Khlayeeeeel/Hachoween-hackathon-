import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import type { WebSocket } from "ws";
import { WorkspaceFsService } from "./fsService.js";
import { PathSecurityError, resolveSafeWorkspacePath } from "./pathSafety.js";

export type SandboxMode =
  | "linux_bwrap_pty"
  | "restricted_workspace_shell"
  | "unavailable";

const MAX_SESSIONS = 4;
const MAX_OUTPUT_BUFFER_CHARS = 256 * 1024;
const IDLE_TIMEOUT_MS = 15 * 60 * 1000;

const BLOCKED_ADMIN_COMMANDS = new Set([
  "sudo",
  "su",
  "systemctl",
  "apt",
  "apt-get",
  "dpkg",
  "mount",
  "umount",
  "chroot",
  "modprobe",
  "insmod",
  "iptables",
  "useradd",
  "passwd",
]);

export function detectLinuxBwrap(): boolean {
  if (process.platform !== "linux") return false;
  try {
    const res = spawnSync("which", ["bwrap"], { encoding: "utf8" });
    return res.status === 0;
  } catch {
    return false;
  }
}

export class PtySessionManager {
  private readonly fsService: WorkspaceFsService;
  private readonly activeSessions = new Map<string, { close: () => void }>();

  constructor(fsService: WorkspaceFsService) {
    this.fsService = fsService;
  }

  get activeCount(): number {
    return this.activeSessions.size;
  }

  get sandboxMode(): SandboxMode {
    if (detectLinuxBwrap()) {
      return "linux_bwrap_pty";
    }
    return "restricted_workspace_shell";
  }

  attachSession(sessionId: string, ws: WebSocket): void {
    if (this.activeSessions.size >= MAX_SESSIONS) {
      ws.send(
        JSON.stringify({
          type: "error",
          message: `Maximum concurrent terminal sessions (${MAX_SESSIONS}) reached.`,
        })
      );
      ws.close();
      return;
    }

    // Attempt native node-pty + Linux bwrap when running on Linux with bwrap + node-pty installed
    if (detectLinuxBwrap()) {
      void this.startBwrapPty(sessionId, ws);
      return;
    }

    this.startRestrictedWorkspaceShell(sessionId, ws);
  }

  private async startBwrapPty(sessionId: string, ws: WebSocket): Promise<void> {
    try {
      const dynamicImport = new Function("m", "return import(m)") as (
        mod: string
      ) => Promise<{
        spawn: (
          file: string,
          args: string[],
          opts: Record<string, unknown>
        ) => {
          onData: (cb: (d: string) => void) => void;
          onExit: (cb: (e: { exitCode: number }) => void) => void;
          write: (d: string) => void;
          resize: (cols: number, rows: number) => void;
          kill: () => void;
        };
      }>;
      const pty = await dynamicImport("node-pty");

      const proc = pty.spawn(
        "bwrap",
        [
          "--ro-bind",
          "/usr",
          "/usr",
          "--ro-bind",
          "/bin",
          "/bin",
          "--ro-bind",
          "/lib",
          "/lib",
          ...(fs.existsSync("/lib64") ? ["--ro-bind", "/lib64", "/lib64"] : []),
          "--proc",
          "/proc",
          "--dev",
          "/dev",
          "--tmpfs",
          "/tmp",
          "--bind",
          this.fsService.realRoot,
          "/workspace",
          "--chdir",
          "/workspace",
          "--unshare-all",
          "--die-with-parent",
          "--setenv",
          "HOME",
          "/workspace",
          "--setenv",
          "USER",
          "mirage",
          "--setenv",
          "PATH",
          "/usr/bin:/bin",
          "/bin/sh",
        ],
        {
          name: "xterm-256color",
          cols: 80,
          rows: 24,
          cwd: this.fsService.realRoot,
        }
      );

      let buffered = 0;
      const idleTimer = setTimeout(() => {
        proc.kill();
      }, IDLE_TIMEOUT_MS);

      ws.send(JSON.stringify({ type: "meta", sandbox_mode: "linux_bwrap_pty" }));

      proc.onData((data) => {
        buffered += data.length;
        if (buffered > MAX_OUTPUT_BUFFER_CHARS) {
          ws.send(
            JSON.stringify({
              type: "output",
              data: "\r\n[MIRAGE] Output limit reached; resetting buffer.\r\n",
            })
          );
          buffered = 0;
        }
        if (ws.readyState === 1) {
          ws.send(JSON.stringify({ type: "output", data }));
        }
      });

      proc.onExit(({ exitCode }) => {
        clearTimeout(idleTimer);
        this.activeSessions.delete(sessionId);
        if (ws.readyState === 1) {
          ws.send(JSON.stringify({ type: "exit", code: exitCode }));
          ws.close();
        }
      });

      ws.on("message", (raw) => {
        idleTimer.refresh();
        try {
          const msg = JSON.parse(String(raw)) as {
            type: string;
            data?: string;
            cols?: number;
            rows?: number;
          };
          if (msg.type === "input" && msg.data) {
            proc.write(msg.data);
          } else if (
            msg.type === "resize" &&
            typeof msg.cols === "number" &&
            typeof msg.rows === "number"
          ) {
            proc.resize(Math.max(10, msg.cols), Math.max(4, msg.rows));
          }
        } catch {
          // ignore
        }
      });

      const close = () => {
        clearTimeout(idleTimer);
        proc.kill();
        this.activeSessions.delete(sessionId);
      };
      this.activeSessions.set(sessionId, { close });
      ws.on("close", close);
    } catch {
      // Fallback cleanly if node-pty native module is absent
      this.startRestrictedWorkspaceShell(sessionId, ws);
    }
  }

  private startRestrictedWorkspaceShell(sessionId: string, ws: WebSocket): void {
    let cwdRel = "";
    let lineBuffer = "";
    let totalBytes = 0;

    const sendOut = (text: string) => {
      totalBytes += text.length;
      if (totalBytes > MAX_OUTPUT_BUFFER_CHARS) {
        totalBytes = 0;
        if (ws.readyState === 1) {
          ws.send(
            JSON.stringify({
              type: "output",
              data: "\r\n[MIRAGE] Output buffer capped at 256 KB.\r\n",
            })
          );
        }
        return;
      }
      if (ws.readyState === 1) {
        ws.send(JSON.stringify({ type: "output", data: text }));
      }
    };

    const prompt = () => {
      const displayDir = cwdRel ? `/workspace/${cwdRel}` : "/workspace";
      sendOut(`mirage@sandbox:${displayDir}$ `);
    };

    const idleTimer = setTimeout(() => {
      sendOut("\r\n[MIRAGE] Session idle timeout reached.\r\n");
      ws.send(JSON.stringify({ type: "exit", code: 0 }));
      ws.close();
    }, IDLE_TIMEOUT_MS);

    ws.send(
      JSON.stringify({
        type: "meta",
        sandbox_mode: "restricted_workspace_shell",
      })
    );
    sendOut(
      "MIRAGE Sandboxed Workspace Shell (non-root, confined to /workspace)\r\n"
    );
    prompt();

    const close = () => {
      clearTimeout(idleTimer);
      this.activeSessions.delete(sessionId);
    };
    this.activeSessions.set(sessionId, { close });
    ws.on("close", close);

    ws.on("message", (raw) => {
      idleTimer.refresh();
      try {
        const msg = JSON.parse(String(raw)) as { type: string; data?: string };
        if (msg.type !== "input" || typeof msg.data !== "string") return;

        for (const ch of msg.data) {
          if (ch === "\r" || ch === "\n") {
            sendOut("\r\n");
            const cmd = lineBuffer.trim();
            lineBuffer = "";
            if (cmd) {
              const res = this.executeRestrictedCommand(cmd, cwdRel);
              cwdRel = res.nextCwd;
              if (res.output) {
                sendOut(res.output.replace(/\n/g, "\r\n"));
                if (!res.output.endsWith("\n")) sendOut("\r\n");
              }
              if (res.exit) {
                ws.send(JSON.stringify({ type: "exit", code: res.exitCode }));
                ws.close();
                return;
              }
            }
            prompt();
          } else if (ch === "\u007f" || ch === "\b") {
            if (lineBuffer.length > 0) {
              lineBuffer = lineBuffer.slice(0, -1);
              sendOut("\b \b");
            }
          } else if (ch === "\u0003") {
            lineBuffer = "";
            sendOut("^C\r\n");
            prompt();
          } else if (ch >= " ") {
            lineBuffer += ch;
            sendOut(ch);
          }
        }
      } catch {
        // ignore
      }
    });
  }

  /**
   * Deterministic confined command executor supporting the required workspace commands
   * while blocking root escalation, host admin tools, and paths outside `/workspace`.
   */
  executeRestrictedCommand(
    rawLine: string,
    cwdRel: string
  ): { output: string; nextCwd: string; exit: boolean; exitCode: number } {
    const tokens = tokenizeCommand(rawLine);
    if (tokens.length === 0) {
      return { output: "", nextCwd: cwdRel, exit: false, exitCode: 0 };
    }

    const cmd = tokens[0];
    const args = tokens.slice(1);

    if (BLOCKED_ADMIN_COMMANDS.has(cmd)) {
      return {
        output: `${cmd}: blocked in non-root MIRAGE workspace sandbox (no host or admin access).`,
        nextCwd: cwdRel,
        exit: false,
        exitCode: 126,
      };
    }

    const resolveArgPath = (arg: string): string => {
      const cleaned = arg.trim();
      if (cleaned === "/workspace" || cleaned === "/workspace/") return "";
      if (cleaned.startsWith("/workspace/")) {
        return cleaned.slice("/workspace/".length);
      }
      if (
        cleaned.startsWith("/") ||
        cleaned.startsWith("\\") ||
        /^[a-zA-Z]:/.test(cleaned)
      ) {
        throw new PathSecurityError(
          `Host path '${cleaned}' is blocked outside /workspace.`
        );
      }
      if (cleaned === ".") return cwdRel;
      if (cleaned === "..") {
        if (!cwdRel) {
          throw new PathSecurityError("Cannot escape /workspace root.");
        }
        const parts = cwdRel.split("/");
        parts.pop();
        return parts.join("/");
      }
      const joined = cwdRel ? `${cwdRel}/${cleaned}` : cleaned;
      return resolveSafeWorkspacePath(this.fsService.realRoot, joined).relPath;
    };

    try {
      switch (cmd) {
        case "exit":
          return { output: "", nextCwd: cwdRel, exit: true, exitCode: 0 };
        case "clear":
          return { output: "\x1b[2J\x1b[H", nextCwd: cwdRel, exit: false, exitCode: 0 };
        case "pwd":
          return {
            output: cwdRel ? `/workspace/${cwdRel}` : "/workspace",
            nextCwd: cwdRel,
            exit: false,
            exitCode: 0,
          };
        case "whoami":
          return { output: "mirage", nextCwd: cwdRel, exit: false, exitCode: 0 };
        case "date":
          return {
            output: new Date().toISOString(),
            nextCwd: cwdRel,
            exit: false,
            exitCode: 0,
          };
        case "echo":
        case "printf":
          return {
            output: args.join(" "),
            nextCwd: cwdRel,
            exit: false,
            exitCode: 0,
          };
        case "cd": {
          const target = args[0] ?? "";
          if (!target || target === "~") {
            return { output: "", nextCwd: "", exit: false, exitCode: 0 };
          }
          const rel = resolveArgPath(target);
          const stat = this.fsService.stat(rel);
          if (stat.kind !== "directory") {
            return {
              output: `cd: ${target}: Not a directory`,
              nextCwd: cwdRel,
              exit: false,
              exitCode: 1,
            };
          }
          return { output: "", nextCwd: rel, exit: false, exitCode: 0 };
        }
        case "ls": {
          const rel = args[0] ? resolveArgPath(args[0]) : cwdRel;
          const listed = this.fsService.list(rel);
          const lines = listed.entries.map((e) =>
            e.kind === "directory" ? `${e.name}/` : e.name
          );
          return {
            output: lines.join("\n"),
            nextCwd: cwdRel,
            exit: false,
            exitCode: 0,
          };
        }
        case "mkdir": {
          if (!args[0]) {
            return { output: "mkdir: missing operand", nextCwd: cwdRel, exit: false, exitCode: 1 };
          }
          for (const a of args.filter((x) => !x.startsWith("-"))) {
            this.fsService.mkdir(resolveArgPath(a));
          }
          return { output: "", nextCwd: cwdRel, exit: false, exitCode: 0 };
        }
        case "touch": {
          if (!args[0]) {
            return { output: "touch: missing operand", nextCwd: cwdRel, exit: false, exitCode: 1 };
          }
          for (const a of args) {
            const rel = resolveArgPath(a);
            try {
              this.fsService.stat(rel);
            } catch {
              this.fsService.createFile(rel, "");
            }
          }
          return { output: "", nextCwd: cwdRel, exit: false, exitCode: 0 };
        }
        case "cat": {
          if (!args[0]) {
            return { output: "cat: missing file", nextCwd: cwdRel, exit: false, exitCode: 1 };
          }
          const outputs = args.map((a) => this.fsService.readText(resolveArgPath(a)).content);
          return { output: outputs.join("\n"), nextCwd: cwdRel, exit: false, exitCode: 0 };
        }
        case "head":
        case "tail": {
          const fileArg = args.find((a) => !a.startsWith("-"));
          if (!fileArg) {
            return { output: `${cmd}: missing file`, nextCwd: cwdRel, exit: false, exitCode: 1 };
          }
          const lines = this.fsService
            .readText(resolveArgPath(fileArg))
            .content.split(/\r?\n/);
          const slice = cmd === "head" ? lines.slice(0, 10) : lines.slice(-10);
          return { output: slice.join("\n"), nextCwd: cwdRel, exit: false, exitCode: 0 };
        }
        case "cp": {
          if (args.length < 2) {
            return { output: "cp: missing source or destination", nextCwd: cwdRel, exit: false, exitCode: 1 };
          }
          this.fsService.copy(resolveArgPath(args[0]), resolveArgPath(args[1]));
          return { output: "", nextCwd: cwdRel, exit: false, exitCode: 0 };
        }
        case "mv": {
          if (args.length < 2) {
            return { output: "mv: missing source or destination", nextCwd: cwdRel, exit: false, exitCode: 1 };
          }
          this.fsService.move(resolveArgPath(args[0]), resolveArgPath(args[1]));
          return { output: "", nextCwd: cwdRel, exit: false, exitCode: 0 };
        }
        case "rm": {
          const target = args.find((a) => !a.startsWith("-"));
          if (!target) {
            return { output: "rm: missing operand", nextCwd: cwdRel, exit: false, exitCode: 1 };
          }
          this.fsService.moveToTrash(resolveArgPath(target));
          return {
            output: `Moved '${target}' to workspace Trash.`,
            nextCwd: cwdRel,
            exit: false,
            exitCode: 0,
          };
        }
        case "rmdir": {
          const target = args[0];
          if (!target) {
            return { output: "rmdir: missing operand", nextCwd: cwdRel, exit: false, exitCode: 1 };
          }
          const rel = resolveArgPath(target);
          const listed = this.fsService.list(rel);
          if (listed.entries.length > 0) {
            return { output: `rmdir: failed to remove '${target}': Directory not empty`, nextCwd: cwdRel, exit: false, exitCode: 1 };
          }
          this.fsService.moveToTrash(rel);
          return { output: "", nextCwd: cwdRel, exit: false, exitCode: 0 };
        }
        case "find": {
          const base = args[0] ? resolveArgPath(args[0]) : cwdRel;
          const all: string[] = [];
          const walk = (d: string) => {
            all.push(d ? `/workspace/${d}` : "/workspace");
            for (const e of this.fsService.list(d).entries) {
              if (e.kind === "directory") walk(e.rel_path);
              else all.push(`/workspace/${e.rel_path}`);
            }
          };
          walk(base);
          return { output: all.join("\n"), nextCwd: cwdRel, exit: false, exitCode: 0 };
        }
        case "grep": {
          if (args.length < 2) {
            return { output: "grep: usage grep PATTERN FILE", nextCwd: cwdRel, exit: false, exitCode: 1 };
          }
          const [pattern, file] = args;
          const lines = this.fsService
            .readText(resolveArgPath(file))
            .content.split(/\r?\n/)
            .filter((l) => l.includes(pattern));
          return { output: lines.join("\n"), nextCwd: cwdRel, exit: false, exitCode: 0 };
        }
        case "wc": {
          const fileArg = args.find((a) => !a.startsWith("-"));
          if (!fileArg) {
            return { output: "wc: missing file", nextCwd: cwdRel, exit: false, exitCode: 1 };
          }
          const content = this.fsService.readText(resolveArgPath(fileArg)).content;
          const lines = content ? content.split(/\r?\n/).length : 0;
          const words = content.trim() ? content.trim().split(/\s+/).length : 0;
          const bytes = Buffer.byteLength(content, "utf8");
          return {
            output: `${lines} ${words} ${bytes} ${fileArg}`,
            nextCwd: cwdRel,
            exit: false,
            exitCode: 0,
          };
        }
        case "sort": {
          const fileArg = args.find((a) => !a.startsWith("-"));
          if (!fileArg) {
            return { output: "sort: missing file", nextCwd: cwdRel, exit: false, exitCode: 1 };
          }
          const lines = this.fsService
            .readText(resolveArgPath(fileArg))
            .content.split(/\r?\n/)
            .sort();
          return { output: lines.join("\n"), nextCwd: cwdRel, exit: false, exitCode: 0 };
        }
        default:
          return {
            output: `${cmd}: command not permitted or unavailable in MIRAGE workspace sandbox.`,
            nextCwd: cwdRel,
            exit: false,
            exitCode: 127,
          };
      }
    } catch (err) {
      return {
        output: err instanceof Error ? err.message : "Command failed",
        nextCwd: cwdRel,
        exit: false,
        exitCode: 1,
      };
    }
  }

  closeAll(): void {
    for (const s of [...this.activeSessions.values()]) {
      s.close();
    }
  }
}

function tokenizeCommand(line: string): string[] {
  const tokens: string[] = [];
  let current = "";
  let quote: '"' | "'" | null = null;
  for (const ch of line) {
    if (quote) {
      if (ch === quote) quote = null;
      else current += ch;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (/\s/.test(ch)) {
      if (current) {
        tokens.push(current);
        current = "";
      }
    } else {
      current += ch;
    }
  }
  if (current) tokens.push(current);
  return tokens;
}

export { execFileSync, path };
