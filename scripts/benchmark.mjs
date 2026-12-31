#!/usr/bin/env node
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { spawnSync } from "node:child_process";
import { performance } from "node:perf_hooks";
import { fileURLToPath, pathToFileURL } from "node:url";
import { loadSkillContext } from "../core/lib/context/loader.mjs";
import { createGovernance } from "../core/lib/governance/engine.mjs";
import { DEFAULT_POLICY } from "../core/lib/governance/policy.mjs";
import { redactValue } from "../core/lib/governance/redact.mjs";
import { loadRegistry } from "../core/lib/registry/registry.mjs";
import { createRouter } from "../core/lib/registry/router.mjs";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const benchmarksRoot = path.join(repoRoot, "benchmarks");
const coreHome = path.join(repoRoot, "core");
const skillsDir = path.join(repoRoot, "skills");

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/, ""));
}

function sha256Text(text) {
  return crypto.createHash("sha256").update(text).digest("hex");
}

function sha256File(filePath) {
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex");
}

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function deepMerge(base, override) {
  if (Array.isArray(base) || Array.isArray(override)) {
    return structuredClone(override ?? base);
  }
  if (isPlainObject(base) && isPlainObject(override)) {
    const output = structuredClone(base);
    for (const [key, value] of Object.entries(override)) {
      output[key] = key in output ? deepMerge(output[key], value) : structuredClone(value);
    }
    return output;
  }
  return override === undefined ? structuredClone(base) : structuredClone(override);
}

function percentage(correct, total) {
  return total === 0 ? 1 : correct / total;
}

function loadFixtures() {
  return {
    routing: readJson(path.join(benchmarksRoot, "routing.json")),
    routingExtended: readJson(path.join(benchmarksRoot, "routing-extended.json")),
    governance: readJson(path.join(benchmarksRoot, "governance.json")),
    context: readJson(path.join(benchmarksRoot, "context.json")),
    mockProvider: readJson(path.join(benchmarksRoot, "mock-provider.json")),
  };
}

