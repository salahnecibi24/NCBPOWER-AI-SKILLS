import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { redactValue } from "./redact.mjs";
import { canonicalJson, ensureDirectory, sha256, withFileLock } from "./util.mjs";

export function auditPaths({ coreHome, stateDir }) {
  const directory = stateDir || path.join(coreHome, "state");
  return {
    directory,
    log: path.join(directory, "audit.jsonl"),
    head: path.join(directory, "audit.head.json"),
    lock: path.join(directory, "audit.lock"),
  };
}

function lastLine(text) {
  const lines = text.split(/\r?\n/).filter((line) => line.trim());
  return lines.length === 0 ? null : lines[lines.length - 1];
}

function readTailRecord(file, fsImpl = fs) {
  if (!fsImpl.existsSync(file)) return null;
  const size = fsImpl.statSync(file).size;
  if (size === 0) return null;
  const chunkSize = Math.min(size, 256 * 1024);
  const descriptor = fsImpl.openSync(file, "r");
  try {
    const buffer = Buffer.alloc(chunkSize);
    fsImpl.readSync(descriptor, buffer, 0, chunkSize, size - chunkSize);
    const text = buffer.toString("utf8");
    if (!text.endsWith("\n")) {
      throw new Error(`Audit log is truncated (missing final newline): ${file}`);
    }
    const line = lastLine(text);
    if (!line) return null;
    try {
      return JSON.parse(line);
    } catch {
      const full = fsImpl.readFileSync(file, "utf8");
      if (!full.endsWith("\n")) throw new Error(`Audit log is truncated: ${file}`);
      const fullLine = lastLine(full);
      if (!fullLine) return null;
      return JSON.parse(fullLine);
    }
  } finally {
    fsImpl.closeSync(descriptor);
  }
}

function readHead(file, fsImpl = fs) {
  if (!fsImpl.existsSync(file)) return null;
  try {
    return JSON.parse(fsImpl.readFileSync(file, "utf8"));
  } catch {
    throw new Error(`Audit head is unreadable: ${file}`);
  }
}

function writeJsonAtomic(target, value) {
  const directory = path.dirname(target);
  ensureDirectory(directory);
  const temporary = path.join(
    directory,
    `.${path.basename(target)}.tmp-${process.pid}-${Date.now()}-${Math.random().toString(16).slice(2)}`,
  );
  try {
    fs.writeFileSync(temporary, `${JSON.stringify(value, null, 2)}\n`, "utf8");
    fs.renameSync(temporary, target);
  } catch (error) {
    try { fs.unlinkSync(temporary); } catch { /* best effort */ }
    throw error;
  }
}

export function appendAudit({
  coreHome,
  stateDir,
  record,
  now = new Date(),
  maxStringLength = 2000,
  fsImpl = fs,
} = {}) {
  if (!record || typeof record !== "object") throw new Error("Audit record must be an object");
  const paths = auditPaths({ coreHome, stateDir });
  ensureDirectory(paths.directory);
  return withFileLock(paths.lock, () => {
    const previous = readTailRecord(paths.log, fsImpl);
    const existingHead = readHead(paths.head, fsImpl);
    if (existingHead && previous && existingHead.hash !== previous.hash) {
      throw new Error(`Audit head does not match the last record: ${paths.head}`);
    }
    if (existingHead && !previous) {
      throw new Error(`Audit head exists without an audit record: ${paths.head}`);
    }
    const entry = redactValue({
      schemaVersion: 1,
      id: record.id || `aud_${randomUUID()}`,
      timestamp: record.timestamp || (now instanceof Date ? now.toISOString() : new Date(now).toISOString()),
      ...record,
      prev: previous?.hash ?? null,
    }, { maxStringLength });
    delete entry.hash;
    entry.hash = sha256(canonicalJson(entry));
    fsImpl.appendFileSync(paths.log, `${JSON.stringify(entry)}\n`, "utf8");
    let count;
    if (existingHead) {
      count = existingHead.count + 1;
    } else if (previous) {
      const text = fsImpl.readFileSync(paths.log, "utf8");
      count = text.split(/\r?\n/).filter((line) => line.trim()).length;
    } else {
      count = 1;
    }
    const head = {
      schemaVersion: 1,
      count,
      hash: entry.hash,
      updatedAt: entry.timestamp,
    };
    writeJsonAtomic(paths.head, head);
    return entry;
  });
}

export function readAuditRecords({ coreHome, stateDir, fsImpl = fs } = {}) {
  const paths = auditPaths({ coreHome, stateDir });
  if (!fsImpl.existsSync(paths.log)) return [];
  const records = [];
  const lines = fsImpl.readFileSync(paths.log, "utf8").split(/\r?\n/);
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index].trim();
    if (!line) continue;
    try {
      records.push(JSON.parse(line));
    } catch (error) {
      throw new Error(`Invalid audit record at ${paths.log}:${index + 1}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  return records;
}

export function verifyAudit({ coreHome, stateDir, fsImpl = fs } = {}) {
  const paths = auditPaths({ coreHome, stateDir });
  const errors = [];
  let records = [];
  try {
    records = readAuditRecords({ coreHome, stateDir, fsImpl });
  } catch (error) {
    errors.push(error instanceof Error ? error.message : String(error));
    return { ok: false, count: 0, errors, lastHash: null };
  }
  let previousHash = null;
  for (let index = 0; index < records.length; index += 1) {
    const record = records[index];
    const { hash, ...unsigned } = record;
    if (unsigned.prev !== previousHash) {
      errors.push(`record ${index + 1} has an unexpected previous hash`);
    }
    const expected = sha256(canonicalJson(unsigned));
    if (hash !== expected) {
      errors.push(`record ${index + 1} hash mismatch`);
    }
    previousHash = hash ?? null;
  }
  const head = fsImpl.existsSync(paths.head) ? readHead(paths.head, fsImpl) : null;
  if (head) {
    if (head.count !== records.length) errors.push(`audit head count mismatch: ${head.count} != ${records.length}`);
    if (head.hash !== previousHash) errors.push("audit head hash does not match the last record");
  }
  return {
    ok: errors.length === 0,
    count: records.length,
    errors,
    lastHash: previousHash,
  };
}
