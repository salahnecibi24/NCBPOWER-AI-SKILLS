import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { readAuditRecords, verifyAudit } from "../core/lib/governance/audit.mjs";
import { apply as applyDshGovernance } from "../core/integrations/dsh-governance/index.js";
import { hardDenyOperation, toolToOperation } from "../core/integrations/dsh-governance/mapping.mjs";

const testDirectory = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(testDirectory, "..");
const basePolicy = JSON.parse(fs.readFileSync(path.join(repoRoot, "core", "config", "governance.policy.json"), "utf8"));

function makeWorkspace(mutator = () => {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "ncbpower-dsh-governance-"));
  const coreHome = path.join(root, "core");
  const projectRoot = path.join(root, "project");
  fs.mkdirSync(path.join(coreHome, "config"), { recursive: true });
  fs.mkdirSync(projectRoot, { recursive: true });
  const policy = structuredClone(basePolicy);
  mutator(policy);
  const policyPath = path.join(coreHome, "config", "governance.policy.json");
  fs.writeFileSync(policyPath, JSON.stringify(policy, null, 2));
  return {
    root,
    coreHome,
    projectRoot,
    policy,
    policyPath,
    cleanup() {
      fs.rmSync(root, { recursive: true, force: true });
    },
  };
}

function fakeDsh(workspace) {
  const handlers = {};
  let guard = null;
  const ctx = {
    effect(callback) {
      return callback();
    },
    on(event, handler) {
      handlers[event] = handler;
      return () => {};
    },
    tools: {
      guard(handler) {
        guard = handler;
        return () => {};
      },
    },
    workingDirectory: {
      get() {
        return workspace.projectRoot;
      },
      defaultDirectory: workspace.projectRoot,
    },
  };
  applyDshGovernance(ctx, {
    coreHome: workspace.coreHome,
    projectRoot: workspace.projectRoot,
  });
  return {
    handlers,
    guard() {
      return guard;
    },
  };
}

function toolExecution(workspace, name, args, callId = "call-1") {
  return {
    name,
    arguments: args,
    callId,
    agent: {
      id: "session-1",
      session: {
        header: {
          id: "session-1",
          cwd: workspace.projectRoot,
        },
      },
    },
    signal: new AbortController().signal,
  };
}

test("the DSH governance bundle manifest and display metadata are complete", () => {
  const directory = path.join(repoRoot, "core", "integrations", "dsh-governance");
  const manifest = JSON.parse(fs.readFileSync(path.join(directory, "package.json"), "utf8"));
  assert.equal(manifest.name, "@local/ncbpower-dsh-governance");
  assert.equal(manifest.dsh.bundle.patch, "./cordis.patch.yml");
  assert.equal(manifest.exports["."], "./index.js");
  assert.equal(fs.existsSync(path.join(directory, "index.js")), true);
  assert.equal(fs.existsSync(path.join(directory, "mapping.mjs")), true);
  assert.equal(fs.existsSync(path.join(directory, "README.md")), true);
  assert.match(fs.readFileSync(path.join(directory, "icon.svg"), "utf8"), /^<svg\b/);
  const english = JSON.parse(fs.readFileSync(path.join(directory, "locale", "en.json"), "utf8"));
  const arabic = JSON.parse(fs.readFileSync(path.join(directory, "locale", "ar.json"), "utf8"));
  assert.equal(english.meta.detail, "README.md");
  assert.ok(english.meta.title && english.meta.description);
  assert.ok(arabic.meta.title && arabic.meta.description);
});

test("DSH tool mapping maps supported tool names to policy operations", () => {
  assert.deepEqual(toolToOperation("read", { file_path: "src/a.js" }), { tool: "read", kind: "file.read", path: "src/a.js" });
  const write = toolToOperation("write", { file_path: "src/a.js", sandbox_permissions: "workspace-write" });
  assert.equal(write.kind, "file.write");
  assert.equal(write.privilegeEscalation, true);
  const glob = toolToOperation("glob", {}, { cwd: "C:/project" });
  assert.equal(glob.kind, "file.read");
  assert.equal(glob.path, "C:/project");
  const directory = toolToOperation("working_directory", { cd: ".." });
  assert.equal(directory.kind, "directory.change");
  assert.equal(directory.path, "..");
  const skill = toolToOperation("skill", { name: "tdd" }, { skillRisk: "low" });
  assert.equal(skill.kind, "skill.load");
  assert.equal(skill.subject, "tdd");
  assert.equal(skill.skillRisk, "low");
  assert.equal(toolToOperation("plugin_manager", { action: "list_plugins" }).kind, "plugin.manage");
  assert.equal(toolToOperation("skill_scout", {}).kind, "skill.route");
  assert.equal(toolToOperation("skill_route", {}).kind, "skill.route");
  assert.equal(toolToOperation("unknown-tool", {}).kind, "tool.call");
  assert.equal(toolToOperation("unknown-tool", {}).readOnly, false);
  assert.deepEqual(hardDenyOperation("skill", { name: "tdd" }), { kind: "skill.load", tool: "skill", subject: "tdd" });
});

