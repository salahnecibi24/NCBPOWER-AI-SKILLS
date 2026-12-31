import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import test from "node:test";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const installer = path.join(repoRoot, "scripts", "install.mjs");

function run(args, cwd = repoRoot, env = {}) {
  return spawnSync(process.execPath, args, {
    cwd,
    encoding: "utf8",
    env: { ...process.env, ...env },
  });
}

function sha256File(filePath) {
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex");
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function writeJson(filePath, value) {
  fs.writeFileSync(filePath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

function transactionDirs(coreHome) {
  const root = path.join(coreHome, ".ncbpower-transactions");
  if (!fs.existsSync(root)) return [];
  return fs.readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => path.join(root, entry.name))
    .sort((left, right) => fs.statSync(left).mtimeMs - fs.statSync(right).mtimeMs);
}

function latestTransactionDir(coreHome) {
  const dirs = transactionDirs(coreHome);
  assert.ok(dirs.length > 0, "transaction directory exists");
  return dirs[dirs.length - 1];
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

    const manifest = readJson(path.join(target, ".ncbpower-install.json"));
    assert.equal(manifest.schemaVersion, 1);
    assert.equal(manifest.package.version, readJson(path.join(repoRoot, "package.json")).version);
    assert.deepEqual(manifest.components, ["core", "skills"]);
    assert.equal(manifest.roots.coreHome, target);
    assert.equal(manifest.roots.skillsDir, path.join(target, "skills"));
    assert.equal(manifest.instruction, null);
    assert.equal(manifest.registryHash, sha256File(path.join(target, "skills-registry.json")));
    assert.ok(manifest.files.length > 800);
    assert.equal(manifest.files.some((entry) => entry.protected), true);
    for (const entry of manifest.files) {
      assert.ok(["core", "skills"].includes(entry.component));
      assert.match(entry.sha256, /^[a-f0-9]{64}$/, entry.path);
      assert.equal(typeof entry.source, "string", entry.path);
      const targetPath = entry.component === "core"
        ? path.join(target, entry.path.split("/").join(path.sep))
        : path.join(target, "skills", entry.path.split("/").join(path.sep));
      assert.equal(fs.existsSync(targetPath), true, entry.path);
      assert.equal(sha256File(targetPath), entry.sha256, entry.path);
    }

    const verify = run([installer, "--dsh-home", target, "--verify"]);
    assert.equal(verify.status, 0, verify.stderr);
    assert.match(verify.stdout, /Verification passed/);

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
    assert.equal(generated.includes(`Root: \`${project}\``), false);
    assert.match(generated, /Root: the project directory that contains this file/);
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

test("bootstrap detects common frameworks and workspace layouts", () => {
  const workspace = tempDir("ncbpower-bootstrap-frameworks-");
  const target = path.join(workspace, "target");
  try {
    const install = run([installer, "--dsh-home", target, "--component", "core"]);
    assert.equal(install.status, 0, install.stderr);
    const bootstrap = path.join(target, "scripts", "bootstrap-project.mjs");
    const cases = [
      {
        id: "next-workspace",
        files: {
          "package.json": JSON.stringify({
            name: "next-app",
            workspaces: ["apps/*"],
            dependencies: { next: "15.0.0", react: "19.0.0", "react-dom": "19.0.0" },
            scripts: { dev: "next dev", test: "next test" },
          }),
          "pnpm-workspace.yaml": "packages:\n  - apps/*\n",
          "pnpm-lock.yaml": "",
        },
        frameworks: ["Next.js", "React"],
        monorepo: ["npm/yarn workspaces", "pnpm workspace"],
        commands: ["pnpm run dev", "pnpm run test"],
      },
      {
        id: "laravel",
        files: {
          "composer.json": JSON.stringify({ require: { "laravel/framework": "^11.0" } }),
        },
        frameworks: ["Laravel"],
      },
      {
        id: "django",
        files: {
          "pyproject.toml": "[project]\nname = \"demo\"\ndependencies = [\n  \"Django>=5.0\",\n  \"requests>=2.0\",\n]\n",
        },
        frameworks: ["Django"],
      },
      {
        id: "fastapi",
        files: {
          "requirements.txt": "fastapi==0.115.0\nuvicorn[standard]>=0.30\n# flask is only a comment\n",
        },
        frameworks: ["FastAPI"],
      },
      {
        id: "flutter-packages",
        files: {
          "pubspec.yaml": "name: demo_app\ndependencies:\n  flutter:\n    sdk: flutter\n  flutter_riverpod: ^2.0.0\n  flutter_bloc: ^8.0.0\ndev_dependencies:\n  flutter_test:\n    sdk: flutter\n",
        },
        frameworks: ["Riverpod", "Bloc"],
      },
      {
        id: "spa-mix",
        files: {
          "package.json": JSON.stringify({
            dependencies: {
              vue: "3.4.0",
              "@angular/core": "19.0.0",
              "@sveltejs/kit": "2.0.0",
              svelte: "5.0.0",
            },
          }),
        },
        frameworks: ["Vue", "Angular", "SvelteKit", "Svelte"],
      },
      {
        id: "cargo-workspace",
        files: {
          "Cargo.toml": "[workspace]\nmembers = [\"crates/*\"]\n",
        },
        monorepo: ["Cargo workspace"],
      },
      {
        id: "go-workspace",
        files: {
          "go.work": "go 1.22\nuse ./service\n",
        },
        monorepo: ["Go workspace"],
      },
    ];

    for (const testCase of cases) {
      const project = path.join(workspace, testCase.id);
      for (const [relative, content] of Object.entries(testCase.files)) {
        const file = path.join(project, relative);
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, content, "utf8");
      }
      const result = run([bootstrap, "--root", project]);
      assert.equal(result.status, 0, result.stderr);
      const payload = JSON.parse(result.stdout);
      assert.equal(payload.status, "created", testCase.id);
      for (const framework of testCase.frameworks ?? []) {
        assert.equal(payload.detectedFrameworks.includes(framework), true, `${testCase.id}: ${framework}`);
      }
      for (const monorepo of testCase.monorepo ?? []) {
        assert.equal(payload.detectedMonorepo.includes(monorepo), true, `${testCase.id}: ${monorepo}`);
      }
      for (const command of testCase.commands ?? []) {
        assert.equal(payload.detectedCommands.includes(command), true, `${testCase.id}: ${command}`);
      }
      const generated = fs.readFileSync(path.join(project, "AGENTS.md"), "utf8");
      for (const framework of testCase.frameworks ?? []) {
        assert.equal(generated.includes(framework), true, `${testCase.id}: ${framework} in AGENTS.md`);
      }
    }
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

test("upgrade migrates placeholders, replaces managed files, and preserves user edits", () => {
  const workspace = tempDir("ncbpower-upgrade-");
  const target = path.join(workspace, "target");
  try {
    const first = run([installer, "--dsh-home", target, "--component", "core"]);
    assert.equal(first.status, 0, first.stderr);

    const prefs = path.join(target, "memory", "PREFERENCES.md");
    const agents = path.join(target, "AGENTS.md");
    const textFile = path.join(target, "lib", "text.mjs");
    const manifestPath = path.join(target, ".ncbpower-install.json");
    fs.appendFileSync(prefs, "\nMIGRATE-SENTINEL {{DSH_HOME}}/memory\n", "utf8");
    fs.appendFileSync(agents, "\nUSER-AGENTS-EDIT\n", "utf8");
    fs.appendFileSync(textFile, "\n// OLD-MANAGED-CONTENT\n", "utf8");

    const manifest = readJson(manifestPath);
    const textEntry = manifest.files.find((entry) => entry.component === "core" && entry.path === "lib/text.mjs");
    assert.ok(textEntry, "text.mjs manifest entry");
    textEntry.sha256 = sha256File(textFile);
    textEntry.bytes = fs.statSync(textFile).size;
    writeJson(manifestPath, manifest);

    const upgrade = run([installer, "--dsh-home", target, "--upgrade"]);
    assert.equal(upgrade.status, 0, upgrade.stderr);
    assert.match(upgrade.stdout, /Mode: upgrade/);
    assert.match(upgrade.stdout, /Components: core/);
    assert.match(upgrade.stdout, /MIGRATE .*PREFERENCES\.md/);
    assert.match(upgrade.stdout, /Upgrade migration: replaced legacy home tokens/);
    assert.match(upgrade.stdout, /OVERWRITE .*text\.mjs/);
    assert.equal(fs.existsSync(path.join(target, "skills")), false);

    const prefsAfter = fs.readFileSync(prefs, "utf8");
    assert.match(prefsAfter, /MIGRATE-SENTINEL/);
    assert.equal(prefsAfter.includes("{{DSH_HOME}}"), false);
    assert.equal(prefsAfter.includes(`${target}/memory`), true);
    assert.match(fs.readFileSync(agents, "utf8"), /USER-AGENTS-EDIT/);
    assert.equal(fs.readFileSync(textFile, "utf8").includes("OLD-MANAGED-CONTENT"), false);

    const after = readJson(manifestPath);
    const textAfter = after.files.find((entry) => entry.component === "core" && entry.path === "lib/text.mjs");
    assert.equal(textAfter.sha256, sha256File(textFile));

    const verify = run([installer, "--dsh-home", target, "--verify"]);
    assert.notEqual(verify.status, 0);
    assert.match(verify.stdout, /CHANGED .*AGENTS\.md/);
    assert.match(verify.stdout, /Verification failed/);
  } finally {
    fs.rmSync(workspace, { recursive: true, force: true });
  }
});

test("upgrade without a manifest adopts matching files and preserves differing files", () => {
  const workspace = tempDir("ncbpower-adopt-");
  const target = path.join(workspace, "target");
  try {
    const first = run([installer, "--dsh-home", target, "--component", "core"]);
    assert.equal(first.status, 0, first.stderr);
    const manifestPath = path.join(target, ".ncbpower-install.json");
    fs.rmSync(manifestPath);

    const agents = path.join(target, "AGENTS.md");
    fs.appendFileSync(agents, "\nADOPTION-USER-EDIT\n", "utf8");

    const upgrade = run([installer, "--dsh-home", target, "--upgrade", "--component", "core"]);
    assert.equal(upgrade.status, 0, upgrade.stderr);
    assert.match(upgrade.stdout, /Adoption upgrade/);
    assert.match(fs.readFileSync(agents, "utf8"), /ADOPTION-USER-EDIT/);

    const manifest = readJson(manifestPath);
    assert.equal(manifest.files.some((entry) => entry.path === "AGENTS.md"), false);
    assert.equal(manifest.files.some((entry) => entry.path === "lib/text.mjs"), true);
    const verify = run([installer, "--dsh-home", target, "--verify"]);
    assert.equal(verify.status, 0, verify.stderr);
    assert.match(verify.stdout, /Verification passed/);
  } finally {
    fs.rmSync(workspace, { recursive: true, force: true });
  }
});

test("component and skill selection install and uninstall independently", () => {
  const workspace = tempDir("ncbpower-selective-");
  const target = path.join(workspace, "target");
  const manifestPath = path.join(target, ".ncbpower-install.json");
  try {
    const core = run([installer, "--dsh-home", target, "--component", "core"]);
    assert.equal(core.status, 0, core.stderr);
    assert.equal(fs.existsSync(path.join(target, "AGENTS.md")), true);
    assert.equal(fs.existsSync(path.join(target, "skills", "tdd")), false);

    const skill = run([installer, "--dsh-home", target, "--component", "skills", "--skill", "tdd"]);
    assert.equal(skill.status, 0, skill.stderr);
    assert.equal(fs.existsSync(path.join(target, "skills", "tdd", "SKILL.md")), true);
    assert.equal(readJson(manifestPath).components.includes("core"), true);
    assert.equal(readJson(manifestPath).components.includes("skills"), true);

    const uninstallSkill = run([installer, "--dsh-home", target, "--uninstall", "--skill", "tdd"]);
    assert.equal(uninstallSkill.status, 0, uninstallSkill.stderr);
    assert.equal(fs.existsSync(path.join(target, "skills", "tdd")), false);
    assert.equal(fs.existsSync(path.join(target, "AGENTS.md")), true);
    assert.deepEqual(readJson(manifestPath).components, ["core"]);

    const uninstallCore = run([installer, "--dsh-home", target, "--uninstall"]);
    assert.equal(uninstallCore.status, 0, uninstallCore.stderr);
    assert.equal(fs.existsSync(path.join(target, "AGENTS.md")), false);
    assert.equal(fs.existsSync(manifestPath), false);
  } finally {
    fs.rmSync(workspace, { recursive: true, force: true });
  }
});

test("uninstall preserves protected data and modified managed files unless forced", () => {
  const workspace = tempDir("ncbpower-uninstall-safe-");
  const target = path.join(workspace, "target");
  const forcedTarget = path.join(workspace, "forced-target");
  try {
    for (const [currentTarget, force] of [[target, false], [forcedTarget, true]]) {
      const install = run([installer, "--dsh-home", currentTarget, "--component", "core"]);
      assert.equal(install.status, 0, install.stderr);
      const agents = path.join(currentTarget, "AGENTS.md");
      fs.appendFileSync(agents, "\nUNINSTALL-USER-EDIT\n", "utf8");

      const args = [installer, "--dsh-home", currentTarget, "--uninstall"];
      if (force) args.push("--force");
      const result = run(args);
      assert.equal(result.status, 0, result.stderr);
      assert.match(result.stdout, /PRESERVE .*PREFERENCES\.md/);
      if (!force) assert.match(result.stdout, /PRESERVE-MODIFIED .*AGENTS\.md/);
      assert.match(result.stdout, /Removed:/);
      assert.equal(fs.existsSync(path.join(currentTarget, "memory", "PREFERENCES.md")), true);
      assert.equal(fs.existsSync(path.join(currentTarget, "lib", "text.mjs")), false);
      assert.equal(fs.existsSync(path.join(currentTarget, ".ncbpower-install.json")), false);
      assert.equal(fs.existsSync(agents), !force);
    }
  } finally {
    fs.rmSync(workspace, { recursive: true, force: true });
  }
});

test("rollback restores installed and uninstalled states", () => {
  const workspace = tempDir("ncbpower-rollback-");
  const target = path.join(workspace, "target");
  const manifestPath = path.join(target, ".ncbpower-install.json");
  try {
    const install = run([installer, "--dsh-home", target, "--component", "core"]);
    assert.equal(install.status, 0, install.stderr);
    assert.equal(fs.existsSync(path.join(target, "AGENTS.md")), true);

    const rollbackInstall = run([installer, "--dsh-home", target, "--rollback"]);
    assert.equal(rollbackInstall.status, 0, rollbackInstall.stderr);
    assert.match(rollbackInstall.stdout, /Rolled back transaction/);
    assert.equal(fs.existsSync(path.join(target, "AGENTS.md")), false);
    assert.equal(fs.existsSync(manifestPath), false);

    const reinstall = run([installer, "--dsh-home", target, "--component", "core"]);
    assert.equal(reinstall.status, 0, reinstall.stderr);
    const uninstall = run([installer, "--dsh-home", target, "--uninstall"]);
    assert.equal(uninstall.status, 0, uninstall.stderr);
    assert.equal(fs.existsSync(path.join(target, "AGENTS.md")), false);
    assert.equal(fs.existsSync(manifestPath), false);

    const rollbackUninstall = run([installer, "--dsh-home", target, "--rollback"]);
    assert.equal(rollbackUninstall.status, 0, rollbackUninstall.stderr);
    assert.equal(fs.existsSync(path.join(target, "AGENTS.md")), true);
    assert.equal(fs.existsSync(manifestPath), true);

    const verify = run([installer, "--dsh-home", target, "--verify"]);
    assert.equal(verify.status, 0, verify.stderr);
    assert.match(verify.stdout, /Verification passed/);
  } finally {
    fs.rmSync(workspace, { recursive: true, force: true });
  }
});

test("injected failure rolls the transaction back", () => {
  const workspace = tempDir("ncbpower-fault-");
  const target = path.join(workspace, "target");
  try {
    const install = run(
      [installer, "--dsh-home", target, "--component", "core"],
      repoRoot,
      { NCBPOWER_INSTALL_TEST_FAIL_AFTER: "5" },
    );
    assert.notEqual(install.status, 0);
    assert.match(install.stderr, /Injected install failure/);
    assert.match(install.stderr, /rolled back/);
    assert.equal(fs.existsSync(path.join(target, "AGENTS.md")), false);
    assert.equal(fs.existsSync(path.join(target, ".ncbpower-install.json")), false);

    const list = run([installer, "--dsh-home", target, "--list-transactions"]);
    assert.equal(list.status, 0, list.stderr);
    assert.match(list.stdout, /rolled-back\s+install/);
  } finally {
    fs.rmSync(workspace, { recursive: true, force: true });
  }
});

test("recover restores an interrupted transaction from its journal", () => {
  const workspace = tempDir("ncbpower-recover-");
  const target = path.join(workspace, "target");
  try {
    const install = run([installer, "--dsh-home", target, "--component", "core"]);
    assert.equal(install.status, 0, install.stderr);
    const journalPath = path.join(latestTransactionDir(target), "journal.json");
    const journal = readJson(journalPath);
    journal.status = "in-progress";
    writeJson(journalPath, journal);

    const recover = run([installer, "--dsh-home", target, "--recover"]);
    assert.equal(recover.status, 0, recover.stderr);
    assert.match(recover.stdout, /Recovered transaction/);
    assert.equal(fs.existsSync(path.join(target, "AGENTS.md")), false);
    assert.equal(fs.existsSync(path.join(target, ".ncbpower-install.json")), false);

    const list = run([installer, "--dsh-home", target, "--list-transactions"]);
    assert.equal(list.status, 0, list.stderr);
    assert.match(list.stdout, /rolled-back\s+install/);
  } finally {
    fs.rmSync(workspace, { recursive: true, force: true });
  }
});

test("instructions-only install verifies and uninstalls the managed block", () => {
  const workspace = tempDir("ncbpower-instructions-only-");
  const home = path.join(workspace, "home");
  const coreHome = path.join(workspace, "core");
  const instructionFile = path.join(workspace, "agent", "INSTRUCTIONS.md");
  const skillsDir = path.join(workspace, "agent", "skills");
  try {
    fs.mkdirSync(path.dirname(instructionFile), { recursive: true });
    fs.writeFileSync(instructionFile, "# Host rules\n\nKEEP-INSTRUCTION\n", "utf8");
    const install = run([
      installer,
      "--agent", "generic",
      "--home", home,
      "--core-home", coreHome,
      "--instructions-file", instructionFile,
      "--skills-dir", skillsDir,
      "--component", "instructions",
    ]);
    assert.equal(install.status, 0, install.stderr);
    const installed = fs.readFileSync(instructionFile, "utf8");
    assert.match(installed, /KEEP-INSTRUCTION/);
    assert.match(installed, /NCBPOWER-AI-SKILLS:START/);
    assert.deepEqual(readJson(path.join(coreHome, ".ncbpower-install.json")).components, ["instructions"]);

    const verify = run([installer, "--core-home", coreHome, "--verify"]);
    assert.equal(verify.status, 0, verify.stderr);
    assert.match(verify.stdout, /Verification passed/);

    fs.writeFileSync(
      instructionFile,
      installed.replace("Read and follow the NCBPOWER core", "Read TAMPERED-INSTRUCTION"),
      "utf8",
    );
    const drifted = run([installer, "--core-home", coreHome, "--verify"]);
    assert.notEqual(drifted.status, 0);
    assert.match(drifted.stdout, /CHANGED-INSTRUCTION-BLOCK/);

    const uninstall = run([installer, "--core-home", coreHome, "--uninstall"]);
    assert.equal(uninstall.status, 0, uninstall.stderr);
    const content = fs.readFileSync(instructionFile, "utf8");
    assert.match(content, /KEEP-INSTRUCTION/);
    assert.equal(content.includes("NCBPOWER-AI-SKILLS:START"), false);
    assert.equal(fs.existsSync(path.join(coreHome, ".ncbpower-install.json")), false);
  } finally {
    fs.rmSync(workspace, { recursive: true, force: true });
  }
});