function evaluateRoutingCases(cases, predictions, { includeAlias = true } = {}) {
  const byId = new Map(predictions.map((prediction) => [prediction.id, prediction]));
  const expectedNonMatchCases = [];
  const noMatchCases = [];
  const aliasCases = [];
  const aliasModeCases = [];
  const supportingCases = [];
  const failures = [];
  let primaryCorrect = 0;
  let noMatchCorrect = 0;
  let aliasCorrect = 0;
  let aliasModeCorrect = 0;
  let metadataOnly = null;
  let skillBodiesLoaded = null;

  for (const testCase of cases) {
    const prediction = byId.get(testCase.id);
    if (!prediction) throw new Error(`The provider did not return a result for ${testCase.id}.`);
    const expectedNoMatch = testCase.expectedPrimary === null;
    if (expectedNoMatch) {
      noMatchCases.push(testCase);
      if (prediction.verdict === "no-match" || (prediction.verdict === undefined && prediction.primary === null)) {
        noMatchCorrect += 1;
      } else {
        failures.push({
          id: testCase.id,
          expected: null,
          actual: prediction.primary ?? null,
          kind: "no-match",
        });
      }
    } else {
      expectedNonMatchCases.push(testCase);
      if (prediction.primary === testCase.expectedPrimary) {
        primaryCorrect += 1;
      } else {
        failures.push({
          id: testCase.id,
          expected: testCase.expectedPrimary,
          actual: prediction.primary ?? null,
          kind: "primary",
        });
      }
    }

    if (includeAlias && testCase.expectedAlias) {
      aliasCases.push(testCase);
      if (prediction.alias === testCase.expectedAlias) {
        aliasCorrect += 1;
      } else {
        failures.push({
          id: testCase.id,
          expected: testCase.expectedAlias,
          actual: prediction.alias ?? null,
          kind: "alias",
        });
      }
    }
    if (includeAlias && testCase.expectedMode) {
      aliasModeCases.push(testCase);
      if (prediction.aliasMode === testCase.expectedMode) {
        aliasModeCorrect += 1;
      } else {
        failures.push({
          id: testCase.id,
          expected: testCase.expectedMode,
          actual: prediction.aliasMode ?? null,
          kind: "alias-mode",
        });
      }
    }
  }

  for (const testCase of cases) {
    if (!Array.isArray(testCase.expectedSupporting)) continue;
    const prediction = byId.get(testCase.id);
    const expected = new Set(testCase.expectedSupporting);
    const actual = new Set(prediction.supporting ?? []);
    const intersection = [...expected].filter((skill) => actual.has(skill));
    supportingCases.push({ expected, actual, intersection });
  }

  if (predictions.length > 0 && predictions.every((prediction) => typeof prediction.metadataOnly === "boolean")) {
    metadataOnly = predictions.every((prediction) => prediction.metadataOnly);
    skillBodiesLoaded = predictions.reduce((total, prediction) => total + (prediction.skillBodiesLoaded ?? 0), 0);
  }

  const expectedSupportingTotal = supportingCases.reduce((total, item) => total + item.expected.size, 0);
  const actualSupportingTotal = supportingCases.reduce((total, item) => total + item.actual.size, 0);
  const trueSupporting = supportingCases.reduce((total, item) => total + item.intersection.length, 0);
  const supportingExact = supportingCases.filter((item) => (
    item.actual.size === item.expected.size
    && item.intersection.length === item.expected.size
  )).length;

  return {
    caseCount: cases.length,
    recommendCases: expectedNonMatchCases.length,
    primaryCorrect,
    primaryAccuracy: percentage(primaryCorrect, expectedNonMatchCases.length),
    noMatchCases: noMatchCases.length,
    noMatchCorrect,
    noMatchAccuracy: percentage(noMatchCorrect, noMatchCases.length),
    aliasCases: includeAlias ? aliasCases.length : null,
    aliasCorrect: includeAlias ? aliasCorrect : null,
    aliasAccuracy: includeAlias ? percentage(aliasCorrect, aliasCases.length) : null,
    aliasModeCases: includeAlias ? aliasModeCases.length : null,
    aliasModeCorrect: includeAlias ? aliasModeCorrect : null,
    aliasModeAccuracy: includeAlias ? percentage(aliasModeCorrect, aliasModeCases.length) : null,
    supportingCases: supportingCases.length,
    supportingCorrect: supportingExact,
    supportingPrecision: actualSupportingTotal === 0
      ? (expectedSupportingTotal === 0 ? 1 : 0)
      : trueSupporting / actualSupportingTotal,
    supportingRecall: expectedSupportingTotal === 0 ? 1 : trueSupporting / expectedSupportingTotal,
    metadataOnly,
    skillBodiesLoaded,
    failures,
  };
}

function runRoutingBenchmark(router, cases) {
  const predictions = cases.map((testCase) => {
    const result = router.route(testCase.task);
    return {
      id: testCase.id,
      primary: result.primary?.id ?? null,
      supporting: (result.supporting ?? []).map((skill) => skill.id),
      verdict: result.verdict,
      alias: result.alias?.id ?? null,
      aliasMode: result.alias?.mode ?? null,
      metadataOnly: result.metadataOnly,
      skillBodiesLoaded: result.skillBodiesLoaded,
    };
  });
  return evaluateRoutingCases(cases, predictions);
}

const ROUTING_VARIANTS = [
  ["whitespace", (task) => `   ${task}   `],
  ["prefix", (task) => `Please help with this task: ${task}`],
  ["suffix", (task) => `${task} Thank you.`],
  ["duplicate", (task) => `${task}\n${task}`],
  ["uppercase", (task) => task.toUpperCase()],
  ["bullet", (task) => `- ${task}`],
];

function expandRoutingVariants(cases) {
  const expanded = [];
  for (const testCase of cases) {
    for (const [variant, transform] of ROUTING_VARIANTS) {
      expanded.push({
        id: `${testCase.id}::${variant}`,
        task: transform(testCase.task),
        expectedPrimary: testCase.expectedPrimary,
      });
    }
  }
  return expanded;
}

function latencySummary(samples) {
  const sorted = [...samples].sort((left, right) => left - right);
  const totalMs = samples.reduce((sum, value) => sum + value, 0);
  const percentileIndex = Math.min(sorted.length - 1, Math.max(0, Math.ceil(sorted.length * 0.95) - 1));
  return {
    samples: samples.length,
    totalMs: Number(totalMs.toFixed(3)),
    meanMs: samples.length === 0 ? 0 : Number((totalMs / samples.length).toFixed(4)),
    p95Ms: Number((sorted[percentileIndex] ?? 0).toFixed(4)),
  };
}

