import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import test from "node:test";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const installer = path.join(repoRoot, "scripts", "install.mjs");

function run(args, cwd = repoRoot) {
  return spawnSync(process.execPath, args, { cwd, encoding: "utf8" });
}

function tempDir(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function listFiles(root) {
  const files = [];
  const stack = [root];
  while (stack.length > 0) {
    const current = stack.pop();
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) stack.push(full);
      else if (entry.isFile()) files.push(full);
    }
  }
  return files;
}

// The memory migration module intentionally contains the legacy token literals.
function isLegacyTokenDefinition(file) {
  return file.replace(/\\/g, "/").endsWith("lib/memory/migrate.mjs");
}

function tryLink(linkPath, targetPath, type) {
  try {
    fs.symlinkSync(targetPath, linkPath, type);
    return true;
  } catch (error) {
    if (["EPERM", "EACCES", "ENOTSUP", "UNKNOWN"].includes(error.code)) return false;
    throw error;
  }
}

test("installer help works", () => {
  const result = run([installer, "--help"]);
  assert.equal(result.status, 0);
  assert.match(result.stdout, /Usage:/);
  assert.match(result.stdout, /--agent/);
  assert.match(result.stdout, /--dsh-home/);
  assert.match(result.stdout, /--instructions-file/);
  assert.match(result.stdout, /--skills-dir/);
  assert.match(result.stdout, /claude-code/);
});

test("dry-run writes nothing", () => {
  const workspace = tempDir("ncbpower-dry-");
  const target = path.join(workspace, "target");
  try {
    const result = run([installer, "--dsh-home", target, "--dry-run"]);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(fs.existsSync(target), false);
    assert.match(result.stdout, /Dry run/);
    assert.match(result.stdout, /Summary:/);
  } finally {
    fs.rmSync(workspace, { recursive: true, force: true });
  }
});

test("default install writes the governed payload and skills", () => {
  const workspace = tempDir("ncbpower-install-");
  const target = path.join(workspace, "target");
  try {
    const result = run([installer, "--dsh-home", target]);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /Summary:/);

    for (const relative of [
      "AGENTS.md",
      "memory/CODING_CONSTITUTION.md",
      "memory/CODING_CONSTITUTION-LANGUAGES.md",
      "memory/EXISTING_PROJECT_CONSTITUTION.md",
      "memory/PREFERENCES.md",
      "memory/PROJECTS.md",
      "memory/SKILL_LIBRARIES.md",
      "memory/licenses/NCBPOWER-AI-SKILLS-MIT.txt",
      "scripts/bootstrap-project.mjs",
      "scripts/ncbpower.mjs",
      "lib/governance/engine.mjs",
      "lib/governance/risk.mjs",
      "lib/governance/policy.mjs",
      "skills-registry.json",
      "lib/registry/registry.mjs",
      "lib/registry/router.mjs",
      "lib/registry/adapters.mjs",
      "lib/text.mjs",
      "lib/context/loader.mjs",
      "lib/context/dedupe.mjs",
      "lib/memory/layers.mjs",
      "lib/memory/manifest.mjs",
      "lib/memory/migrate.mjs",
      "lib/memory/scan.mjs",
      "config/governance.policy.json",
      "integrations/dsh-governance/package.json",
      "integrations/dsh-governance/index.js",
      "integrations/dsh-governance/locale/en.json",
      "integrations/skill-routing/README.md",
      "integrations/skill-routing/claude-code.md",
      "integrations/skill-routing/codex.md",
      "integrations/skill-routing/generic.md",
      "bootstrap/templates/AGENTS.md",
      "bootstrap/templates/docs/agents/programming.md",
    ]) {
      assert.equal(fs.existsSync(path.join(target, relative)), true, relative);
    }

    const skillDirs = fs.readdirSync(path.join(target, "skills"), { withFileTypes: true })
      .filter((entry) => entry.isDirectory());
    assert.equal(skillDirs.length, 87);
    assert.equal(fs.existsSync(path.join(target, "skills", "skill-scout", "SKILL.md")), true);
    assert.equal(fs.existsSync(path.join(target, "skills", "skill-scout", "dsh-plugin", "package.json")), true);
    assert.equal(fs.existsSync(path.join(target, "skills", "skill-scout", "dsh-plugin", "router.js")), true);
    assert.equal(fs.existsSync(path.join(target, "skills", "skill-scout", "dsh-plugin", "guard.js")), true);

    const registryCheck = spawnSync(process.execPath, [
      path.join(target, "scripts", "ncbpower.mjs"),
      "registry",
      "validate",
      "--core-home",
      target,
    ], { encoding: "utf8" });
    assert.equal(registryCheck.status, 0, registryCheck.stderr);
    assert.equal(JSON.parse(registryCheck.stdout).valid, true);
    const installedRegistry = JSON.parse(fs.readFileSync(path.join(target, "skills-registry.json"), "utf8"));
    for (const source of Object.values(installedRegistry.sources)) {
      assert.equal(fs.existsSync(path.join(target, source.installedLicenseFile)), true, source.installedLicenseFile);
    }

    const unresolved = listFiles(target)
      .filter((file) => /\.(md|mjs|json|txt)$/i.test(file))
      .filter((file) => !isLegacyTokenDefinition(file))
      .filter((file) => /{{(?:CORE|DSH)_HOME}}/.test(fs.readFileSync(file, "utf8")));
    assert.deepEqual(unresolved, []);

    const coreAgents = fs.readFileSync(path.join(target, "AGENTS.md"), "utf8");
    assert.equal(coreAgents.includes(target), true);
    assert.equal(coreAgents.includes("Global Agent Constitution"), true);
    assert.equal(coreAgents.includes("skill_scout"), true);
    assert.equal(coreAgents.includes("skill_route"), true);
    assert.equal(coreAgents.includes("DeepSeek Harness"), false);
  } finally {
    fs.rmSync(workspace, { recursive: true, force: true });
  }
});

