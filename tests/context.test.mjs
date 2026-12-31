import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { estimateTokensFromBytes, ContextBudgetError } from "../core/lib/context/budget.mjs";
import { findDuplicateBlocks } from "../core/lib/context/dedupe.mjs";
import { loadSkillContext } from "../core/lib/context/loader.mjs";
import { sha256 } from "../core/lib/governance/util.mjs";

const testDirectory = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(testDirectory, "..");

function makeFixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "ncbpower-context-"));
  const skillDirectory = path.join(root, "skills", "demo");
  const referencesDirectory = path.join(skillDirectory, "references");
  fs.mkdirSync(referencesDirectory, { recursive: true });
  const body = "# Demo\n\nA short skill body used by the context tests.\n";
  const alpha = "# Authentication\n\nHandle authentication tokens and login flows carefully.\n";
  const beta = "# Database\n\nRun database migrations and transactions carefully.\n";
  fs.writeFileSync(path.join(skillDirectory, "SKILL.md"), body, "utf8");
  fs.writeFileSync(path.join(referencesDirectory, "auth.md"), alpha, "utf8");
  fs.writeFileSync(path.join(referencesDirectory, "database.md"), beta, "utf8");
  const registry = {
    schemaVersion: 1,
    registryHash: "0".repeat(64),
    skills: [{
      id: "demo",
      name: "demo",
      description: "Demo context skill.",
      status: "active",
      activation: "model",
      path: "skills/demo",
      sourceId: "test",
      domains: ["engineering"],
      taskTypes: ["implement"],
      stack: [],
      keywords: [],
      risk: { classification: "low", reasons: [] },
      routingEligible: true,
      requires: { network: false, scripts: false, tools: [] },
      contextCost: { skillMdBytes: Buffer.byteLength(body), estimatedTokens: estimateTokensFromBytes(Buffer.byteLength(body)) },
      integrity: {
        skillMdSha256: sha256(Buffer.from(body, "utf8")),
        treeSha256: "0".repeat(64),
        fileCount: 3,
      },
      references: [
        { path: "references/auth.md", bytes: Buffer.byteLength(alpha) },
        { path: "references/database.md", bytes: Buffer.byteLength(beta) },
      ],
      scripts: [],
      conflicts: [],
      replacement: null,
      mode: null,
      overlayGroup: null,
      overlapGroup: null,
    }],
  };
  return {
    root,
    registry,
    body,
    alpha,
    beta,
    cleanup() {
      fs.rmSync(root, { recursive: true, force: true });
    },
  };
}

function load(fixture, level, options = {}) {
  return loadSkillContext({
    coreHome: fixture.root,
    registry: fixture.registry,
    skillId: "demo",
    level,
    ...options,
  });
}

test("level 0 returns metadata and never reads a skill body or reference", () => {
  const fixture = makeFixture();
  try {
    const io = {
      readFile() {
        throw new Error("level 0 must not read files");
      },
      readFilePrefix() {
        throw new Error("level 0 must not read files");
      },
    };
    const result = load(fixture, 0, { io });
    assert.equal(result.level, 0);
    assert.equal(result.body, null);
    assert.deepEqual(result.references, []);
    assert.equal(result.metadata.id, "demo");
    assert.equal(result.metadata.availableReferences, 2);
    assert.deepEqual(result.blocks.map((block) => block.kind), ["metadata"]);
    assert.deepEqual(result.read.files, []);
    assert.equal(result.budget.metadataTokens > 0, true);
    assert.equal(result.cache.stablePrefixBlocks, 1);
  } finally {
    fixture.cleanup();
  }
});

test("levels 1 through 3 load progressively and report their budget", () => {
  const fixture = makeFixture();
  try {
    const one = load(fixture, 1);
    assert.equal(one.body.content, fixture.body);
    assert.deepEqual(one.references, []);
    assert.equal(one.blocks[0].kind, "metadata");
    assert.equal(one.blocks[1].kind, "body");
    assert.equal(one.integrity.body.ok, true);
    assert.equal(one.budget.bodyTokens, estimateTokensFromBytes(Buffer.byteLength(fixture.body)));

    const two = load(fixture, 2, { task: "fix authentication token login flow" });
    assert.deepEqual(two.references.map((reference) => reference.path), ["references/auth.md"]);
    assert.deepEqual(two.omittedReferences.map((reference) => `${reference.path}:${reference.reason}`), [
      "references/database.md:not-relevant",
    ]);
    assert.equal(two.references[0].relevance > 0, true);
    assert.equal(two.blocks.length, 3);

    const three = load(fixture, 3, { task: "fix authentication token login flow" });
    assert.deepEqual(three.references.map((reference) => reference.path).sort(), [
      "references/auth.md",
      "references/database.md",
    ]);
    assert.deepEqual(three.omittedReferences, []);
    assert.equal(three.blocks.length, 4);
    assert.equal(three.budget.usedTokens > two.budget.usedTokens, true);
  } finally {
    fixture.cleanup();
  }
});