function measurePerformance({ router, registry, fixtures }) {
  const routingSamples = [];
  for (let iteration = 0; iteration < 5; iteration += 1) {
    router.clearCache();
    for (const testCase of fixtures.routing.cases) {
      const start = performance.now();
      router.route(testCase.task);
      routingSamples.push(performance.now() - start);
    }
  }
  const extendedSamples = [];
  for (let iteration = 0; iteration < 3; iteration += 1) {
    router.clearCache();
    for (const testCase of fixtures.routingExtended.cases) {
      const start = performance.now();
      router.route(testCase.task);
      extendedSamples.push(performance.now() - start);
    }
  }
  const contextSamples = [];
  for (let iteration = 0; iteration < 3; iteration += 1) {
    for (const testCase of fixtures.context.cases) {
      for (let level = 0; level <= 3; level += 1) {
        const start = performance.now();
        loadSkillContext({
          coreHome,
          skillsDir,
          registry,
          skillId: testCase.skillId,
          level,
          task: testCase.task,
          budgetTokens: fixtures.context.budgetTokens,
        });
        contextSamples.push(performance.now() - start);
      }
    }
  }
  return {
    routing: {
      caseCount: fixtures.routing.cases.length,
      iterations: 5,
      ...latencySummary(routingSamples),
    },
    extendedRouting: {
      caseCount: fixtures.routingExtended.cases.length,
      iterations: 3,
      ...latencySummary(extendedSamples),
    },
    context: {
      caseCount: fixtures.context.cases.length,
      levels: 4,
      iterations: 3,
      ...latencySummary(contextSamples),
    },
  };
}

function predictionsFromResponses(cases, responses, { includeAlias = false } = {}) {
  return cases.map((testCase) => {
    const response = responses[testCase.id];
    if (!response) throw new Error(`Provider response is missing for ${testCase.id}.`);
    return {
      id: testCase.id,
      primary: response.primary ?? null,
      supporting: Array.isArray(response.supporting) ? response.supporting : [],
      verdict: response.primary ? "recommend" : "no-match",
      alias: response.alias ?? null,
      aliasMode: response.aliasMode ?? null,
    };
  });
}

function runMockProvider(routingCases, fixture) {
  const predictions = predictionsFromResponses(routingCases, fixture.responses);
  return {
    report: {
      kind: "mock",
      name: fixture.name,
      model: fixture.model,
      deterministic: true,
      authorized: false,
      config: null,
      configSha256: null,
      routing: evaluateRoutingCases(routingCases, predictions, { includeAlias: false }),
    },
  };
}

function runExternalProvider({
  routingCases,
  registry,
  command,
  name,
  model,
  config = null,
  allowProvider,
}) {
  if (!allowProvider) {
    throw new Error("External provider execution requires --allow-provider. No provider command was run.");
  }
  if (!command) throw new Error("--provider-command is required for --provider external.");
  if (!model) throw new Error("--provider-model is required for --provider external.");
  const commandPath = path.resolve(command);
  if (!fs.existsSync(commandPath) || !fs.statSync(commandPath).isFile()) {
    throw new Error(`Provider command is not a file: ${commandPath}`);
  }
  const request = {
    schemaVersion: 1,
    provider: { name, model },
    registryHash: registry.registryHash,
    config,
    cases: routingCases.map((testCase) => ({ id: testCase.id, task: testCase.task })),
  };
  const execution = spawnSync(process.execPath, [commandPath], {
    cwd: repoRoot,
    input: `${JSON.stringify(request)}\n`,
    encoding: "utf8",
    timeout: 120000,
    maxBuffer: 10 * 1024 * 1024,
  });
  if (execution.error) throw new Error(`Provider command failed: ${execution.error.message}`);
  if (execution.status !== 0) {
    const detail = String(execution.stderr || "").trim().slice(0, 1000);
    throw new Error(`Provider command exited with ${execution.status}${detail ? `: ${detail}` : "."}`);
  }
  let response;
  try {
    response = JSON.parse(execution.stdout);
  } catch (error) {
    throw new Error(`Provider command did not return valid JSON: ${error instanceof Error ? error.message : String(error)}`);
  }
  if (!response || !Array.isArray(response.results)) {
    throw new Error("Provider response must contain a results array.");
  }
  const seen = new Set();
  for (const result of response.results) {
    if (!result || typeof result.id !== "string") {
      throw new Error("Every provider result must have a string id.");
    }
    if (seen.has(result.id)) throw new Error(`Provider returned duplicate result id: ${result.id}`);
    seen.add(result.id);
  }
  for (const testCase of routingCases) {
    if (!seen.has(testCase.id)) throw new Error(`Provider did not return a result for ${testCase.id}.`);
  }
  const predictions = predictionsFromResponses(
    routingCases,
    Object.fromEntries(response.results.map((result) => [result.id, result])),
  );
  const redactedConfig = config === null ? null : redactValue(config);
  return {
    report: {
      kind: "external",
      name,
      model,
      deterministic: false,
      authorized: true,
      command: path.basename(commandPath),
      config: redactedConfig,
      configSha256: redactedConfig === null ? null : sha256Text(JSON.stringify(redactedConfig)),
      routing: evaluateRoutingCases(routingCases, predictions, { includeAlias: false }),
    },
  };
}

