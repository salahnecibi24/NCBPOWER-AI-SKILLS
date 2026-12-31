import path from "node:path";
import { fileURLToPath } from "node:url";
import { appendAudit, verifyAudit as verifyAuditLog } from "./audit.mjs";
import { createApproval, findApproval, revokeApproval } from "./approvals.mjs";
import {
  isNetworkHostAllowed,
  isShellAutoAllowed,
  loadPolicy,
  policyHash,
  skillPermission,
  toolPermission,
  validatePolicy,
} from "./policy.mjs";
import { classifyOperation } from "./risk.mjs";
import { expandHome } from "./util.mjs";

const defaultCoreHome = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const SKILL_RISKS = new Set(["low", "medium", "high", "critical"]);

function normalizeTargetList(list) {
  return Array.isArray(list) ? list.map((item) => String(item)) : [];
}

function matchesList(list, value) {
  if (!Array.isArray(list)) return true;
  return list.includes("*") || list.includes(value);
}

function customRuleMatches(rule, operation, classification) {
  const match = rule.match ?? {};
  if (match.kinds && !matchesList(match.kinds, operation.kind)) return false;
  if (match.tools && (!operation.tool || !matchesList(match.tools, operation.tool))) return false;
  if (match.risks && !matchesList(match.risks, classification.risk)) return false;
  if (match.skills && (!operation.subject || !matchesList(match.skills, operation.subject))) return false;
  if (match.commands) {
    if (!operation.command) return false;
    if (!match.commands.some((pattern) => new RegExp(pattern, "i").test(String(operation.command)))) return false;
  }
  return true;
}

function customDecision(policy, operation, classification) {
  const matches = (policy.custom.rules ?? []).filter((rule) => customRuleMatches(rule, operation, classification));
  const reasons = matches.map((rule) => rule.reason).filter((reason) => typeof reason === "string" && reason);
  if (matches.some((rule) => rule.decision === "deny")) return { decision: "deny", source: "custom", reasons };
  if (matches.some((rule) => rule.decision === "ask")) return { decision: "ask", source: "custom", reasons };
  if (matches.some((rule) => rule.decision === "allow")) return { decision: "allow", source: "custom", reasons };
  return { decision: policy.custom.default, source: "custom-default", reasons };
}

function skillIsAllowed(policy, skillName) {
  return skillPermission(policy, skillName) === "allow";
}

