import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createGovernance } from "../../lib/governance/engine.mjs";
import { expandHome } from "../../lib/governance/util.mjs";
import { toolToOperation } from "./mapping.mjs";

export const inject = ["tools", "workingDirectory"];

const pluginDirectory = path.dirname(fileURLToPath(import.meta.url));

function skillRiskFromRegistry(coreHome, skillName) {
  if (!skillName) return null;
  const registryFile = path.join(coreHome, "skills-registry.json");
  if (!fs.existsSync(registryFile)) return null;
  try {
    const registry = JSON.parse(fs.readFileSync(registryFile, "utf8"));
    const skills = Array.isArray(registry.skills) ? registry.skills : [];
    const entry = skills.find((skill) => skill.id === skillName || skill.name === skillName);
    if (!entry) return null;
    const risk = entry.risk?.classification ?? entry.risk?.level ?? entry.risk;
    return typeof risk === "string" ? risk.toLowerCase() : null;
  } catch {
    return null;
  }
}

function sessionContext(exec, ctx, config) {
  const agent = exec.agent;
  const session = agent?.session;
  const projectRoot = session?.header?.cwd
    || config.projectRoot
    || (session ? ctx.workingDirectory.get(session) : null)
    || ctx.workingDirectory.defaultDirectory
    || process.cwd();
  const cwd = session ? ctx.workingDirectory.get(session) : projectRoot;
  const sessionId = agent?.id
    ? String(agent.id)
    : session?.header?.id
      ? String(session.header.id)
      : null;
  return {
    host: "dsh",
    agent: sessionId,
    sessionId,
    projectRoot,
    cwd,
    taskId: config.taskId || process.env.NCBPOWER_TASK_ID || null,
    callId: exec.callId ? String(exec.callId) : null,
  };
}

function executionToPolicyCall(exec, ctx, config, coreHome) {
  const context = sessionContext(exec, ctx, config);
  const args = exec.arguments && typeof exec.arguments === "object" ? exec.arguments : {};
  const skillRisk = exec.name === "skill" ? skillRiskFromRegistry(coreHome, args.name) : null;
  const operation = toolToOperation(exec.name, args, {
    cwd: context.cwd,
    projectRoot: context.projectRoot,
    skillRisk,
  });
  return { context, operation };
}

function reasonText(result) {
  const reasons = Array.isArray(result.reasons) && result.reasons.length > 0
    ? result.reasons.join("; ")
    : "policy decision";
  return `NCBPOWER (${result.risk}): ${reasons}`;
}

function deny(reason, code) {
  return {
    kind: "deny",
    reason,
    info: {
      name: "NCBPOWER_GOVERNANCE",
      code,
      reason,
    },
  };
}

function ask(result) {
  const reason = reasonText(result);
  return {
    kind: "ask",
    reason,
    displayReason: {
      en: reason,
      ar: `NCBPOWER: تتطلب هذه العملية موافقة صريحة. مستوى الخطورة: ${result.risk}.`,
    },
  };
}

export function apply(ctx, config = {}) {
  const configuredCoreHome = config.coreHome || process.env.NCBPOWER_CORE_HOME;
  const coreHome = path.resolve(configuredCoreHome
    ? expandHome(configuredCoreHome)
    : path.resolve(pluginDirectory, "../.."));
  const policyPath = config.policyFile ? path.resolve(coreHome, expandHome(config.policyFile)) : undefined;
  const stateDir = config.stateDir ? path.resolve(coreHome, expandHome(config.stateDir)) : undefined;
  const skillsDir = config.skillsDir ? path.resolve(coreHome, expandHome(config.skillsDir)) : undefined;
  const governance = createGovernance({ coreHome, stateDir, policyPath, skillsDir, host: "dsh" });

  ctx.effect(() => ctx.tools.guard((exec) => {
    try {
      const { context, operation } = executionToPolicyCall(exec, ctx, config, coreHome);
      const result = governance.hardDeny(operation, context);
      return result.denied ? result.reason : undefined;
    } catch (error) {
      return `NCBPOWER governance failed closed: ${error instanceof Error ? error.message : String(error)}`;
    }
  }));

  ctx.on("tools/pre-execute", async (exec, next) => {
    let result;
    try {
      const { context, operation } = executionToPolicyCall(exec, ctx, config, coreHome);
      result = governance.evaluate(operation, context);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      try {
        governance.recordError({
          host: "dsh",
          message,
          tool: exec.name,
          callId: exec.callId ? String(exec.callId) : null,
          sessionId: exec.agent?.id ? String(exec.agent.id) : null,
          agent: exec.agent?.id ? String(exec.agent.id) : null,
          projectRoot: exec.agent?.session?.header?.cwd ?? null,
        });
      } catch {
        // The operation is already denied; a second audit failure must not hide that denial.
      }
      return deny(
        `NCBPOWER governance failed closed: ${message}`,
        "GOVERNANCE_UNAVAILABLE",
      );
    }
    if (result.decision === "allow") return next();
    if (result.decision === "deny") {
      return deny(reasonText(result), "POLICY_DENIED");
    }
    return ask(result);
  });

  ctx.on("tools/result", (exec, result) => {
    try {
      const context = sessionContext(exec, ctx, config);
      governance.recordToolResult({
        ...context,
        tool: exec.name,
        callId: exec.callId ? String(exec.callId) : null,
        isError: result.isError,
        errorCode: result.error?.info?.code ?? null,
      });
    } catch (error) {
      console.error(`NCBPOWER governance: could not record a tool result: ${error instanceof Error ? error.message : String(error)}`);
    }
  });

  ctx.on("approval/request", async (req, next) => {
    const outcome = await next();
    try {
      const session = req.agent?.session;
      const projectRoot = session?.header?.cwd
        || (session ? ctx.workingDirectory.get(session) : null)
        || ctx.workingDirectory.defaultDirectory
        || process.cwd();
      governance.recordApprovalOutcome({
        host: "dsh",
        agent: req.agent?.id ? String(req.agent.id) : null,
        sessionId: req.agent?.id ? String(req.agent.id) : null,
        tool: req.toolName,
        callId: req.callId ? String(req.callId) : null,
        outcome,
        reason: req.reason ?? "",
        projectRoot,
      });
    } catch (error) {
      console.error(`NCBPOWER governance: could not record an approval outcome: ${error instanceof Error ? error.message : String(error)}`);
    }
    return outcome;
  });
}
