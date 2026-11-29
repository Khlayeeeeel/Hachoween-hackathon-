import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import {
  PathSecurityError,
  resolveSafeWorkspacePath,
  sanitizeEntryName,
} from "./pathSafety.js";

export interface FsEntry {
  name: string;
  rel_path: string;
  kind: "file" | "directory";
  size_bytes: number;
  modified_at: string;
  extension: string | null;
}

export interface TrashRecord {
  trash_id: string;
  name: string;
  original_rel_path: string;
  kind: "file" | "directory";
  deleted_at: string;
  size_bytes: number;
}

export class ConflictError extends Error {
  code = "NAME_CONFLICT";
  statusCode = 409;
}

export class NotFoundError extends Error {
  code = "NOT_FOUND";
  statusCode = 404;
}

const MAX_TEXT_READ_BYTES = 2 * 1024 * 1024;
const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;

export class WorkspaceFsService {
  readonly realRoot: string;
  private readonly trashDir: string;
  private readonly trashIndexFile: string;

  constructor(realRoot: string) {
    this.realRoot = realRoot;
    this.trashDir = path.join(realRoot, ".mirage-trash");
    this.trashIndexFile = path.join(this.trashDir, "index.json");
    fs.mkdirSync(this.trashDir, { recursive: true });
    if (!fs.existsSync(this.trashIndexFile)) {
      fs.writeFileSync(this.trashIndexFile, "[]", "utf8");
    }
  }

