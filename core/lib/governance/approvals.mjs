import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { redactString } from "./redact.mjs";
import { canonicalPath, ensureDirectory, samePath, withFileLock } from "./util.mjs";

export const APPROVAL_SCOPES = ["task", "session", "project", "skill", "operation"];
const TARGET_KINDS = ["any", "skill", "operation", "tool"];

export function approvalsFile({ coreHome, stateDir }) {
  return path.join(stateDir || path.join(coreHome, "state"), "approvals.jsonl");
}

export function readApprovalRecords({ coreHome, stateDir, fsImpl = fs } = {}) {
  const file = approvalsFile({ coreHome, stateDir });
  if (!fsImpl.existsSync(file)) return [];
  const records = [];
  const lines = fsImpl.readFileSync(file, "utf8").split(/\r?\n/);
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index].trim();
    if (!line) continue;
    try {
      records.push(JSON.parse(line));
    } catch (error) {
      throw new Error(`Invalid approval record at ${file}:${index + 1}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  return records;
}

function appendRecord({ coreHome, stateDir, record }, fsImpl = fs) {
  const file = approvalsFile({ coreHome, stateDir });
  ensureDirectory(path.dirname(file));
  withFileLock(`${file}.lock`, () => {
    fsImpl.appendFileSync(file, `${JSON.stringify(record)}\n`, "utf8");
  });
  return record;
}

export function createApproval({
  coreHome,
  stateDir,
  scope,
  scopeValue,
  target,
  projectRoot,
  sessionId,
  taskId,
  reason = "",
  grantedBy = "local-user",
  ttlSeconds = 3600,
  now = new Date(),
  mode = null,
  policyHash = null,
}, fsImpl = fs) {
  if (!APPROVAL_SCOPES.includes(scope)) {
    throw new Error(`Approval scope must be one of: ${APPROVAL_SCOPES.join(", ")}`);
  }
  const targetKind = target?.kind ?? (scope === "skill" ? "skill" : scope === "operation" ? "operation" : "any");
  if (!TARGET_KINDS.includes(targetKind)) {
    throw new Error(`Approval target kind must be one of: ${TARGET_KINDS.join(", ")}`);
  }
  const targetValue = target?.value ?? (targetKind === "skill" || targetKind === "operation" || targetKind === "tool" ? scopeValue : "*");
  if (!targetValue) throw new Error("Approval target value is required");
  if (scope === "project" && !projectRoot && !scopeValue) throw new Error("A project-scoped approval needs a project root");
  if (scope === "session" && !scopeValue && !sessionId) throw new Error("A session-scoped approval needs a session id");
  if (scope === "task" && !scopeValue && !taskId) throw new Error("A task-scoped approval needs a task id");
  if ((scope === "skill" || scope === "operation") && !scopeValue) throw new Error(`A ${scope}-scoped approval needs a scope value`);
  const createdAt = now instanceof Date ? now.toISOString() : new Date(now).toISOString();
  const expiresAt = Number.isFinite(ttlSeconds) && ttlSeconds > 0
    ? new Date(new Date(createdAt).getTime() + ttlSeconds * 1000).toISOString()
    : null;
  const record = {
    schemaVersion: 1,
    kind: "approval",
    id: `apr_${randomUUID()}`,
    scope,
    scopeValue: scope === "project"
      ? canonicalPath(scopeValue || projectRoot)
      : String(scopeValue || (scope === "session" ? sessionId : scope === "task" ? taskId : "")),
    target: { kind: targetKind, value: String(targetValue) },
    projectRoot: projectRoot ? canonicalPath(projectRoot) : null,
    sessionId: sessionId ? String(sessionId) : null,
    taskId: taskId ? String(taskId) : null,
    createdAt,
    expiresAt,
    grantedBy: String(grantedBy),
    reason: redactString(reason),
    mode: mode ?? null,
    policyHash: policyHash ?? null,
  };
  return appendRecord({ coreHome, stateDir, record }, fsImpl);
}

export function revokeApproval({ coreHome, stateDir, approvalId, reason = "", now = new Date() }, fsImpl = fs) {
  if (!approvalId) throw new Error("approvalId is required");
  const records = readApprovalRecords({ coreHome, stateDir, fsImpl });
  const exists = records.some((record) => record.kind === "approval" && record.id === approvalId);
  if (!exists) throw new Error(`Approval not found: ${approvalId}`);
  const record = {
    schemaVersion: 1,
    kind: "revocation",
    id: `rev_${randomUUID()}`,
    approvalId: String(approvalId),
    revokedAt: now instanceof Date ? now.toISOString() : new Date(now).toISOString(),
    reason: redactString(reason),
  };
  return appendRecord({ coreHome, stateDir, record }, fsImpl);
}

export function approvalState({ coreHome, stateDir, now = new Date(), fsImpl = fs } = {}) {
  const records = readApprovalRecords({ coreHome, stateDir, fsImpl });
  const revoked = new Set(records.filter((record) => record.kind === "revocation").map((record) => record.approvalId));
  const nowMs = now instanceof Date ? now.getTime() : new Date(now).getTime();
  const approvals = [];
  for (const record of records) {
    if (record.kind !== "approval") continue;
    if (revoked.has(record.id)) continue;
    if (record.expiresAt && new Date(record.expiresAt).getTime() <= nowMs) continue;
    approvals.push(record);
  }
  return { approvals, revoked, records };
}

function scopeMatches(record, context, operation) {
  if (record.projectRoot && (!context.projectRoot || !samePath(record.projectRoot, context.projectRoot))) {
    return false;
  }
  if (record.sessionId && String(record.sessionId) !== String(context.sessionId ?? "")) {
    return false;
  }
  if (record.taskId && String(record.taskId) !== String(context.taskId ?? "")) {
    return false;
  }
  switch (record.scope) {
    case "task":
      return Boolean(context.taskId) && String(record.scopeValue) === String(context.taskId);
    case "session":
      return Boolean(context.sessionId) && String(record.scopeValue) === String(context.sessionId);
    case "project":
      return Boolean(context.projectRoot) && samePath(record.scopeValue, context.projectRoot);
    case "skill":
      return operation.kind === "skill.load" && String(record.scopeValue) === String(operation.subject);
    case "operation":
      return String(record.scopeValue) === String(operation.kind);
    default:
      return false;
  }
}

function targetMatches(target, operation) {
  if (!target || target.kind === "any") return true;
  if (target.kind === "skill") {
    return operation.kind === "skill.load" && String(target.value) === String(operation.subject);
  }
  if (target.kind === "operation") {
    return String(target.value) === String(operation.kind);
  }
  if (target.kind === "tool") {
    return String(target.value) === String(operation.tool);
  }
  return false;
}

export function findApproval({ coreHome, stateDir, operation, context, now = new Date(), fsImpl = fs }) {
  const { approvals } = approvalState({ coreHome, stateDir, now, fsImpl });
  let match = null;
  for (const record of approvals) {
    if (!scopeMatches(record, context, operation)) continue;
    if (!targetMatches(record.target, operation)) continue;
    match = record;
  }
  return match;
}