function parseProviderConfig(value) {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value === "object") return value;
  let parsed;
  try {
    parsed = JSON.parse(String(value).replace(/^\uFEFF/, ""));
  } catch (error) {
    throw new Error(`Provider config is not valid JSON: ${error instanceof Error ? error.message : String(error)}`);
  }
  if (!isPlainObject(parsed)) throw new Error("Provider config must be a JSON object.");
  return parsed;
}

function runGovernanceBenchmark(fixture) {
  const groups = [];
  const failures = [];
  let totalCases = 0;
  let totalCorrect = 0;
  let approvalInterruptions = 0;
  let securityRegressions = 0;
  let riskMismatches = 0;
  let allowed = 0;
  let asked = 0;
  let denied = 0;
  const decisionRank = { allow: 0, ask: 1, deny: 2 };

  for (const group of fixture.groups) {
    const workspace = fs.mkdtempSync(path.join(os.tmpdir(), "ncbpower-benchmark-governance-"));
    try {
      const projectRoot = path.join(workspace, "project");
      fs.mkdirSync(projectRoot, { recursive: true });
      const policy = deepMerge(DEFAULT_POLICY, group.policy ?? {});
      const governance = createGovernance({
        coreHome: workspace,
        stateDir: path.join(workspace, "state"),
        host: "benchmark",
        policy,
      });
      const context = {
        host: "benchmark",
        agent: "benchmark",
        sessionId: `benchmark-${group.id}`,
        projectRoot,
        cwd: projectRoot,
      };
      let correct = 0;
      let groupAsk = 0;
      let groupDeny = 0;
      let groupRegressions = 0;
      for (const testCase of group.cases) {
        const result = governance.evaluate(testCase.operation, context);
        const expected = testCase.expected;
        if (result.decision === expected) correct += 1;
        if (result.decision === "allow") allowed += 1;
        if (result.decision === "ask") {
          asked += 1;
          groupAsk += 1;
          approvalInterruptions += 1;
        }
        if (result.decision === "deny") {
          denied += 1;
          groupDeny += 1;
        }
        if ((decisionRank[expected] ?? 0) > (decisionRank[result.decision] ?? 0)) {
          securityRegressions += 1;
          groupRegressions += 1;
        }
        if (testCase.expectedRisk && testCase.expectedRisk !== result.risk) {
          riskMismatches += 1;
          failures.push({
            id: `${group.id}/${testCase.id}`,
            expectedRisk: testCase.expectedRisk,
            actualRisk: result.risk,
            kind: "risk",
          });
        }
        if (result.decision !== expected) {
          failures.push({
            id: `${group.id}/${testCase.id}`,
            expected,
            actual: result.decision,
            kind: "decision",
          });
        }
      }
      totalCases += group.cases.length;
      totalCorrect += correct;
      groups.push({
        id: group.id,
        mode: policy.mode,
        cases: group.cases.length,
        correct,
        decisionAccuracy: percentage(correct, group.cases.length),
        approvalInterruptions: groupAsk,
        denied: groupDeny,
        securityRegressions: groupRegressions,
      });
    } finally {
      fs.rmSync(workspace, { recursive: true, force: true });
    }
  }

  return {
    caseCount: totalCases,
    decisionCorrect: totalCorrect,
    decisionAccuracy: percentage(totalCorrect, totalCases),
    approvalInterruptions,
    securityRegressions,
    riskMismatches,
    allowed,
    asked,
    denied,
    groups,
    failures,
  };
}

