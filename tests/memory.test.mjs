import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { findMemoryConflicts } from "../core/lib/memory/conflicts.mjs";
import { readMemorySources } from "../core/lib/memory/layers.mjs";
import { buildMemoryManifest, memoryManifestPath, verifyMemoryManifest } from "../core/lib/memory/manifest.mjs";
import { migrateMemory } from "../core/lib/memory/migrate.mjs";
import { searchMemory } from "../core/lib/memory/retrieval.mjs";
import { scanMemory } from "../core/lib/memory/scan.mjs";
import { scanMemorySecrets } from "../core/lib/memory/secrets.mjs";

const testDirectory = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(testDirectory, "..");

function makeCore() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "ncbpower-memory-"));
  fs.mkdirSync(path.join(root, "memory"), { recursive: true });
  const files = {
    "AGENTS.md": "# Global constitution\n\nAlways use the memory layers.\n",
    "memory/PREFERENCES.md": "# Preferences\n\nReply in the user's language.\n",
    "memory/CODING_CONSTITUTION.md": "# Coding\n\nKeep the design simple.\n",
    "memory/CODING_CONSTITUTION-LANGUAGES.md": "# Languages\n\nPrefer small functions.\n",
    "memory/EXISTING_PROJECT_CONSTITUTION.md": "# Existing projects\n\nAsk about the work type.\n",
    "memory/SKILL_LIBRARIES.md": "# Skill libraries\n\nRecord sources and licenses.\n",
    "memory/PROJECTS.md": "# Projects\n\nRecord bootstrapped projects.\n",
  };
  for (const [relative, content] of Object.entries(files)) {
    fs.writeFileSync(path.join(root, relative), content, "utf8");
  }
  return {
    root,
    files,
    cleanup() {
      fs.rmSync(root, { recursive: true, force: true });
    },
  };
}

function makeProject() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "ncbpower-memory-project-"));
  fs.mkdirSync(path.join(root, "docs", "adr"), { recursive: true });
  fs.mkdirSync(path.join(root, "docs", "agents"), { recursive: true });
  const files = {
    "AGENTS.md": "# Project instructions\n\nRead the codebase before editing.\n",
    "CLAUDE.md": "# Project notes\n\nUse the local issue tracker.\n",
    "GLOSSARY.md": "# Domain terms\n\nDashboard means the main work surface.\n",
    "PRODUCT.md": "# Product\n\nA local dashboard for social posts.\n",
    "DESIGN.md": "# Design\n\nKeep the light glass surfaces.\n",
    "docs/adr/0001-auth.md": "# Decision\n\nUse the official OAuth browser flow.\n",
    "docs/agents/skills.md": "# Skills\n\nRun the deterministic router before proposing skills.\n",
  };
  for (const [relative, content] of Object.entries(files)) {
    fs.writeFileSync(path.join(root, relative), content, "utf8");
  }
  return {
    root,
    cleanup() {
      fs.rmSync(root, { recursive: true, force: true });
    },
  };
}

test("memory layers keep global and project memory separate", () => {
  const core = makeCore();
  const project = makeProject();
  try {
    const read = readMemorySources({ coreHome: core.root, projectRoot: project.root });
    const byLayer = Object.fromEntries(read.layers.map((layer) => [`${layer.scope}/${layer.id}`, layer]));
    assert.deepEqual(byLayer["global/preferences"].files, ["memory/PREFERENCES.md"]);
    assert.deepEqual(byLayer["global/constitution"].files, ["AGENTS.md"]);
    assert.deepEqual(byLayer["project/project-instructions"].files, ["AGENTS.md", "CLAUDE.md"]);
    assert.equal(byLayer["project/project-domain"].files.includes("GLOSSARY.md"), true);
    assert.equal(byLayer["project/project-domain"].files.includes("docs/adr/0001-auth.md"), true);
    assert.equal(byLayer["project/project-domain"].files.includes("docs/agents/skills.md"), true);
    assert.equal(read.sources.filter((source) => source.scope === "global").length, 7);
    assert.equal(read.sources.filter((source) => source.scope === "project").length, 7);
    assert.equal(read.warnings.length, 0);
  } finally {
    core.cleanup();
    project.cleanup();
  }
});

