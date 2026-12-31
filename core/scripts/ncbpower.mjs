#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { approvalState } from "../lib/governance/approvals.mjs";
import { readAuditRecords } from "../lib/governance/audit.mjs";
import { createGovernance } from "../lib/governance/engine.mjs";
import { loadPolicy } from "../lib/governance/policy.mjs";
import { expandHome } from "../lib/governance/util.mjs";
import { findDuplicateBlocks } from "../lib/context/dedupe.mjs";
import { formatContextSummary, loadSkillContext } from "../lib/context/loader.mjs";
import { readMemorySources } from "../lib/memory/layers.mjs";
import { buildMemoryManifest, memoryManifestPath, verifyMemoryManifest } from "../lib/memory/manifest.mjs";
import { migrateMemory } from "../lib/memory/migrate.mjs";
import { searchMemory } from "../lib/memory/retrieval.mjs";
import { scanMemory } from "../lib/memory/scan.mjs";
import { formatRouteText, getHostAdapter } from "../lib/registry/adapters.mjs";
import { loadRegistry, registrySummary } from "../lib/registry/registry.mjs";
import { verifyRegistryIntegrity } from "../lib/registry/integrity.mjs";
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
  ncbpower registry verify [--core-home <dir>] [--registry <file>] [--skills-dir <dir>] [--json]
  ncbpower registry info [--core-home <dir>] [--registry <file>] [--json]
  ncbpower route --task <text> [--task-file <file>] [--task-type <type,...>] [--stack <stack,...>] [--complexity <level>] [--host <dsh|claude-code|codex|generic>] [--core-home <dir>] [--registry <file>] [--json]
  ncbpower context load --skill <id> [--level <0|1|2|3>] [--task <text>] [--task-file <file>] [--budget <tokens>] [--max-refs <n>] [--skills-dir <dir>] [--core-home <dir>] [--registry <file>] [--json]
  ncbpower context duplicates --files <path,...> [--block-lines <n>] [--min-chars <n>] [--json]
  ncbpower memory layers [--project <dir>] [--core-home <dir>] [--json]
  ncbpower memory manifest [--project <dir>] [--out <file>] [--core-home <dir>]
  ncbpower memory verify [--manifest <file>] [--project <dir>] [--core-home <dir>] [--json]
  ncbpower memory search --query <text> [--limit <n>] [--layer <id>] [--project <dir>] [--core-home <dir>] [--json]
  ncbpower memory scan [--project <dir>] [--core-home <dir>] [--json]
  ncbpower memory migrate [--apply] [--allow-secrets] [--backup-dir <dir>] [--core-home <dir>] [--json]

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
    if (["json", "all", "help", "apply", "allow-secrets"].includes(name)) {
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
    skillsDir: options["skills-dir"] ? path.resolve(expandHome(options["skills-dir"])) : undefined,
  };
}

function projectRootFor(options) {
  return options.project ? path.resolve(expandHome(options.project)) : null;
}

function printDuplicateReport(result) {
  console.log(`Duplicate instruction blocks: ${result.summary.groups} (${result.summary.duplicateOccurrences} duplicate occurrences)`);
  for (const group of result.groups.slice(0, 5)) {
    console.log(`- ${group.occurrenceCount}x, ${group.chars} chars: ${group.preview}`);
    for (const occurrence of group.occurrences.slice(0, 4)) {
      console.log(`  ${occurrence.source}:${occurrence.startLine}-${occurrence.endLine}`);
    }
  }
}