export function createGovernance(options = {}) {
  const coreHome = path.resolve(expandHome(options.coreHome || defaultCoreHome));
  const stateDir = options.stateDir ? path.resolve(expandHome(options.stateDir)) : path.join(coreHome, "state");
  const skillsDir = options.skillsDir ? path.resolve(expandHome(options.skillsDir)) : path.join(coreHome, "skills");
  const defaultHost = options.host || "generic";

  function readPolicy() {
    if (options.policy) {
      const errors = validatePolicy(options.policy);
      if (errors.length > 0) throw new Error(`Invalid injected governance policy: ${errors.join("; ")}`);
      return { policy: options.policy, source: "injected", path: null, hash: policyHash(options.policy) };
    }
    return loadPolicy({ coreHome, policyPath: options.policyPath });
  }

  function resolveRoots(values, projectRoot) {
    return normalizeTargetList(values).map((value) => path.resolve(projectRoot, expandHome(value)));
  }

  function normalizeContext(context = {}) {
    const info = readPolicy();
    const projectRoot = path.resolve(expandHome(context.projectRoot || process.cwd()));
    const cwd = path.resolve(projectRoot, expandHome(context.cwd || projectRoot));
    return {
      info,
      context: {
        host: context.host || defaultHost,
        agent: context.agent ?? null,
        projectRoot,
        cwd,
        sessionId: context.sessionId == null ? null : String(context.sessionId),
        taskId: context.taskId == null ? null : String(context.taskId),
        callId: context.callId ?? null,
        readRoots: [
          coreHome,
          skillsDir,
          stateDir,
          ...resolveRoots(context.readRoots, projectRoot),
          ...resolveRoots(info.policy.project.readRoots, projectRoot),
        ],
        writeRoots: [
          ...resolveRoots(context.writeRoots, projectRoot),
          ...resolveRoots(info.policy.project.writeRoots, projectRoot),
        ],
      },
    };
  }

  function makeAuditRecord({ operation, context, info, classification, decision, source, reasons, approval, skillRisk }) {
    return {
      event: "policy.decision",
      decision,
      source,
      mode: info.policy.mode,
      risk: classification.risk,
      readOnly: classification.readOnly === true,
      destructive: classification.destructive === true,
      sensitive: classification.sensitive === true,
      kind: operation.kind,
      tool: operation.tool ?? null,
      subject: operation.subject ?? null,
      approvalId: approval?.id ?? null,
      host: context.host,
      agent: context.agent,
      sessionId: context.sessionId,
      taskId: context.taskId,
      callId: context.callId,
      projectRoot: context.projectRoot,
      cwd: context.cwd,
      policyHash: info.hash,
      violations: classification.violations ?? [],
      reasons,
      path: classification.path?.path ?? operation.path ?? null,
      command: operation.command ?? null,
      url: operation.url ?? null,
      workdir: operation.workdir ?? null,
      skillRisk: skillRisk ?? null,
    };
  }

  function evaluate(rawOperation, rawContext = {}) {
    const operation = { ...rawOperation };
    if (!operation.kind) operation.kind = "tool.call";
    const { info, context } = normalizeContext({
      ...rawContext,
      callId: rawContext.callId ?? operation.callId ?? null,
    });
    const policy = info.policy;
    const classification = classifyOperation(operation, context);
    const reasons = [...(classification.reasons ?? [])];
    const mode = policy.mode;
    const skillName = operation.kind === "skill.load" ? String(operation.subject ?? "") : null;
    const skillRisk = operation.kind === "skill.load" ? String(operation.skillRisk || "unknown").toLowerCase() : null;
    const skillRiskKnown = skillRisk === null || SKILL_RISKS.has(skillRisk);
    const toolPerm = operation.tool ? toolPermission(policy, operation.tool) : "allow";
    const skillPerm = skillName === null ? "allow" : skillPermission(policy, skillName);

    function result(decision, source, extraReasons = [], approval = null) {
      const allReasons = [...reasons, ...extraReasons];
      const record = makeAuditRecord({
        operation, context, info, classification, decision, source, reasons: allReasons, approval, skillRisk,
      });
      if (policy.audit.enabled) {
        appendAudit({
          coreHome,
          stateDir,
          record,
          maxStringLength: policy.audit.maxStringLength,
        });
      }
      return {
        decision,
        source,
        reasons: allReasons,
        risk: classification.risk,
        mode,
        policyHash: info.hash,
        approvalId: approval?.id ?? null,
        classification,
      };
    }

    if (operation.tool && toolPerm === "deny") {
      return result("deny", "tool-policy", [`tool "${operation.tool}" is denied by policy`]);
    }
    if (skillName !== null && skillPerm === "deny") {
      return result("deny", "skill-policy", [`skill "${skillName}" is denied by policy`]);
    }

    const custom = mode === "custom" ? customDecision(policy, operation, classification) : null;
    if (custom?.decision === "deny") {
      return result("deny", custom.source, [...custom.reasons, "custom policy denied the operation"]);
    }

    const approval = findApproval({
      coreHome,
      stateDir,
      operation,
      context,
    });
    if (approval) {
      return result("allow", "approval", [`approved by ${approval.id}`], approval);
    }

    if (custom) {
      if (classification.risk === "high" || classification.risk === "critical" || classification.destructive) {
        return result("ask", "high-risk-floor", [...custom.reasons, "high-risk and destructive operations require explicit approval in every mode"]);
      }
      if (operation.kind === "skill.load" && !skillRiskKnown) {
        return result("ask", "unknown-skill-risk", [...custom.reasons, "the skill risk is unknown; approve explicitly or add registry metadata"]);
      }
      if (custom.decision === "allow") return result("allow", custom.source, custom.reasons);
      return result("ask", custom.source, [...custom.reasons, "custom policy requires approval"]);
    }

    if (operation.kind === "skill.load") {
      if (toolPerm === "ask") {
        return result("ask", "tool-policy", [`tool "${operation.tool}" requires approval`]);
      }
      if (skillPerm === "ask") {
        return result("ask", "skill-policy", [`skill "${skillName}" requires approval`]);
      }
      if (mode === "strict") {
        return result("ask", "mode", ["strict mode requires approval for every skill load"]);
      }
      if (!skillIsAllowed(policy, skillName)) {
        return result("ask", "skill-policy", [`skill "${skillName}" is not in the permitted skill list`]);
      }
      if (!skillRiskKnown) {
        return result("ask", "unknown-skill-risk", ["the skill risk is unknown; approve explicitly or add registry metadata"]);
      }
      if (mode === "balanced" && skillRisk === "low") {
        return result("allow", "mode", ["balanced mode allows a permitted low-risk skill"]);
      }
      if (mode === "autonomous" && (skillRisk === "low" || skillRisk === "medium")) {
        return result("allow", "mode", ["autonomous mode allows a permitted low-or-medium-risk skill"]);
      }
      return result("ask", "mode", [`${mode} mode requires approval for a ${skillRisk} risk skill`]);
    }

    if (operation.tool && toolPerm === "ask") {
      return result("ask", "tool-policy", [`tool "${operation.tool}" requires approval`]);
    }
    if (classification.risk === "high" || classification.risk === "critical" || classification.destructive) {
      return result("ask", "high-risk-floor", ["high-risk and destructive operations require explicit approval in every mode"]);
    }
    if (mode === "strict") {
      if (classification.readOnly && classification.risk === "low") {
        return result("allow", "mode", ["strict mode allows read-only low-risk operations"]);
      }
      return result("ask", "mode", ["strict mode requires approval for mutating or non-read-only operations"]);
    }
    if (mode === "balanced") {
      if (classification.risk === "low") {
        return result("allow", "mode", ["balanced mode automatically allows low-risk operations"]);
      }
      return result("ask", "mode", [`balanced mode requires approval for ${classification.risk}-risk operations`]);
    }
    if (mode === "autonomous") {
      if (classification.risk === "low") {
        return result("allow", "mode", ["autonomous mode allows low-risk operations"]);
      }
      if (classification.risk === "medium") {
        if (operation.kind === "shell.exec" && !isShellAutoAllowed(policy, operation.command)) {
          return result("ask", "mode", ["autonomous mode requires an allowed shell pattern for this command"]);
        }
        if (operation.kind === "network.fetch" && !isNetworkHostAllowed(policy, classification.host)) {
          return result("ask", "mode", ["autonomous mode requires an allowed network host for this fetch"]);
        }
        return result("allow", "mode", ["autonomous mode allows medium-risk operations within configured permissions"]);
      }
      return result("ask", "mode", [`autonomous mode requires approval for ${classification.risk}-risk operations`]);
    }
    return result("ask", "mode", ["the selected mode requires approval"]);
  }

  function hardDeny(rawOperation, rawContext = {}) {
    const operation = { ...rawOperation };
    if (!operation.kind) operation.kind = "tool.call";
    const { info, context } = normalizeContext(rawContext);
    const policy = info.policy;
    if (operation.tool) {
      const permission = toolPermission(policy, operation.tool);
      if (permission === "deny") {
        return { denied: true, reason: `NCBPOWER: tool "${operation.tool}" is denied by policy.` };
      }
    }
    if (operation.kind === "skill.load" && operation.subject) {
      const permission = skillPermission(policy, String(operation.subject));
      if (permission === "deny") {
        return { denied: true, reason: `NCBPOWER: skill "${operation.subject}" is denied by policy.` };
      }
    }
    if (policy.mode === "custom") {
      const classification = classifyOperation(operation, context);
      const custom = customDecision(policy, operation, classification);
      if (custom.decision === "deny") {
        return {
          denied: true,
          reason: `NCBPOWER: custom policy denied the operation${custom.reasons.length ? `: ${custom.reasons.join("; ")}` : "."}`,
        };
      }
    }
    return { denied: false };
  }

  function approve(input) {
    const info = readPolicy();
    return createApproval({
      coreHome,
      stateDir,
      ...input,
      ttlSeconds: input.ttlSeconds ?? info.policy.approval.defaultTtlSeconds,
      mode: info.policy.mode,
      policyHash: info.hash,
    });
  }

  function revoke(input) {
    return revokeApproval({ coreHome, stateDir, ...input });
  }

  function auditOptions() {
    try {
      const info = readPolicy();
      return { enabled: info.policy.audit.enabled, maxStringLength: info.policy.audit.maxStringLength };
    } catch {
      return { enabled: true, maxStringLength: 2000 };
    }
  }

  function recordApprovalOutcome({ sessionId, tool, callId, outcome, reason, projectRoot, agent, host }) {
    const settings = auditOptions();
    if (!settings.enabled) return null;
    return appendAudit({
      coreHome,
      stateDir,
      maxStringLength: settings.maxStringLength,
      record: {
        event: "approval.outcome",
        decision: outcome === "allowed-once" ? "approved" : "rejected",
        outcome: outcome ?? "unavailable",
        tool: tool ?? null,
        callId: callId ?? null,
        sessionId: sessionId ?? null,
        agent: agent ?? null,
        host: host || defaultHost,
        projectRoot: projectRoot ? path.resolve(projectRoot) : null,
        reason: reason ?? "",
      },
    });
  }

  function recordToolResult({ sessionId, tool, callId, isError, errorCode, projectRoot, agent, host }) {
    const settings = auditOptions();
    if (!settings.enabled) return null;
    return appendAudit({
      coreHome,
      stateDir,
      maxStringLength: settings.maxStringLength,
      record: {
        event: "tool.result",
        decision: isError ? "error" : "success",
        tool: tool ?? null,
        callId: callId ?? null,
        sessionId: sessionId ?? null,
        agent: agent ?? null,
        host: host || defaultHost,
        projectRoot: projectRoot ? path.resolve(projectRoot) : null,
        errorCode: errorCode ?? null,
      },
    });
  }

  function recordError({ message, tool, callId, sessionId, agent, projectRoot, host }) {
    const settings = auditOptions();
    if (!settings.enabled) return null;
    return appendAudit({
      coreHome,
      stateDir,
      maxStringLength: settings.maxStringLength,
      record: {
        event: "governance.error",
        decision: "deny",
        reason: message ?? "governance engine failed closed",
        tool: tool ?? null,
        callId: callId ?? null,
        sessionId: sessionId ?? null,
        agent: agent ?? null,
        host: host || defaultHost,
        projectRoot: projectRoot ? path.resolve(projectRoot) : null,
      },
    });
  }

  return {
    coreHome,
    stateDir,
    host: defaultHost,
    policy: readPolicy,
    evaluate,
    hardDeny,
    approve,
    revoke,
    recordApprovalOutcome,
    recordToolResult,
    recordError,
    verifyAudit: () => verifyAuditLog({ coreHome, stateDir }),
    paths: () => ({
      policy: options.policyPath || path.join(coreHome, "config", "governance.policy.json"),
      state: stateDir,
    }),
  };
}