test("default mode skips existing files and skill directories", () => {
  const workspace = tempDir("ncbpower-merge-");
  const target = path.join(workspace, "target");
  try {
    const first = run([installer, "--dsh-home", target]);
    assert.equal(first.status, 0, first.stderr);

    const agents = path.join(target, "AGENTS.md");
    const skill = path.join(target, "skills", "grill-me", "SKILL.md");
    fs.appendFileSync(agents, "\nSENTINEL-AGENTS\n");
    fs.appendFileSync(skill, "\nSENTINEL-SKILL\n");

    const second = run([installer, "--dsh-home", target]);
    assert.equal(second.status, 0, second.stderr);
    assert.match(second.stdout, /copied=0/);
    assert.match(fs.readFileSync(agents, "utf8"), /SENTINEL-AGENTS/);
    assert.match(fs.readFileSync(skill, "utf8"), /SENTINEL-SKILL/);
  } finally {
    fs.rmSync(workspace, { recursive: true, force: true });
  }
});

test("force mode backs up and replaces existing targets", () => {
  const workspace = tempDir("ncbpower-force-");
  const target = path.join(workspace, "target");
  try {
    const first = run([installer, "--dsh-home", target]);
    assert.equal(first.status, 0, first.stderr);

    const agents = path.join(target, "AGENTS.md");
    const skill = path.join(target, "skills", "grill-me", "SKILL.md");
    fs.appendFileSync(agents, "\nSENTINEL-AGENTS\n");
    fs.appendFileSync(skill, "\nSENTINEL-SKILL\n");

    const forced = run([installer, "--dsh-home", target, "--force"]);
    assert.equal(forced.status, 0, forced.stderr);
    assert.match(forced.stdout, /Backups:/);
    assert.doesNotMatch(fs.readFileSync(agents, "utf8"), /SENTINEL-AGENTS/);
    assert.doesNotMatch(fs.readFileSync(skill, "utf8"), /SENTINEL-SKILL/);

    const backupRoot = path.join(target, ".ncbpower-backups");
    const backups = listFiles(backupRoot);
    const agentsBackup = backups.find((file) => file.endsWith(path.join("AGENTS.md")));
    const skillBackup = backups.find((file) => file.endsWith(path.join("grill-me", "SKILL.md")));
    assert.ok(agentsBackup, "AGENTS.md backup");
    assert.ok(skillBackup, "skill backup");
    assert.match(fs.readFileSync(agentsBackup, "utf8"), /SENTINEL-AGENTS/);
    assert.match(fs.readFileSync(skillBackup, "utf8"), /SENTINEL-SKILL/);
  } finally {
    fs.rmSync(workspace, { recursive: true, force: true });
  }
});

