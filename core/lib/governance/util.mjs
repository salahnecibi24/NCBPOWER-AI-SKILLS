import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { createHash } from "node:crypto";

export function expandHome(value) {
  const text = String(value);
  if (text === "~") return os.homedir();
  if (text.startsWith("~/") || text.startsWith("~\\")) return path.join(os.homedir(), text.slice(2));
  return text;
}

export function lstatOrNull(target) {
  return fs.lstatSync(target, { throwIfNoEntry: false });
}

export function ensureDirectory(target) {
  fs.mkdirSync(target, { recursive: true });
}

export function normalizeForCompare(target) {
  const resolved = path.resolve(target);
  return process.platform === "win32" ? resolved.toLowerCase() : resolved;
}

export function samePath(left, right) {
  return normalizeForCompare(left) === normalizeForCompare(right);
}

export function isWithin(base, target) {
  const baseResolved = normalizeForCompare(base);
  const targetResolved = normalizeForCompare(target);
  const relative = path.relative(baseResolved, targetResolved);
  return relative === "" || (!relative.startsWith("..") && !path.isAbsolute(relative));
}

/**
 * Resolve a path for policy checks. Existing symlinks are followed. A path whose
 * existing component is a symlink that cannot be resolved is reported as
 * broken, so callers can fail closed instead of treating it as a normal project
 * path. Missing trailing components are appended to the nearest real parent.
 */
export function resolvePathForPolicy(target, base = process.cwd()) {
  const absolute = path.resolve(base, target);
  const root = path.parse(absolute).root;
  const parts = absolute.slice(root.length).split(path.sep).filter(Boolean);
  let current = root;
  for (let index = 0; index < parts.length; index += 1) {
    const next = path.join(current, parts[index]);
    let stat;
    try {
      stat = fs.lstatSync(next);
    } catch (error) {
      if (error.code === "ENOENT") {
        return {
          path: path.join(current, ...parts.slice(index)),
          exists: false,
          brokenSymlink: false,
        };
      }
      return {
        path: next,
        exists: false,
        brokenSymlink: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
    if (stat.isSymbolicLink()) {
      try {
        current = fs.realpathSync.native(next);
      } catch (error) {
        return {
          path: next,
          exists: false,
          brokenSymlink: true,
          error: error instanceof Error ? error.message : String(error),
        };
      }
    } else {
      current = next;
    }
  }
  return { path: current, exists: true, brokenSymlink: false };
}

export function realpathLoose(target) {
  return resolvePathForPolicy(target).path;
}

/**
 * Resolve a root or cwd for policy comparisons. Root paths can live under a
 * symlinked ancestor (for example /var -> /private/var on macOS, or a linked
 * TMPDIR); comparing that path against a resolved target would misclassify
 * every file as outside the project. Resolve only the existing prefix so a
 * project root that is not created yet still gets a stable canonical path.
 */
export function canonicalPath(target, base = process.cwd()) {
  return resolvePathForPolicy(expandHome(String(target)), base).path;
}

export function canonicalJson(value) {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map((item) => canonicalJson(item)).join(",")}]`;
  const keys = Object.keys(value).sort();
  const entries = [];
  for (const key of keys) {
    if (value[key] === undefined) continue;
    entries.push(`${JSON.stringify(key)}:${canonicalJson(value[key])}`);
  }
  return `{${entries.join(",")}}`;
}

export function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}

export function nowIso(clock = () => new Date()) {
  return clock().toISOString();
}

export function truncateText(value, limit) {
  const text = String(value);
  if (!Number.isInteger(limit) || limit <= 0 || text.length <= limit) return text;
  if (limit <= 16) return text.slice(0, limit);
  return `${text.slice(0, limit - 15)}...[truncated]`;
}

function sleepSync(milliseconds) {
  const view = new Int32Array(new SharedArrayBuffer(4));
  Atomics.wait(view, 0, 0, milliseconds);
}

/**
 * A small cross-process lock for append-only local state. It is intentionally
 * simple: one lock file, a bounded wait, and stale-lock recovery. Lock holders
 * do only short synchronous file work.
 */
export function withFileLock(lockPath, callback, { timeoutMs = 5000, staleMs = 30000 } = {}) {
  ensureDirectory(path.dirname(lockPath));
  const startedAt = Date.now();
  let descriptor;
  for (;;) {
    try {
      descriptor = fs.openSync(lockPath, "wx");
      fs.writeFileSync(descriptor, JSON.stringify({ pid: process.pid, createdAt: Date.now() }));
      fs.closeSync(descriptor);
      descriptor = undefined;
      break;
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
      const stat = lstatOrNull(lockPath);
      if (stat?.isSymbolicLink()) {
        throw new Error(`Refusing symbolic link lock file: ${lockPath}`);
      }
      if (stat && Date.now() - stat.mtimeMs > staleMs) {
        try { fs.unlinkSync(lockPath); } catch { /* another process may own it */ }
        continue;
      }
      if (Date.now() - startedAt > timeoutMs) {
        throw new Error(`Timed out waiting for lock: ${lockPath}`);
      }
      sleepSync(25);
    }
  }
  try {
    return callback();
  } finally {
    if (descriptor !== undefined) {
      try { fs.closeSync(descriptor); } catch { /* best effort */ }
    }
    try { fs.unlinkSync(lockPath); } catch { /* best effort */ }
  }
}
