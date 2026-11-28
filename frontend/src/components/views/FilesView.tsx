"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  CheckSquare,
  Copy,
  FilePlus,
  FileText,
  Folder,
  FolderPlus,
  Grid,
  List,
  MoveRight,
  Pencil,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import { useDesktopStore } from "@/lib/desktop/windowStore";

interface FsEntry {
  name: string;
  rel_path: string;
  kind: "file" | "directory";
  size_bytes: number;
  modified_at: string;
  extension: string | null;
}

interface TrashRecord {
  trash_id: string;
  name: string;
  original_rel_path: string;
  kind: "file" | "directory";
  deleted_at: string;
  size_bytes: number;
}

export function FilesView() {
  const { openApp, requestPermission, pushNotification } = useDesktopStore();

  const [currentDir, setCurrentDir] = useState("");
  const [entries, setEntries] = useState<FsEntry[]>([]);
  const [trashItems, setTrashItems] = useState<TrashRecord[]>([]);
  const [place, setPlace] = useState<"workspace" | "trash">("workspace");
  const [viewMode, setViewMode] = useState<"list" | "grid">("list");
  const [selectedPaths, setSelectedPaths] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [bridgeAvailable, setBridgeAvailable] = useState(true);
  const [editorFile, setEditorFile] = useState<{
    path: string;
    content: string;
  } | null>(null);
  const [newNameInput, setNewNameInput] = useState("");
  const [actionMode, setActionMode] = useState<
    null | "mkdir" | "mkfile" | "rename" | "copy" | "move"
  >(null);

  const loadDirectory = useCallback(
    async (dir = currentDir) => {
      setLoading(true);
      setError(null);
      try {
        if (place === "trash") {
          const res = await fetch("/api/bridge/fs/trash", { cache: "no-store" });
          if (res.status === 503) {
            setBridgeAvailable(false);
            setError("Desktop Bridge is unavailable on 127.0.0.1:3030.");
            return;
          }
          const data = await res.json();
          if (!res.ok) throw new Error(data?.error?.message ?? "Failed to load Trash");
          setBridgeAvailable(true);
          setTrashItems(data.items ?? []);
          return;
        }

        const endpoint = searchQuery.trim()
          ? `/api/bridge/fs/search?q=${encodeURIComponent(searchQuery.trim())}`
          : `/api/bridge/fs/list?path=${encodeURIComponent(dir)}`;
        const res = await fetch(endpoint, { cache: "no-store" });
        if (res.status === 503) {
          setBridgeAvailable(false);
          setError("Desktop Bridge is unavailable on 127.0.0.1:3030.");
          return;
        }
        const data = await res.json();
        if (!res.ok) throw new Error(data?.error?.message ?? "Failed to list directory");
        setBridgeAvailable(true);
        setEntries(searchQuery.trim() ? data.results ?? [] : data.entries ?? []);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Filesystem request failed.");
      } finally {
        setLoading(false);
      }
    },
    [currentDir, place, searchQuery]
  );

  useEffect(() => {
    loadDirectory(currentDir);
  }, [loadDirectory, currentDir]);

  // Listen to real directory-change WebSocket events from loopback bridge
  useEffect(() => {
    if (typeof window === "undefined") return;
    let ws: WebSocket | null = null;
    try {
      ws = new WebSocket("ws://127.0.0.1:3030/ws/events");
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(String(ev.data));
          if (msg?.type === "fs_change") {
            loadDirectory(currentDir);
          }
        } catch {
          // ignore
        }
      };
    } catch {
      // ignore if bridge offline
    }
    return () => {
      ws?.close();
    };
  }, [currentDir, loadDirectory]);

  const primarySelected =
    entries.find((e) => e.rel_path === selectedPaths[0]) ?? null;

  const toggleSelect = (relPath: string, multi = false) => {
    setSelectedPaths((prev) => {
      if (!multi) return [relPath];
      return prev.includes(relPath)
        ? prev.filter((p) => p !== relPath)
        : [...prev, relPath];
    });
  };

  const runBridgeJson = async (
    url: string,
    method: "POST" | "PUT" | "DELETE",
    body?: unknown
  ) => {
    setError(null);
    const res = await fetch(url, {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      throw new Error(data?.error?.message ?? `Operation failed (${res.status})`);
    }
    return data;
  };

  const handleActionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = newNameInput.trim();
    if (!name) return;
    try {
      if (actionMode === "mkdir") {
        const target = currentDir ? `${currentDir}/${name}` : name;
        await runBridgeJson("/api/bridge/fs/mkdir", "POST", { path: target });
      } else if (actionMode === "mkfile") {
        const target = currentDir ? `${currentDir}/${name}` : name;
        await runBridgeJson("/api/bridge/fs/file", "POST", {
          path: target,
          content: "",
        });
      } else if (actionMode === "rename" && primarySelected) {
        await runBridgeJson("/api/bridge/fs/rename", "POST", {
          path: primarySelected.rel_path,
          new_name: name,
        });
      } else if (actionMode === "copy" && primarySelected) {
        await runBridgeJson("/api/bridge/fs/copy", "POST", {
          source: primarySelected.rel_path,
          destination: name,
        });
      } else if (actionMode === "move" && primarySelected) {
        await runBridgeJson("/api/bridge/fs/move", "POST", {
          source: primarySelected.rel_path,
          destination: name,
        });
      }
      setActionMode(null);
      setNewNameInput("");
      await loadDirectory(currentDir);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Operation failed.");
    }
  };

  const handleOpenEntry = async (entry: FsEntry) => {
    if (entry.kind === "directory") {
      setSearchQuery("");
      setCurrentDir(entry.rel_path);
      setSelectedPaths([]);
      return;
    }

    if ([".pdf", ".png", ".jpg", ".jpeg"].includes(entry.extension ?? "")) {
      await handleImportToDocuments(entry);
      return;
    }

    try {
      const res = await fetch(
        `/api/bridge/fs/read?path=${encodeURIComponent(entry.rel_path)}`,
        { cache: "no-store" }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message ?? "Cannot read file");
      setEditorFile({ path: data.path, content: data.content });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to read file.");
    }
  };

  const handleImportToDocuments = async (entry: FsEntry) => {
    try {
      const res = await fetch("/api/v1/documents/import-workspace", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rel_path: entry.rel_path }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(
          data?.error?.message ??
            "Document import from workspace is enabled in Step 03."
        );
      }
      pushNotification({
        title: "Imported to Documents",
        detail: `${entry.name} sent to Document Intelligence.`,
        level: "info",
      });
      openApp("documents", { documentId: data.id });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Import failed.");
    }
  };

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      const bytes = new Uint8Array(buf);
      let binary = "";
      for (let i = 0; i < bytes.length; i++) {
        binary += String.fromCharCode(bytes[i]);
      }
      const content_base64 = btoa(binary);
      await runBridgeJson("/api/bridge/fs/upload", "POST", {
        dir: currentDir,
        filename: file.name,
        content_base64,
      });
      await loadDirectory(currentDir);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      e.target.value = "";
    }
  };

  const handleTrashSelected = async () => {
    if (!primarySelected) return;
    try {
      await runBridgeJson("/api/bridge/fs/trash", "POST", {
        path: primarySelected.rel_path,
      });
      setSelectedPaths([]);
      await loadDirectory(currentDir);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to move to Trash.");
    }
  };

  const breadcrumbs = currentDir ? currentDir.split("/") : [];

  return (
    <div className="flex h-full flex-col gap-3 text-xs">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-mirage-border pb-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setPlace("workspace");
              setActionMode("mkdir");
              setNewNameInput("");
            }}
            className="inline-flex items-center gap-1 rounded border border-mirage-border bg-mirage-bg px-2.5 py-1 hover:border-mirage-accent"
          >
            <FolderPlus className="h-3.5 w-3.5 text-mirage-accent" aria-hidden="true" />
            New Folder
          </button>
          <button
            type="button"
            onClick={() => {
              setPlace("workspace");
              setActionMode("mkfile");
              setNewNameInput("");
            }}
            className="inline-flex items-center gap-1 rounded border border-mirage-border bg-mirage-bg px-2.5 py-1 hover:border-mirage-accent"
          >
            <FilePlus className="h-3.5 w-3.5 text-mirage-accent" aria-hidden="true" />
            New File
          </button>
          <label className="inline-flex cursor-pointer items-center gap-1 rounded border border-mirage-border bg-mirage-bg px-2.5 py-1 hover:border-mirage-accent">
            <Upload className="h-3.5 w-3.5 text-mirage-accent" aria-hidden="true" />
            Upload
            <input type="file" onChange={handleUploadFile} className="sr-only" />
          </label>
          {primarySelected && place === "workspace" && (
            <>
              <button
                type="button"
                onClick={() => {
                  setActionMode("rename");
                  setNewNameInput(primarySelected.name);
                }}
                className="inline-flex items-center gap-1 rounded border border-mirage-border bg-mirage-bg px-2 py-1 hover:border-mirage-accent"
              >
                <Pencil className="h-3 w-3" aria-hidden="true" />
                Rename
              </button>
              <button
                type="button"
                onClick={() => {
                  setActionMode("copy");
                  setNewNameInput(`${primarySelected.rel_path}.copy`);
                }}
                className="inline-flex items-center gap-1 rounded border border-mirage-border bg-mirage-bg px-2 py-1 hover:border-mirage-accent"
              >
                <Copy className="h-3 w-3" aria-hidden="true" />
                Copy
              </button>
              <button
                type="button"
                onClick={() => {
                  setActionMode("move");
                  setNewNameInput(primarySelected.rel_path);
                }}
                className="inline-flex items-center gap-1 rounded border border-mirage-border bg-mirage-bg px-2 py-1 hover:border-mirage-accent"
              >
                <MoveRight className="h-3 w-3" aria-hidden="true" />
                Move
              </button>
              <button
                type="button"
                onClick={handleTrashSelected}
                className="inline-flex items-center gap-1 rounded border border-mirage-warning/50 bg-mirage-warning/10 px-2 py-1 text-mirage-warning hover:bg-mirage-warning/20"
              >
                <Trash2 className="h-3 w-3" aria-hidden="true" />
                Trash
              </button>
            </>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-2 top-1.5 h-3.5 w-3.5 text-mirage-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search workspace..."
              aria-label="Search workspace files"
              className="w-40 rounded border border-mirage-border bg-mirage-bg py-1 pl-7 pr-2 text-xs text-mirage-ivory"
            />
          </div>
          <button
            type="button"
            onClick={() => setViewMode(viewMode === "list" ? "grid" : "list")}
            aria-label="Toggle file view mode"
            className="rounded border border-mirage-border bg-mirage-bg p-1.5 text-mirage-muted hover:text-mirage-ivory"
          >
            {viewMode === "list" ? (
              <Grid className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <List className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={() => loadDirectory(currentDir)}
            aria-label="Refresh files"
            className="rounded border border-mirage-border bg-mirage-bg p-1.5 text-mirage-muted hover:text-mirage-ivory"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded border border-mirage-critical/50 bg-mirage-critical/15 px-3 py-2 text-xs text-mirage-critical"
        >
          {error}
        </div>
      )}

      {actionMode && (
        <form
          onSubmit={handleActionSubmit}
          className="flex items-center gap-2 rounded border border-mirage-accent bg-mirage-bg p-2"
        >
          <span className="font-semibold uppercase text-mirage-accent">
            {actionMode}:
          </span>
          <input
            type="text"
            autoFocus
            value={newNameInput}
            onChange={(e) => setNewNameInput(e.target.value)}
            placeholder="Relative name or path..."
            className="flex-1 rounded border border-mirage-border bg-mirage-surface px-2 py-1 text-xs text-mirage-ivory"
          />
          <button
            type="submit"
            className="rounded bg-mirage-accent px-2.5 py-1 font-semibold text-white"
          >
            Apply
          </button>
          <button
            type="button"
            onClick={() => setActionMode(null)}
            className="rounded border border-mirage-border px-2.5 py-1 text-mirage-muted"
          >
            Cancel
          </button>
        </form>
      )}

      <div className="grid flex-1 gap-3 overflow-hidden md:grid-cols-12">
        {/* Sidebar Places */}
        <aside className="space-y-1 rounded border border-mirage-border bg-mirage-bg p-2 md:col-span-3">
          <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-mirage-muted">
            Places (Confined Root)
          </div>
          <button
            type="button"
            onClick={() => {
              setPlace("workspace");
              setCurrentDir("");
              setSearchQuery("");
            }}
            className={`flex w-full items-center gap-2 rounded px-2 py-1.5 text-left ${
              place === "workspace" && currentDir === ""
                ? "bg-mirage-surface text-mirage-ivory"
                : "text-mirage-muted hover:text-mirage-ivory"
            }`}
          >
            <Folder className="h-3.5 w-3.5 text-mirage-accent" aria-hidden="true" />
            Workspace Root
          </button>
          <button
            type="button"
            onClick={() => {
              setPlace("trash");
              setSelectedPaths([]);
            }}
            className={`flex w-full items-center gap-2 rounded px-2 py-1.5 text-left ${
              place === "trash"
                ? "bg-mirage-surface text-mirage-ivory"
                : "text-mirage-muted hover:text-mirage-ivory"
            }`}
          >
            <Trash2 className="h-3.5 w-3.5 text-mirage-warning" aria-hidden="true" />
            Trash ({trashItems.length})
          </button>

          {primarySelected && place === "workspace" && (
            <div className="mt-4 space-y-1 border-t border-mirage-border pt-3 text-[11px]">
              <div className="font-semibold text-mirage-ivory">Properties</div>
              <div className="truncate font-mono text-mirage-accent">
                {primarySelected.rel_path}
              </div>
              <div className="text-mirage-muted">
                Kind: {primarySelected.kind}
              </div>
              <div className="text-mirage-muted">
                Size: {primarySelected.size_bytes} bytes
              </div>
              {primarySelected.kind === "file" && (
                <button
                  type="button"
                  onClick={() => handleImportToDocuments(primarySelected)}
                  className="mt-2 w-full rounded bg-mirage-accent px-2 py-1 font-semibold text-white"
                >
                  Open in Documents
                </button>
              )}
            </div>
          )}
        </aside>

        {/* Main Pane */}
        <section className="flex flex-col overflow-hidden rounded border border-mirage-border bg-mirage-bg p-3 md:col-span-9">
          {place === "workspace" && (
            <div className="mb-2 flex flex-wrap items-center gap-1 border-b border-mirage-border pb-2 font-mono text-[11px] text-mirage-muted">
              <button
                type="button"
                onClick={() => setCurrentDir("")}
                className="text-mirage-accent hover:underline"
              >
                /workspace
              </button>
              {breadcrumbs.map((seg, idx) => {
                const target = breadcrumbs.slice(0, idx + 1).join("/");
                return (
                  <React.Fragment key={target}>
                    <span>/</span>
                    <button
                      type="button"
                      onClick={() => setCurrentDir(target)}
                      className="hover:text-mirage-ivory"
                    >
                      {seg}
                    </button>
                  </React.Fragment>
                );
              })}
            </div>
          )}

          {!bridgeAvailable ? (
            <div className="py-8 text-center text-mirage-muted">
              Desktop bridge is offline. Start `desktop-bridge` on `127.0.0.1:3030`.
            </div>
          ) : loading ? (
            <div className="py-8 text-center text-mirage-muted">
              Loading workspace files...
            </div>
          ) : place === "trash" ? (
            trashItems.length === 0 ? (
              <div className="py-8 text-center text-mirage-muted">
                Trash is empty.
              </div>
            ) : (
              <div className="space-y-1.5 overflow-auto">
                {trashItems.map((item) => (
                  <div
                    key={item.trash_id}
                    className="flex items-center justify-between rounded border border-mirage-border bg-mirage-surface px-3 py-2"
                  >
                    <div>
                      <div className="font-medium text-mirage-ivory">
                        {item.name}
                      </div>
                      <div className="font-mono text-[11px] text-mirage-muted">
                        Original: {item.original_rel_path}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await runBridgeJson("/api/bridge/fs/trash/restore", "POST", {
                              trash_id: item.trash_id,
                            });
                            await loadDirectory(currentDir);
                          } catch (err) {
                            setError(
                              err instanceof Error ? err.message : "Restore failed."
                            );
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded border border-mirage-valid/50 bg-mirage-valid/15 px-2 py-1 text-mirage-valid"
                      >
                        <RotateCcw className="h-3 w-3" aria-hidden="true" />
                        Restore
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          requestPermission({
                            id: `perm-del-${item.trash_id}`,
                            title: `Permanently delete "${item.name}"?`,
                            description: `This removes ${item.original_rel_path} permanently from Trash and cannot be undone.`,
                            confirmLabel: "Delete Permanently",
                            danger: true,
                            onConfirm: async () => {
                              try {
                                await runBridgeJson(
                                  `/api/bridge/fs/trash/${encodeURIComponent(
                                    item.trash_id
                                  )}?confirm=true`,
                                  "DELETE"
                                );
                                await loadDirectory(currentDir);
                              } catch (err) {
                                setError(
                                  err instanceof Error ? err.message : "Delete failed."
                                );
                              }
                            },
                          })
                        }
                        className="rounded border border-mirage-critical/50 bg-mirage-critical/15 px-2 py-1 text-mirage-critical"
                      >
                        Delete Forever
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : entries.length === 0 ? (
            <div className="py-8 text-center text-mirage-muted">
              This workspace folder is empty.
            </div>
          ) : viewMode === "grid" ? (
            <div className="grid grid-cols-2 gap-2 overflow-auto sm:grid-cols-4">
              {entries.map((entry) => {
                const selected = selectedPaths.includes(entry.rel_path);
                return (
                  <button
                    key={entry.rel_path}
                    type="button"
                    onClick={(ev) => toggleSelect(entry.rel_path, ev.ctrlKey)}
                    onDoubleClick={() => handleOpenEntry(entry)}
                    className={`flex flex-col items-center gap-1.5 rounded border p-3 text-center ${
                      selected
                        ? "border-mirage-accent bg-mirage-accent/15"
                        : "border-mirage-border bg-mirage-surface hover:border-mirage-accent/60"
                    }`}
                  >
                    {entry.kind === "directory" ? (
                      <Folder className="h-6 w-6 text-mirage-accent" aria-hidden="true" />
                    ) : (
                      <FileText className="h-6 w-6 text-mirage-muted" aria-hidden="true" />
                    )}
                    <span className="w-full truncate font-medium text-mirage-ivory">
                      {entry.name}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="overflow-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-mirage-border text-[11px] uppercase text-mirage-muted">
                    <th className="py-1.5 pr-2">Name</th>
                    <th className="py-1.5 pr-2">Kind</th>
                    <th className="py-1.5 pr-2">Size</th>
                    <th className="py-1.5">Modified</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-mirage-border/60">
                  {entries.map((entry) => {
                    const selected = selectedPaths.includes(entry.rel_path);
                    return (
                      <tr
                        key={entry.rel_path}
                        onClick={(ev) => toggleSelect(entry.rel_path, ev.ctrlKey)}
                        onDoubleClick={() => handleOpenEntry(entry)}
                        className={`cursor-pointer ${
                          selected
                            ? "bg-mirage-accent/20 text-mirage-ivory"
                            : "hover:bg-mirage-surface"
                        }`}
                      >
                        <td className="flex items-center gap-2 py-2 pr-2 font-medium">
                          {selected && (
                            <CheckSquare
                              className="h-3.5 w-3.5 text-mirage-accent"
                              aria-hidden="true"
                            />
                          )}
                          {entry.kind === "directory" ? (
                            <Folder
                              className="h-3.5 w-3.5 text-mirage-accent"
                              aria-hidden="true"
                            />
                          ) : (
                            <FileText
                              className="h-3.5 w-3.5 text-mirage-muted"
                              aria-hidden="true"
                            />
                          )}
                          <span>{entry.name}</span>
                        </td>
                        <td className="py-2 pr-2 font-mono text-mirage-muted">
                          {entry.kind}
                        </td>
                        <td className="py-2 pr-2 font-mono text-mirage-muted">
                          {entry.kind === "directory" ? "—" : `${entry.size_bytes} B`}
                        </td>
                        <td className="py-2 font-mono text-[11px] text-mirage-muted">
                          {entry.modified_at.slice(0, 19).replace("T", " ")}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {editorFile && (
            <div className="mt-3 space-y-2 rounded border border-mirage-border bg-mirage-surface p-3">
              <div className="flex items-center justify-between">
                <span className="font-mono font-semibold text-mirage-ivory">
                  Editing: {editorFile.path}
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await runBridgeJson("/api/bridge/fs/write", "PUT", editorFile);
                      setEditorFile(null);
                      await loadDirectory(currentDir);
                    }}
                    className="rounded bg-mirage-accent px-2.5 py-1 font-semibold text-white"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditorFile(null)}
                    className="rounded border border-mirage-border px-2 py-1 text-mirage-muted"
                  >
                    Close
                  </button>
                </div>
              </div>
              <textarea
                rows={6}
                value={editorFile.content}
                onChange={(e) =>
                  setEditorFile({ ...editorFile, content: e.target.value })
                }
                className="w-full rounded border border-mirage-border bg-mirage-bg p-2 font-mono text-xs text-mirage-ivory"
              />
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
