import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createBudget, estimateTokensFromBytes, ContextBudgetError } from "./budget.mjs";
import { loadRegistry } from "../registry/registry.mjs";
import { canonicalJson, sha256 } from "../governance/util.mjs";
import { stem, tokensFor } from "../text.mjs";

const DEFAULT_CORE_HOME = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

export const CONTEXT_LEVELS = [0, 1, 2, 3];
export const DEFAULT_CONTEXT_BUDGET = 12000;
export const DEFAULT_MAX_REFERENCES = 3;
export const DEFAULT_REFERENCE_SCAN_BYTES = 8192;

export class ContextIntegrityError extends Error {
  constructor(message, details = {}) {
    super(message);
    this.name = "ContextIntegrityError";
    this.details = details;
  }
}

function defaultIo() {
  return {
    readFile(filePath) {
      return fs.readFileSync(filePath, "utf8");
    },
    readFilePrefix(filePath, maxBytes) {
      const descriptor = fs.openSync(filePath, "r");
      try {
        const buffer = Buffer.alloc(maxBytes);
        const bytes = fs.readSync(descriptor, buffer, 0, maxBytes, 0);
        return buffer.subarray(0, bytes).toString("utf8");
      } finally {
        fs.closeSync(descriptor);
      }
    },
  };
}

function readPrefix(io, filePath, maxBytes) {
  if (typeof io.readFilePrefix === "function") return io.readFilePrefix(filePath, maxBytes);
  const text = io.readFile(filePath);
  return Buffer.from(text, "utf8").subarray(0, maxBytes).toString("utf8");
}

function relativePath(base, target) {
  return path.relative(base, target).split(path.sep).join("/");
}

function resolveInside(base, relative, label) {
  if (typeof relative !== "string" || relative.length === 0) {
    throw new Error(`${label} needs a non-empty relative path.`);
  }
  if (path.isAbsolute(relative)) {
    throw new Error(`${label} must be relative: ${relative}`);
  }
  const baseResolved = path.resolve(base);
  const target = path.resolve(baseResolved, relative);
  const difference = path.relative(baseResolved, target);
  if (difference === "" || difference.startsWith("..") || path.isAbsolute(difference)) {
    throw new Error(`${label} escapes its root: ${relative}`);
  }
  return target;
}

function resolveSkillsRoot(coreHome, entry, options) {
  if (options.skillsDir) return path.resolve(options.skillsDir);
  const installed = path.join(coreHome, "skills");
  if (fs.existsSync(path.join(installed, entry.id, "SKILL.md"))) return installed;
  if (path.basename(coreHome).toLowerCase() === "core") {
    const source = path.join(path.resolve(coreHome, ".."), "skills");
    if (fs.existsSync(path.join(source, entry.id, "SKILL.md"))) return source;
  }
  return installed;
}

function blockHash(content) {
  return sha256(typeof content === "string" ? content : canonicalJson(content));
}

function tokenSet(text) {
  return new Set(tokensFor(text).map(stem));
}

function referenceScore(reference, prefix, taskStems) {
  const pathStems = tokenSet(reference.path);
  const contentStems = tokenSet(prefix);
  const overlap = new Set([...taskStems].filter((token) => pathStems.has(token) || contentStems.has(token)));
  const pathOverlap = [...taskStems].filter((token) => pathStems.has(token));
  return {
    score: overlap.size * 2 + pathOverlap.length * 2,
    overlap: overlap.size,
    pathOverlap: pathOverlap.length,
  };
}

function describeReference(reference, score, extra = {}) {
  return {
    path: reference.path,
    bytes: reference.bytes,
    relevance: score.score,
    overlap: score.overlap,
    pathOverlap: score.pathOverlap,
    ...extra,
  };
}

function formatContextSummary(result) {
  const lines = [
    `Context level ${result.level} for ${result.skillId}`,
    `Budget: ${result.budget.usedTokens}/${result.budget.limitTokens} estimated tokens (${result.budget.remainingTokens} remaining)`,
    `Body loaded: ${result.body ? "yes" : "no"}; references loaded: ${result.references.length}; omitted: ${result.omittedReferences.length}`,
    `Cache order: ${result.cache.order.join(" -> ")}; prefix ${result.cache.prefixHash.slice(0, 12)}; context ${result.cache.contextHash.slice(0, 12)}`,
  ];
  if (result.body) lines.push(`Body: ${result.body.path} (${result.body.bytes} bytes, ${result.body.tokens} estimated tokens)`);
  for (const reference of result.references) {
    lines.push(`Reference: ${reference.path} (${reference.bytes} bytes, ${reference.tokens} estimated tokens, relevance ${reference.relevance})`);
  }
  if (result.omittedReferences.length > 0) {
    lines.push(`Omitted: ${result.omittedReferences.map((reference) => `${reference.path} [${reference.reason}]`).join(", ")}`);
  }
  return lines.join("\n");
}

