import fs from "node:fs";
import path from "node:path";
import { readMemorySources } from "./layers.mjs";
import { sha256 } from "../governance/util.mjs";

export const MEMORY_MANIFEST_SCHEMA_VERSION = 1;
export const MEMORY_MANIFEST_FILE = "memory/manifest.json";

export function memoryManifestPath(coreHome) {
  return path.join(path.resolve(coreHome), MEMORY_MANIFEST_FILE);
}

function keyOf(entry) {
  return `${entry.scope}:${entry.relativePath}`;
}

function currentFilesFromRead(read) {
  return read.sources.map((source) => ({
    id: source.id,
    layer: source.layer,
    layerTitle: source.layerTitle,
    scope: source.scope,
    relativePath: source.relativePath,
    bytes: fs.statSync(source.path).size,
    sha256: sha256(fs.readFileSync(source.path)),
  })).sort((left, right) => left.scope.localeCompare(right.scope) || left.relativePath.localeCompare(right.relativePath));
}

function currentFiles(options) {
  return currentFilesFromRead(readMemorySources(options));
}

export function buildMemoryManifest(options = {}) {
  const generatedAt = options.generatedAt ?? new Date().toISOString();
  const read = readMemorySources(options);
  return {
    schemaVersion: MEMORY_MANIFEST_SCHEMA_VERSION,
    generator: "ncbpower memory manifest",
    generatedAt,
    layers: read.layers.map((layer) => ({
      id: layer.id,
      title: layer.title,
      scope: layer.scope,
      order: layer.order,
      files: layer.files,
    })),
    files: currentFilesFromRead(read),
    warnings: read.warnings,
  };
}

export function verifyMemoryManifest(manifest, options = {}) {
  const errors = [];
  if (!manifest || typeof manifest !== "object" || Array.isArray(manifest)) errors.push("manifest must be a JSON object");
  if (manifest?.schemaVersion !== MEMORY_MANIFEST_SCHEMA_VERSION) {
    errors.push(`manifest.schemaVersion must be ${MEMORY_MANIFEST_SCHEMA_VERSION}`);
  }
  if (!Array.isArray(manifest?.files)) errors.push("manifest.files must be an array");
  if (errors.length > 0) {
    return {
      ok: false,
      valid: false,
      errors,
      missing: [],
      changed: [],
      extra: [],
      counts: { expected: 0, current: 0 },
    };
  }
  const expected = new Map(manifest.files.map((file) => [keyOf(file), file]));
  const current = new Map(currentFiles(options).map((file) => [keyOf(file), file]));
  const missing = [];
  const changed = [];
  const extra = [];
  for (const [key, expectedFile] of expected.entries()) {
    const currentFile = current.get(key);
    if (!currentFile) {
      missing.push({ scope: expectedFile.scope, path: expectedFile.relativePath });
      continue;
    }
    if (currentFile.sha256 !== expectedFile.sha256) {
      changed.push({
        scope: expectedFile.scope,
        path: expectedFile.relativePath,
        expected: expectedFile.sha256,
        actual: currentFile.sha256,
      });
    }
  }
  for (const [key, currentFile] of current.entries()) {
    if (!expected.has(key)) extra.push({ scope: currentFile.scope, path: currentFile.relativePath });
  }
  return {
    ok: missing.length === 0 && changed.length === 0 && extra.length === 0,
    valid: true,
    errors: [],
    missing,
    changed,
    extra,
    counts: { expected: expected.size, current: current.size },
  };
}
