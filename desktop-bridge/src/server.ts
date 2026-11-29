import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import { URL } from "node:url";
import { WebSocketServer, type WebSocket } from "ws";
import { ConflictError, NotFoundError, WorkspaceFsService } from "./fsService.js";
import { PathSecurityError, resolveWorkspaceRoot } from "./pathSafety.js";
import { PtySessionManager } from "./ptyService.js";

const BIND_HOST = process.env.MIRAGE_BIND_HOST || "127.0.0.1";
const PORT = Number(process.env.DESKTOP_BRIDGE_PORT || 3030);

const realRoot = resolveWorkspaceRoot(process.env.MIRAGE_WORKSPACE_ROOT);
const fsService = new WorkspaceFsService(realRoot);
const ptyManager = new PtySessionManager(fsService);

const eventClients = new Set<WebSocket>();

function broadcastFsEvent(eventType: string, filename: string | null): void {
  if (filename && filename.includes(".mirage-trash")) return;
  const payload = JSON.stringify({
    type: "fs_change",
    event: eventType,
    path: filename?.replace(/\\/g, "/") ?? "",
    timestamp: new Date().toISOString(),
  });
  for (const client of eventClients) {
    if (client.readyState === 1) {
      client.send(payload);
    }
  }
}

let watcher: fs.FSWatcher | null = null;
try {
  watcher = fs.watch(realRoot, { recursive: true }, (eventType, filename) => {
    broadcastFsEvent(eventType, filename ? String(filename) : null);
  });
} catch {
  // Non-recursive fallback when recursive watch is unavailable
  watcher = fs.watch(realRoot, (eventType, filename) => {
    broadcastFsEvent(eventType, filename ? String(filename) : null);
  });
}

function sendJson(res: http.ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
}

function sendError(
  res: http.ServerResponse,
  status: number,
  code: string,
  message: string
): void {
  sendJson(res, status, {
    error: {
      code,
      message,
      retryable: status >= 500,
      request_id: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
    },
  });
}