test("force mode preserves protected user preferences and project history", () => {
  const workspace = tempDir("ncbpower-userdata-");
  const target = path.join(workspace, "target");
  try {
    const first = run([installer, "--dsh-home", target]);
    assert.equal(first.status, 0, first.stderr);

    const preferences = path.join(target, "memory", "PREFERENCES.md");
    const projects = path.join(target, "memory", "PROJECTS.md");
    const agents = path.join(target, "AGENTS.md");
    const policy = path.join(target, "config", "governance.policy.json");
    fs.appendFileSync(preferences, "\nSENTINEL-PREFERENCE\n");
    fs.appendFileSync(projects, "\nSENTINEL-PROJECT\n");
    fs.appendFileSync(agents, "\nSENTINEL-AGENTS\n");
    fs.appendFileSync(policy, "\nSENTINEL-POLICY\n");

    const forced = run([installer, "--dsh-home", target, "--force"]);
    assert.equal(forced.status, 0, forced.stderr);
    assert.match(forced.stdout, /PROTECT .*PREFERENCES\.md/);
    assert.match(forced.stdout, /PROTECT .*PROJECTS\.md/);
    assert.match(forced.stdout, /PROTECT .*governance\.policy\.json/);
    assert.match(forced.stdout, /protected=3/);
    assert.match(fs.readFileSync(preferences, "utf8"), /SENTINEL-PREFERENCE/);
    assert.match(fs.readFileSync(projects, "utf8"), /SENTINEL-PROJECT/);
    assert.match(fs.readFileSync(policy, "utf8"), /SENTINEL-POLICY/);
    assert.doesNotMatch(fs.readFileSync(agents, "utf8"), /SENTINEL-AGENTS/);
  } finally {
    fs.rmSync(workspace, { recursive: true, force: true });
  }
});

test("installer refuses a linked core directory before writing", (t) => {
  const workspace = tempDir("ncbpower-link-");
  const target = path.join(workspace, "target");
  const outside = path.join(workspace, "outside");
  try {
    const first = run([installer, "--dsh-home", target]);
    assert.equal(first.status, 0, first.stderr);

    fs.cpSync(path.join(target, "memory"), outside, { recursive: true });
    fs.rmSync(path.join(target, "memory"), { recursive: true, force: true });
    if (!tryLink(path.join(target, "memory"), outside, process.platform === "win32" ? "junction" : "dir")) {
      t.skip("symbolic links are not creatable in this environment");
      return;
    }
    fs.appendFileSync(path.join(outside, "PREFERENCES.md"), "\nOUTSIDE-SENTINEL\n");
    fs.appendFileSync(path.join(target, "AGENTS.md"), "\nAGENTS-SENTINEL\n");

    const forced = run([installer, "--dsh-home", target, "--force"]);
    assert.notEqual(forced.status, 0);
    assert.match(forced.stderr, /Refusing to follow symbolic link/);
    assert.match(fs.readFileSync(path.join(outside, "PREFERENCES.md"), "utf8"), /OUTSIDE-SENTINEL/);
    assert.match(fs.readFileSync(path.join(target, "AGENTS.md"), "utf8"), /AGENTS-SENTINEL/);
  } finally {
    fs.rmSync(workspace, { recursive: true, force: true });
  }
});

test("installer refuses a linked instruction file", (t) => {
  const workspace = tempDir("ncbpower-linked-instructions-");
  const home = path.join(workspace, "home");
  const agentDir = path.join(workspace, "custom-agent");
  const instructionFile = path.join(agentDir, "INSTRUCTIONS.md");
  const outside = path.join(workspace, "outside-instructions.md");
  try {
    fs.mkdirSync(agentDir, { recursive: true });
    fs.mkdirSync(home, { recursive: true });
    fs.writeFileSync(outside, "# Existing rules\n\nKEEP-OUTSIDE\n", "utf8");
    if (!tryLink(instructionFile, outside, "file")) {
      t.skip("file symbolic links are not creatable in this environment");
      return;
    }
    const result = run([
      installer,
      "--agent", "generic",
      "--home", home,
      "--instructions-file", instructionFile,
      "--skills-dir", path.join(agentDir, "skills"),
    ]);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /symbolic link/i);
    assert.match(fs.readFileSync(outside, "utf8"), /KEEP-OUTSIDE/);
    assert.equal(fs.existsSync(path.join(agentDir, "skills")), false);
  } finally {
    fs.rmSync(workspace, { recursive: true, force: true });
  }
});

