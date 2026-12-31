import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { formatRouteText, getHostAdapter } from "../core/lib/registry/adapters.mjs";
import { loadRegistry } from "../core/lib/registry/registry.mjs";
import { createRouter } from "../core/lib/registry/router.mjs";

const testDirectory = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(testDirectory, "..");
const coreHome = path.join(repoRoot, "core");

function router() {
  const { registry } = loadRegistry({ coreHome });
  return createRouter({ registry });
}

const routingCases = [
  ["Review this pull request for bugs", "code-review"],
  ["Fix a bug in my Rust async code that deadlocks", "rust-concurrency"],
  ["Design a distinctive landing page for a coffee brand", "design-taste-frontend"],
  ["Audit the accessibility of our existing dashboard", "impeccable"],
  ["Migrate this Java Maven project to Rust with full test parity", "rust-java-migration"],
  ["Which Rust crate should I use for HTTP retries?", "rust-crate-discovery"],
  ["My animation stutters on mobile", "improve-animations"],
  ["Animate a toast notification", "emil-design-eng"],
  ["Fix the layout shift when images load", "fix-layout-shift"],
  ["Write website copy for a pricing page", "taste-copywriting"],
  ["Write a skill for our agents", "writing-for-agents"],
  ["Install the Skill Scout DSH plugin", "skill-scout"],
  ["Plan a huge project across many sessions", "wayfinder"],
  ["Teach me Rust ownership", "teach"],
  ["Write Swift concurrency code for an actor", "write-swift"],
  ["Compare React toast libraries", "pick-ui-library"],
  ["Build a drag-and-drop sortable list with swipe gestures", "gestures"],
  ["Create a TDD plan for this feature", "tdd"],
  ["Do a security audit of this API", "security-audit"],
  ["What is the term for the bouncy popover animation?", "animation-vocabulary"],
  ["Rust API design with tests", "rust-api-design"],
  ["Review this Rust code for unsafe", "rust-code-review"],
  ["Install an OpenSpec change proposal workflow", "openspec-propose"],
  ["Write a pull request body", "pr"],
  ["Set up a triage workflow for issues", "triage"],
];

test("the deterministic router returns the expected primary skill across domains", () => {
  const instance = router();
  for (const [task, expected] of routingCases) {
    const result = instance.route(task);
    assert.equal(result.verdict, "recommend", task);
    assert.equal(result.primary?.id, expected, `${task} -> ${result.primary?.id}`);
    assert.equal(result.metadataOnly, true);
    assert.equal(result.skillBodiesLoaded, 0);
    assert.equal(result.routing.consideredSkills, 79);
    assert.equal(result.routing.excludedRetired, 6);
    assert.equal(result.routing.excludedIneligible, 2);
    assert.ok(result.primary.score >= 5, `${task}: ${result.primary.score}`);
    assert.ok(!JSON.stringify(result).includes("<skill_content"), task);
    assert.equal("content" in result.primary, false, task);
  }
});

test("the router adds only distinct supporting skills", () => {
  const instance = router();
  const migration = instance.route("Migrate this Java Maven project to Rust with full test parity");
  assert.deepEqual(migration.supporting.map((skill) => skill.id), ["rust-java-migration-testing"]);

  const rustApi = instance.route("Rust API design with tests");
  assert.deepEqual(rustApi.supporting.map((skill) => skill.id), ["rust-testing"]);

  const unsafe = instance.route("Review this Rust code for unsafe");
  assert.deepEqual(unsafe.supporting.map((skill) => skill.id), ["rust-unsafe-ffi"]);

  const design = instance.route("Design a distinctive landing page for a coffee brand");
  assert.deepEqual(design.supporting, []);

  const animation = instance.route("My animation stutters on mobile");
  assert.deepEqual(animation.supporting, []);
});

test("confidence, uncertainty, and no-match behavior are explicit", () => {
  const instance = router();
  const security = instance.route("Do a security audit of this API");
  assert.equal(security.confidence.level, "high");
  assert.equal(security.uncertainty.level, "low");

  const accessibility = instance.route("Audit the accessibility of our existing dashboard");
  assert.equal(accessibility.confidence.level, "medium");
  assert.equal(accessibility.uncertainty.level, "medium");
  assert.ok(accessibility.uncertainty.reasons.some((reason) => reason.includes("score margin")));

  const libraries = instance.route("Compare React toast libraries");
  assert.equal(libraries.confidence.level, "low");
  assert.equal(libraries.uncertainty.level, "high");

  for (const task of ["help", "fix typo"]) {
    const result = instance.route(task);
    assert.equal(result.verdict, "no-match", task);
    assert.equal(result.primary, null, task);
    assert.equal(result.delegation.subagent, "skip", task);
    assert.ok(result.uncertainty.reasons.some((reason) => reason.includes("no eligible skill")), task);
  }
});

