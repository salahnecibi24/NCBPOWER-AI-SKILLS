import fs from "node:fs";
import path from "node:path";
import { readMemorySources } from "./layers.mjs";
import { buildMemoryManifest, memoryManifestPath, verifyMemoryManifest } from "./manifest.mjs";
import { scanMemorySecrets } from "./secrets.mjs";

export const LEGACY_TOKENS = ["{{CORE_HOME}}", "{{DSH_HOME}}"];

function timestampSlug(value) {
  return value.toISOString().replace(/[:.]/g, "-");
}

function writeTextAtomic(filePath, text) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const temporary = `${filePath}.tmp-${process.pid}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  try {
    fs.writeFileSync(temporary, text, "utf8");
    fs.renameSync(temporary, filePath);
  } catch (error) {
    try {
      fs.rmSync(temporary, { force: true });
    } catch {
      // Best-effort cleanup; the original file remains in place.
    }
    throw error;
  }
}

function backupFile(source, backupRoot, relative) {
  const target = path.join(backupRoot, relative);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.copyFileSync(source, target);
  return target;
}

export function migrateMemory(options = {}) {
  const coreHome = path.resolve(options.coreHome ?? ".");
  const now = options.now instanceof Date ? options.now : new Date(options.now ?? Date.now());
  const apply = options.apply === true;
  const read = readMemorySources({ coreHome });
  const secrets = scanMemorySecrets(read.sources);
  const manifestPath = memoryManifestPath(coreHome);
  const manifestExists = fs.existsSync(manifestPath);
  let manifestBefore = null;
  if (manifestExists) {
    try {
      manifestBefore = verifyMemoryManifest(JSON.parse(fs.readFileSync(manifestPath, "utf8")), { coreHome });
    } catch (error) {
      manifestBefore = { ok: false, valid: false, errors: [error instanceof Error ? error.message : String(error)] };
    }
  }

  const changes = [];
  for (const source of read.sources) {
    let nextText = source.text;
    let replacements = 0;
    for (const token of LEGACY_TOKENS) {
      const parts = nextText.split(token);
      replacements += parts.length - 1;
      nextText = parts.join(coreHome);
    }
    if (replacements === 0) continue;
    changes.push({
      scope: source.scope,
      layer: source.layer,
      path: source.relativePath,
      absolutePath: source.path,
      replacements,
      bytesBefore: source.bytes,
      bytesAfter: Buffer.byteLength(nextText, "utf8"),
      nextText,
    });
  }

  const reportBase = {
    coreHome,
    dryRun: !apply,
    secrets,
    manifest: {
      path: manifestPath,
      exists: manifestExists,
      before: manifestBefore,
    },
    changes: changes.map(({ nextText: _nextText, absolutePath: _absolutePath, ...change }) => change),
    warnings: read.warnings,
  };

  if (secrets.summary.findings > 0 && options.allowSecrets !== true) {
    return {
      ...reportBase,
      applied: false,
      blocked: "secrets-detected",
      reason: "Memory contains credential-shaped strings. Resolve them or pass --allow-secrets before applying.",
      backups: [],
    };
  }

  if (!apply) {
    return {
      ...reportBase,
      applied: false,
      blocked: null,
      reason: changes.length > 0 || !manifestExists ? "dry-run" : "nothing-to-do",
      wouldWrite: changes.length > 0 || !manifestExists,
    };
  }

  if (changes.length === 0 && manifestExists) {
    return {
      ...reportBase,
      applied: false,
      blocked: null,
      reason: "nothing-to-do",
      backups: [],
    };
  }

  const backupRoot = path.resolve(
    options.backupRoot ?? path.join(coreHome, ".ncbpower-backups", `memory-${timestampSlug(now)}`),
  );
  const backups = [];
  for (const change of changes) {
    backups.push(backupFile(change.absolutePath, backupRoot, change.path));
  }
  if (manifestExists) backups.push(backupFile(manifestPath, backupRoot, path.join("memory", "manifest.json")));
  for (const change of changes) {
    writeTextAtomic(change.absolutePath, change.nextText);
  }

  const manifest = buildMemoryManifest({ coreHome, generatedAt: now.toISOString() });
  writeTextAtomic(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

  return {
    ...reportBase,
    applied: true,
    blocked: null,
    reason: "applied",
    backups,
    manifest: {
      ...reportBase.manifest,
      exists: true,
      written: true,
      files: manifest.files.length,
      generatedAt: manifest.generatedAt,
    },
  };
}