test("budgets refuse an oversized body and omit references that do not fit", () => {
  const fixture = makeFixture();
  try {
    const one = load(fixture, 1);
    assert.throws(
      () => load(fixture, 1, { budgetTokens: one.budget.metadataTokens + 1 }),
      (error) => error instanceof ContextBudgetError && /budget has/.test(error.message),
    );

    const alphaTokens = estimateTokensFromBytes(Buffer.byteLength(fixture.alpha));
    const limited = load(fixture, 3, {
      task: "fix authentication token login flow",
      budgetTokens: one.budget.usedTokens + alphaTokens,
    });
    assert.deepEqual(limited.references.map((reference) => reference.path), ["references/auth.md"]);
    assert.deepEqual(limited.omittedReferences.map((reference) => `${reference.path}:${reference.reason}`), [
      "references/database.md:budget",
    ]);
    assert.equal(limited.budget.remainingTokens, 0);
  } finally {
    fixture.cleanup();
  }
});

test("context ordering keeps the metadata and body prefix stable across task-specific references", () => {
  const fixture = makeFixture();
  try {
    const first = load(fixture, 2, { task: "authentication token login" });
    const second = load(fixture, 2, { task: "database migrations and transactions" });
    assert.equal(first.cache.prefixHash, second.cache.prefixHash);
    assert.equal(first.blocks[0].kind, "metadata");
    assert.equal(first.blocks[1].kind, "body");
    assert.equal(first.blocks[2].kind, "reference");
    assert.deepEqual(first.blocks.map((block) => block.kind), ["metadata", "body", "reference"]);
    assert.deepEqual(first.cache.order, ["metadata", "body", "references"]);
    assert.notEqual(first.cache.contextHash, second.cache.contextHash);
  } finally {
    fixture.cleanup();
  }
});

test("context ranking matches multilingual task terms to the right reference", () => {
  const fixture = makeFixture();
  try {
    const security = "# Sécurité\n\nLa revue de sécurité et l'audit des menaces sont obligatoires.\n";
    const securityPath = path.join(fixture.root, "skills", "demo", "references", "securite.md");
    fs.writeFileSync(securityPath, security, "utf8");
    fixture.registry.skills[0].references.push({
      path: "references/securite.md",
      bytes: Buffer.byteLength(security),
    });

    const arabic = load(fixture, 2, { task: "مراجعة أمنية" });
    assert.deepEqual(arabic.references.map((reference) => reference.path), ["references/securite.md"]);
    assert.deepEqual(
      arabic.omittedReferences.map((reference) => `${reference.path}:${reference.reason}`).sort(),
      ["references/auth.md:not-relevant", "references/database.md:not-relevant"],
    );

    const french = load(fixture, 2, { task: "revue de sécurité" });
    assert.deepEqual(french.references.map((reference) => reference.path), ["references/securite.md"]);

    const mixed = load(fixture, 2, { task: "راجع security de l'API" });
    assert.deepEqual(mixed.references.map((reference) => reference.path), ["references/securite.md"]);
  } finally {
    fixture.cleanup();
  }
});

test("duplicate instruction blocks report source paths and line ranges", () => {
  const block = [
    "Always check the input before using it.",
    "Never trust an unchecked value.",
    "Record the validation result.",
    "Stop on a failed check.",
  ].join("\n");
  const result = findDuplicateBlocks([
    { path: "first.md", text: `Intro\n\n${block}\n\nEnd\n` },
    { path: "second.md", text: `Other\n${block}\n` },
  ], { blockLines: 4, minChars: 40 });
  assert.equal(result.summary.groups, 1);
  assert.equal(result.groups[0].occurrenceCount, 2);
  assert.deepEqual(result.groups[0].occurrences.map((occurrence) => [occurrence.source, occurrence.startLine, occurrence.endLine]), [
    ["first.md", 3, 6],
    ["second.md", 2, 5],
  ]);
  assert.match(result.groups[0].preview, /Always check/);
});

test("the context CLI loads a real skill and enforces its budget", () => {
  const cli = path.join(repoRoot, "core", "scripts", "ncbpower.mjs");
  const result = spawnSync(process.execPath, [
    cli,
    "context",
    "load",
    "--skill",
    "tdd",
    "--level",
    "1",
    "--core-home",
    path.join(repoRoot, "core"),
    "--skills-dir",
    path.join(repoRoot, "skills"),
    "--json",
  ], { cwd: repoRoot, encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
  const loaded = JSON.parse(result.stdout);
  assert.equal(loaded.skillId, "tdd");
  assert.equal(loaded.level, 1);
  assert.equal(loaded.body.content.length > 0, true);
  assert.deepEqual(loaded.references, []);
});