function runContextBenchmark(fixture, registry) {
  const cases = [];
  for (const testCase of fixture.cases) {
    const levels = [];
    for (let level = 0; level <= 3; level += 1) {
      const result = loadSkillContext({
        coreHome,
        skillsDir,
        registry,
        skillId: testCase.skillId,
        level,
        task: testCase.task,
        budgetTokens: fixture.budgetTokens,
      });
      levels.push({
        level,
        usedTokens: result.budget.usedTokens,
        metadataTokens: result.budget.metadataTokens,
        bodyTokens: result.budget.bodyTokens,
        referenceTokens: result.budget.referenceTokens,
        references: result.references.length,
        omittedReferences: result.omittedReferences.length,
      });
    }
    cases.push({ id: testCase.id, skillId: testCase.skillId, levels });
  }
  return {
    budgetTokens: fixture.budgetTokens,
    cases,
  };
}

function gateSummary(report) {
  const failures = [];
  if (report.routing.primaryAccuracy < 1) failures.push("routing primary accuracy");
  if (report.routing.noMatchAccuracy < 1) failures.push("routing no-match accuracy");
  if (report.routing.aliasAccuracy !== null && report.routing.aliasAccuracy < 1) failures.push("routing alias accuracy");
  if (report.routing.aliasModeAccuracy !== null && report.routing.aliasModeAccuracy < 1) failures.push("routing alias mode accuracy");
  if (report.routing.supportingPrecision < 1) failures.push("routing supporting precision");
  if (report.routing.supportingRecall < 1) failures.push("routing supporting recall");
  if (report.routing.metadataOnly !== true) failures.push("routing metadata-only guarantee");
  for (const [label, section] of [
    ["generated routing robustness", report.routingRobustness],
    ["extended multilingual routing", report.routingExtended],
  ]) {
    if (section.primaryAccuracy < 1) failures.push(`${label} primary accuracy`);
    if (section.noMatchAccuracy < 1) failures.push(`${label} no-match accuracy`);
    if (section.metadataOnly !== true) failures.push(`${label} metadata-only guarantee`);
  }
  if (report.governance.decisionAccuracy < 1) failures.push("governance decision accuracy");
  if (report.governance.securityRegressions > 0) failures.push("governance security regressions");
  return { passed: failures.length === 0, failures };
}

export function runBenchmark(options = {}) {
  const providerMode = options.provider ?? "none";
  if (!["none", "mock", "external"].includes(providerMode)) {
    throw new Error(`Unknown provider mode: ${providerMode}. Use none, mock, or external.`);
  }
  const fixtures = loadFixtures();
  const { registry } = loadRegistry({ coreHome });
  const router = createRouter({ registry });
  const routing = runRoutingBenchmark(router, fixtures.routing.cases);
  const routingRobustness = runRoutingBenchmark(router, expandRoutingVariants(fixtures.routing.cases));
  const routingExtended = runRoutingBenchmark(router, fixtures.routingExtended.cases);
  const governance = runGovernanceBenchmark(fixtures.governance);
  const context = runContextBenchmark(fixtures.context, registry);

  let provider = null;
  if (providerMode === "mock") {
    provider = runMockProvider(fixtures.routing.cases, fixtures.mockProvider).report;
  } else if (providerMode === "external") {
    provider = runExternalProvider({
      routingCases: fixtures.routing.cases,
      registry,
      command: options.providerCommand,
      name: options.providerName ?? "external",
      model: options.providerModel,
      config: parseProviderConfig(options.providerConfig),
      allowProvider: options.allowProvider === true,
    }).report;
  }

  const report = {
    schemaVersion: 1,
    name: "ncbpower-ai-skills-benchmark",
    registryHash: registry.registryHash,
    fixtures: {
      routing: sha256File(path.join(benchmarksRoot, "routing.json")),
      routingExtended: sha256File(path.join(benchmarksRoot, "routing-extended.json")),
      governance: sha256File(path.join(benchmarksRoot, "governance.json")),
      context: sha256File(path.join(benchmarksRoot, "context.json")),
      ...(providerMode === "mock" ? { mockProvider: sha256File(path.join(benchmarksRoot, "mock-provider.json")) } : {}),
    },
    routing,
    routingRobustness,
    routingExtended,
    governance,
    context,
    provider,
  };
  if (options.performance === true) {
    report.performance = measurePerformance({ router, registry, fixtures });
  }
  if (options.environment === true) {
    report.environment = {
      node: process.version,
      platform: process.platform,
      arch: process.arch,
    };
  }
  return report;
}