export function loadSkillContext(options = {}) {
  const level = options.level === undefined ? 0 : Number(options.level);
  if (!CONTEXT_LEVELS.includes(level)) throw new Error(`Context level must be one of: ${CONTEXT_LEVELS.join(", ")}.`);
  const skillId = String(options.skillId ?? "").trim();
  if (!skillId) throw new Error("loadSkillContext requires skillId.");
  const coreHome = path.resolve(options.coreHome ?? DEFAULT_CORE_HOME);
  const loaded = options.registry
    ? { registry: options.registry, path: options.registryPath ?? null, hash: options.registry.registryHash ?? null }
    : loadRegistry({ coreHome, registryPath: options.registryPath });
  const registry = loaded.registry;
  const entry = registry.skills?.find((skill) => skill.id === skillId);
  if (!entry) throw new Error(`Skill "${skillId}" is not in the registry.`);
  if (entry.status !== "active") throw new Error(`Skill "${skillId}" is ${entry.status}; only active skills can be loaded into context.`);

  const io = options.io ?? defaultIo();
  const task = String(options.task ?? "");
  const taskStems = tokenSet(task);
  const budget = createBudget(options.budgetTokens ?? DEFAULT_CONTEXT_BUDGET);
  const maxReferences = options.maxReferences ?? DEFAULT_MAX_REFERENCES;
  const scanBytes = options.referenceScanBytes ?? DEFAULT_REFERENCE_SCAN_BYTES;
  const skillsRoot = resolveSkillsRoot(coreHome, entry, options);
  const skillDirectory = resolveInside(skillsRoot, entry.id, "Skill directory");
  const metadata = {
    id: entry.id,
    name: entry.name,
    description: entry.description,
    status: entry.status,
    sourceId: entry.sourceId,
    domains: entry.domains,
    taskTypes: entry.taskTypes,
    stack: entry.stack,
    keywords: entry.keywords,
    risk: entry.risk,
    requires: entry.requires,
    contextCost: entry.contextCost,
    integrity: entry.integrity,
    availableReferences: entry.references.length,
  };
  const metadataBytes = Buffer.byteLength(canonicalJson(metadata), "utf8");
  const metadataTokens = estimateTokensFromBytes(metadataBytes);
  budget.add(metadataTokens, "metadata");
  const blocks = [{
    kind: "metadata",
    bytes: metadataBytes,
    tokens: metadataTokens,
    hash: blockHash(metadata),
  }];
  const read = {
    files: [],
    scannedReferenceFiles: 0,
    scanBytes: 0,
  };
  const baseResult = {
    schemaVersion: 1,
    skillId,
    level,
    taskHash: task ? sha256(task) : null,
    metadata,
    body: null,
    references: [],
    omittedReferences: [],
    blocks,
    budget: budget.report({
      method: "ceil(utf8 bytes / 4); estimate",
      metadataTokens,
      bodyTokens: 0,
      referenceTokens: 0,
    }),
    cache: {
      order: ["metadata", "body", "references"],
      prefixHash: blockHash(metadata),
      contextHash: blockHash([{ kind: "metadata", hash: blockHash(metadata) }]),
      stablePrefixBlocks: 1,
    },
    read,
    integrity: null,
  };

  if (level === 0) {
    return {
      ...baseResult,
      cache: {
        ...baseResult.cache,
        contextHash: blockHash(blocks.map((block) => ({ kind: block.kind, hash: block.hash }))),
      },
    };
  }

  const bodyFile = resolveInside(skillDirectory, "SKILL.md", "Skill body path");
  const bodyText = io.readFile(bodyFile);
  const bodyBytes = Buffer.byteLength(bodyText, "utf8");
  const bodyTokens = estimateTokensFromBytes(bodyBytes);
  const bodyHash = sha256(Buffer.from(bodyText, "utf8"));
  const integrity = entry.integrity?.skillMdSha256
    ? { expected: entry.integrity.skillMdSha256, actual: bodyHash, ok: bodyHash === entry.integrity.skillMdSha256 }
    : null;
  if (options.verifyBodyIntegrity !== false && integrity && !integrity.ok) {
    throw new ContextIntegrityError(
      `Skill body for "${skillId}" does not match its registry integrity hash.`,
      { skillId, file: relativePath(coreHome, bodyFile), expected: integrity.expected, actual: integrity.actual },
    );
  }
  try {
    budget.add(bodyTokens, "skill body");
  } catch (error) {
    if (error instanceof ContextBudgetError) {
      throw new ContextBudgetError(
        `Skill body for "${skillId}" needs ${bodyTokens} estimated tokens but the budget has ${budget.remainingTokens} remaining. Raise --budget.`,
        { skillId, ...error.details },
      );
    }
    throw error;
  }
  blocks.push({ kind: "body", path: "SKILL.md", bytes: bodyBytes, tokens: bodyTokens, hash: bodyHash });
  read.files.push({ path: relativePath(coreHome, bodyFile), kind: "body", bytes: bodyBytes });
  const body = { path: "SKILL.md", bytes: bodyBytes, tokens: bodyTokens, hash: bodyHash, content: bodyText };
  baseResult.body = body;

  if (level >= 1) {
    baseResult.cache = {
      ...baseResult.cache,
      prefixHash: blockHash([
        { kind: "metadata", hash: blocks[0].hash },
        { kind: "body", hash: bodyHash },
      ]),
      stablePrefixBlocks: 2,
    };
  }

  if (level >= 2 && entry.references.length > 0) {
    const scored = [];
    for (const reference of entry.references) {
      const file = resolveInside(skillDirectory, reference.path, "Reference path");
      const prefix = readPrefix(io, file, scanBytes);
      read.scannedReferenceFiles += 1;
      read.scanBytes += Buffer.byteLength(prefix, "utf8");
      scored.push({ reference, file, ...referenceScore(reference, prefix, taskStems) });
    }
    scored.sort((left, right) => right.score - left.score || left.reference.path.localeCompare(right.reference.path));
    const threshold = taskStems.size > 0 ? 1 : 0;
    let selectedCount = 0;
    for (const candidate of scored) {
      if (level === 2 && candidate.score < threshold) {
        baseResult.omittedReferences.push(describeReference(candidate.reference, candidate, { reason: "not-relevant" }));
        continue;
      }
      if (level === 2 && selectedCount >= maxReferences) {
        baseResult.omittedReferences.push(describeReference(candidate.reference, candidate, { reason: "limit" }));
        continue;
      }
      const content = io.readFile(candidate.file);
      const bytes = Buffer.byteLength(content, "utf8");
      const tokens = estimateTokensFromBytes(bytes);
      if (!budget.canFit(tokens)) {
        baseResult.omittedReferences.push(describeReference(candidate.reference, candidate, { reason: "budget", bytes, tokens }));
        continue;
      }
      budget.add(tokens, `reference ${candidate.reference.path}`);
      const hash = sha256(Buffer.from(content, "utf8"));
      selectedCount += 1;
      blocks.push({
        kind: "reference",
        path: candidate.reference.path,
        bytes,
        tokens,
        relevance: candidate.score,
        hash,
      });
      read.files.push({ path: relativePath(coreHome, candidate.file), kind: "reference", bytes });
      baseResult.references.push({
        ...describeReference(candidate.reference, candidate),
        bytes,
        tokens,
        hash,
        content,
      });
    }
  }

  baseResult.budget = budget.report({
    method: "ceil(utf8 bytes / 4); estimate",
    metadataTokens,
    bodyTokens,
    referenceTokens: baseResult.references.reduce((sum, reference) => sum + reference.tokens, 0),
    omittedReferences: baseResult.omittedReferences.length,
  });
  baseResult.cache = {
    ...baseResult.cache,
    contextHash: blockHash(blocks.map((block) => ({ kind: block.kind, path: block.path ?? null, hash: block.hash }))),
  };
  baseResult.integrity = integrity ? { body: integrity } : null;
  return baseResult;
}

export {
  defaultIo,
  formatContextSummary,
  referenceScore,
};
