import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { runBenchmark } from "../scripts/benchmark.mjs";

function sha256Text(text) {
  return crypto.createHash("sha256").update(text).digest("hex");
}

function writeProviderScript() {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "ncbpower-benchmark-provider-"));
  const scriptPath = path.join(directory, "provider.mjs");
  fs.writeFileSync(scriptPath, `
import fs from "node:fs";
const routing = JSON.parse(fs.readFileSync("benchmarks/routing.json", "utf8"));
let input = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => { input += chunk; });
process.stdin.on("end", () => {
  const request = JSON.parse(input);
  const expected = new Map(routing.cases.map((testCase) => [testCase.id, testCase.expectedPrimary]));
  const results = request.cases.map((testCase) => ({
    id: testCase.id,
    primary: expected.get(testCase.id),
    supporting: [],
  }));
  process.stdout.write(JSON.stringify({ results }));
});
`, "utf8");
  return { directory, scriptPath };
}

test("the deterministic benchmark is repeatable and covers routing, governance, and context", () => {
  const first = runBenchmark();
  const second = runBenchmark();
  assert.deepEqual(first, second);

  assert.equal(first.schemaVersion, 1);
  assert.match(first.registryHash, /^[a-f0-9]{64}$/);
  assert.equal(first.provider, null);

  assert.equal(first.routing.caseCount, 29);
  assert.equal(first.routing.recommendCases, 27);
  assert.equal(first.routing.primaryCorrect, 27);
  assert.equal(first.routing.primaryAccuracy, 1);
  assert.equal(first.routing.noMatchCases, 2);
  assert.equal(first.routing.noMatchCorrect, 2);
  assert.equal(first.routing.noMatchAccuracy, 1);
  assert.equal(first.routing.aliasCases, 2);
  assert.equal(first.routing.aliasCorrect, 2);
  assert.equal(first.routing.aliasModeCases, 1);
  assert.equal(first.routing.aliasModeCorrect, 1);
  assert.equal(first.routing.supportingCases, 5);
  assert.equal(first.routing.supportingPrecision, 1);
  assert.equal(first.routing.supportingRecall, 1);
  assert.equal(first.routing.metadataOnly, true);
  assert.equal(first.routing.skillBodiesLoaded, 0);
  assert.deepEqual(first.routing.failures, []);

  assert.equal(first.routingRobustness.caseCount, 174);
  assert.equal(first.routingRobustness.recommendCases, 162);
  assert.equal(first.routingRobustness.primaryCorrect, 162);
  assert.equal(first.routingRobustness.noMatchCases, 12);
  assert.equal(first.routingRobustness.noMatchCorrect, 12);
  assert.equal(first.routingRobustness.metadataOnly, true);
  assert.deepEqual(first.routingRobustness.failures, []);

  assert.equal(first.routingExtended.caseCount, 28);
  assert.equal(first.routingExtended.recommendCases, 24);
  assert.equal(first.routingExtended.primaryCorrect, 24);
  assert.equal(first.routingExtended.noMatchCases, 4);
  assert.equal(first.routingExtended.noMatchCorrect, 4);
  assert.equal(first.routingExtended.metadataOnly, true);
  assert.deepEqual(first.routingExtended.failures, []);
  assert.match(first.fixtures.routingExtended, /^[a-f0-9]{64}$/);
  assert.equal("performance" in first, false);

  assert.equal(first.governance.caseCount, 29);
  assert.equal(first.governance.decisionCorrect, 29);
  assert.equal(first.governance.decisionAccuracy, 1);
  assert.equal(first.governance.securityRegressions, 0);
  assert.equal(first.governance.riskMismatches, 0);
  assert.equal(first.governance.approvalInterruptions, 16);
  assert.equal(first.governance.groups.length, 5);
  assert.deepEqual(first.governance.failures, []);

  assert.equal(first.context.cases.length, 2);
  for (const testCase of first.context.cases) {
    assert.equal(testCase.levels.length, 4);
    assert.deepEqual(testCase.levels.map((level) => level.level), [0, 1, 2, 3]);
    for (let index = 1; index < testCase.levels.length; index += 1) {
      assert.ok(testCase.levels[index].usedTokens >= testCase.levels[index - 1].usedTokens);
    }
  }
});

test("latency measurements are optional and report sample counts", () => {
  const report = runBenchmark({ performance: true });
  assert.ok(report.performance);
  assert.equal(report.performance.routing.samples, 145);
  assert.equal(report.performance.extendedRouting.samples, 84);
  assert.equal(report.performance.context.samples, 24);
  for (const section of [report.performance.routing, report.performance.extendedRouting, report.performance.context]) {
    assert.ok(section.totalMs >= 0);
    assert.ok(section.meanMs >= 0);
    assert.ok(section.p95Ms >= 0);
  }
});

test("the recorded mock provider measures differences without network access", () => {
  const report = runBenchmark({ provider: "mock" });
  assert.equal(report.provider.kind, "mock");
  assert.equal(report.provider.name, "recorded-mock");
  assert.equal(report.provider.model, "fixture-v1");
  assert.equal(report.provider.deterministic, true);
  assert.equal(report.provider.authorized, false);
  assert.equal(report.provider.routing.recommendCases, 27);
  assert.equal(report.provider.routing.primaryCorrect, 24);
  assert.equal(report.provider.routing.noMatchCases, 2);
  assert.equal(report.provider.routing.noMatchCorrect, 1);
  assert.equal(report.provider.routing.failures.length > 0, true);
  assert.equal(report.routing.primaryAccuracy, 1);
});

test("an external provider requires explicit authorization and records redacted model config", (t) => {
  const { directory, scriptPath } = writeProviderScript();
  try {
    assert.throws(
      () => runBenchmark({
        provider: "external",
        providerCommand: scriptPath,
        providerModel: "fixture-model",
      }),
      /--allow-provider/,
    );

    const config = { temperature: 0, apiKey: "sk-1234567890abcdef" };
    const report = runBenchmark({
      provider: "external",
      allowProvider: true,
      providerCommand: scriptPath,
      providerName: "fixture",
      providerModel: "fixture-model",
      providerConfig: config,
    });
    assert.equal(report.provider.kind, "external");
    assert.equal(report.provider.name, "fixture");
    assert.equal(report.provider.model, "fixture-model");
    assert.equal(report.provider.authorized, true);
    assert.equal(report.provider.config.temperature, 0);
    assert.equal(report.provider.config.apiKey, "[REDACTED]");
    assert.equal(report.provider.configSha256, sha256Text(JSON.stringify(report.provider.config)));
    assert.equal(report.provider.routing.primaryCorrect, 27);
    assert.equal(report.provider.routing.recommendCases, 27);
    assert.equal(JSON.stringify(report).includes("sk-1234567890abcdef"), false);
    t.diagnostic("provider redaction check passed");
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});
