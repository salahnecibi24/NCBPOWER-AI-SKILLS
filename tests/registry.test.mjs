import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  computeRegistryHash,
  loadRegistry,
  registrySummary,
  validateRegistry,
  verifyRegistryHash,
} from "../core/lib/registry/registry.mjs";
import {
  listUnregisteredSkillDirectories,
  verifyRegistryIntegrity,
} from "../core/lib/registry/integrity.mjs";
import { buildRegistry } from "../scripts/build-registry.mjs";

const testDirectory = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(testDirectory, "..");
const coreHome = path.join(repoRoot, "core");
const expectedSourceCounts = {
  "matt-pocock": 27,
  "emil-kowalski": 16,
  taste: 2,
  impeccable: 1,
  "cloudflare-security-audit": 1,
  "rust-openspec": 33,
  ncbpower: 7,
};

function sha256File(filePath) {
  return createHash("sha256").update(fs.readFileSync(filePath)).digest("hex");
}

test("the checked-in skill registry is valid, current, and complete", () => {
  const loaded = loadRegistry({ coreHome });
  const { registry } = loaded;
  assert.equal(registry.schemaVersion, 1);
  assert.equal(registry.counts.total, 87);
  assert.equal(registry.counts.active, 81);
  assert.equal(registry.counts.retired, 6);
  assert.equal(registry.counts.modelInvocable, 81);
  assert.equal(registry.counts.userOnly, 6);
  assert.equal(registry.counts.sources, 7);
  assert.equal(registry.counts.routingEligible, 79);
  assert.equal(registry.counts.risk.low, 78);
  assert.equal(registry.counts.risk.medium, 6);
  assert.equal(registry.counts.risk.high, 3);
  assert.equal(registry.counts.risk.critical, 0);
  assert.equal(registry.skills.length, 87);
  assert.equal(new Set(registry.skills.map((skill) => skill.id)).size, 87);
  assert.equal(validateRegistry(registry).length, 0);
  assert.equal(verifyRegistryHash(registry), true);
  assert.equal(computeRegistryHash(registry), loaded.hash);

  for (const [sourceId, count] of Object.entries(expectedSourceCounts)) {
    assert.equal(registry.sources[sourceId].skillCount, count, sourceId);
    assert.equal(registry.sources[sourceId].skills.length, count, sourceId);
  }
  for (const source of Object.values(registry.sources)) {
    assert.equal(source.skillCount, source.skills.length);
    assert.ok(fs.existsSync(path.join(repoRoot, source.licenseFile)), source.licenseFile);
    assert.match(source.installedLicenseFile, /^memory\/licenses\//);
  }

  const built = buildRegistry({ root: repoRoot });
  assert.equal(JSON.stringify(built.registry), JSON.stringify(registry), "core/skills-registry.json is stale");
  assert.equal(built.hash, loaded.hash);
  const summary = registrySummary(registry);
  assert.equal(summary.total, 87);
  assert.equal(summary.active, 81);
  assert.equal(summary.retired, 6);
  assert.equal(summary.sources, 7);
});

test("every registry entry has source, risk, context, and integrity metadata", () => {
  const { registry } = loadRegistry({ coreHome });
  for (const skill of registry.skills) {
    assert.ok(registry.sources[skill.sourceId], skill.id);
    assert.ok(skill.description.length > 0 && skill.description.length <= 1024, skill.id);
    assert.ok(skill.domains.length > 0, skill.id);
    assert.ok(skill.taskTypes.length > 0, skill.id);
    assert.ok(["low", "medium", "high", "critical"].includes(skill.risk.classification), skill.id);
    assert.match(skill.integrity.skillMdSha256, /^[0-9a-f]{64}$/);
    assert.match(skill.integrity.treeSha256, /^[0-9a-f]{64}$/);
    assert.equal(skill.contextCost.estimatedTokens, Math.ceil(skill.contextCost.skillMdBytes / 4));
    assert.equal(skill.requires.scripts, skill.scripts.length > 0);
    assert.equal(skill.status === "retired", skill.activation === "user", skill.id);
    if (skill.status === "retired") {
      assert.equal(skill.routingEligible, false);
      assert.ok(skill.replacement, skill.id);
      assert.ok(registry.skills.some((other) => other.id === skill.replacement));
    }
    if (skill.requires.scripts) {
      assert.notEqual(skill.risk.classification, "low", skill.id);
    }
    for (const reference of skill.references) {
      assert.ok(fs.existsSync(path.join(repoRoot, skill.path, reference.path)), `${skill.id}: ${reference.path}`);
    }
  }
  const tdd = registry.skills.find((skill) => skill.id === "tdd");
  assert.equal(tdd.integrity.skillMdSha256, sha256File(path.join(repoRoot, "skills", "tdd", "SKILL.md")));
  assert.equal(tdd.status, "active");
  assert.equal(tdd.activation, "model");
  assert.equal(tdd.routingEligible, true);
});

test("the registry records provenance, retired aliases, and high-risk script skills", () => {
  const { registry } = loadRegistry({ coreHome });
  assert.equal(registry.sources["matt-pocock"].commit, "558baad362af1352fb24c7998d758ba15ed8d581");
  assert.equal(registry.sources["emil-kowalski"].commit, "3ee2f065beba5b627beba0217d79d17b9c2a8423");
  assert.equal(registry.sources["taste"].ref, "2.6.0");
  assert.equal(registry.sources["impeccable"].ref, "4.13.22");
  assert.equal(registry.sources["cloudflare-security-audit"].provenance, "bundled-snapshot");
  assert.equal(registry.sources["cloudflare-security-audit"].commit, null);
  assert.equal(registry.sources["rust-openspec"].commit, "b8a6af74af28ee86b8cbbbc3075cde0b31a5155e");

  const aliases = registry.skills.filter((skill) => skill.status === "retired");
  assert.deepEqual(aliases.map((skill) => skill.id).sort(), [
    "animate",
    "animation-performance",
    "find-animation-opportunities",
    "interrupt-ui",
    "remove-animations",
    "review-animations",
  ]);
  for (const alias of aliases) {
    assert.equal(alias.activation, "user");
    assert.equal(alias.routingEligible, false);
    assert.ok(registry.aliases[alias.id]);
    assert.equal(registry.aliases[alias.id].replacement, alias.replacement);
  }
  const highRisk = registry.skills
    .filter((skill) => skill.risk.classification === "high")
    .map((skill) => skill.id)
    .sort();
  assert.deepEqual(highRisk, ["rust-java-migration", "rust-java-migration-testing", "security-audit"]);
  assert.equal(registry.skills.find((skill) => skill.id === "design-taste-frontend").risk.classification, "medium");
  assert.equal(registry.skills.find((skill) => skill.id === "tdd").risk.classification, "low");
});

test("registry integrity verification matches every bundled skill tree", () => {
  const { registry } = loadRegistry({ coreHome });
  const result = verifyRegistryIntegrity(registry, { skillsDir: path.join(repoRoot, "skills") });
  assert.equal(result.total, 87);
  assert.equal(result.verified, 87);
  assert.equal(result.ok, true);
  assert.deepEqual(result.failures, []);
  assert.deepEqual(listUnregisteredSkillDirectories(registry, path.join(repoRoot, "skills")), []);
});

test("registry integrity verification detects changed, added, and missing skill files", () => {
  const { registry } = loadRegistry({ coreHome });
  const tdd = registry.skills.find((skill) => skill.id === "tdd");
  const miniRegistry = { ...registry, skills: [tdd] };
  const workspace = fs.mkdtempSync(path.join(os.tmpdir(), "ncbpower-integrity-"));
  try {
    const copySkill = (name) => {
      const skillsDir = path.join(workspace, name);
      fs.cpSync(path.join(repoRoot, "skills", "tdd"), path.join(skillsDir, "tdd"), { recursive: true });
      return skillsDir;
    };

    const intact = copySkill("intact");
    assert.equal(verifyRegistryIntegrity(miniRegistry, { skillsDir: intact }).ok, true);

    const changed = copySkill("changed");
    fs.appendFileSync(path.join(changed, "tdd", "SKILL.md"), "\nTAMPERED\n", "utf8");
    const changedResult = verifyRegistryIntegrity(miniRegistry, { skillsDir: changed });
    assert.equal(changedResult.ok, false);
    assert.deepEqual(
      changedResult.failures[0].issues.map((issue) => issue.kind).sort(),
      ["skill-md-changed", "tree-changed"],
    );

    const added = copySkill("added");
    fs.writeFileSync(path.join(added, "tdd", "unexpected.txt"), "unexpected", "utf8");
    const addedResult = verifyRegistryIntegrity(miniRegistry, { skillsDir: added });
    assert.equal(addedResult.ok, false);
    assert.deepEqual(
      addedResult.failures[0].issues.map((issue) => issue.kind).sort(),
      ["file-count-changed", "tree-changed"],
    );

    const removed = copySkill("removed");
    fs.rmSync(path.join(removed, "tdd", "mocking.md"));
    const removedResult = verifyRegistryIntegrity(miniRegistry, { skillsDir: removed });
    assert.equal(removedResult.ok, false);
    assert.deepEqual(
      removedResult.failures[0].issues.map((issue) => issue.kind).sort(),
      ["file-count-changed", "tree-changed"],
    );

    const missing = path.join(workspace, "missing");
    fs.mkdirSync(missing, { recursive: true });
    const missingResult = verifyRegistryIntegrity(miniRegistry, { skillsDir: missing });
    assert.equal(missingResult.ok, false);
    assert.equal(missingResult.failures[0].issues.some((issue) => issue.kind === "missing-skill"), true);

    fs.mkdirSync(path.join(missing, "third-party-extra"), { recursive: true });
    assert.deepEqual(listUnregisteredSkillDirectories(miniRegistry, missing), ["third-party-extra"]);
  } finally {
    fs.rmSync(workspace, { recursive: true, force: true });
  }
});

test("the registry verify CLI reports the integrity result", () => {
  const command = path.join(repoRoot, "core", "scripts", "ncbpower.mjs");
  const result = spawnSync(process.execPath, [
    command,
    "registry",
    "verify",
    "--skills-dir",
    path.join(repoRoot, "skills"),
    "--json",
  ], { encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
  const payload = JSON.parse(result.stdout);
  assert.equal(payload.ok, true);
  assert.equal(payload.total, 87);
  assert.equal(payload.verified, 87);
  assert.match(payload.registryHash, /^[0-9a-f]{64}$/);
});

test("registry validation rejects structural corruption and a missing hash", () => {
  const { registry } = loadRegistry({ coreHome });
  const duplicate = structuredClone(registry);
  duplicate.skills.push(structuredClone(duplicate.skills[0]));
  assert.ok(validateRegistry(duplicate).some((error) => error.includes("duplicate skill id")));

  const badRisk = structuredClone(registry);
  badRisk.skills[0].risk.classification = "unknown";
  assert.ok(validateRegistry(badRisk).some((error) => error.includes("risk.classification")));

  const badSource = structuredClone(registry);
  badSource.skills[0].sourceId = "missing-source";
  assert.ok(validateRegistry(badSource).some((error) => error.includes("sourceId")));

  const badHash = structuredClone(registry);
  badHash.registryHash = "0".repeat(64);
  assert.ok(validateRegistry(badHash).some((error) => error.includes("registryHash")));

  const withoutHash = structuredClone(registry);
  delete withoutHash.registryHash;
  assert.equal(validateRegistry(withoutHash).length, 0);
  assert.equal(computeRegistryHash(withoutHash), registry.registryHash);
});

test("loading a tampered registry file fails closed", () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "ncbpower-registry-"));
  try {
    const { registry } = loadRegistry({ coreHome });
    const tampered = structuredClone(registry);
    tampered.skills[0].description = "tampered";
    const file = path.join(directory, "skills-registry.json");
    fs.writeFileSync(file, JSON.stringify(tampered, null, 2));
    assert.throws(
      () => loadRegistry({ registryPath: file }),
      /registryHash does not match/,
    );
    const missing = loadRegistry({ registryPath: file, verifyHash: false });
    assert.equal(missing.registry.skills[0].description, "tampered");
    assert.equal(verifyRegistryHash(missing.registry), false);
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});
