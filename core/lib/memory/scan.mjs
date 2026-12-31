import fs from "node:fs";
import { findDuplicateBlocks } from "../context/dedupe.mjs";
import { findMemoryConflicts } from "./conflicts.mjs";
import { readMemorySources } from "./layers.mjs";
import { memoryManifestPath, verifyMemoryManifest } from "./manifest.mjs";
import { scanMemorySecrets } from "./secrets.mjs";

export function scanMemory(options = {}) {
  const read = readMemorySources(options);
  const duplicates = findDuplicateBlocks(read.sources, {
    blockLines: options.blockLines,
    minChars: options.minChars,
  });
  const conflicts = findMemoryConflicts(read.sources);
  const secrets = scanMemorySecrets(read.sources);
  let manifest = null;
  if (options.verifyManifest !== false) {
    const manifestFile = memoryManifestPath(read.coreHome);
    if (fs.existsSync(manifestFile)) {
      try {
        manifest = verifyMemoryManifest(JSON.parse(fs.readFileSync(manifestFile, "utf8").replace(/^\uFEFF/, "")), {
          coreHome: read.coreHome,
          projectRoot: read.projectRoot,
        });
      } catch (error) {
        manifest = { ok: false, valid: false, errors: [error instanceof Error ? error.message : String(error)] };
      }
    }
  }
  return {
    ok: secrets.summary.findings === 0 && conflicts.summary.conflicts === 0,
    coreHome: read.coreHome,
    projectRoot: read.projectRoot,
    layers: read.layers,
    warnings: read.warnings,
    duplicates,
    conflicts,
    secrets,
    manifest,
  };
}
