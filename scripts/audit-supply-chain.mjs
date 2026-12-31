#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { loadRegistry } from "../core/lib/registry/registry.mjs";
import {
  listUnregisteredSkillDirectories,
  verifyRegistryIntegrity,
} from "../core/lib/registry/integrity.mjs";
import { buildRegistry } from "./build-registry.mjs";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const KNOWN_UNPINNED_SOURCES = new Set(["cloudflare-security-audit"]);
const KNOWN_PROVENANCE = new Set(["pinned", "pinned-commit", "bundled-snapshot", "in-repository"]);
const FORBIDDEN_SOURCE_PATTERNS = [
  ["network-module", /(?:from|require\()\s*["'](?:node:)?(?:http|https|net|tls|dns|dgram|http2)["']/],
  ["fetch-call", /\bfetch\s*\(/],
  ["process-spawn", /(?:from|require\()\s*["'](?:node:)?child_process["']/],
];
const CAPABILITY_RULES = [
  {
    id: "network",
    pattern: /(?:from|require\()\s*["'](?:node:)?(?:http|https|net|tls|dns|dgram|http2)["']|\bfetch\s*\(|\bcurl(?:\.exe)?\s|\bwget(?:\.exe)?\s|\bInvoke-WebRequest\b/i,
  },
  {
    id: "process",
    pattern: /(?:from|require\()\s*["'](?:node:)?child_process["']|\bchild_process\b|\bspawn(?:Sync)?\s*\(|\bexec(?:Sync|File|FileSync)?\s*\(/i,
  },
  {
    id: "dynamic-code",
    pattern: /\beval\s*\(|\bnew\s+Function\s*\(|\bvm\.runIn(?:NewContext|ThisContext)?\s*\(/i,
  },
  {
    id: "encoded-payload",
    pattern: /\bbase64\s+-d\b|\batob\s*\(|\bfrom\s*\(\s*["']base64["']/i,
  },
];

function listFiles(root, predicate = () => true) {
  const files = [];
  const stack = [root];
  while (stack.length > 0) {
    const current = stack.pop();
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      if (entry.name === ".git" || entry.name === "node_modules") continue;
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) stack.push(full);
      else if (entry.isFile() && predicate(full)) files.push(full);
    }
  }
  return files.sort();
}

export function scanSourceText(text) {
  const findings = [];
  for (const [label, pattern] of FORBIDDEN_SOURCE_PATTERNS) {
    if (pattern.test(text)) findings.push(label);
  }
  return findings;
}

export function scanRuntimeFiles(root) {
  const targets = [
    path.join(root, "core"),
    path.join(root, "scripts", "install.mjs"),
    path.join(root, "scripts", "build-registry.mjs"),
    path.join(root, "scripts", "audit-supply-chain.mjs"),
  ];
  const files = targets.flatMap((target) => {
    const stat = fs.statSync(target);
    if (stat.isDirectory()) {
      return listFiles(target, (file) => /\.(?:mjs|js|cjs)$/i.test(file));
    }
    return [target];
  });
  const findings = [];
  for (const file of files) {
    const labels = scanSourceText(fs.readFileSync(file, "utf8"));
    for (const label of labels) findings.push({ file: path.relative(root, file), label });
  }
  return { files: files.length, findings };
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/, ""));
}

function listPackageManifests(root) {
  return listFiles(root, (file) => path.basename(file) === "package.json")
    .filter((file) => !file.split(path.sep).includes("node_modules"));
}

export function auditPackageManifests(root) {
  const manifests = listPackageManifests(root).map((file) => {
    const pkg = readJson(file);
    const dependencies = {
      dependencies: pkg.dependencies ?? {},
      devDependencies: pkg.devDependencies ?? {},
      optionalDependencies: pkg.optionalDependencies ?? {},
      peerDependencies: pkg.peerDependencies ?? {},
    };
    const dependencyCount = Object.values(dependencies).reduce((total, group) => total + Object.keys(group).length, 0);
    return {
      file: path.relative(root, file),
      name: pkg.name ?? null,
      version: pkg.version ?? null,
      private: pkg.private === true,
      dependencyCount,
      dependencies,
    };
  });
  return {
    manifests,
    failures: manifests.filter((manifest) => manifest.dependencyCount > 0).map((manifest) => `${manifest.file} declares dependencies`),
  };
}

function isTestScript(relativePath) {
  return /(^|\/)(?:tests?|__tests__)\//.test(relativePath)
    || /\.(?:test|spec)\.[^.]+$/i.test(relativePath);
}

export function scanSkillCapabilities(skill, { skillsRoot }) {
  const files = [];
  const evidence = [];
  const capabilities = {
    network: { runtime: false, test: false },
    process: { runtime: false, test: false },
    "dynamic-code": { runtime: false, test: false },
    "encoded-payload": { runtime: false, test: false },
  };
  for (const relative of skill.scripts ?? []) {
    const absolute = path.join(path.resolve(skillsRoot), skill.id, relative.split("/").join(path.sep));
    if (!fs.existsSync(absolute)) {
      files.push({ path: relative, test: isTestScript(relative), missing: true, capabilities: [] });
      continue;
    }
    const text = fs.readFileSync(absolute, "utf8");
    const lines = text.split(/\r?\n/);
    const fileCapabilities = [];
    for (const rule of CAPABILITY_RULES) {
      const match = rule.pattern.exec(text);
      if (!match) continue;
      fileCapabilities.push(rule.id);
      const test = isTestScript(relative);
      capabilities[rule.id][test ? "test" : "runtime"] = true;
      if (evidence.length < 40) {
        const line = text.slice(0, match.index).split(/\r?\n/).length;
        const snippet = (lines[line - 1] ?? "").trim().slice(0, 180);
        evidence.push({ capability: rule.id, path: relative, line, test, snippet });
      }
    }
    files.push({
      path: relative,
      test: isTestScript(relative),
      capabilities: fileCapabilities,
    });
  }
  return {
    skillId: skill.id,
    sourceId: skill.sourceId,
    risk: skill.risk?.classification ?? null,
    declaredScripts: skill.requires?.scripts === true,
    declaredNetwork: skill.requires?.network === true,
    scriptFileCount: files.length,
    runtimeScriptFileCount: files.filter((file) => !file.test).length,
    testScriptFileCount: files.filter((file) => file.test).length,
    capabilities,
    evidence,
    files,
  };
}

function auditThirdParty(root, registry) {
  const sources = Object.entries(registry.sources ?? {}).map(([id, source]) => {
    const licensePath = source.licenseFile ? path.join(root, source.licenseFile) : null;
    const installedLicensePath = source.installedLicenseFile
      ? path.join(root, "core", source.installedLicenseFile)
      : null;
    const commitPresent = typeof source.commit === "string" && /^[0-9a-f]{40}$/.test(source.commit);
    const external = source.provenance !== "in-repository";
    const unpinned = external && !commitPresent;
    return {
      id,
      name: source.name,
      license: source.license,
      provenance: source.provenance,
      commit: source.commit ?? null,
      skillCount: source.skills?.length ?? 0,
      licensePresent: Boolean(licensePath && fs.existsSync(licensePath)),
      installedLicensePresent: Boolean(installedLicensePath && fs.existsSync(installedLicensePath)),
      pinned: !unpinned,
      unpinned,
      unpinnedKnown: unpinned ? KNOWN_UNPINNED_SOURCES.has(id) : true,
    };
  });
  const failures = [];
  for (const source of sources) {
    if (!KNOWN_PROVENANCE.has(source.provenance)) failures.push(`source ${source.id} has unknown provenance ${source.provenance}`);
    if (source.provenance !== "in-repository" && !source.pinned && !source.unpinnedKnown) {
      failures.push(`source ${source.id} is unpinned and not in the known snapshot allowlist`);
    }
    if (!source.licensePresent) failures.push(`source ${source.id} license file is missing`);
  }
  const skills = registry.skills
    .filter((skill) => registry.sources?.[skill.sourceId]?.provenance !== "in-repository")
    .filter((skill) => (skill.scripts?.length ?? 0) > 0)
    .map((skill) => scanSkillCapabilities(skill, { skillsRoot: path.join(root, "skills") }));
  const withRuntimeNetwork = skills
    .filter((skill) => skill.capabilities.network.runtime && !skill.declaredNetwork)
    .map((skill) => skill.skillId);
  const withScriptsAtLowRisk = skills
    .filter((skill) => skill.risk === "low" || !skill.declaredScripts)
    .map((skill) => skill.skillId);
  if (withScriptsAtLowRisk.length > 0) {
    failures.push(`script-bearing skills without a non-low risk or scripts declaration: ${withScriptsAtLowRisk.join(", ")}`);
  }
  return {
    sources,
    unpinnedSources: sources.filter((source) => source.unpinned).map((source) => source.id),
    skills,
    capabilityWarnings: {
      runtimeNetworkNotDeclared: withRuntimeNetwork,
    },
    failures,
  };
}

function registryAudit(root) {
  const coreHome = path.join(root, "core");
  let loaded;
  try {
    loaded = loadRegistry({ coreHome });
  } catch (error) {
    return {
      ok: false,
      failures: [error instanceof Error ? error.message : String(error)],
      registry: null,
    };
  }
  let built;
  try {
    built = buildRegistry({ root });
  } catch (error) {
    return {
      ok: false,
      failures: [error instanceof Error ? error.message : String(error)],
      registry: null,
    };
  }
  const current = JSON.stringify(built.registry) === JSON.stringify(loaded.registry);
  const integrity = verifyRegistryIntegrity(loaded.registry, { skillsDir: path.join(root, "skills") });
  const unregistered = listUnregisteredSkillDirectories(loaded.registry, path.join(root, "skills"));
  const failures = [];
  if (!current) failures.push("checked-in registry differs from the generated registry");
  if (!integrity.ok) failures.push(`registry integrity failures: ${integrity.failures.length} skill(s)`);
  if (unregistered.length > 0) failures.push(`skills directories missing from registry: ${unregistered.join(", ")}`);
  return {
    ok: failures.length === 0,
    failures,
    registry: {
      path: path.relative(root, loaded.path),
      hash: loaded.hash,
      total: loaded.registry.counts.total,
      active: loaded.registry.counts.active,
      retired: loaded.registry.counts.retired,
      sources: loaded.registry.counts.sources,
      current,
      integrity: {
        ok: integrity.ok,
        total: integrity.total,
        verified: integrity.verified,
        failures: integrity.failures.length,
      },
      unregisteredSkillDirectories: unregistered,
    },
  };
}

export function auditSupplyChain(options = {}) {
  const root = path.resolve(options.root ?? repoRoot);
  const pkg = readJson(path.join(root, "package.json"));
  const packageDependencies = {
    dependencies: pkg.dependencies ?? {},
    devDependencies: pkg.devDependencies ?? {},
    optionalDependencies: pkg.optionalDependencies ?? {},
    peerDependencies: pkg.peerDependencies ?? {},
  };
  const packageDependencyCount = Object.values(packageDependencies)
    .reduce((total, group) => total + Object.keys(group).length, 0);
  const manifests = auditPackageManifests(root);
  const runtimeScan = scanRuntimeFiles(root);
  const registry = registryAudit(root);
  const loaded = registry.registry ? loadRegistry({ coreHome: path.join(root, "core") }).registry : null;
  const thirdParty = loaded ? auditThirdParty(root, loaded) : {
    sources: [],
    unpinnedSources: [],
    skills: [],
    capabilityWarnings: { runtimeNetworkNotDeclared: [] },
    failures: ["registry unavailable"],
  };
  const failures = [];
  if (packageDependencyCount > 0) failures.push("root package declares dependencies");
  if (pkg.private !== true) failures.push("root package is not private");
  if (pkg.engines?.node !== ">=18") failures.push("root package does not keep the Node 18 floor");
  failures.push(...manifests.failures.map((failure) => `package manifest: ${failure}`));
  failures.push(...runtimeScan.findings.map((finding) => `runtime scan: ${finding.label} in ${finding.file}`));
  failures.push(...registry.failures.map((failure) => `registry: ${failure}`));
  failures.push(...thirdParty.failures.map((failure) => `third party: ${failure}`));
  return {
    schemaVersion: 1,
    root,
    package: {
      name: pkg.name,
      version: pkg.version,
      private: pkg.private === true,
      dependencyCount: packageDependencyCount,
      dependencies: packageDependencies,
      engines: pkg.engines ?? {},
    },
    manifests,
    runtimeScan,
    registry,
    thirdParty,
    warnings: thirdParty.unpinnedSources.map((source) => `source ${source} is an unpinned bundled snapshot`),
    gate: {
      passed: failures.length === 0,
      failures,
    },
  };
}

function printReport(report) {
  console.log("NCBPOWER AI SKILLS supply-chain audit");
  console.log(`Package: ${report.package.name}@${report.package.version}; dependencies=${report.package.dependencyCount}; private=${report.package.private}`);
  console.log(`Runtime scan: ${report.runtimeScan.files} file(s), ${report.runtimeScan.findings.length} finding(s)`);
  console.log(`Registry: ${report.registry.registry?.hash ?? "unavailable"}; integrity=${report.registry.registry?.integrity.ok ?? false}; current=${report.registry.registry?.current ?? false}`);
  console.log(`Third-party sources: ${report.thirdParty.sources.length}; script-bearing skills audited: ${report.thirdParty.skills.length}`);
  console.log(`Unpinned sources: ${report.thirdParty.unpinnedSources.join(", ") || "none"}`);
  console.log(`Runtime network capability without a declared requirement: ${report.thirdParty.capabilityWarnings.runtimeNetworkNotDeclared.join(", ") || "none"}`);
  for (const warning of report.warnings) console.log(`WARNING ${warning}`);
  for (const failure of report.gate.failures) console.log(`FAIL ${failure}`);
  console.log(`Gate: ${report.gate.passed ? "passed" : "failed"}`);
}

function main() {
  const options = { json: false, help: false, root: null };
  for (let index = 2; index < process.argv.length; index += 1) {
    const argument = process.argv[index];
    if (argument === "--json") options.json = true;
    else if (argument === "--help" || argument === "-h") options.help = true;
    else if (argument === "--root") {
      options.root = process.argv[++index];
      if (!options.root) throw new Error("--root requires a value");
    } else throw new Error(`Unknown argument: ${argument}`);
  }
  if (options.help) {
    console.log(`NCBPOWER AI SKILLS supply-chain audit

Usage:
  node scripts/audit-supply-chain.mjs [--json] [--root <dir>]

Checks dependency-free package manifests, the installed runtime's static import
surface, registry currentness and skill-tree integrity, third-party source
provenance/licenses, and script capabilities for third-party skills.
Exits non-zero when the audit gate fails.`);
    return;
  }
  const report = auditSupplyChain({ root: options.root ?? repoRoot });
  if (options.json) console.log(JSON.stringify(report, null, 2));
  else printReport(report);
  if (!report.gate.passed) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try {
    main();
  } catch (error) {
    console.error(`ERROR: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  }
}
