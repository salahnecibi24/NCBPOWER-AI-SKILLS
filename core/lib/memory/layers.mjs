import fs from "node:fs";
import path from "node:path";

export const GLOBAL_MEMORY_LAYERS = [
  { id: "preferences", title: "User preferences", scope: "global", order: 1, paths: ["memory/PREFERENCES.md"] },
  { id: "constitution", title: "Global Agent Constitution", scope: "global", order: 2, paths: ["AGENTS.md"] },
  {
    id: "coding-constitution",
    title: "Design and Coding Constitution",
    scope: "global",
    order: 3,
    paths: ["memory/CODING_CONSTITUTION.md", "memory/CODING_CONSTITUTION-LANGUAGES.md"],
  },
  {
    id: "existing-project",
    title: "Existing-project rules",
    scope: "global",
    order: 4,
    paths: ["memory/EXISTING_PROJECT_CONSTITUTION.md"],
  },
  { id: "skill-sources", title: "Skill sources", scope: "global", order: 5, paths: ["memory/SKILL_LIBRARIES.md"] },
  { id: "project-log", title: "Project log", scope: "global", order: 6, paths: ["memory/PROJECTS.md"] },
];

export const PROJECT_MEMORY_LAYERS = [
  { id: "project-instructions", title: "Project instructions", scope: "project", order: 10, paths: ["AGENTS.md", "CLAUDE.md"] },
  {
    id: "project-domain",
    title: "Project domain docs",
    scope: "project",
    order: 11,
    paths: ["GLOSSARY.md"],
    directories: ["docs/adr", "docs/agents"],
  },
  { id: "project-product", title: "Project product and design", scope: "project", order: 12, paths: ["PRODUCT.md", "DESIGN.md"] },
];

function normalizedRelative(relative) {
  return relative.split(path.sep).join("/");
}

function resolveUnder(root, relative, label) {
  const rootResolved = path.resolve(root);
  const target = path.resolve(rootResolved, relative);
  const difference = path.relative(rootResolved, target);
  if (difference.startsWith("..") || path.isAbsolute(difference)) {
    throw new Error(`${label} escapes its root: ${relative}`);
  }
  return target;
}

function addFile(root, relative, layer, sources, warnings) {
  const filePath = resolveUnder(root, relative, "Memory path");
  let stat;
  try {
    stat = fs.lstatSync(filePath);
  } catch {
    return;
  }
  if (stat.isSymbolicLink()) {
    warnings.push({ layer: layer.id, path: normalizedRelative(relative), reason: "symbolic link skipped" });
    return;
  }
  if (!stat.isFile()) return;
  const text = fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/, "");
  const bytes = Buffer.byteLength(text, "utf8");
  sources.push({
    id: `${layer.scope}:${layer.id}:${normalizedRelative(relative)}`,
    layer: layer.id,
    layerTitle: layer.title,
    layerOrder: layer.order,
    scope: layer.scope,
    path: filePath,
    relativePath: normalizedRelative(relative),
    text,
    bytes,
  });
}

function addDirectory(root, relativeDirectory, layer, sources, warnings, seen) {
  const directoryPath = resolveUnder(root, relativeDirectory, "Memory directory");
  let entries;
  try {
    entries = fs.readdirSync(directoryPath, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries.sort((left, right) => left.name.localeCompare(right.name))) {
    const relative = path.join(relativeDirectory, entry.name);
    const absolute = path.join(directoryPath, entry.name);
    if (entry.isSymbolicLink()) {
      warnings.push({ layer: layer.id, path: normalizedRelative(relative), reason: "symbolic link skipped" });
      continue;
    }
    if (entry.isDirectory()) {
      addDirectory(root, relative, layer, sources, warnings, seen);
      continue;
    }
    if (!entry.isFile() || path.extname(entry.name).toLowerCase() !== ".md") continue;
    const key = `${layer.scope}:${absolute.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    addFile(root, relative, layer, sources, warnings);
  }
}

export function memoryLayerDefinitions(projectRoot = null) {
  return projectRoot
    ? [...GLOBAL_MEMORY_LAYERS, ...PROJECT_MEMORY_LAYERS]
    : [...GLOBAL_MEMORY_LAYERS];
}

export function readMemorySources(options = {}) {
  const coreHome = path.resolve(options.coreHome ?? ".");
  const projectRoot = options.projectRoot ? path.resolve(options.projectRoot) : null;
  const roots = { global: coreHome, project: projectRoot };
  const sources = [];
  const warnings = [];
  const layerSummaries = [];
  const seen = new Set();
  for (const layer of memoryLayerDefinitions(projectRoot)) {
    const root = roots[layer.scope];
    if (!root) continue;
    const before = sources.length;
    for (const relative of layer.paths ?? []) {
      addFile(root, relative, layer, sources, warnings);
    }
    for (const directory of layer.directories ?? []) {
      addDirectory(root, directory, layer, sources, warnings, seen);
    }
    layerSummaries.push({
      id: layer.id,
      title: layer.title,
      scope: layer.scope,
      order: layer.order,
      files: sources.slice(before).map((source) => source.relativePath),
    });
  }
  return {
    coreHome,
    projectRoot,
    sources,
    layers: layerSummaries,
    warnings,
  };
}