test("the DSH governance plugin applies the policy in a simulated host contract", async () => {
  const workspace = makeWorkspace((policy) => {
    policy.mode = "balanced";
    policy.permissions.tools.deny = ["plugin_manager"];
    policy.permissions.skills.deny = ["dangerous-skill"];
  });
  try {
    const fake = fakeDsh(workspace);
    assert.equal(typeof fake.handlers["tools/pre-execute"], "function");
    assert.equal(typeof fake.handlers["tools/result"], "function");
    assert.equal(typeof fake.handlers["approval/request"], "function");
    assert.equal(typeof fake.guard(), "function");

    const next = async () => ({ kind: "allow" });
    const allowed = await fake.handlers["tools/pre-execute"](
      toolExecution(workspace, "write", { file_path: "src/a.js" }),
      next,
    );
    assert.equal(allowed.kind, "allow");

    const strictPolicy = structuredClone(workspace.policy);
    strictPolicy.mode = "strict";
    fs.writeFileSync(workspace.policyPath, JSON.stringify(strictPolicy, null, 2));
    const asked = await fake.handlers["tools/pre-execute"](
      toolExecution(workspace, "write", { file_path: "src/a.js" }),
      next,
    );
    assert.equal(asked.kind, "ask");
    assert.match(asked.reason, /NCBPOWER/);
    assert.ok(asked.displayReason.en);
    assert.ok(asked.displayReason.ar);

    assert.match(fake.guard()(toolExecution(workspace, "plugin_manager", { action: "set_plugin" })), /denied by policy/);
    const deniedSkill = fake.guard()(toolExecution(workspace, "skill", { name: "dangerous-skill" }));
    assert.match(deniedSkill, /denied by policy/);
    assert.equal(fake.guard()(toolExecution(workspace, "read", { file_path: "src/a.js" })), undefined);

    await fake.handlers["approval/request"](
      {
        agent: {
          id: "session-1",
          session: { header: { id: "session-1", cwd: workspace.projectRoot } },
        },
        toolName: "write",
        callId: "call-1",
        reason: "NCBPOWER (low): test",
      },
      async () => "allowed-once",
    );
    fake.handlers["tools/result"](toolExecution(workspace, "write", { file_path: "src/a.js" }), { isError: false });
    const records = readAuditRecords({ coreHome: workspace.coreHome });
    assert.equal(records.some((record) => record.event === "approval.outcome" && record.decision === "approved"), true);
    assert.equal(records.some((record) => record.event === "tool.result" && record.decision === "success"), true);
    assert.equal(verifyAudit({ coreHome: workspace.coreHome }).ok, true);

    const customPolicy = structuredClone(workspace.policy);
    customPolicy.mode = "custom";
    customPolicy.custom.rules = [
      { match: { tools: ["web_fetch"] }, decision: "deny", reason: "network fetch blocked in custom mode" },
    ];
    fs.writeFileSync(workspace.policyPath, JSON.stringify(customPolicy, null, 2));
    assert.match(
      fake.guard()(toolExecution(workspace, "web_fetch", { url: "https://example.com" })),
      /custom policy denied/,
    );

    fs.writeFileSync(workspace.policyPath, "{", "utf8");
    const failedClosed = await fake.handlers["tools/pre-execute"](
      toolExecution(workspace, "read", { file_path: "src/a.js" }),
      next,
    );
    assert.equal(failedClosed.kind, "deny");
    assert.equal(failedClosed.info.code, "GOVERNANCE_UNAVAILABLE");
    assert.match(fake.guard()(toolExecution(workspace, "read", { file_path: "src/a.js" })), /failed closed/);
    const finalRecords = readAuditRecords({ coreHome: workspace.coreHome });
    assert.equal(finalRecords.some((record) => record.event === "governance.error"), true);
    assert.equal(verifyAudit({ coreHome: workspace.coreHome }).ok, true);
  } finally {
    workspace.cleanup();
  }
});

test("the DSH governance plugin reads skill risk from the installed registry", async () => {
  const workspace = makeWorkspace((policy) => {
    policy.mode = "balanced";
    policy.permissions.skills.allow = ["tdd", "not-in-registry"];
  });
  try {
    const registry = JSON.parse(fs.readFileSync(path.join(repoRoot, "core", "skills-registry.json"), "utf8"));
    fs.writeFileSync(path.join(workspace.coreHome, "skills-registry.json"), JSON.stringify(registry));
    const fake = fakeDsh(workspace);
    const next = async () => ({ kind: "allow" });

    const known = await fake.handlers["tools/pre-execute"](
      toolExecution(workspace, "skill", { name: "tdd" }),
      next,
    );
    assert.equal(known.kind, "allow");

    const unknown = await fake.handlers["tools/pre-execute"](
      toolExecution(workspace, "skill", { name: "not-in-registry" }),
      next,
    );
    assert.equal(unknown.kind, "ask");
    assert.ok(unknown.reason.includes("risk is unknown"));
  } finally {
    workspace.cleanup();
  }
});
