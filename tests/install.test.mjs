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

test("installer help works", () => {
  const result = run([installer, "--help"]);
  assert.equal(result.status, 0);
  assert.match(result.stdout, /Usage:/);
  assert.match(result.stdout, /--dsh-home/);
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
      "bootstrap/templates/AGENTS.md",
      "bootstrap/templates/docs/agents/programming.md",
    ]) {
      assert.equal(fs.existsSync(path.join(target, relative)), true, relative);
    }

    const skillDirs = fs.readdirSync(path.join(target, "skills"), { withFileTypes: true })
      .filter((entry) => entry.isDirectory());
    assert.equal(skillDirs.length, 86);

    const unresolved = listFiles(target)
      .filter((file) => /\.(md|mjs|json|txt)$/i.test(file))
      .filter((file) => fs.readFileSync(file, "utf8").includes("{{DSH_HOME}}"));
    assert.deepEqual(unresolved, []);

    assert.equal(fs.readFileSync(path.join(target, "AGENTS.md"), "utf8").includes(target), true);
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
    assert.match(fs.readFileSync(path.join(target, "memory", "PROJECTS.md"), "utf8"), new RegExp(project.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));

    const second = run([bootstrap, "--root", project]);
    assert.equal(second.status, 0, second.stderr);
    assert.equal(JSON.parse(second.stdout).status, "skipped");
  } finally {
    fs.rmSync(workspace, { recursive: true, force: true });
  }
});