test("retired aliases resolve only when the task explicitly asks for the alias", () => {
  const instance = router();
  const alias = instance.route("Use the old /animate skill");
  assert.equal(alias.alias.id, "animate");
  assert.equal(alias.alias.replacement, "emil-design-eng");
  assert.equal(alias.primary?.id, "emil-design-eng");

  const plain = instance.route("Animate a button");
  assert.equal(plain.alias, null);
  assert.equal(plain.primary?.id, "emil-design-eng");

  const performanceAlias = instance.route("Use the animation-performance skill");
  assert.equal(performanceAlias.alias.id, "animation-performance");
  assert.equal(performanceAlias.primary?.id, "improve-animations");
  assert.equal(performanceAlias.alias.mode, "performance");
});

test("delegation skips the subagent for simple work and allows it for complex uncertainty", () => {
  const instance = router();
  const simple = instance.route("Review this pull request for bugs");
  assert.equal(simple.task.complexity, "simple");
  assert.equal(simple.delegation.subagent, "skip");

  const complex = instance.route("help", { hints: { complexity: "complex" } });
  assert.equal(complex.task.complexity, "complex");
  assert.equal(complex.verdict, "no-match");
  assert.equal(complex.delegation.subagent, "optional");
});

test("the router cache is context-valid and does not retain raw task text", () => {
  const { registry } = loadRegistry({ coreHome });
  const cache = new Map();
  const first = createRouter({ registry, cache });
  const task = "Review this pull request for confidential marker ZXQ-123";
  const one = first.route(task);
  assert.equal(one.cache.hit, false);
  assert.ok(!JSON.stringify(one).includes("ZXQ-123"));
  const two = first.route(task);
  assert.equal(two.cache.hit, true);
  assert.equal(two.cache.key, one.cache.key);
  assert.equal(two.primary.id, one.primary.id);

  const changedRegistry = structuredClone(registry);
  changedRegistry.registryHash = "f".repeat(64);
  const second = createRouter({ registry: changedRegistry, cache });
  const changed = second.route(task);
  assert.equal(changed.cache.hit, false);
  assert.notEqual(changed.cache.key, one.cache.key);

  first.clearCache();
  const cleared = first.route(task);
  assert.equal(cleared.cache.hit, false);
});

test("task hints let a caller resolve an otherwise generic review", () => {
  const instance = router();
  const generic = instance.route("Review this");
  assert.notEqual(generic.primary?.id, "rust-code-review");
  const hinted = instance.route("Review this", {
    hints: { taskTypes: ["review"], stack: ["rust"] },
  });
  assert.equal(hinted.primary?.id, "rust-code-review");
  assert.ok(hinted.task.stack.includes("rust"));
});

test("host adapters are explicit about implemented and unimplemented hooks", () => {
  const result = router().route("Review this Rust code for unsafe");
  assert.equal(getHostAdapter("dsh").hookImplemented, true);
  assert.equal(getHostAdapter("dsh").deterministicTool, "skill_route");
  assert.equal(getHostAdapter("claude-code").hookImplemented, false);
  assert.equal(getHostAdapter("codex").hookImplemented, false);
  assert.throws(() => getHostAdapter("unknown-host"), /Unknown host adapter/);

  const claude = formatRouteText(result, "claude-code", { includeDescriptions: false });
  assert.match(claude, /instruction\+CLI adapter/);
  assert.match(claude, /Primary: rust-code-review/);
  assert.ok(!claude.includes("Review Rust changes for correctness"));
  assert.match(formatRouteText(result, "dsh"), /# Skill route \(DeepSeek Harness\)/);
});

test("the CLI validates the registry and routes a task as JSON", () => {
  const cli = path.join(coreHome, "scripts", "ncbpower.mjs");
  const validate = spawnSync(process.execPath, [cli, "registry", "validate", "--core-home", coreHome], {
    cwd: repoRoot,
    encoding: "utf8",
  });
  assert.equal(validate.status, 0, validate.stderr);
  const validated = JSON.parse(validate.stdout);
  assert.equal(validated.valid, true);
  assert.equal(validated.counts.total, 87);

  const route = spawnSync(process.execPath, [
    cli,
    "route",
    "--task",
    "Review this Rust code for unsafe",
    "--core-home",
    coreHome,
    "--json",
  ], {
    cwd: repoRoot,
    encoding: "utf8",
  });
  assert.equal(route.status, 0, route.stderr);
  const routed = JSON.parse(route.stdout);
  assert.equal(routed.primary.id, "rust-code-review");
  assert.equal(routed.metadataOnly, true);

  const invalid = spawnSync(process.execPath, [cli, "route", "--core-home", coreHome], {
    cwd: repoRoot,
    encoding: "utf8",
  });
  assert.notEqual(invalid.status, 0);
  assert.match(invalid.stderr, /route requires --task/);
});
