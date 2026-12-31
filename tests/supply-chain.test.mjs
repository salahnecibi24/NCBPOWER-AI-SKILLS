import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  auditPackageManifests,
  auditSupplyChain,
  scanSkillCapabilities,
  scanSourceText,
} from "../scripts/audit-supply-chain.mjs";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function listSourceFiles(root) {
  const files = [];
  const stack = [root];
  while (stack.length > 0) {
    const current = stack.pop();
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) stack.push(full);
      else if (entry.isFile() && /\.(?:mjs|js)$/i.test(entry.name)) files.push(full);
    }
  }
  return files.sort();
}

test("the package has no runtime dependencies and keeps the Node 18 floor", () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(repoRoot, "package.json"), "utf8"));
  assert.equal(pkg.private, true);
  assert.deepEqual(pkg.dependencies ?? {}, {});
  assert.deepEqual(pkg.devDependencies ?? {}, {});
  assert.deepEqual(pkg.optionalDependencies ?? {}, {});
  assert.deepEqual(pkg.peerDependencies ?? {}, {});
  assert.equal(pkg.engines?.node, ">=18");
});

test("installed runtime and installer sources do not import network modules or spawn processes", () => {
  const roots = [
    path.join(repoRoot, "core"),
    path.join(repoRoot, "scripts", "install.mjs"),
    path.join(repoRoot, "scripts", "build-registry.mjs"),
    path.join(repoRoot, "scripts", "audit-supply-chain.mjs"),
  ];
  const files = roots.flatMap((entry) => {
    const stat = fs.statSync(entry);
    if (stat.isDirectory()) return listSourceFiles(entry);
    return [entry];
  });
  const forbidden = [
    ["network module", /(?:from|require\()\s*["'](?:node:)?(?:http|https|net|tls|dns|dgram|http2)["']/],
    ["fetch call", /\bfetch\s*\(/],
    ["process spawn", /(?:from|require\()\s*["'](?:node:)?child_process["']/],
  ];
  const findings = [];
  for (const file of files) {
    const text = fs.readFileSync(file, "utf8");
    for (const [label, pattern] of forbidden) {
      if (pattern.test(text)) findings.push({ file: path.relative(repoRoot, file), label });
    }
  }
  assert.deepEqual(findings, []);
});

test("the supply-chain audit verifies runtime, registry integrity, licenses, and provenance", () => {
  const report = auditSupplyChain();
  assert.equal(report.gate.passed, true, report.gate.failures.join("; "));
  assert.equal(report.package.dependencyCount, 0);
  assert.equal(report.package.private, true);
  assert.equal(report.runtimeScan.findings.length, 0);
  assert.ok(report.runtimeScan.files > 20);
  assert.equal(report.registry.registry.current, true);
  assert.equal(report.registry.registry.integrity.ok, true);
  assert.equal(report.registry.registry.integrity.total, 87);
  assert.equal(report.thirdParty.sources.length, 7);
  assert.equal(report.thirdParty.skills.length, 8);
  assert.deepEqual(report.thirdParty.unpinnedSources, ["cloudflare-security-audit"]);
  assert.deepEqual(report.warnings, ["source cloudflare-security-audit is an unpinned bundled snapshot"]);
  for (const source of report.thirdParty.sources) {
    assert.equal(source.licensePresent, true, source.id);
    assert.equal(typeof source.provenance, "string", source.id);
  }
});

test("the supply-chain audit detects declared dependencies and forbidden runtime imports", () => {
  const workspace = fs.mkdtempSync(path.join(os.tmpdir(), "ncbpower-supply-audit-"));
  try {
    fs.writeFileSync(path.join(workspace, "package.json"), JSON.stringify({ name: "demo", private: true, dependencies: { leftpad: "1.0.0" } }), "utf8");
    fs.mkdirSync(path.join(workspace, "nested"), { recursive: true });
    fs.writeFileSync(path.join(workspace, "nested", "package.json"), JSON.stringify({ name: "nested", devDependencies: { vitest: "1.0.0" } }), "utf8");
    const result = auditPackageManifests(workspace);
    assert.equal(result.failures.length, 2);
    assert.match(result.failures.join(" "), /package\.json declares dependencies/);
    assert.match(result.failures.join(" "), /nested[\\/]package\.json declares dependencies/);

    assert.deepEqual(scanSourceText("import http from 'node:http';\nfetch('https://example.com');\n"), ["network-module", "fetch-call"]);
    assert.deepEqual(scanSourceText("import { spawnSync } from 'node:child_process';"), ["process-spawn"]);
    assert.deepEqual(scanSourceText("const value = 1;"), []);
  } finally {
    fs.rmSync(workspace, { recursive: true, force: true });
  }
});

test("third-party skill capability auditing reports production and test script signals", () => {
  const workspace = fs.mkdtempSync(path.join(os.tmpdir(), "ncbpower-skill-audit-"));
  try {
    const skillRoot = path.join(workspace, "demo-skill");
    fs.mkdirSync(path.join(skillRoot, "scripts"), { recursive: true });
    fs.writeFileSync(
      path.join(skillRoot, "scripts", "run.mjs"),
      "import { spawnSync } from 'node:child_process';\nawait fetch('http://localhost:3000');\n",
      "utf8",
    );
    fs.writeFileSync(
      path.join(skillRoot, "scripts", "run.test.mjs"),
      "import { execSync } from 'node:child_process';\nexecSync('echo test');\n",
      "utf8",
    );
    const result = scanSkillCapabilities({
      id: "demo-skill",
      sourceId: "third-party",
      risk: { classification: "medium" },
      requires: { scripts: true, network: false },
      scripts: ["scripts/run.mjs", "scripts/run.test.mjs"],
    }, { skillsRoot: workspace });
    assert.equal(result.scriptFileCount, 2);
    assert.equal(result.runtimeScriptFileCount, 1);
    assert.equal(result.testScriptFileCount, 1);
    assert.equal(result.capabilities.network.runtime, true);
    assert.equal(result.capabilities.process.runtime, true);
    assert.equal(result.capabilities.process.test, true);
    assert.equal(result.capabilities["dynamic-code"].runtime, false);
    assert.ok(result.evidence.some((item) => item.path === "scripts/run.mjs" && item.capability === "network"));
    assert.ok(result.evidence.some((item) => item.test === true && item.capability === "process"));
  } finally {
    fs.rmSync(workspace, { recursive: true, force: true });
  }
});
