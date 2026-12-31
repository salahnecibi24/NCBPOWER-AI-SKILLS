#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import {
  REGISTRY_SCHEMA_VERSION,
  computeRegistryHash,
  validateRegistry,
} from "../core/lib/registry/registry.mjs";

const SCRIPT_EXTENSIONS = new Set([".sh", ".ps1", ".py", ".js", ".mjs", ".cjs", ".ts", ".rb", ".pl"]);
const RISK_VALUES = new Set(["low", "medium", "high", "critical"]);

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/, ""));
}

function sha256File(filePath) {
  return createHash("sha256").update(fs.readFileSync(filePath)).digest("hex");
}

function parseScalar(value) {
  const trimmed = value.trim();
  if (trimmed.startsWith("\"")) {
    try {
      return JSON.parse(trimmed);
    } catch {
      return trimmed.slice(1, -1);
    }
  }
  if (trimmed.startsWith("'") && trimmed.endsWith("'")) {
    return trimmed.slice(1, -1).replace(/''/g, "'");
  }
  return trimmed;
}

function parseFrontmatter(text) {
  const normalized = text.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
  const match = normalized.match(/^---\n([\s\S]*?)\n---/);
  if (!match) return {};
  const lines = match[1].split("\n");
  const data = {};
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    const entry = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (!entry) continue;
    const key = entry[1];
    const raw = entry[2].trim();
    if (["description", "name", "disable-model-invocation"].includes(key) === false) continue;
    if (raw === ">" || raw === ">-" || raw === "|" || raw === "|-") {
      const folded = raw.startsWith(">");
      const block = [];
      let cursor = index + 1;
      while (cursor < lines.length) {
        const next = lines[cursor];
        if (next.trim() === "") {
          block.push("");
          cursor += 1;
          continue;
        }
        if (!/^\s+/.test(next)) break;
        block.push(next.replace(/^\s+/, ""));
        cursor += 1;
      }
      index = cursor - 1;
      while (block.length > 0 && block[block.length - 1] === "") block.pop();
      data[key] = folded ? block.join(" ").replace(/\s+/g, " ").trim() : block.join("\n").trim();
      continue;
    }
    data[key] = parseScalar(raw);
  }
  return data;
}

function walkFiles(directory, relative = "") {
  const result = [];
  const entries = fs.readdirSync(path.join(directory, relative), { withFileTypes: true })
    .sort((left, right) => left.name.localeCompare(right.name));
  for (const entry of entries) {
    const next = relative ? `${relative}/${entry.name}` : entry.name;
    const absolute = path.join(directory, next);
    if (entry.isSymbolicLink()) {
      throw new Error(`symbolic link inside a skill is not supported by the registry: ${absolute}`);
    }
    if (entry.isDirectory()) {
      result.push(...walkFiles(directory, next));
    } else if (entry.isFile()) {
      result.push({ path: next, bytes: fs.statSync(absolute).size, absolute });
    }
  }
  return result;
}

function isScript(relativePath) {
  const segments = relativePath.split("/");
  if (segments.length > 1 && segments[0] === "scripts") return true;
  if (segments.length !== 1) return false;
  return SCRIPT_EXTENSIONS.has(path.extname(relativePath).toLowerCase());
}

function treeIntegrity(files) {
  const digest = createHash("sha256");
  for (const file of files) {
    digest.update(`${file.path}\0${sha256File(file.absolute)}\n`);
  }
  return digest.digest("hex");
}