async function readJsonBody(req: http.IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > 22 * 1024 * 1024) {
      throw new PathSecurityError("Request payload too large.", "PAYLOAD_TOO_LARGE", 413);
    }
    chunks.push(buf);
  }
  const text = Buffer.concat(chunks).toString("utf8").trim();
  if (!text) return {};
  return JSON.parse(text) as Record<string, unknown>;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", `http://${BIND_HOST}:${PORT}`);
  const pathname = url.pathname;
  const method = req.method || "GET";

  try {
    if (method === "GET" && pathname === "/health") {
      return sendJson(res, 200, {
        status: "ready",
        service: "mirage-desktop-bridge",
        bind_host: BIND_HOST,
        workspace_root_configured: true,
        pty_enabled: true,
        sandbox_mode: ptyManager.sandboxMode,
        active_pty_sessions: ptyManager.activeCount,
        timestamp: new Date().toISOString(),
      });
    }

    if (method === "GET" && pathname === "/fs/list") {
      const p = url.searchParams.get("path") ?? "";
      return sendJson(res, 200, fsService.list(p));
    }

    if (method === "GET" && pathname === "/fs/stat") {
      const p = url.searchParams.get("path") ?? "";
      return sendJson(res, 200, fsService.stat(p));
    }

    if (method === "POST" && pathname === "/fs/mkdir") {
      const body = await readJsonBody(req);
      return sendJson(res, 201, fsService.mkdir(String(body.path ?? "")));
    }

    if (method === "POST" && pathname === "/fs/file") {
      const body = await readJsonBody(req);
      return sendJson(
        res,
        201,
        fsService.createFile(String(body.path ?? ""), String(body.content ?? ""))
      );
    }

    if (method === "GET" && pathname === "/fs/read") {
      const p = url.searchParams.get("path") ?? "";
      return sendJson(res, 200, fsService.readText(p));
    }

    if (method === "PUT" && pathname === "/fs/write") {
      const body = await readJsonBody(req);
      return sendJson(
        res,
        200,
        fsService.writeText(String(body.path ?? ""), String(body.content ?? ""))
      );
    }

    if (method === "POST" && pathname === "/fs/upload") {
      const body = await readJsonBody(req);
      return sendJson(
        res,
        201,
        fsService.uploadBase64(
          String(body.dir ?? ""),
          String(body.filename ?? ""),
          String(body.content_base64 ?? "")
        )
      );
    }

    if (method === "GET" && pathname === "/fs/download") {
      const p = url.searchParams.get("path") ?? "";
      const file = fsService.readBytes(p);
      res.writeHead(200, {
        "Content-Type": "application/octet-stream",
        "Content-Disposition": `attachment; filename="${file.name.replace(/"/g, "")}"`,
      });
      return res.end(file.buffer);
    }

    if (method === "POST" && pathname === "/fs/rename") {
      const body = await readJsonBody(req);
      return sendJson(
        res,
        200,
        fsService.rename(String(body.path ?? ""), String(body.new_name ?? ""))
      );
    }

    if (method === "POST" && pathname === "/fs/copy") {
      const body = await readJsonBody(req);
      return sendJson(
        res,
        201,
        fsService.copy(String(body.source ?? ""), String(body.destination ?? ""))
      );
    }

    if (method === "POST" && pathname === "/fs/move") {
      const body = await readJsonBody(req);
      return sendJson(
        res,
        200,
        fsService.move(String(body.source ?? ""), String(body.destination ?? ""))
      );
    }

    if (method === "GET" && pathname === "/fs/search") {
      const q = url.searchParams.get("q") ?? "";
      return sendJson(res, 200, { results: fsService.search(q) });
    }

    if (method === "POST" && pathname === "/fs/trash") {
      const body = await readJsonBody(req);
      return sendJson(res, 200, fsService.moveToTrash(String(body.path ?? "")));
    }

    if (method === "GET" && pathname === "/fs/trash") {
      return sendJson(res, 200, { items: fsService.listTrash() });
    }

    if (method === "POST" && pathname === "/fs/trash/restore") {
      const body = await readJsonBody(req);
      return sendJson(
        res,
        200,
        fsService.restoreFromTrash(String(body.trash_id ?? ""))
      );
    }

    if (method === "DELETE" && pathname.startsWith("/fs/trash/")) {
      const trashId = decodeURIComponent(pathname.slice("/fs/trash/".length));
      const confirm = url.searchParams.get("confirm") === "true";
      return sendJson(
        res,
        200,
        fsService.permanentlyDeleteFromTrash(trashId, confirm)
      );
    }

    return sendError(res, 404, "NOT_FOUND", `Route ${method} ${pathname} not found.`);
  } catch (err) {
    if (err instanceof PathSecurityError) {
      return sendError(res, err.statusCode, err.code, err.message);
    }
    if (err instanceof ConflictError) {
      return sendError(res, err.statusCode, err.code, err.message);
    }
    if (err instanceof NotFoundError) {
      return sendError(res, err.statusCode, err.code, err.message);
    }
    return sendError(
      res,
      500,
      "BRIDGE_ERROR",
      err instanceof Error ? err.message : "Desktop bridge error"
    );
  }
});

const wss = new WebSocketServer({ noServer: true });

server.on("upgrade", (req, socket, head) => {
  const url = new URL(req.url || "/", `http://${BIND_HOST}:${PORT}`);
  if (url.pathname === "/ws/events") {
    wss.handleUpgrade(req, socket, head, (ws) => {
      eventClients.add(ws);
      ws.send(JSON.stringify({ type: "connected", timestamp: new Date().toISOString() }));
      ws.on("close", () => eventClients.delete(ws));
    });
    return;
  }
  if (url.pathname === "/ws/pty") {
    const sessionId = url.searchParams.get("session") || crypto.randomUUID();
    wss.handleUpgrade(req, socket, head, (ws) => {
      ptyManager.attachSession(sessionId, ws);
    });
    return;
  }
  socket.destroy();
});

server.listen(PORT, BIND_HOST, () => {
  console.log(`MIRAGE Desktop Bridge listening on http://${BIND_HOST}:${PORT}`);
});

const shutdown = () => {
  ptyManager.closeAll();
  watcher?.close();
  wss.close();
  server.close(() => process.exit(0));
};
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
