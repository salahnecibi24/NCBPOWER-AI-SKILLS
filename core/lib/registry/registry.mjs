import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { canonicalJson, expandHome, sha256 } from "../governance/util.mjs";

export const REGISTRY_SCHEMA_VERSION = 1;
export const REGISTRY_FILE_NAME = "skills-registry.json";
export const RISK_LEVELS = ["low", "medium", "high", "critical"];

function isString(value) {
  return typeof value === "string" && value.length > 0;
}

function isStringArray(value) {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function isHexDigest(value) {
  return typeof value === "string" && /^[0-9a-f]{64}$/.test(value);
}

function isInteger(value) {
  return Number.isInteger(value) && value >= 0;
}

const defaultCoreHome = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

export function registryPathFor(coreHome = defaultCoreHome) {
  return path.join(path.resolve(coreHome), REGISTRY_FILE_NAME);
}

export function computeRegistryHash(registry) {
  const { registryHash: _ignored, ...content } = registry;
  return sha256(canonicalJson(content));
}

export function validateRegistry(registry, options = {}) {
  const errors = [];
  const fail = (message) => errors.push(message);
  if (!registry || typeof registry !== "object" || Array.isArray(registry)) {
    return ["registry must be a JSON object"];
  }
  if (registry.schemaVersion !== REGISTRY_SCHEMA_VERSION) {
    fail(`registry.schemaVersion must be ${REGISTRY_SCHEMA_VERSION}`);
  }
  if (!registry.sources || typeof registry.sources !== "object" || Array.isArray(registry.sources)) {
    fail("registry.sources must be an object");
  }
  if (!Array.isArray(registry.skills) || registry.skills.length === 0) {
    fail("registry.skills must be a non-empty array");
    return errors;
  }
  if (!isInteger(registry.counts?.total)) fail("registry.counts.total must be a non-negative integer");
  if (!isInteger(registry.counts?.active)) fail("registry.counts.active must be a non-negative integer");
  if (!isInteger(registry.counts?.retired)) fail("registry.counts.retired must be a non-negative integer");
  if (isInteger(registry.counts?.total) && registry.counts.total !== registry.skills.length) {
    fail("registry.counts.total does not match the number of skills");
  }
  if (isInteger(registry.counts?.active) && registry.counts.active !== registry.skills.filter((skill) => skill?.status === "active").length) {
    fail("registry.counts.active does not match active skills");
  }
  if (isInteger(registry.counts?.retired) && registry.counts.retired !== registry.skills.filter((skill) => skill?.status === "retired").length) {
    fail("registry.counts.retired does not match retired skills");
  }

  const ids = new Set();
  const byId = new Map();
  for (const [index, skill] of registry.skills.entries()) {
    const label = skill?.id || `skills[${index}]`;
    if (!skill || typeof skill !== "object" || Array.isArray(skill)) {
      fail(`${label} must be an object`);
      continue;
    }
    if (!isString(skill.id)) {
      fail(`${label}.id must be a non-empty string`);
      continue;
    }
    if (ids.has(skill.id)) fail(`duplicate skill id "${skill.id}"`);
    ids.add(skill.id);
    byId.set(skill.id, skill);
    if (skill.name !== skill.id) fail(`${skill.id}.name must equal its id`);
    if (!["active", "retired"].includes(skill.status)) fail(`${skill.id}.status must be active or retired`);
    if (!["model", "user"].includes(skill.activation)) fail(`${skill.id}.activation must be model or user`);
    if (skill.status === "retired" && skill.activation !== "user") fail(`${skill.id} is retired and must be user-only`);
    if (skill.status === "active" && !skill.description) fail(`${skill.id}.description is required`);
    if (skill.description && (typeof skill.description !== "string" || skill.description.length > 1024)) {
      fail(`${skill.id}.description must be at most 1024 characters`);
    }
    if (skill.status === "active" && skill.id.length > 64) fail(`${skill.id} exceeds the 64-character skill name limit`);
    if (!isString(skill.path) || skill.path !== `skills/${skill.id}`) fail(`${skill.id}.path must be skills/${skill.id}`);
    if (!isString(skill.sourceId) || !registry.sources?.[skill.sourceId]) fail(`${skill.id}.sourceId is not a known source`);
    if (!isStringArray(skill.domains) || skill.domains.length === 0) fail(`${skill.id}.domains must be a non-empty string array`);
    if (!isStringArray(skill.taskTypes) || skill.taskTypes.length === 0) fail(`${skill.id}.taskTypes must be a non-empty string array`);
    if (!isStringArray(skill.stack)) fail(`${skill.id}.stack must be a string array`);
    if (!isStringArray(skill.keywords)) fail(`${skill.id}.keywords must be a string array`);
    if (!RISK_LEVELS.includes(skill.risk?.classification)) fail(`${skill.id}.risk.classification is invalid`);
    if (!isStringArray(skill.risk?.reasons)) fail(`${skill.id}.risk.reasons must be a string array`);
    if (typeof skill.routingEligible !== "boolean") fail(`${skill.id}.routingEligible must be a boolean`);
    if (skill.status === "retired") {
      if (skill.routingEligible) fail(`${skill.id} is retired and must not be routing-eligible`);
      if (!isString(skill.replacement)) fail(`${skill.id} is retired and must name a replacement`);
      if (skill.replacement === skill.id) fail(`${skill.id} cannot replace itself`);
    }
    if (!skill.requires || typeof skill.requires !== "object") {
      fail(`${skill.id}.requires must be an object`);
    } else {
      if (typeof skill.requires.network !== "boolean") fail(`${skill.id}.requires.network must be a boolean`);
      if (typeof skill.requires.scripts !== "boolean") fail(`${skill.id}.requires.scripts must be a boolean`);
      if (!isStringArray(skill.requires.tools)) fail(`${skill.id}.requires.tools must be a string array`);
    }
    const cost = skill.contextCost;
    if (!cost || typeof cost !== "object") {
      fail(`${skill.id}.contextCost must be an object`);
    } else {
      for (const field of ["skillMdBytes", "estimatedTokens", "totalBytes", "fileCount", "referenceCount", "referenceBytes", "scriptCount", "scriptBytes"]) {
        if (!isInteger(cost[field])) fail(`${skill.id}.contextCost.${field} must be a non-negative integer`);
      }
    }
    const integrity = skill.integrity;
    if (!integrity || typeof integrity !== "object") {
      fail(`${skill.id}.integrity must be an object`);
    } else {
      if (!isHexDigest(integrity.skillMdSha256)) fail(`${skill.id}.integrity.skillMdSha256 must be a sha256 hex digest`);
      if (!isHexDigest(integrity.treeSha256)) fail(`${skill.id}.integrity.treeSha256 must be a sha256 hex digest`);
      if (!isInteger(integrity.fileCount)) fail(`${skill.id}.integrity.fileCount must be a non-negative integer`);
    }
    if (!Array.isArray(skill.references)) fail(`${skill.id}.references must be an array`);
    if (!Array.isArray(skill.scripts)) fail(`${skill.id}.scripts must be an array`);
    if (!isStringArray(skill.conflicts)) fail(`${skill.id}.conflicts must be a string array`);
    if (skill.conflicts?.includes(skill.id)) fail(`${skill.id} cannot conflict with itself`);
    if (skill.overlapGroup !== null && skill.overlapGroup !== undefined && !isString(skill.overlapGroup)) {
      fail(`${skill.id}.overlapGroup must be a string or null`);
    }
  }

  for (const skill of registry.skills) {
    for (const other of skill.conflicts ?? []) {
      if (!ids.has(other)) fail(`${skill.id}.conflicts references unknown skill "${other}"`);
    }
    if (skill.replacement && !ids.has(skill.replacement)) {
      fail(`${skill.id}.replacement references unknown skill "${skill.replacement}"`);
    }
  }
  for (const [sourceId, source] of Object.entries(registry.sources ?? {})) {
    if (!source || typeof source !== "object") {
      fail(`source "${sourceId}" must be an object`);
      continue;
    }
    if (!isString(source.name) || !isString(source.upstream) || !isString(source.license)) {
      fail(`source "${sourceId}" needs name, upstream, and license`);
    }
    if (!isString(source.installedLicenseFile)) {
      fail(`source "${sourceId}" needs installedLicenseFile`);
    }
    if (!isStringArray(source.skills)) fail(`source "${sourceId}".skills must be a string array`);
    for (const skillId of source.skills ?? []) {
      if (!ids.has(skillId)) fail(`source "${sourceId}" lists unknown skill "${skillId}"`);
      else if (byId.get(skillId)?.sourceId !== sourceId) fail(`source "${sourceId}" does not match ${skillId}.sourceId`);
    }
  }
  for (const skill of registry.skills) {
    if (skill.sourceId && !registry.sources?.[skill.sourceId]?.skills?.includes(skill.id)) {
      fail(`${skill.id} is not listed in source ${skill.sourceId}`);
    }
  }
  if (options.verifyHash !== false && registry.registryHash && registry.registryHash !== computeRegistryHash(registry)) {
    fail("registryHash does not match the registry content");
  }
  return errors;
}

export function verifyRegistryHash(registry) {
  return registry?.registryHash === computeRegistryHash(registry);
}

export function loadRegistry(options = {}) {
  const registryFile = options.registryPath
    ? path.resolve(expandHome(options.registryPath))
    : registryPathFor(options.coreHome);
  if (!fs.existsSync(registryFile)) {
    throw new Error(`Skill registry not found at ${registryFile}. Run scripts/build-registry.mjs or install the core payload.`);
  }
  let registry;
  try {
    registry = JSON.parse(fs.readFileSync(registryFile, "utf8").replace(/^\uFEFF/, ""));
  } catch (error) {
    throw new Error(`Could not parse skill registry ${registryFile}: ${error instanceof Error ? error.message : String(error)}`);
  }
  const errors = validateRegistry(registry, { verifyHash: options.verifyHash !== false });
  if (errors.length > 0) {
    throw new Error(`Invalid skill registry ${registryFile}: ${errors.join("; ")}`);
  }
  if (options.verifyHash !== false && !verifyRegistryHash(registry)) {
    throw new Error(`Skill registry ${registryFile} failed its registryHash check. Rebuild it with scripts/build-registry.mjs.`);
  }
  return {
    registry,
    path: registryFile,
    hash: registry.registryHash,
  };
}

export function registrySummary(registry) {
  return {
    schemaVersion: registry.schemaVersion,
    hash: registry.registryHash,
    total: registry.counts?.total ?? registry.skills?.length ?? 0,
    active: registry.counts?.active ?? 0,
    retired: registry.counts?.retired ?? 0,
    sources: Object.keys(registry.sources ?? {}).length,
    risk: registry.counts?.risk ?? {},
    vocabulary: registry.vocabulary ?? {},
  };
}
