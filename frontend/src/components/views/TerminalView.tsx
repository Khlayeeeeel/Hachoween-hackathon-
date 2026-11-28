"use client";

import React, { useEffect, useRef, useState } from "react";
import { RotateCw, Search, ShieldAlert, TerminalSquare } from "lucide-react";
import "@xterm/xterm/css/xterm.css";

interface TerminalViewProps {
  windowId: string;
}

export function TerminalView({ windowId }: TerminalViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const searchAddonRef = useRef<{ findNext: (q: string) => boolean } | null>(
    null
  );

  const [status, setStatus] = useState<
    "connecting" | "connected" | "disconnected" | "unavailable"
  >("connecting");
  const [sandboxMode, setSandboxMode] = useState<string>("checking");
  const [exitCode, setExitCode] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [reconnectNonce, setReconnectNonce] = useState(0);

  useEffect(() => {
    let disposed = false;
    let term: import("@xterm/xterm").Terminal | null = null;
    let resizeObserver: ResizeObserver | null = null;

    async function initTerminal() {
      setStatus("connecting");
      setExitCode(null);

      const [{ Terminal }, { FitAddon }, { SearchAddon }] = await Promise.all([
        import("@xterm/xterm"),
        import("@xterm/addon-fit"),
        import("@xterm/addon-search"),
      ]);

      if (disposed || !containerRef.current) return;

      term = new Terminal({
        cursorBlink: true,
        fontSize: 13,
        fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
        theme: {
          background: "#0b0f17",
          foreground: "#f4f1ea",
          cursor: "#4b83f2",
        },
      });

      const fitAddon = new FitAddon();
      const searchAddon = new SearchAddon();
      term.loadAddon(fitAddon);
      term.loadAddon(searchAddon);
      searchAddonRef.current = searchAddon;

      term.open(containerRef.current);
      fitAddon.fit();

      const ws = new WebSocket(
        `ws://127.0.0.1:3030/ws/pty?session=${encodeURIComponent(windowId)}`
      );
      wsRef.current = ws;

      ws.onopen = () => {
        if (disposed) return;
        setStatus("connected");
        fitAddon.fit();
        if (term) {
          ws.send(
            JSON.stringify({
              type: "resize",
              cols: term.cols,
              rows: term.rows,
            })
          );
        }
      };

      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(String(ev.data)) as {
            type: string;
            data?: string;
            code?: number;
            sandbox_mode?: string;
            message?: string;
          };
          if (msg.type === "meta" && msg.sandbox_mode) {
            setSandboxMode(msg.sandbox_mode);
          } else if (msg.type === "output" && msg.data) {
            term?.write(msg.data);
          } else if (msg.type === "exit") {
            setExitCode(msg.code ?? 0);
            setStatus("disconnected");
          } else if (msg.type === "error") {
            term?.writeln(`\r\n[MIRAGE Sandbox] ${msg.message ?? "Terminal unavailable"}`);
            setStatus("unavailable");
          }
        } catch {
          // ignore malformed frames
        }
      };

      ws.onerror = () => {
        if (!disposed) setStatus("unavailable");
      };

      ws.onclose = () => {
        if (!disposed) {
          setStatus((prev) => (prev === "unavailable" ? "unavailable" : "disconnected"));
        }
      };

      term.onData((data) => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: "input", data }));
        }
      });

      resizeObserver = new ResizeObserver(() => {
        fitAddon.fit();
        if (ws.readyState === WebSocket.OPEN && term) {
          ws.send(
            JSON.stringify({
              type: "resize",
              cols: term.cols,
              rows: term.rows,
            })
          );
        }
      });
      resizeObserver.observe(containerRef.current);
    }

    initTerminal();

    return () => {
      disposed = true;
      resizeObserver?.disconnect();
      wsRef.current?.close();
      term?.dispose();
    };
  }, [windowId, reconnectNonce]);

  return (
    <div
      data-mirage-terminal="true"
      className="flex h-full flex-col gap-2 text-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-mirage-warning/40 bg-mirage-warning/10 px-3 py-1.5 text-[11px] text-mirage-warning">
        <span className="flex items-center gap-1.5 font-medium">
          <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Sandboxed non-root workspace shell (/workspace) · mode: {sandboxMode}
        </span>
        <div className="flex items-center gap-2">
          <span className="font-mono text-mirage-ivory">
            {status}
            {exitCode !== null ? ` (exit ${exitCode})` : ""}
          </span>
          <button
            type="button"
            onClick={() => setReconnectNonce((n) => n + 1)}
            className="inline-flex items-center gap-1 rounded border border-mirage-border bg-mirage-surface px-2 py-0.5 text-mirage-ivory hover:border-mirage-accent"
          >
            <RotateCw className="h-3 w-3" aria-hidden="true" />
            Reconnect
          </button>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-2 top-1.5 h-3.5 w-3.5 text-mirage-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && searchQuery) {
                searchAddonRef.current?.findNext(searchQuery);
              }
            }}
            placeholder="Search terminal output (Enter for next)..."
            aria-label="Search terminal output"
            className="w-full rounded border border-mirage-border bg-mirage-bg py-1 pl-7 pr-2 text-xs text-mirage-ivory"
          />
        </div>
        <TerminalSquare className="h-4 w-4 text-mirage-accent" aria-hidden="true" />
      </div>

      {status === "unavailable" && (
        <div
          role="alert"
          className="rounded border border-mirage-critical/50 bg-mirage-critical/15 px-3 py-2 text-xs text-mirage-critical"
        >
          Terminal PTY bridge is unavailable. Ensure `desktop-bridge` is running
          on `127.0.0.1:3030` and click Reconnect.
        </div>
      )}

      <div
        ref={containerRef}
        className="min-h-[220px] flex-1 overflow-hidden rounded border border-mirage-border bg-mirage-bg p-1"
      />
    </div>
  );
}