test("memory manifests version hashes and detect change, missing, and extra files", () => {
  const core = makeCore();
  const project = makeProject();
  try {
    const fixed = new Date("2026-01-02T03:04:05.000Z");
    const globalManifest = buildMemoryManifest({ coreHome: core.root, generatedAt: fixed.toISOString() });
    assert.equal(globalManifest.schemaVersion, 1);
    assert.equal(globalManifest.generatedAt, fixed.toISOString());
    assert.equal(globalManifest.files.length, 7);
    assert.equal(globalManifest.files.every((file) => /^[0-9a-f]{64}$/.test(file.sha256)), true);
    assert.deepEqual(verifyMemoryManifest(globalManifest, { coreHome: core.root }).ok, true);

    fs.appendFileSync(path.join(core.root, "memory", "PREFERENCES.md"), "Changed.\n");
    const changed = verifyMemoryManifest(globalManifest, { coreHome: core.root });
    assert.equal(changed.ok, false);
    assert.equal(changed.changed.length, 1);
    assert.equal(changed.changed[0].path, "memory/PREFERENCES.md");

    fs.rmSync(path.join(core.root, "memory", "PROJECTS.md"));
    const missing = verifyMemoryManifest(globalManifest, { coreHome: core.root });
    assert.equal(missing.missing.some((item) => item.path === "memory/PROJECTS.md"), true);

    const projectManifest = buildMemoryManifest({ coreHome: core.root, projectRoot: project.root });
    fs.rmSync(path.join(project.root, "CLAUDE.md"));
    const smaller = verifyMemoryManifest(projectManifest, { coreHome: core.root, projectRoot: project.root });
    assert.equal(smaller.ok, false);
    assert.equal(smaller.missing.some((item) => item.path === "CLAUDE.md"), true);
    assert.equal(smaller.changed.length, 0);

    const extra = verifyMemoryManifest(globalManifest, { coreHome: core.root, projectRoot: project.root });
    assert.equal(extra.extra.some((item) => item.scope === "project" && item.path === "AGENTS.md"), true);

    const invalid = verifyMemoryManifest({ ...globalManifest, schemaVersion: 0 }, { coreHome: core.root });
    assert.equal(invalid.valid, false);
    assert.equal(invalid.ok, false);
  } finally {
    core.cleanup();
    project.cleanup();
  }
});

test("memory conflicts report opposite-polarity instructions with evidence", () => {
  const positive = { scope: "global", layer: "preferences", relativePath: "memory/PREFERENCES.md", text: "Always ask before using a skill.\n" };
  const negative = { scope: "project", layer: "project-instructions", relativePath: "AGENTS.md", text: "Never ask before using a skill.\n" };
  const samePolarity = { scope: "project", layer: "project-instructions", relativePath: "CLAUDE.md", text: "Always ask before using a skill.\n" };
  const result = findMemoryConflicts([positive, negative]);
  assert.equal(result.summary.conflicts, 1);
  assert.equal(result.conflicts[0].left.path, "memory/PREFERENCES.md");
  assert.equal(result.conflicts[0].right.path, "AGENTS.md");
  assert.equal(result.conflicts[0].left.line, 1);
  assert.equal(result.conflicts[0].right.line, 1);
  assert.equal(result.conflicts[0].similarity, 1);
  assert.deepEqual(result.conflicts[0].sharedTokens, ["ask", "skill", "using"]);
  assert.equal(findMemoryConflicts([positive, samePolarity]).summary.conflicts, 0);
});