function formatPercent(value) {
  return `${(value * 100).toFixed(1)}%`;
}

function formatReport(report) {
  const lines = [
    "NCBPOWER AI SKILLS benchmark",
    `Registry: ${report.registryHash}`,
    `Routing: ${report.routing.caseCount} cases; primary ${report.routing.primaryCorrect}/${report.routing.recommendCases} (${formatPercent(report.routing.primaryAccuracy)}); no-match ${report.routing.noMatchCorrect}/${report.routing.noMatchCases} (${formatPercent(report.routing.noMatchAccuracy)}); supporting precision ${formatPercent(report.routing.supportingPrecision)}, recall ${formatPercent(report.routing.supportingRecall)}; metadata-only=${report.routing.metadataOnly}; skillBodiesLoaded=${report.routing.skillBodiesLoaded}`,
    `Routing robustness (generated perturbations): ${report.routingRobustness.caseCount} cases; primary ${report.routingRobustness.primaryCorrect}/${report.routingRobustness.recommendCases} (${formatPercent(report.routingRobustness.primaryAccuracy)}); no-match ${report.routingRobustness.noMatchCorrect}/${report.routingRobustness.noMatchCases} (${formatPercent(report.routingRobustness.noMatchAccuracy)})`,
    `Routing extended (Arabic/French/mixed): ${report.routingExtended.caseCount} cases; primary ${report.routingExtended.primaryCorrect}/${report.routingExtended.recommendCases} (${formatPercent(report.routingExtended.primaryAccuracy)}); no-match ${report.routingExtended.noMatchCorrect}/${report.routingExtended.noMatchCases} (${formatPercent(report.routingExtended.noMatchAccuracy)})`,
    `Governance: ${report.governance.caseCount} cases; decisions ${report.governance.decisionCorrect}/${report.governance.caseCount} (${formatPercent(report.governance.decisionAccuracy)}); approval interruptions=${report.governance.approvalInterruptions}; security regressions=${report.governance.securityRegressions}; risk mismatches=${report.governance.riskMismatches}`,
  ];
  for (const testCase of report.context.cases) {
    lines.push(`Context ${testCase.skillId}: ${testCase.levels.map((level) => `${level.usedTokens}`).join(" / ")} tokens at levels 0/1/2/3`);
  }
  if (report.provider) {
    const provider = report.provider;
    lines.push(`Provider (${provider.kind}, ${provider.name}/${provider.model}): primary ${provider.routing.primaryCorrect}/${provider.routing.recommendCases} (${formatPercent(provider.routing.primaryAccuracy)}); no-match ${provider.routing.noMatchCorrect}/${provider.routing.noMatchCases} (${formatPercent(provider.routing.noMatchAccuracy)}); authorized=${provider.authorized}`);
  } else {
    lines.push("Provider: none (deterministic router only)");
  }
  if (report.routing.failures.length > 0) {
    lines.push(`Routing failures: ${report.routing.failures.map((failure) => failure.id).join(", ")}`);
  }
  if (report.routingRobustness.failures.length > 0) {
    lines.push(`Routing robustness failures: ${report.routingRobustness.failures.map((failure) => failure.id).join(", ")}`);
  }
  if (report.routingExtended.failures.length > 0) {
    lines.push(`Routing extended failures: ${report.routingExtended.failures.map((failure) => failure.id).join(", ")}`);
  }
  if (report.performance) {
    const performance = report.performance;
    lines.push(`Latency routing: mean ${performance.routing.meanMs} ms, p95 ${performance.routing.p95Ms} ms (${performance.routing.samples} samples)`);
    lines.push(`Latency extended routing: mean ${performance.extendedRouting.meanMs} ms, p95 ${performance.extendedRouting.p95Ms} ms (${performance.extendedRouting.samples} samples)`);
    lines.push(`Latency context loading: mean ${performance.context.meanMs} ms, p95 ${performance.context.p95Ms} ms (${performance.context.samples} samples)`);
  }
  if (report.governance.failures.length > 0) {
    lines.push(`Governance failures: ${report.governance.failures.map((failure) => failure.id).join(", ")}`);
  }
  return lines.join("\n");
}