function printMemoryScan(result) {
  console.log(`Secrets: ${result.secrets.summary.findings}; conflicts: ${result.conflicts.summary.conflicts}; duplicate blocks: ${result.duplicates.summary.groups}`);
  for (const finding of result.secrets.findings.slice(0, 5)) {
    console.log(`- secret ${finding.kind} at ${finding.path}:${finding.line}: ${finding.preview}`);
  }
  for (const conflict of result.conflicts.conflicts.slice(0, 5)) {
    console.log(`- conflict at ${conflict.left.path}:${conflict.left.line} and ${conflict.right.path}:${conflict.right.line} (similarity ${conflict.similarity})`);
  }
  if (result.manifest) {
    console.log(`- manifest: ${result.manifest.ok ? "current" : "changed/missing files"}`);
  }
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

  if (command === "registry" && subcommand === "verify") {
    const loaded = loadRegistry({
      coreHome: targets.coreHome,
      registryPath: targets.registryPath,
    });
    const skillsDir = targets.skillsDir ?? path.join(targets.coreHome, "skills");
    const result = verifyRegistryIntegrity(loaded.registry, { skillsDir });
    if (options.json) {
      console.log(JSON.stringify({
        ...result,
        registry: loaded.path,
        registryHash: loaded.hash,
      }, null, 2));
    } else {
      console.log(`Registry integrity: ${result.ok ? "passed" : "failed"}`);
      console.log(`Registry: ${loaded.path}`);
      console.log(`Skills directory: ${result.skillsDir}`);
      console.log(`Verified: ${result.verified}/${result.total}`);
      for (const failure of result.failures.slice(0, 20)) {
        for (const issue of failure.issues) {
          console.log(`${issue.kind.toUpperCase()} ${failure.skillId}: ${issue.message}`);
        }
      }
      if (result.failures.length > 20) {
        console.log(`... ${result.failures.length - 20} more failing skill(s)`);
      }
    }
    if (!result.ok) process.exitCode = 1;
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

  if (command === "context" && subcommand === "load") {
    if (!options.skill) throw new Error("context load requires --skill <id>");
    const level = options.level === undefined ? 0 : Number(options.level);
    if (!Number.isInteger(level)) throw new Error("--level must be an integer from 0 to 3");
    const budgetTokens = options.budget === undefined ? undefined : Number(options.budget);
    if (budgetTokens !== undefined && (!Number.isFinite(budgetTokens) || budgetTokens <= 0)) {
      throw new Error("--budget must be a positive number");
    }
    const maxReferences = options["max-refs"] === undefined ? undefined : Number(options["max-refs"]);
    if (maxReferences !== undefined && (!Number.isInteger(maxReferences) || maxReferences < 0)) {
      throw new Error("--max-refs must be a non-negative integer");
    }
    const result = loadSkillContext({
      coreHome: targets.coreHome,
      registryPath: targets.registryPath,
      skillsDir: targets.skillsDir,
      skillId: options.skill,
      level,
      task: readTaskInput(options) ?? "",
      budgetTokens,
      maxReferences,
    });
    if (options.json) console.log(JSON.stringify(result, null, 2));
    else console.log(formatContextSummary(result));
    return;
  }

  if (command === "context" && subcommand === "duplicates") {
    const files = splitList(options.files);
    if (files.length === 0) throw new Error("context duplicates requires --files <path,...>");
    const sources = files.map((file) => {
      const absolute = path.resolve(expandHome(file));
      return { path: file, text: fs.readFileSync(absolute, "utf8") };
    });
    const result = findDuplicateBlocks(sources, {
      blockLines: options["block-lines"] ? Number(options["block-lines"]) : undefined,
      minChars: options["min-chars"] ? Number(options["min-chars"]) : undefined,
    });
    if (options.json) console.log(JSON.stringify(result, null, 2));
    else printDuplicateReport(result);
    return;
  }

  if (command === "memory" && subcommand === "layers") {
    const read = readMemorySources({ coreHome: targets.coreHome, projectRoot: projectRootFor(options) });
    if (options.json) {
      console.log(JSON.stringify({
        coreHome: read.coreHome,
        projectRoot: read.projectRoot,
        layers: read.layers,
        warnings: read.warnings,
      }, null, 2));
    } else {
      for (const layer of read.layers) {
        console.log(`${layer.scope}/${layer.id}: ${layer.files.length} file(s)`);
        for (const file of layer.files) console.log(`  - ${file}`);
      }
      if (read.warnings.length > 0) {
        console.log(`Warnings: ${read.warnings.length}`);
        for (const warning of read.warnings) console.log(`  - ${warning.path}: ${warning.reason}`);
      }
    }
    return;
  }

  if (command === "memory" && subcommand === "manifest") {
    const manifest = buildMemoryManifest({
      coreHome: targets.coreHome,
      projectRoot: projectRootFor(options),
    });
    if (options.out) {
      const target = path.resolve(expandHome(options.out));
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
      console.log(`Wrote memory manifest: ${target} (${manifest.files.length} files)`);
    } else {
      console.log(JSON.stringify(manifest, null, 2));
    }
    return;
  }

  if (command === "memory" && subcommand === "verify") {
    const manifestFile = options.manifest
      ? path.resolve(expandHome(options.manifest))
      : memoryManifestPath(targets.coreHome);
    if (!fs.existsSync(manifestFile)) throw new Error(`Memory manifest not found at ${manifestFile}`);
    const manifest = JSON.parse(fs.readFileSync(manifestFile, "utf8").replace(/^\uFEFF/, ""));
    const result = verifyMemoryManifest(manifest, {
      coreHome: targets.coreHome,
      projectRoot: projectRootFor(options),
    });
    if (options.json) {
      console.log(JSON.stringify(result, null, 2));
    } else {
      console.log(`Memory manifest: ${result.ok ? "current" : "changed"} (${result.counts.current} current / ${result.counts.expected} expected)`);
      if (result.errors?.length) console.log(`Errors: ${result.errors.join("; ")}`);
      if (result.missing.length) console.log(`Missing: ${result.missing.map((item) => `${item.scope}:${item.path}`).join(", ")}`);
      if (result.changed.length) console.log(`Changed: ${result.changed.map((item) => `${item.scope}:${item.path}`).join(", ")}`);
      if (result.extra.length) console.log(`Extra: ${result.extra.map((item) => `${item.scope}:${item.path}`).join(", ")}`);
    }
    if (!result.ok) process.exitCode = 1;
    return;
  }

  if (command === "memory" && subcommand === "search") {
    if (!options.query) throw new Error("memory search requires --query <text>");
    const read = readMemorySources({ coreHome: targets.coreHome, projectRoot: projectRootFor(options) });
    const result = searchMemory({
      sources: read.sources,
      query: options.query,
      limit: options.limit ? Number(options.limit) : 5,
      layer: options.layer,
    });
    if (options.json) {
      console.log(JSON.stringify({
        ...result,
        coreHome: read.coreHome,
        projectRoot: read.projectRoot,
        warnings: read.warnings,
      }, null, 2));
    } else {
      console.log(`Memory search: ${result.results.length} of ${result.totalChunks} chunks for "${result.query}"`);
      for (const item of result.results) {
        console.log(`- ${item.score} ${item.layer}/${item.path}:${item.startLine}-${item.endLine}${item.heading ? ` (${item.heading})` : ""}`);
        console.log(`  ${item.text.replace(/\s+/g, " ").slice(0, 180)}`);
      }
    }
    return;
  }

  if (command === "memory" && subcommand === "scan") {
    const result = scanMemory({
      coreHome: targets.coreHome,
      projectRoot: projectRootFor(options),
      blockLines: options["block-lines"] ? Number(options["block-lines"]) : undefined,
      minChars: options["min-chars"] ? Number(options["min-chars"]) : undefined,
    });
    if (options.json) console.log(JSON.stringify(result, null, 2));
    else printMemoryScan(result);
    if (!result.ok) process.exitCode = 1;
    return;
  }

  if (command === "memory" && subcommand === "migrate") {
    const result = migrateMemory({
      coreHome: targets.coreHome,
      apply: options.apply === true,
      allowSecrets: options["allow-secrets"] === true,
      backupRoot: options["backup-dir"] ? path.resolve(expandHome(options["backup-dir"])) : undefined,
    });
    if (options.json) {
      console.log(JSON.stringify(result, null, 2));
    } else {
      const state = result.blocked ? `blocked (${result.blocked})` : result.applied ? "applied" : result.dryRun ? "dry-run" : result.reason;
      console.log(`Memory migration: ${state}`);
      console.log(`Changes: ${result.changes.length}; secrets found: ${result.secrets.summary.findings}; backups: ${result.backups.length}`);
      for (const change of result.changes) console.log(`- ${change.scope}/${change.path}: ${change.replacements} replacement(s)`);
      if (result.manifest?.path) console.log(`Manifest: ${result.manifest.path}${result.manifest.written ? " (written)" : ""}`);
      if (result.reason) console.log(`Reason: ${result.reason}`);
    }
    if (result.blocked) process.exitCode = 1;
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
