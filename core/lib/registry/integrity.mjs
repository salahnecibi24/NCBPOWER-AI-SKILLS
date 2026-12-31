import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

export function sha256File(filePath) {
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex");
}

export function walkSkillFiles(directory, relative = "") {
  const result = [];
  const current = path.join(directory, relative);
  const entries = fs.readdirSync(current, { withFileTypes: true })
    .sort((left, right) => left.name.localeCompare(right.name));
  for (const entry of entries) {
    const next = relative ? `${relative}/${entry.name}` : entry.name;
    const absolute = path.join(directory, next);
    if (entry.isSymbolicLink()) {
      throw new Error(`symbolic link inside a skill is not supported by the registry: ${absolute}`);
    }
    if (entry.isDirectory()) {
      result.push(...walkSkillFiles(directory, next));
    } else if (entry.isFile()) {
      result.push({ path: next, bytes: fs.statSync(absolute).size, absolute });
    }
  }
  return result;
}

export function treeIntegrityFromFiles(files) {
  const digest = crypto.createHash("sha256");
  for (const file of files) {
    digest.update(`${file.path}\0${sha256File(file.absolute)}\n`);
  }
  return digest.digest("hex");
}

export function verifySkillIntegrity(skill, { skillsDir }) {
  const directory = path.join(path.resolve(skillsDir), skill.id);
  const issues = [];
  let files = [];
  let directoryStat = null;
  try {
    directoryStat = fs.lstatSync(directory);
  } catch (error) {
    if (error.code === "ENOENT") {
      issues.push({ kind: "missing-skill", message: `skill directory is missing: ${directory}` });
    } else {
      issues.push({ kind: "unreadable-skill", message: error instanceof Error ? error.message : String(error) });
    }
  }
  if (directoryStat?.isSymbolicLink()) {
    issues.push({ kind: "linked-skill", message: `skill directory is a symbolic link: ${directory}` });
  } else if (directoryStat && !directoryStat.isDirectory()) {
    issues.push({ kind: "not-a-directory", message: `skill path is not a directory: ${directory}` });
  }
  if (directoryStat && !directoryStat.isSymbolicLink() && directoryStat.isDirectory()) {
    try {
      files = walkSkillFiles(directory);
    } catch (error) {
      issues.push({ kind: "unreadable-skill", message: error instanceof Error ? error.message : String(error) });
    }
  }

  let skillMdSha256 = null;
  try {
    skillMdSha256 = sha256File(path.join(directory, "SKILL.md"));
  } catch (error) {
    if (error.code !== "ENOENT") {
      issues.push({ kind: "unreadable-skill-md", message: error instanceof Error ? error.message : String(error) });
    }
  }
  const treeSha256 = files.length > 0 || issues.length === 0 ? treeIntegrityFromFiles(files) : null;
  const expected = {
    skillMdSha256: skill.integrity?.skillMdSha256 ?? null,
    treeSha256: skill.integrity?.treeSha256 ?? null,
    fileCount: skill.integrity?.fileCount ?? null,
  };
  const actual = {
    skillMdSha256,
    treeSha256,
    fileCount: files.length,
  };

  if (skillMdSha256 === null) {
    issues.push({ kind: "missing-skill-md", message: "SKILL.md is missing" });
  } else if (expected.skillMdSha256 && skillMdSha256 !== expected.skillMdSha256) {
    issues.push({ kind: "skill-md-changed", message: "SKILL.md hash does not match the registry" });
  }
  if (treeSha256 !== null && expected.treeSha256 && treeSha256 !== expected.treeSha256) {
    issues.push({ kind: "tree-changed", message: "skill tree hash does not match the registry" });
  }
  if (expected.fileCount !== null && actual.fileCount !== expected.fileCount) {
    issues.push({
      kind: "file-count-changed",
      message: `file count does not match the registry (${actual.fileCount} != ${expected.fileCount})`,
    });
  }

  return {
    skillId: skill.id,
    directory,
    ok: issues.length === 0,
    expected,
    actual,
    issues,
  };
}

export function verifyRegistryIntegrity(registry, { skillsDir }) {
  if (!skillsDir) throw new Error("skillsDir is required to verify registry integrity.");
  const resolvedSkillsDir = path.resolve(skillsDir);
  const results = (registry.skills ?? []).map((skill) => verifySkillIntegrity(skill, { skillsDir: resolvedSkillsDir }));
  const failures = results.filter((result) => !result.ok);
  return {
    skillsDir: resolvedSkillsDir,
    total: results.length,
    verified: results.length - failures.length,
    ok: failures.length === 0,
    failures,
  };
}

export function listUnregisteredSkillDirectories(registry, skillsDir) {
  const resolvedSkillsDir = path.resolve(skillsDir);
  const known = new Set((registry.skills ?? []).map((skill) => skill.id));
  if (!fs.existsSync(resolvedSkillsDir)) return [];
  return fs.readdirSync(resolvedSkillsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !known.has(entry.name))
    .map((entry) => entry.name)
    .sort((left, right) => left.localeCompare(right));
}
