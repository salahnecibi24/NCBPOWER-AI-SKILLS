#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { approvalState } from "../lib/governance/approvals.mjs";
import { readAuditRecords } from "../lib/governance/audit.mjs";
import { createGovernance } from "../lib/governance/engine.mjs";
import { loadPolicy } from "../lib/governance/policy.mjs";
import { expandHome } from "../lib/governance/util.mjs";
import { formatRouteText, getHostAdapter } from "../lib/registry/adapters.mjs";
import { loadRegistry, registrySummary } from "../lib/registry/registry.mjs";
import { createRouter } from "../lib/registry/router.mjs";

const coreHome = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function printHelp() {
  console.log(`NCBPOWER governance and routing CLI

Usage:
  ncbpower policy validate [--policy <file>] [--core-home <dir>]
  ncbpower evaluate --operation <json-or-file> [--project <dir>] [--session <id>] [--task <id>] [--agent <id>] [--core-home <dir>] [--state-dir <dir>] [--policy <file>] [--json]
  ncbpower approve --scope <task|session|project|skill|operation> [--value <value>] [--target <any|skill|operation|tool>] [--target-value <value>] [--project <dir>] [--session <id>] [--task <id>] [--ttl <seconds>] [--reason <text>] [--granted-by <name>] [--core-home <dir>] [--state-dir <dir>]
  ncbpower revoke --id <approval-id> [--reason <text>] [--core-home <dir>] [--state-dir <dir>]
  ncbpower approvals [--all] [--json] [--core-home <dir>] [--state-dir <dir>]
  ncbpower audit verify [--core-home <dir>] [--state-dir <dir>]
  ncbpower audit tail [--limit <n>] [--core-home <dir>] [--state-dir <dir>]
  ncbpower registry validate [--core-home <dir>] [--registry <file>]
  ncbpower registry info [--core-home <dir>] [--registry <file>] [--json]
  ncbpower route --task <text> [--task-file <file>] [--task-type <type,...>] [--stack <stack,...>] [--complexity <level>] [--host <dsh|claude-code|codex|generic>] [--core-home <dir>] [--registry <file>] [--json]

The CLI is local and synchronous. The DSH plugin uses the same engine directly.`);
}

function splitList(value) {
  if (!value) return [];
  return String(value).split(",").map((item) => item.trim()).filter(Boolean);
}

function readTaskInput(options) {
  if (options.task && options["task-file"]) throw new Error("route accepts --task or --task-file, not both");
  if (options["task-file"]) {
    if (options["task-file"] === "-") return fs.readFileSync(0, "utf8").trim();
    return fs.readFileSync(path.resolve(expandHome(options["task-file"])), "utf8").trim();
  }
  if (options.task === "-") return fs.readFileSync(0, "utf8").trim();
  return options.task;
}

function parseArgs(argv) {
  const options = { _: [] };
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (!argument.startsWith("--")) {
      options._.push(argument);
      continue;
    }
    const equals = argument.indexOf("=");
    const name = equals === -1 ? argument.slice(2) : argument.slice(2, equals);
    if (["json", "all", "help"].includes(name)) {
      options[name] = true;
      continue;
    }
    const value = equals === -1 ? argv[++index] : argument.slice(equals + 1);
    if (value === undefined) throw new Error(`--${name} requires a value`);
    options[name] = value;
  }
  return options;
}

function readJsonInput(value) {
  const parse = (text) => JSON.parse(String(text).replace(/^\uFEFF/, ""));
  if (value === "-") return parse(fs.readFileSync(0, "utf8"));
  const asPath = path.resolve(expandHome(value));
  if (fs.existsSync(asPath) && fs.statSync(asPath).isFile()) {
    return parse(fs.readFileSync(asPath, "utf8"));
  }
  return parse(value);
}

function commandPath(options) {
  return {
    coreHome: options["core-home"] ? path.resolve(expandHome(options["core-home"])) : coreHome,
    stateDir: options["state-dir"] ? path.resolve(expandHome(options["state-dir"])) : undefined,
    policyPath: options.policy ? path.resolve(expandHome(options.policy)) : undefined,
    registryPath: options.registry ? path.resolve(expandHome(options.registry)) : undefined,
  };
}

function printDecision(result) {
  console.log(`Decision: ${result.decision}`);
  console.log(`Source: ${result.source}`);
  console.log(`Risk: ${result.risk}`);
  console.log(`Mode: ${result.mode}`);
  if (result.approvalId) console.log(`Approval: ${result.approvalId}`);
  if (result.reasons?.length) {
    console.log("Reasons:");
    for (const reason of result.reasons) console.log(`- ${reason}`);
  }
}