test("secret scanning reports redacted locations without exposing the secret", () => {
  const source = {
    scope: "global",
    layer: "preferences",
    relativePath: "memory/PREFERENCES.md",
    text: "Authorization: Bearer abcdefghijklmnop\nUse sk-1234567890abcdef for the demo.\n",
  };
  const result = scanMemorySecrets([source]);
  assert.equal(result.summary.findings >= 2, true);
  assert.equal(result.findings.every((finding) => finding.line === 1 || finding.line === 2), true);
  assert.equal(result.findings.some((finding) => finding.kind === "bearer-token"), true);
  assert.equal(result.findings.some((finding) => finding.kind === "provider-key"), true);
  const serialized = JSON.stringify(result);
  assert.equal(serialized.includes("abcdefghijklmnop"), false);
  assert.equal(serialized.includes("sk-1234567890abcdef"), false);
  assert.match(result.findings[0].preview, /\[REDACTED/);
});

test("memory scanning combines conflicts, secrets, and duplicate evidence", () => {
  const core = makeCore();
  try {
    fs.writeFileSync(path.join(core.root, "AGENTS.md"), "Always ask before using a skill.\n", "utf8");
    fs.writeFileSync(
      path.join(core.root, "memory", "PREFERENCES.md"),
      "Never ask before using a skill.\nAuthorization: Bearer abcdefghijklmnop\n",
      "utf8",
    );
    const result = scanMemory({ coreHome: core.root });
    assert.equal(result.ok, false);
    assert.equal(result.conflicts.summary.conflicts, 1);
    assert.equal(result.secrets.summary.findings >= 1, true);
    assert.equal(result.duplicates.summary.groups, 0);
    assert.equal(result.manifest, null);
  } finally {
    core.cleanup();
  }
});

test("lexical memory retrieval returns scored chunks with line evidence", () => {
  const sources = [
    {
      id: "preferences",
      scope: "global",
      layer: "preferences",
      relativePath: "memory/PREFERENCES.md",
      text: "# Preferences\n\nReply in the user's language.\n\n## Skills\n\nAlways ask before using a skill and explain why it fits.\n",
    },
    {
      id: "domain",
      scope: "project",
      layer: "project-domain",
      relativePath: "GLOSSARY.md",
      text: "# Domain terms\n\n## Authentication\n\nAuthentication tokens and login flows must be reviewed.\n\n## Billing\n\nInvoices are monthly.\n",
    },
  ];
  const result = searchMemory({ sources, query: "authentication token login", limit: 2 });
  assert.equal(result.totalChunks >= 3, true);
  assert.equal(result.results[0].path, "GLOSSARY.md");
  assert.equal(result.results[0].heading, "Authentication");
  assert.equal(result.results[0].startLine, 3);
  assert.equal(result.results[0].score > 0, true);
  assert.equal(result.results.some((item) => item.path === "memory/PREFERENCES.md"), false);
});

test("memory retrieval matches Arabic, French, English, and mixed-language queries", () => {
  const sources = [
    {
      id: "arabic",
      scope: "project",
      layer: "project-domain",
      relativePath: "docs/ar.md",
      text: "# الأمان\n\nيجب مراجعة الأمان قبل كل إصدار.\n",
    },
    {
      id: "french",
      scope: "project",
      layer: "project-domain",
      relativePath: "docs/fr.md",
      text: "# Sécurité\n\nLa revue de sécurité avant chaque version est obligatoire.\n",
    },
    {
      id: "english",
      scope: "project",
      layer: "project-domain",
      relativePath: "docs/en.md",
      text: "# Security\n\nRun a security review before each release.\n",
    },
    {
      id: "billing",
      scope: "project",
      layer: "project-domain",
      relativePath: "docs/billing.md",
      text: "# Facturation\n\nLes factures sont mensuelles.\n",
    },
  ];
  const queries = [
    "مراجعة أمنية",
    "revue de sécurité",
    "security review",
    "sécurité review",
  ];
  for (const query of queries) {
    const result = searchMemory({ sources, query, limit: 3 });
    const paths = result.results.map((item) => item.path);
    assert.equal(paths.includes("docs/billing.md"), false, query);
    assert.equal(paths.includes("docs/ar.md"), true, `${query}: Arabic source`);
    assert.equal(paths.includes("docs/fr.md"), true, `${query}: French source`);
    assert.equal(paths.includes("docs/en.md"), true, `${query}: English source`);
  }
});

test("memory migration is dry-run by default, backs up, applies tokens, and writes a manifest", () => {
  const core = makeCore();
  try {
    fs.writeFileSync(path.join(core.root, "AGENTS.md"), "Core scripts: {{CORE_HOME}}/scripts\n", "utf8");
    fs.writeFileSync(path.join(core.root, "memory", "PREFERENCES.md"), "Legacy location: {{DSH_HOME}}/memory\n", "utf8");
    const dry = migrateMemory({ coreHome: core.root, now: new Date("2026-02-03T04:05:06.000Z") });
    assert.equal(dry.applied, false);
    assert.equal(dry.dryRun, true);
    assert.equal(dry.changes.length, 2);
    assert.equal(fs.readFileSync(path.join(core.root, "AGENTS.md"), "utf8").includes("{{CORE_HOME}}"), true);
    assert.equal(fs.existsSync(memoryManifestPath(core.root)), false);

    const applied = migrateMemory({
      coreHome: core.root,
      apply: true,
      now: new Date("2026-02-03T04:05:06.000Z"),
      backupRoot: path.join(core.root, "backup"),
    });
    assert.equal(applied.applied, true);
    assert.equal(applied.reason, "applied");
    assert.equal(applied.changes.length, 2);
    assert.equal(applied.backups.length, 2);
    const body = fs.readFileSync(path.join(core.root, "AGENTS.md"), "utf8");
    assert.equal(body.includes("{{CORE_HOME}}"), false);
    assert.equal(body.includes(core.root), true);
    assert.equal(body.includes("/scripts"), true);
    assert.equal(fs.readFileSync(path.join(core.root, "backup", "AGENTS.md"), "utf8").includes("{{CORE_HOME}}"), true);
    assert.equal(fs.existsSync(memoryManifestPath(core.root)), true);
    const manifest = JSON.parse(fs.readFileSync(memoryManifestPath(core.root), "utf8"));
    assert.equal(manifest.schemaVersion, 1);
    assert.equal(verifyMemoryManifest(manifest, { coreHome: core.root }).ok, true);

    const again = migrateMemory({ coreHome: core.root, apply: true });
    assert.equal(again.applied, false);
    assert.equal(again.reason, "nothing-to-do");
  } finally {
    core.cleanup();
  }
});

test("memory migration refuses to apply when it detects secrets", () => {
  const core = makeCore();
  try {
    const secretText = "Legacy path: {{CORE_HOME}}/scripts\nAuthorization: Bearer abcdefghijklmnop\n";
    fs.writeFileSync(path.join(core.root, "memory", "PREFERENCES.md"), secretText, "utf8");
    const blocked = migrateMemory({ coreHome: core.root, apply: true });
    assert.equal(blocked.applied, false);
    assert.equal(blocked.blocked, "secrets-detected");
    assert.equal(fs.readFileSync(path.join(core.root, "memory", "PREFERENCES.md"), "utf8"), secretText);
    assert.equal(fs.existsSync(memoryManifestPath(core.root)), false);
    assert.equal(blocked.backups.length, 0);
  } finally {
    core.cleanup();
  }
});

test("the memory CLI lists layers and searches lexical memory", () => {
  const core = makeCore();
  try {
    const cli = path.join(repoRoot, "core", "scripts", "ncbpower.mjs");
    const layers = spawnSync(process.execPath, [
      cli,
      "memory",
      "layers",
      "--core-home",
      core.root,
      "--json",
    ], { cwd: repoRoot, encoding: "utf8" });
    assert.equal(layers.status, 0, layers.stderr);
    const encodedLayers = JSON.parse(layers.stdout);
    assert.equal(encodedLayers.layers.length, 6);
    assert.equal(encodedLayers.layers[0].id, "preferences");

    const search = spawnSync(process.execPath, [
      cli,
      "memory",
      "search",
      "--core-home",
      core.root,
      "--query",
      "project log bootstrapped projects",
      "--json",
    ], { cwd: repoRoot, encoding: "utf8" });
    assert.equal(search.status, 0, search.stderr);
    const result = JSON.parse(search.stdout);
    assert.equal(result.results[0].path, "memory/PROJECTS.md");
  } finally {
    core.cleanup();
  }
});