function validateSourceAndTaxonomy(root, directories, sources, taxonomy) {
  const errors = [];
  const directorySet = new Set(directories);
  const listed = new Map();
  for (const [sourceId, source] of Object.entries(sources.sources ?? {})) {
    for (const skillId of source.skills ?? []) {
      if (listed.has(skillId)) {
        errors.push(`skill "${skillId}" is listed by both "${listed.get(skillId)}" and "${sourceId}"`);
      }
      listed.set(skillId, sourceId);
      if (!directorySet.has(skillId)) errors.push(`source "${sourceId}" lists missing skills/${skillId}`);
    }
    if (source.licenseFile && !fs.existsSync(path.join(root, source.licenseFile))) {
      errors.push(`source "${sourceId}" references missing license file ${source.licenseFile}`);
    }
  }
  for (const skillId of directories) {
    if (!listed.has(skillId)) errors.push(`skills/${skillId} is not assigned to a source`);
    if (!taxonomy.skills?.[skillId]) errors.push(`taxonomy is missing skills.${skillId}`);
  }
  for (const skillId of Object.keys(taxonomy.skills ?? {})) {
    if (!directorySet.has(skillId)) errors.push(`taxonomy lists missing skills/${skillId}`);
  }
  for (const [index, pair] of (taxonomy.routing?.conflicts ?? []).entries()) {
    if (!Array.isArray(pair) || pair.length !== 2) {
      errors.push(`routing.conflicts[${index}] must contain exactly two skill ids`);
      continue;
    }
    for (const skillId of pair) {
      if (!directorySet.has(skillId)) errors.push(`routing.conflicts[${index}] references missing skills/${skillId}`);
    }
  }
  for (const [group, members] of Object.entries(taxonomy.routing?.overlapGroups ?? {})) {
    for (const skillId of members) {
      if (!directorySet.has(skillId)) errors.push(`routing.overlapGroups.${group} references missing skills/${skillId}`);
    }
  }
  for (const [alias, replacement] of Object.entries(taxonomy.aliases ?? {})) {
    if (!directorySet.has(alias)) errors.push(`alias "${alias}" has no skills/${alias} directory`);
    if (!directorySet.has(replacement.replacement)) {
      errors.push(`alias "${alias}" replacement "${replacement.replacement}" is missing`);
    }
  }
  return errors;
}