function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help || options._.length === 0) {
    printHelp();
    return;
  }
  const [command, subcommand] = options._;
  const targets = commandPath(options);

  if (command === "policy" && subcommand === "validate") {
    const info = loadPolicy({ coreHome: targets.coreHome, policyPath: targets.policyPath });
    console.log(JSON.stringify({
      valid: true,
      path: info.path,
      source: info.source,
      hash: info.hash,
      mode: info.policy.mode,
    }, null, 2));
    return;
  }

  if (command === "evaluate") {
    if (!options.operation) throw new Error("evaluate requires --operation");
    const operation = readJsonInput(options.operation);
    const governance = createGovernance({
      coreHome: targets.coreHome,
      stateDir: targets.stateDir,
      policyPath: targets.policyPath,
    });
    const result = governance.evaluate(operation, {
      projectRoot: options.project ? path.resolve(expandHome(options.project)) : process.cwd(),
      sessionId: options.session ?? null,
      taskId: options.task ?? null,
      agent: options.agent ?? null,
      callId: operation.callId ?? null,
    });
    if (options.json) console.log(JSON.stringify(result, null, 2));
    else printDecision(result);
    return;
  }

  if (command === "approve") {
    if (!options.scope) throw new Error("approve requires --scope");
    const governance = createGovernance({
      coreHome: targets.coreHome,
      stateDir: targets.stateDir,
      policyPath: targets.policyPath,
    });
    const scope = options.scope;
    if (options["target-value"] && !options.target) {
      throw new Error("--target-value requires --target");
    }
    const value = options.value
      ?? (scope === "project"
        ? path.resolve(options.project ? expandHome(options.project) : process.cwd())
        : scope === "session"
          ? options.session
          : scope === "task"
            ? options.task
            : options["target-value"]);
    if (!value) throw new Error(`approve requires --value for scope ${scope}`);
    const record = governance.approve({
      scope,
      scopeValue: value,
      target: options.target || options["target-value"]
        ? {
            kind: options.target || (scope === "skill" ? "skill" : scope === "operation" ? "operation" : "any"),
            value: options["target-value"] || (scope === "skill" || scope === "operation" ? value : "*"),
          }
        : undefined,
      projectRoot: options.project ? path.resolve(expandHome(options.project)) : process.cwd(),
      sessionId: options.session ?? null,
      taskId: options.task ?? null,
      ttlSeconds: options.ttl ? Number(options.ttl) : undefined,
      reason: options.reason ?? "",
      grantedBy: options["granted-by"] || "local-user",
    });
    if (options.json) console.log(JSON.stringify(record, null, 2));
    else console.log(`Approved ${record.id} (${record.scope}: ${record.scopeValue}, target ${record.target.kind}: ${record.target.value})`);
    return;
  }

  if (command === "revoke") {
    if (!options.id) throw new Error("revoke requires --id");
    const governance = createGovernance({
      coreHome: targets.coreHome,
      stateDir: targets.stateDir,
      policyPath: targets.policyPath,
    });
    const record = governance.revoke({
      approvalId: options.id,
      reason: options.reason ?? "",
    });
    if (options.json) console.log(JSON.stringify(record, null, 2));
    else console.log(`Revoked ${record.approvalId} (${record.id})`);
    return;
  }

  if (command === "approvals") {
    const state = approvalState({
      coreHome: targets.coreHome,
      stateDir: targets.stateDir,
      now: new Date(),
    });
    const approvals = options.all ? state.records : state.approvals;
    if (options.json) {
      console.log(JSON.stringify(approvals, null, 2));
    } else if (approvals.length === 0) {
      console.log("No approvals.");
    } else {
      for (const approval of approvals) {
        console.log(`${approval.id} | ${approval.scope}=${approval.scopeValue} | target ${approval.target?.kind}:${approval.target?.value} | expires ${approval.expiresAt ?? "never"}`);
      }
    }
    return;
  }

  if (command === "audit" && subcommand === "verify") {
    const governance = createGovernance({
      coreHome: targets.coreHome,
      stateDir: targets.stateDir,
      policyPath: targets.policyPath,
    });
    const result = governance.verifyAudit();
    console.log(JSON.stringify(result, null, 2));
    if (!result.ok) process.exitCode = 1;
    return;
  }

  if (command === "audit" && subcommand === "tail") {
    const records = readAuditRecords({
      coreHome: targets.coreHome,
      stateDir: targets.stateDir,
    });
    const limit = options.limit ? Math.max(1, Number(options.limit)) : 20;
    for (const record of records.slice(-limit)) {
      console.log(JSON.stringify(record));
    }
    return;
  }

  if (command === "registry" && subcommand === "validate") {
    const loaded = loadRegistry({
      coreHome: targets.coreHome,
      registryPath: targets.registryPath,
    });
    console.log(JSON.stringify({
      valid: true,
      path: loaded.path,
      hash: loaded.hash,
      counts: loaded.registry.counts,
    }, null, 2));
    return;
  }

  if (command === "registry" && subcommand === "info") {
    const loaded = loadRegistry({
      coreHome: targets.coreHome,
      registryPath: targets.registryPath,
    });
    const summary = registrySummary(loaded.registry);
    if (options.json) {
      console.log(JSON.stringify({ ...summary, path: loaded.path }, null, 2));
    } else {
      console.log(`Registry: ${loaded.path}`);
      console.log(`Hash: ${summary.hash}`);
      console.log(`Skills: ${summary.total} (${summary.active} active, ${summary.retired} retired; ${Object.keys(loaded.registry.aliases ?? {}).length} aliases)`);
      console.log(`Sources: ${summary.sources}`);
      console.log(`Risk: ${Object.entries(summary.risk).map(([level, count]) => `${level}=${count}`).join(" ")}`);
    }
    return;
  }

  if (command === "route") {
    const task = readTaskInput(options);
    if (!task) throw new Error("route requires --task <text> or --task-file <file>");
    const host = options.host || "generic";
    getHostAdapter(host);
    if (options.complexity && !["trivial", "simple", "moderate", "complex"].includes(options.complexity)) {
      throw new Error("--complexity must be trivial, simple, moderate, or complex");
    }
    const loaded = loadRegistry({
      coreHome: targets.coreHome,
      registryPath: targets.registryPath,
    });
    const router = createRouter({ registry: loaded.registry });
    const result = router.route(task, {
      hints: {
        taskTypes: splitList(options["task-type"]),
        stack: splitList(options.stack),
        complexity: options.complexity,
      },
    });
    if (options.json) console.log(JSON.stringify(result, null, 2));
    else console.log(formatRouteText(result, host));
    return;
  }

  throw new Error(`Unknown command: ${options._.join(" ")}`);
}

try {
  main();
} catch (error) {
  console.error(`ERROR: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}