test("installed bootstrap creates project instructions and skips a second run", () => {
  const workspace = tempDir("ncbpower-bootstrap-");
  const target = path.join(workspace, "target");
  const project = path.join(workspace, "project");
  try {
    const install = run([installer, "--dsh-home", target]);
    assert.equal(install.status, 0, install.stderr);

    fs.mkdirSync(project, { recursive: true });
    fs.writeFileSync(
      path.join(project, "package.json"),
      JSON.stringify({ name: "demo-app", scripts: { test: "vitest run" } }),
      "utf8",
    );
    fs.writeFileSync(path.join(project, "tsconfig.json"), "{}", "utf8");

    const bootstrap = path.join(target, "scripts", "bootstrap-project.mjs");
    const first = run([bootstrap, "--root", project]);
    assert.equal(first.status, 0, first.stderr);
    const payload = JSON.parse(first.stdout);
    assert.equal(payload.status, "created");

    for (const relative of [
      "AGENTS.md",
      "docs/agents/issue-tracker.md",
      "docs/agents/triage-labels.md",
      "docs/agents/domain.md",
      "docs/agents/design.md",
      "docs/agents/programming.md",
      "docs/agents/skills.md",
    ]) {
      assert.equal(fs.existsSync(path.join(project, relative)), true, relative);
    }

    const generated = fs.readFileSync(path.join(project, "AGENTS.md"), "utf8");
    assert.equal(/\{\{[A-Z_]+\}\}/.test(generated), false);
    assert.equal(generated.includes(target), true);
    assert.equal(generated.includes("DeepSeek Harness"), false);
    assert.match(generated, /Canonical project instructions/);
    assert.match(fs.readFileSync(path.join(target, "memory", "PROJECTS.md"), "utf8"), new RegExp(project.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));

    const second = run([bootstrap, "--root", project]);
    assert.equal(second.status, 0, second.stderr);
    assert.equal(JSON.parse(second.stdout).status, "skipped");
  } finally {
    fs.rmSync(workspace, { recursive: true, force: true });
  }
});

test("claude-code uses the shared core and a managed instruction block", () => {
  const workspace = tempDir("ncbpower-claude-");
  const home = path.join(workspace, "home");
  const claudeHome = path.join(home, ".claude");
  const coreHome = path.join(home, ".ncbpower");
  const instructionFile = path.join(claudeHome, "CLAUDE.md");
  try {
    fs.mkdirSync(claudeHome, { recursive: true });
    fs.writeFileSync(instructionFile, "# My Claude rules\n\nKEEP-ME\n", "utf8");

    const first = run([installer, "--agent", "claude-code", "--home", home]);
    assert.equal(first.status, 0, first.stderr);
    assert.equal(fs.existsSync(path.join(coreHome, "AGENTS.md")), true);
    assert.equal(fs.existsSync(path.join(claudeHome, "skills")), true);
    assert.equal(
      fs.readdirSync(path.join(claudeHome, "skills"), { withFileTypes: true })
        .filter((entry) => entry.isDirectory()).length,
      87,
    );

    const content = fs.readFileSync(instructionFile, "utf8");
    assert.match(content, /KEEP-ME/);
    assert.match(content, /<!-- NCBPOWER-AI-SKILLS:START -->/);
    assert.equal(content.includes(coreHome), true);
    assert.equal(content.includes(path.join(claudeHome, "skills")), true);
    assert.equal(content.includes("{{CORE_HOME}}"), false);

    const backups = listFiles(claudeHome)
      .filter((file) => path.basename(file).startsWith("CLAUDE.md.ncbpower-backup-"));
    assert.equal(backups.length, 1);
    assert.match(fs.readFileSync(backups[0], "utf8"), /KEEP-ME/);

    const changedBlock = content.replace("Read and follow the NCBPOWER core", "Read SENTINEL-IN-BLOCK");
    fs.writeFileSync(instructionFile, changedBlock, "utf8");
    const second = run([installer, "--agent", "claude-code", "--home", home]);
    assert.equal(second.status, 0, second.stderr);
    assert.match(second.stdout, /copied=0/);
    assert.match(fs.readFileSync(instructionFile, "utf8"), /SENTINEL-IN-BLOCK/);

    const forced = run([installer, "--agent", "claude-code", "--home", home, "--force"]);
    assert.equal(forced.status, 0, forced.stderr);
    const refreshed = fs.readFileSync(instructionFile, "utf8");
    assert.equal(refreshed.includes("SENTINEL-IN-BLOCK"), false);
    assert.match(refreshed, /KEEP-ME/);
    const forcedBackups = listFiles(claudeHome)
      .filter((file) => path.basename(file).startsWith("CLAUDE.md.ncbpower-backup-"));
    assert.equal(forcedBackups.length, 2);
    assert.equal(
      forcedBackups.some((file) => fs.readFileSync(file, "utf8").includes("SENTINEL-IN-BLOCK")),
      true,
    );

    const backupRoot = path.join(coreHome, ".ncbpower-backups");
    const backupRuns = fs.readdirSync(backupRoot, { withFileTypes: true })
      .filter((entry) => entry.isDirectory());
    assert.equal(backupRuns.length, 1);
    const payloadBackups = listFiles(backupRoot);
    assert.equal(payloadBackups.some((file) => file.endsWith(path.join("AGENTS.md"))), true);
    assert.equal(
      payloadBackups.some((file) => file.endsWith(path.join("skills", "grill-me", "SKILL.md"))),
      true,
    );

    const unresolved = listFiles(home)
      .filter((file) => /\.(md|mjs|json|txt)$/i.test(file))
      .filter((file) => !isLegacyTokenDefinition(file))
      .filter((file) => /{{(?:CORE|DSH)_HOME}}/.test(fs.readFileSync(file, "utf8")));
    assert.deepEqual(unresolved, []);
  } finally {
    fs.rmSync(workspace, { recursive: true, force: true });
  }
});