export function buildRegistry(options = {}) {
  const root = path.resolve(options.root ?? path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."));
  const sources = readJson(path.join(root, "registry", "sources.json"));
  const taxonomy = readJson(path.join(root, "registry", "taxonomy.json"));
  const skillsRoot = path.join(root, "skills");
  const directories = fs.readdirSync(skillsRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && fs.existsSync(path.join(skillsRoot, entry.name, "SKILL.md")))
    .map((entry) => entry.name)
    .sort((left, right) => left.localeCompare(right));

  const errors = validateSourceAndTaxonomy(root, directories, sources, taxonomy);
  if (errors.length > 0) throw new Error(`Registry inputs are inconsistent:\n- ${errors.join("\n- ")}`);

  const sourceBySkill = new Map();
  for (const [sourceId, source] of Object.entries(sources.sources)) {
    for (const skillId of source.skills) sourceBySkill.set(skillId, sourceId);
  }
  const conflictsById = new Map();
  for (const [left, right] of taxonomy.routing?.conflicts ?? []) {
    if (left === right) throw new Error(`routing.conflicts cannot pair "${left}" with itself`);
    if (!conflictsById.has(left)) conflictsById.set(left, new Set());
    if (!conflictsById.has(right)) conflictsById.set(right, new Set());
    conflictsById.get(left).add(right);
    conflictsById.get(right).add(left);
  }
  const overlapBySkill = new Map();
  for (const [group, members] of Object.entries(taxonomy.routing?.overlapGroups ?? {})) {
    for (const skillId of members) {
      if (overlapBySkill.has(skillId) && overlapBySkill.get(skillId) !== group) {
        throw new Error(`${skillId} belongs to both overlap groups ${overlapBySkill.get(skillId)} and ${group}`);
      }
      overlapBySkill.set(skillId, group);
    }
  }

  const skills = [];
  for (const skillId of directories) {
    const directory = path.join(skillsRoot, skillId);
    const skillFile = path.join(directory, "SKILL.md");
    const text = fs.readFileSync(skillFile, "utf8");
    const frontmatter = parseFrontmatter(text);
    const description = String(frontmatter.description ?? "").replace(/\s+/g, " ").trim();
    const taxonomyEntry = taxonomy.skills[skillId];
    const aliasEntry = taxonomy.aliases?.[skillId];
    const retired = Boolean(frontmatter["disable-model-invocation"]) || Boolean(aliasEntry);
    if (frontmatter.name !== skillId) {
      throw new Error(`skills/${skillId}/SKILL.md declares name "${frontmatter.name ?? ""}"`);
    }
    if (!description) throw new Error(`skills/${skillId}/SKILL.md has no description`);
    if (description.length > 1024) throw new Error(`skills/${skillId}/SKILL.md description exceeds 1024 characters`);
    if (!RISK_VALUES.has(taxonomyEntry.risk)) throw new Error(`${skillId} needs a valid taxonomy risk`);
    for (const domain of taxonomyEntry.domains ?? []) {
      if (!taxonomy.vocabulary.domains.includes(domain)) throw new Error(`${skillId} uses unknown domain "${domain}"`);
    }
    for (const taskType of taxonomyEntry.taskTypes ?? []) {
      if (!taxonomy.vocabulary.taskTypes.includes(taskType)) throw new Error(`${skillId} uses unknown task type "${taskType}"`);
    }
    for (const stack of taxonomyEntry.stack ?? []) {
      if (!taxonomy.vocabulary.stack.includes(stack)) throw new Error(`${skillId} uses unknown stack "${stack}"`);
    }

    const files = walkFiles(directory);
    const referenceFiles = files
      .filter((file) => file.path !== "SKILL.md" && file.path.toLowerCase().endsWith(".md"))
      .map((file) => ({ path: file.path, bytes: file.bytes }));
    const scriptFiles = files.filter((file) => isScript(file.path));
    if (scriptFiles.length > 0 && taxonomyEntry.risk === "low") {
      throw new Error(`${skillId} ships script files; classify it at least medium risk or remove the scripts`);
    }

    const skillMdBytes = fs.statSync(skillFile).size;
    const totalBytes = files.reduce((sum, file) => sum + file.bytes, 0);
    const referenceBytes = referenceFiles.reduce((sum, file) => sum + file.bytes, 0);
    const scriptBytes = scriptFiles.reduce((sum, file) => sum + file.bytes, 0);
    const conflicts = [...(conflictsById.get(skillId) ?? [])].sort((left, right) => left.localeCompare(right));
    const requires = taxonomyEntry.requires ?? {};
    const entry = {
      id: skillId,
      name: skillId,
      description,
      status: retired ? "retired" : "active",
      activation: retired ? "user" : "model",
      path: `skills/${skillId}`,
      sourceId: sourceBySkill.get(skillId),
      domains: [...(taxonomyEntry.domains ?? [])].sort((left, right) => left.localeCompare(right)),
      taskTypes: [...(taxonomyEntry.taskTypes ?? [])].sort((left, right) => left.localeCompare(right)),
      stack: [...(taxonomyEntry.stack ?? [])].sort((left, right) => left.localeCompare(right)),
      keywords: [...(taxonomyEntry.keywords ?? [])],
      risk: {
        classification: taxonomyEntry.risk,
        reasons: [...(taxonomyEntry.riskReasons ?? [])],
      },
      routingEligible: !retired && taxonomyEntry.routingEligible !== false,
      replacement: aliasEntry?.replacement ?? null,
      mode: aliasEntry?.mode ?? null,
      overlapGroup: overlapBySkill.get(skillId) ?? null,
      conflicts,
      requires: {
        network: requires.network === true,
        scripts: scriptFiles.length > 0,
        tools: [...(requires.tools ?? [])],
      },
      contextCost: {
        skillMdBytes,
        estimatedTokens: Math.ceil(skillMdBytes / 4),
        totalBytes,
        fileCount: files.length,
        referenceCount: referenceFiles.length,
        referenceBytes,
        scriptCount: scriptFiles.length,
        scriptBytes,
      },
      integrity: {
        skillMdSha256: sha256File(skillFile),
        treeSha256: treeIntegrity(files),
        fileCount: files.length,
      },
      references: referenceFiles,
      scripts: scriptFiles.map((file) => file.path),
    };
    skills.push(entry);
  }

  const skillById = new Map(skills.map((skill) => [skill.id, skill]));
  for (const skill of skills) {
    if (skill.status === "retired" && !skillById.get(skill.replacement)) {
      throw new Error(`${skill.id} replacement ${skill.replacement} is missing`);
    }
  }

  const sourceEntries = {};
  for (const [sourceId, source] of Object.entries(sources.sources)) {
    sourceEntries[sourceId] = {
      ...source,
      skillCount: source.skills.length,
    };
  }
  const riskCounts = {};
  for (const level of RISK_VALUES) riskCounts[level] = 0;
  for (const skill of skills) riskCounts[skill.risk.classification] += 1;

  const registry = {
    schemaVersion: REGISTRY_SCHEMA_VERSION,
    generator: "scripts/build-registry.mjs",
    generatedFrom: {
      sources: "registry/sources.json",
      taxonomy: "registry/taxonomy.json",
    },
    integrityAlgorithm: "sha256",
    contextCostMethod: "estimatedTokens = ceil(SKILL.md UTF-8 bytes / 4); an estimate, not a tokenizer count",
    sources: sourceEntries,
    vocabulary: taxonomy.vocabulary,
    routing: {
      minPrimaryScore: taxonomy.routing.minPrimaryScore,
      minSupportingScore: taxonomy.routing.minSupportingScore,
      maxSupporting: taxonomy.routing.maxSupporting,
      highConfidence: taxonomy.routing.highConfidence,
      mediumConfidence: taxonomy.routing.mediumConfidence,
      conflicts: taxonomy.routing.conflicts,
      overlapGroups: taxonomy.routing.overlapGroups,
    },
    aliases: taxonomy.aliases ?? {},
    counts: {
      total: skills.length,
      active: skills.filter((skill) => skill.status === "active").length,
      retired: skills.filter((skill) => skill.status === "retired").length,
      modelInvocable: skills.filter((skill) => skill.activation === "model").length,
      userOnly: skills.filter((skill) => skill.activation === "user").length,
      routingEligible: skills.filter((skill) => skill.routingEligible).length,
      sources: Object.keys(sourceEntries).length,
      risk: riskCounts,
    },
    skills,
  };
  const hash = computeRegistryHash(registry);
  registry.registryHash = hash;
  const validation = validateRegistry(registry);
  if (validation.length > 0) {
    throw new Error(`Generated registry is invalid:\n- ${validation.join("\n- ")}`);
  }
  return { registry, hash };
}

function main() {
  const args = process.argv.slice(2);
  let root = null;
  let check = false;
  let out = null;
  for (let index = 0; index < args.length; index += 1) {
    const argument = args[index];
    if (argument === "--check") check = true;
    else if (argument === "--root") root = args[++index];
    else if (argument === "--out") out = args[++index];
    else if (argument === "--help") {
      console.log("Usage: node scripts/build-registry.mjs [--root <dir>] [--out <file>] [--check]");
      return;
    } else {
      throw new Error(`Unknown argument: ${argument}`);
    }
  }
  const resolvedRoot = path.resolve(root ?? path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."));
  const target = path.resolve(out ?? path.join(resolvedRoot, "core", "skills-registry.json"));
  const { registry, hash } = buildRegistry({ root: resolvedRoot });
  const text = `${JSON.stringify(registry, null, 2)}\n`;
  if (check) {
    const current = fs.existsSync(target) ? fs.readFileSync(target, "utf8") : "";
    if (current !== text) {
      console.error(`Registry is stale: ${target}. Run node scripts/build-registry.mjs.`);
      process.exitCode = 1;
      return;
    }
    console.log(`Registry is current: ${target}`);
    console.log(`hash=${hash} total=${registry.counts.total} active=${registry.counts.active} retired=${registry.counts.retired}`);
    return;
  }
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, text, "utf8");
  console.log(`Wrote ${target}`);
  console.log(`hash=${hash} total=${registry.counts.total} active=${registry.counts.active} retired=${registry.counts.retired} sources=${registry.counts.sources}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (error) {
    console.error(`ERROR: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  }
}