  private readTrashIndex(): TrashRecord[] {
    try {
      const raw = fs.readFileSync(this.trashIndexFile, "utf8");
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  private writeTrashIndex(records: TrashRecord[]): void {
    fs.writeFileSync(this.trashIndexFile, JSON.stringify(records, null, 2), "utf8");
  }

  private toEntry(absPath: string, relPath: string): FsEntry {
    const st = fs.statSync(absPath);
    const isDir = st.isDirectory();
    const name = path.basename(absPath);
    const ext = !isDir && name.includes(".") ? path.extname(name).toLowerCase() : null;
    return {
      name,
      rel_path: relPath,
      kind: isDir ? "directory" : "file",
      size_bytes: isDir ? 0 : st.size,
      modified_at: st.mtime.toISOString(),
      extension: ext,
    };
  }

  list(relDir = ""): { path: string; entries: FsEntry[] } {
    const { absPath, relPath } = resolveSafeWorkspacePath(this.realRoot, relDir);
    if (!fs.existsSync(absPath)) {
      throw new NotFoundError(`Directory '${relPath || "/"}' does not exist.`);
    }
    const stat = fs.statSync(absPath);
    if (!stat.isDirectory()) {
      throw new PathSecurityError("Target is not a directory.", "NOT_A_DIRECTORY", 400);
    }

    const dirents = fs.readdirSync(absPath, { withFileTypes: true });
    const entries: FsEntry[] = [];
    for (const d of dirents) {
      if (d.name === ".mirage-trash") continue;
      const childRel = relPath ? `${relPath}/${d.name}` : d.name;
      const safeChild = resolveSafeWorkspacePath(this.realRoot, childRel);
      if (fs.existsSync(safeChild.absPath)) {
        entries.push(this.toEntry(safeChild.absPath, safeChild.relPath));
      }
    }

    entries.sort((a, b) => {
      if (a.kind !== b.kind) return a.kind === "directory" ? -1 : 1;
      return a.name.localeCompare(b.name);
    });

    return { path: relPath, entries };
  }

  stat(relPathInput: string): FsEntry {
    const { absPath, relPath } = resolveSafeWorkspacePath(this.realRoot, relPathInput);
    if (!fs.existsSync(absPath)) {
      throw new NotFoundError(`Entry '${relPath}' not found.`);
    }
    return this.toEntry(absPath, relPath);
  }

  mkdir(relPathInput: string): FsEntry {
    const { absPath, relPath } = resolveSafeWorkspacePath(this.realRoot, relPathInput);
    if (!relPath) {
      throw new PathSecurityError("Folder path cannot be empty.", "INVALID_NAME", 400);
    }
    if (fs.existsSync(absPath)) {
      throw new ConflictError(`'${relPath}' already exists.`);
    }
    fs.mkdirSync(absPath, { recursive: true });
    return this.toEntry(absPath, relPath);
  }

  createFile(relPathInput: string, content = ""): FsEntry {
    const { absPath, relPath } = resolveSafeWorkspacePath(this.realRoot, relPathInput);
    if (!relPath) {
      throw new PathSecurityError("File path cannot be empty.", "INVALID_NAME", 400);
    }
    if (fs.existsSync(absPath)) {
      throw new ConflictError(`'${relPath}' already exists.`);
    }
    fs.mkdirSync(path.dirname(absPath), { recursive: true });
    fs.writeFileSync(absPath, content, "utf8");
    return this.toEntry(absPath, relPath);
  }

  readText(relPathInput: string): { path: string; content: string; size_bytes: number } {
    const { absPath, relPath } = resolveSafeWorkspacePath(this.realRoot, relPathInput);
    if (!fs.existsSync(absPath)) {
      throw new NotFoundError(`File '${relPath}' not found.`);
    }
    const st = fs.statSync(absPath);
    if (st.isDirectory()) {
      throw new PathSecurityError("Cannot read a directory as text.", "IS_DIRECTORY", 400);
    }
    if (st.size > MAX_TEXT_READ_BYTES) {
      throw new PathSecurityError("File exceeds safe inline text read limit (2 MB).", "FILE_TOO_LARGE", 413);
    }
    const buf = fs.readFileSync(absPath);
    if (buf.includes(0)) {
      throw new PathSecurityError("Binary file cannot be edited as plain text.", "BINARY_FILE", 415);
    }
    return { path: relPath, content: buf.toString("utf8"), size_bytes: st.size };
  }

  writeText(relPathInput: string, content: string): FsEntry {
    const { absPath, relPath } = resolveSafeWorkspacePath(this.realRoot, relPathInput);
    if (!relPath) {
      throw new PathSecurityError("File path cannot be empty.", "INVALID_NAME", 400);
    }
    if (Buffer.byteLength(content, "utf8") > MAX_TEXT_READ_BYTES) {
      throw new PathSecurityError("Content exceeds text write limit (2 MB).", "FILE_TOO_LARGE", 413);
    }
    fs.mkdirSync(path.dirname(absPath), { recursive: true });
    fs.writeFileSync(absPath, content, "utf8");
    return this.toEntry(absPath, relPath);
  }

  readBytes(relPathInput: string): { absPath: string; relPath: string; name: string; buffer: Buffer } {
    const { absPath, relPath } = resolveSafeWorkspacePath(this.realRoot, relPathInput);
    if (!fs.existsSync(absPath) || fs.statSync(absPath).isDirectory()) {
      throw new NotFoundError(`File '${relPath}' not found.`);
    }
    return {
      absPath,
      relPath,
      name: path.basename(absPath),
      buffer: fs.readFileSync(absPath),
    };
  }

  uploadBase64(targetDir: string, filename: string, contentBase64: string): FsEntry {
    const safeName = sanitizeEntryName(filename);
    const relTarget = targetDir ? `${targetDir}/${safeName}` : safeName;
    const { absPath, relPath } = resolveSafeWorkspacePath(this.realRoot, relTarget);
    const buffer = Buffer.from(contentBase64, "base64");
    if (buffer.length > MAX_UPLOAD_BYTES) {
      throw new PathSecurityError("Upload exceeds 15 MB maximum limit.", "FILE_TOO_LARGE", 413);
    }
    if (fs.existsSync(absPath)) {
      throw new ConflictError(`'${relPath}' already exists.`);
    }
    fs.mkdirSync(path.dirname(absPath), { recursive: true });
    fs.writeFileSync(absPath, buffer);
    return this.toEntry(absPath, relPath);
  }

  rename(relPathInput: string, newName: string): FsEntry {
    const safeNewName = sanitizeEntryName(newName);
    const { absPath, relPath } = resolveSafeWorkspacePath(this.realRoot, relPathInput);
    if (!relPath || !fs.existsSync(absPath)) {
      throw new NotFoundError(`Entry '${relPath}' not found.`);
    }
    const parentRel = path.posix.dirname(relPath);
    const destRel = parentRel === "." ? safeNewName : `${parentRel}/${safeNewName}`;
    const dest = resolveSafeWorkspacePath(this.realRoot, destRel);
    if (fs.existsSync(dest.absPath)) {
      throw new ConflictError(`'${dest.relPath}' already exists.`);
    }
    fs.renameSync(absPath, dest.absPath);
    return this.toEntry(dest.absPath, dest.relPath);
  }

  copy(sourceInput: string, destInput: string): FsEntry {
    const src = resolveSafeWorkspacePath(this.realRoot, sourceInput);
    const dst = resolveSafeWorkspacePath(this.realRoot, destInput);
    if (!src.relPath || !fs.existsSync(src.absPath)) {
      throw new NotFoundError(`Source '${src.relPath}' not found.`);
    }
    if (!dst.relPath) {
      throw new PathSecurityError("Destination cannot be workspace root.", "INVALID_NAME", 400);
    }
    if (fs.existsSync(dst.absPath)) {
      throw new ConflictError(`Destination '${dst.relPath}' already exists.`);
    }
    fs.mkdirSync(path.dirname(dst.absPath), { recursive: true });
    fs.cpSync(src.absPath, dst.absPath, { recursive: true });
    return this.toEntry(dst.absPath, dst.relPath);
  }

  move(sourceInput: string, destInput: string): FsEntry {
    const src = resolveSafeWorkspacePath(this.realRoot, sourceInput);
    const dst = resolveSafeWorkspacePath(this.realRoot, destInput);
    if (!src.relPath || !fs.existsSync(src.absPath)) {
      throw new NotFoundError(`Source '${src.relPath}' not found.`);
    }
    if (!dst.relPath) {
      throw new PathSecurityError("Destination cannot be workspace root.", "INVALID_NAME", 400);
    }
    if (fs.existsSync(dst.absPath)) {
      throw new ConflictError(`Destination '${dst.relPath}' already exists.`);
    }
    fs.mkdirSync(path.dirname(dst.absPath), { recursive: true });
    fs.renameSync(src.absPath, dst.absPath);
    return this.toEntry(dst.absPath, dst.relPath);
  }

  search(query: string): FsEntry[] {
    const needle = query.trim().toLowerCase();
    if (!needle) return [];
    const results: FsEntry[] = [];

    const walk = (dirAbs: string, dirRel: string) => {
      const items = fs.readdirSync(dirAbs, { withFileTypes: true });
      for (const item of items) {
        if (item.name === ".mirage-trash") continue;
        const rel = dirRel ? `${dirRel}/${item.name}` : item.name;
        const abs = path.join(dirAbs, item.name);
        if (item.name.toLowerCase().includes(needle)) {
          results.push(this.toEntry(abs, rel));
        }
        if (item.isDirectory()) {
          walk(abs, rel);
        }
      }
    };

    walk(this.realRoot, "");
    return results.slice(0, 100);
  }

  moveToTrash(relPathInput: string): TrashRecord {
    const { absPath, relPath } = resolveSafeWorkspacePath(this.realRoot, relPathInput);
    if (!relPath || !fs.existsSync(absPath)) {
      throw new NotFoundError(`Entry '${relPath}' not found.`);
    }
    const st = fs.statSync(absPath);
    const trashId = crypto.randomUUID();
    const trashTarget = path.join(this.trashDir, trashId);
    fs.renameSync(absPath, trashTarget);

    const record: TrashRecord = {
      trash_id: trashId,
      name: path.basename(absPath),
      original_rel_path: relPath,
      kind: st.isDirectory() ? "directory" : "file",
      deleted_at: new Date().toISOString(),
      size_bytes: st.isDirectory() ? 0 : st.size,
    };

    const records = this.readTrashIndex();
    records.unshift(record);
    this.writeTrashIndex(records);
    return record;
  }

  listTrash(): TrashRecord[] {
    return this.readTrashIndex();
  }

  restoreFromTrash(trashId: string): FsEntry {
    const records = this.readTrashIndex();
    const idx = records.findIndex((r) => r.trash_id === trashId);
    if (idx === -1) {
      throw new NotFoundError(`Trash item '${trashId}' not found.`);
    }
    const record = records[idx];
    const trashPayload = path.join(this.trashDir, record.trash_id);
    if (!fs.existsSync(trashPayload)) {
      throw new NotFoundError("Trash payload missing on disk.");
    }

    const dest = resolveSafeWorkspacePath(this.realRoot, record.original_rel_path);
    if (fs.existsSync(dest.absPath)) {
      throw new ConflictError(
        `Cannot restore '${record.original_rel_path}': an entry with that name already exists.`
      );
    }

    fs.mkdirSync(path.dirname(dest.absPath), { recursive: true });
    fs.renameSync(trashPayload, dest.absPath);
    records.splice(idx, 1);
    this.writeTrashIndex(records);
    return this.toEntry(dest.absPath, dest.relPath);
  }

  permanentlyDeleteFromTrash(trashId: string, confirm: boolean): { deleted: string } {
    if (!confirm) {
      throw new PathSecurityError(
        "Permanent deletion requires explicit confirmation.",
        "CONFIRMATION_REQUIRED",
        400
      );
    }
    const records = this.readTrashIndex();
    const idx = records.findIndex((r) => r.trash_id === trashId);
    if (idx === -1) {
      throw new NotFoundError(`Trash item '${trashId}' not found.`);
    }
    const trashPayload = path.join(this.trashDir, trashId);
    if (fs.existsSync(trashPayload)) {
      fs.rmSync(trashPayload, { recursive: true, force: true });
    }
    records.splice(idx, 1);
    this.writeTrashIndex(records);
    return { deleted: trashId };
  }
}