test("codex uses its native instruction file and shared skill directory", () => {
  const workspace = tempDir("ncbpower-codex-");
  const home = path.join(workspace, "home");
  try {
    fs.mkdirSync(home, { recursive: true });
    const result = run([installer, "--agent", "codex", "--home", home]);
    assert.equal(result.status, 0, result.stderr);

    const instructionFile = path.join(home, ".codex", "AGENTS.md");
    const skillsDir = path.join(home, ".agents", "skills");
    assert.equal(fs.existsSync(path.join(home, ".ncbpower", "AGENTS.md")), true);
    assert.equal(fs.existsSync(instructionFile), true);
    assert.equal(fs.existsSync(skillsDir), true);
    assert.match(result.stdout, /written to a new instruction file/);
    assert.match(result.stdout, /CREATE-INSTRUCTION/);
    assert.equal(
      fs.readdirSync(skillsDir, { withFileTypes: true })
        .filter((entry) => entry.isDirectory()).length,
      87,
    );
    const content = fs.readFileSync(instructionFile, "utf8");
    assert.equal(content.includes(path.join(home, ".ncbpower")), true);
    assert.equal(content.includes(skillsDir), true);
    assert.equal(content.includes(".dsh"), false);
  } finally {
    fs.rmSync(workspace, { recursive: true, force: true });
  }
});

test("dsh can use a shared core with a managed instruction stub", () => {
  const workspace = tempDir("ncbpower-dsh-shared-");
  const home = path.join(workspace, "home");
  const coreHome = path.join(home, "shared-core");
  const dshHome = path.join(home, ".dsh");
  try {
    const result = run([
      installer,
      "--agent", "dsh",
      "--home", home,
      "--core-home", coreHome,
      "--dsh-home", dshHome,
    ]);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(fs.existsSync(path.join(coreHome, "AGENTS.md")), true);
    assert.equal(fs.existsSync(path.join(dshHome, "AGENTS.md")), true);
    assert.equal(fs.existsSync(path.join(dshHome, "skills")), true);
    assert.equal(
      fs.readdirSync(path.join(dshHome, "skills"), { withFileTypes: true })
        .filter((entry) => entry.isDirectory()).length,
      87,
    );
    const content = fs.readFileSync(path.join(dshHome, "AGENTS.md"), "utf8");
    assert.match(content, /<!-- NCBPOWER-AI-SKILLS:START -->/);
    assert.equal(content.includes(coreHome), true);
    assert.equal(content.includes(path.join(dshHome, "skills")), true);
  } finally {
    fs.rmSync(workspace, { recursive: true, force: true });
  }
});

test("generic accepts explicit instruction and skill paths", () => {
  const workspace = tempDir("ncbpower-generic-");
  const home = path.join(workspace, "home");
  const instructionFile = path.join(workspace, "custom-agent", "INSTRUCTIONS.md");
  const skillsDir = path.join(workspace, "custom-agent", "skills");
  try {
    fs.mkdirSync(path.dirname(instructionFile), { recursive: true });
    fs.writeFileSync(instructionFile, "# My custom agent\n\nKEEP-GENERIC\n", "utf8");
    const result = run([
      installer,
      "--agent", "generic",
      "--home", home,
      "--instructions-file", instructionFile,
      "--skills-dir", skillsDir,
    ]);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(fs.existsSync(path.join(home, ".ncbpower", "AGENTS.md")), true);
    assert.equal(
      fs.readdirSync(skillsDir, { withFileTypes: true })
        .filter((entry) => entry.isDirectory()).length,
      87,
    );
    const content = fs.readFileSync(instructionFile, "utf8");
    assert.match(content, /KEEP-GENERIC/);
    assert.equal(content.includes(skillsDir), true);
    assert.equal(content.includes(path.join(home, ".ncbpower")), true);

    const missing = run([installer, "--agent", "generic", "--home", home]);
    assert.notEqual(missing.status, 0);
    assert.match(missing.stderr, /--instructions-file is required/);
  } finally {
    fs.rmSync(workspace, { recursive: true, force: true });
  }
});
