import fs from "node:fs";
import path from "node:path";

export class PathSecurityError extends Error {
  code: string;
  statusCode: number;

  constructor(message: string, code = "PATH_TRAVERSAL_REJECTED", statusCode = 400) {
    super(message);
    this.code = code;
    this.statusCode = statusCode;
  }
}

export function resolveWorkspaceRoot(configuredRoot?: string): string {
  const defaultRoot =
    process.platform === "linux"
      ? "/home/mirage/Workspace"
      : path.resolve(process.cwd(), "..", "data", "runtime", "workspace");
  const candidate = configuredRoot?.trim() || defaultRoot;
  fs.mkdirSync(candidate, { recursive: true });
  return fs.realpathSync(candidate);
}

/**
 * Confinement guard: converts any workspace-relative path into an absolute canonical path
 * guaranteed to sit inside `realRoot`. Rejects null bytes, absolute paths, `..` segments,
 * drive letters, and symlink escapes.
 */
export function resolveSafeWorkspacePath(
  realRoot: string,
  userRelPath: string | undefined | null
): { absPath: string; relPath: string } {
  const raw = (userRelPath ?? "").trim();

  if (raw.includes("\0")) {
    throw new PathSecurityError("Null bytes are rejected in paths.");
  }

  // Reject absolute paths, Windows drive paths, UNC paths, and leading slashes
  if (
    path.isAbsolute(raw) ||
    raw.startsWith("/") ||
    raw.startsWith("\\") ||
    /^[a-zA-Z]:/.test(raw)
  ) {
    throw new PathSecurityError("Absolute paths are not allowed.");
  }

  const normalizedSlashes = raw.replace(/\\/g, "/");
  const segments = normalizedSlashes.split("/").filter((s) => s.length > 0);

  for (const seg of segments) {
    if (seg === "." || seg === "..") {
      throw new PathSecurityError("Path traversal segments are rejected.");
    }
    if (seg === ".mirage-trash") {
      throw new PathSecurityError(
        "Direct access to internal trash store is forbidden.",
        "RESERVED_PATH",
        403
      );
    }
  }

  const joined = path.resolve(realRoot, ...segments);

  // Verify lexical confinement before symlink resolution
  if (!isWithinRoot(realRoot, joined)) {
    throw new PathSecurityError("Target resolves outside workspace root.");
  }

  // Verify realpath confinement for existing target or closest existing ancestor
  let checkPath = joined;
  while (!fs.existsSync(checkPath)) {
    const parent = path.dirname(checkPath);
    if (parent === checkPath) break;
    checkPath = parent;
  }

  if (fs.existsSync(checkPath)) {
    const realExisting = fs.realpathSync(checkPath);
    if (!isWithinRoot(realRoot, realExisting)) {
      throw new PathSecurityError(
        "Symlink escape outside workspace root is rejected.",
        "SYMLINK_ESCAPE_REJECTED",
        403
      );
    }
  }

  // If the target itself exists and is a symlink, verify its direct realpath too
  try {
    const lstat = fs.lstatSync(joined);
    if (lstat.isSymbolicLink()) {
      const realTarget = fs.realpathSync(joined);
      if (!isWithinRoot(realRoot, realTarget)) {
        throw new PathSecurityError(
          "Symlink target escapes workspace root.",
          "SYMLINK_ESCAPE_REJECTED",
          403
        );
      }
    }
  } catch (err) {
    if (err instanceof PathSecurityError) throw err;
  }

  return {
    absPath: joined,
    relPath: segments.join("/"),
  };
}

export function isWithinRoot(realRoot: string, candidate: string): boolean {
  const rel = path.relative(realRoot, candidate);
  if (rel === "") return true;
  return !rel.startsWith("..") && !path.isAbsolute(rel);
}

export function sanitizeEntryName(name: string): string {
  const trimmed = name.trim();
  if (
    !trimmed ||
    trimmed === "." ||
    trimmed === ".." ||
    trimmed.includes("/") ||
    trimmed.includes("\\") ||
    trimmed.includes("\0")
  ) {
    throw new PathSecurityError("Invalid file or folder name.", "INVALID_NAME", 400);
  }
  return trimmed;
}