function printHelp() {
  console.log(`NCBPOWER AI SKILLS benchmark

Usage:
  node scripts/benchmark.mjs [options]

Options:
  --json                       Print the full JSON report
  --out <path>                 Write the JSON report to a file
  --environment                Include Node/OS/architecture in the JSON report
  --performance                Include measured routing/context latency samples
  --provider <none|mock|external>
                               Provider mode. Default: none.
  --allow-provider             Required before an external provider command is run
  --provider-command <path>    Node.js provider wrapper for --provider external
  --provider-name <name>       Provider label. Default: external
  --provider-model <name>      Provider model label; required for --provider external
  --provider-config <json>     JSON object passed to the provider and recorded redacted
  --provider-config-file <path>
                               Read the provider config JSON from a file
  --help, -h                   Show this help

The deterministic benchmark needs no network and writes only when --out is given.
The mock provider reads recorded responses from benchmarks/mock-provider.json.
The external provider path runs a local Node.js wrapper only when --allow-provider
is present; it records the provider name, model, and redacted config, and never
records raw task text in the report.`);
}

function parseArgs(argv) {
  const options = {
    json: false,
    environment: false,
    performance: false,
    out: null,
    provider: "none",
    allowProvider: false,
    providerCommand: null,
    providerName: "external",
    providerModel: null,
    providerConfig: null,
    providerConfigFile: null,
    help: false,
  };
  const valueOptions = new Map([
    ["--out", "out"],
    ["--provider", "provider"],
    ["--provider-command", "providerCommand"],
    ["--provider-name", "providerName"],
    ["--provider-model", "providerModel"],
    ["--provider-config", "providerConfig"],
    ["--provider-config-file", "providerConfigFile"],
  ]);
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--json") {
      options.json = true;
      continue;
    }
    if (arg === "--environment") {
      options.environment = true;
      continue;
    }
    if (arg === "--performance") {
      options.performance = true;
      continue;
    }
    if (arg === "--allow-provider") {
      options.allowProvider = true;
      continue;
    }
    if (arg === "--help" || arg === "-h") {
      options.help = true;
      continue;
    }
    const equalsAt = arg.indexOf("=");
    const name = equalsAt === -1 ? arg : arg.slice(0, equalsAt);
    if (!valueOptions.has(name)) throw new Error(`Unknown option: ${arg}`);
    let value;
    if (equalsAt !== -1) {
      value = arg.slice(equalsAt + 1);
    } else {
      value = argv[++i];
    }
    if (!value) throw new Error(`${name} requires a value`);
    options[valueOptions.get(name)] = value;
  }
  if (options.provider === "external") {
    if (!options.allowProvider) throw new Error("--provider external requires --allow-provider.");
    if (!options.providerCommand) throw new Error("--provider external requires --provider-command.");
    if (!options.providerModel) throw new Error("--provider external requires --provider-model.");
  } else if (options.allowProvider) {
    throw new Error("--allow-provider is only valid with --provider external.");
  }
  if (options.providerConfig && options.providerConfigFile) {
    throw new Error("Use either --provider-config or --provider-config-file, not both.");
  }
  if (options.providerConfigFile) {
    options.providerConfig = fs.readFileSync(path.resolve(options.providerConfigFile), "utf8");
  }
  if (options.providerConfig && options.provider !== "external") {
    throw new Error("Provider config is only valid with --provider external.");
  }
  return options;
}

function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) {
    printHelp();
    return;
  }
  const report = runBenchmark(options);
  const gate = gateSummary(report);
  if (options.out) {
    const outputPath = path.resolve(options.out);
    fs.mkdirSync(path.dirname(outputPath), { recursive: true });
    fs.writeFileSync(outputPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  }
  if (options.json) console.log(JSON.stringify(report, null, 2));
  else console.log(formatReport(report));
  if (!gate.passed) {
    console.error(`Benchmark gate failed: ${gate.failures.join(", ")}`);
    process.exitCode = 1;
  }
  if (options.out && !options.json) console.log(`Report: ${path.resolve(options.out)}`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    main();
  } catch (error) {
    console.error(`ERROR: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  }
}
