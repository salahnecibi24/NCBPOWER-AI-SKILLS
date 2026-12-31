#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const payloadRoot = path.join(repoRoot, "core");
const skillsRoot = path.join(repoRoot, "skills");
const licensesRoot = path.join(repoRoot, "licenses");
const customLicense = path.join(repoRoot, "LICENSE");
const packageJson = JSON.parse(fs.readFileSync(path.join(repoRoot, "package.json"), "utf8"));
const START_MARKER = "<!-- NCBPOWER-AI-SKILLS:START -->";
const END_MARKER = "<!-- NCBPOWER-AI-SKILLS:END -->";
const PROTECTED_PAYLOAD_PATHS = new Set([
  path.join("memory", "PREFERENCES.md"),
  path.join("memory", "PROJECTS.md"),
  path.join("config", "governance.policy.json"),
]);

function printHelp() {
  console.log(`NCBPOWER AI SKILLS installer v${packageJson.version}

Usage:
  node scripts/install.mjs --agent <agent> [options]

Agents:
  dsh            DeepSeek Harness. Core: ~/.dsh. Skills: ~/.dsh/skills. (Default)
  claude-code    Claude Code. Core: ~/.ncbpower. Skills: ~/.claude/skills.
  codex          Codex. Core: ~/.ncbpower. Skills: ~/.agents/skills.
  generic        Any agent with a Markdown instruction file. Requires
                 --instructions-file and --skills-dir.

Options:
  --agent <name>             Agent profile. Default: dsh
  --home <path>              Override the user home used for default paths
  --core-home <path>         Override the shared core directory. Default:
                             ~/.dsh for DSH; ~/.ncbpower for other agents
  --dsh-home <path>          DSH home. Default: DSH_HOME or ~/.dsh
  --instructions-file <path> Global instruction file to update. Required for
                             generic; overrides the profile default
  --skills-dir <path>        Skill directory. Required for generic; overrides
                             the profile default
  --force                    Replace existing files and skill directories, and
                             refresh an existing instruction block, after backup
  --dry-run                  Show what would change without writing anything
  --help, -h                 Show this help

Safe merge:
  Missing files and skills are installed. Existing payload files and skill
  directories are skipped unless --force is used. A host instruction file that
  uses a managed block is never replaced: NCBPOWER adds or refreshes a block between
  ${START_MARKER}
  and ${END_MARKER}
  and backs up the file first. Other content in that file is preserved.

Backups:
  Payload and skill backups: <core-home>/.ncbpower-backups/<timestamp>/
  Instruction-file backups: <instruction-file>.ncbpower-backup-<timestamp>

Protected user data:
  memory/PREFERENCES.md, memory/PROJECTS.md, and config/governance.policy.json
  are never replaced, even with --force. Existing content is left in place and
  reported as PROTECT.

Symbolic links:
  The installer refuses to write through symbolic links below the core, skill,
  and instruction directories. Replace a linked target with a real directory
  or file before installing.
`);
}

function parseArgs(argv) {
  const options = {
    agent: "dsh",
    force: false,
    dryRun: false,
    help: false,
    home: null,
    coreHome: null,
    dshHome: null,
    instructionsFile: null,
    skillsDir: null,
  };
  const valueOptions = new Map([
    ["--agent", "agent"],
    ["--home", "home"],
    ["--core-home", "coreHome"],
    ["--dsh-home", "dshHome"],
    ["--instructions-file", "instructionsFile"],
    ["--skills-dir", "skillsDir"],
  ]);

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") {
      options.help = true;
      continue;
    }
    if (arg === "--force") {
      options.force = true;
      continue;
    }
    if (arg === "--dry-run") {
      options.dryRun = true;
      continue;
    }

    const equalsAt = arg.indexOf("=");
    const name = equalsAt === -1 ? arg : arg.slice(0, equalsAt);
    if (!valueOptions.has(name)) throw new Error(`Unknown option: ${arg}`);

    let value;
    if (equalsAt !== -1) {
      value = arg.slice(equalsAt + 1);
    } else {
      value = argv[++i];
    }
    if (!value) throw new Error(`${name} requires a value`);
    options[valueOptions.get(name)] = value;
  }
  return options;
}

function resolveTargets(options) {
  const home = path.resolve(options.home || os.homedir());
  const agent = options.agent;
  if (!["dsh", "claude-code", "codex", "generic"].includes(agent)) {
    throw new Error(`Unknown agent profile: ${agent}. Use dsh, claude-code, codex, or generic.`);
  }
  if (options.dshHome && agent !== "dsh") {
    throw new Error("--dsh-home is only valid with --agent dsh. Use --core-home for a shared core.");
  }

  let providerHome = null;
  if (agent === "dsh") {
    providerHome = path.resolve(options.dshHome || process.env.DSH_HOME || path.join(home, ".dsh"));
  } else if (agent === "claude-code") {
    providerHome = path.join(home, ".claude");
  } else if (agent === "codex") {
    providerHome = path.join(home, ".codex");
  }

  let coreHome;
  if (options.coreHome) coreHome = path.resolve(options.coreHome);
  else if (agent === "dsh") coreHome = providerHome;
  else coreHome = path.join(home, ".ncbpower");

  let instructionFile;
  if (options.instructionsFile) instructionFile = path.resolve(options.instructionsFile);
  else if (agent === "dsh") instructionFile = path.join(providerHome, "AGENTS.md");
  else if (agent === "claude-code") instructionFile = path.join(providerHome, "CLAUDE.md");
  else if (agent === "codex") instructionFile = path.join(providerHome, "AGENTS.md");
  else throw new Error("--instructions-file is required with --agent generic");

  let skillsDir;
  if (options.skillsDir) skillsDir = path.resolve(options.skillsDir);
  else if (agent === "dsh") skillsDir = path.join(providerHome, "skills");
  else if (agent === "claude-code") skillsDir = path.join(providerHome, "skills");
  else if (agent === "codex") skillsDir = path.join(home, ".agents", "skills");
  else throw new Error("--skills-dir is required with --agent generic");

  return {
    agent,
    home,
    providerHome,
    coreHome: path.resolve(coreHome),
    instructionFile: path.resolve(instructionFile),
    skillsDir: path.resolve(skillsDir),
  };
}

function assertSafeWrite(target, label, home) {
  const resolved = path.resolve(target);
  const parsedRoot = path.parse(resolved).root;
  if (resolved === home || resolved === parsedRoot) {
    throw new Error(`Refusing to install ${label} directly into home or filesystem root: ${resolved}`);
  }
  if (resolved === repoRoot || resolved.startsWith(`${repoRoot}${path.sep}`)) {
    throw new Error(`Refusing to install ${label} into the source repository: ${resolved}`);
  }
  const stat = fs.lstatSync(resolved, { throwIfNoEntry: false });
  if (stat && label === "instruction file" && stat.isDirectory()) {
    throw new Error(`Instruction file is a directory: ${resolved}`);
  }
  if (stat && label !== "instruction file" && stat.isFile()) {
    throw new Error(`Target ${label} is a file, not a directory: ${resolved}`);
  }
}

function samePath(left, right) {
  const leftResolved = path.resolve(left);
  const rightResolved = path.resolve(right);
  if (process.platform === "win32") {
    return leftResolved.toLowerCase() === rightResolved.toLowerCase();
  }
  return leftResolved === rightResolved;
}

function isWithin(base, target) {
  const relative = path.relative(base, target);
  return relative === "" || (!relative.startsWith("..") && !path.isAbsolute(relative));
}

function lstatOrNull(target) {
  return fs.lstatSync(target, { throwIfNoEntry: false });
}

function assertNoSymlinkWithin(root, target, label) {
  const rootResolved = path.resolve(root);
  const targetResolved = path.resolve(target);
  const relative = path.relative(rootResolved, targetResolved);
  if (relative === "") return;
  if (relative.startsWith("..") || path.isAbsolute(relative)) {
    throw new Error(`Refusing to install ${label} outside its root: ${targetResolved}`);
  }
  let current = rootResolved;
  for (const part of relative.split(path.sep)) {
    if (!part) continue;
    current = path.join(current, part);
    const stat = lstatOrNull(current);
    if (stat?.isSymbolicLink()) {
      throw new Error(`Refusing to follow symbolic link while installing ${label}: ${current}`);
    }
  }
}

function assertFileTarget(target, label) {
  const stat = lstatOrNull(target);
  if (stat?.isSymbolicLink()) {
    throw new Error(`Refusing to replace symbolic link for ${label}: ${target}`);
  }
  if (stat?.isDirectory()) {
    throw new Error(`Target ${label} is a directory, not a file: ${target}`);
  }
}

function writeFileAtomic(targetPath, content) {
  const directory = path.dirname(targetPath);
  const previousStat = lstatOrNull(targetPath);
  fs.mkdirSync(directory, { recursive: true });
  const temporary = path.join(
    directory,
    `.${path.basename(targetPath)}.ncbpower-tmp-${process.pid}-${Date.now()}-${Math.random().toString(16).slice(2)}`,
  );
  let descriptor;
  try {
    descriptor = fs.openSync(temporary, "wx");
    fs.writeFileSync(descriptor, content);
    fs.fsyncSync(descriptor);
    fs.closeSync(descriptor);
    descriptor = undefined;
    if (previousStat && !previousStat.isSymbolicLink()) {
      try { fs.chmodSync(temporary, previousStat.mode & 0o777); } catch { /* best effort */ }
    }
    fs.renameSync(temporary, targetPath);
  } catch (error) {
    if (descriptor !== undefined) {
      try { fs.closeSync(descriptor); } catch { /* best effort */ }
    }
    try { fs.unlinkSync(temporary); } catch { /* best effort */ }
    throw error;
  }
}

function copyFileAtomic(source, targetPath) {
  const directory = path.dirname(targetPath);
  fs.mkdirSync(directory, { recursive: true });
  const temporary = path.join(
    directory,
    `.${path.basename(targetPath)}.ncbpower-tmp-${process.pid}-${Date.now()}-${Math.random().toString(16).slice(2)}`,
  );
  try {
    fs.copyFileSync(source, temporary);
    fs.renameSync(temporary, targetPath);
  } catch (error) {
    try { fs.unlinkSync(temporary); } catch { /* best effort */ }
    throw error;
  }
}

function assertNoSymlinksInSource(sourcePath) {
  for (const entry of fs.readdirSync(sourcePath, { withFileTypes: true })) {
    const full = path.join(sourcePath, entry.name);
    if (entry.isSymbolicLink()) {
      throw new Error(`Refusing to install symbolic link from source: ${full}`);
    }
    if (entry.isDirectory()) assertNoSymlinksInSource(full);
  }
}

function buildInstructionBlock({ coreHome, skillsDir, newline = "\n" }) {
  const memory = path.join(coreHome, "memory");
  const lines = [
    START_MARKER,
    "## NCBPOWER AI SKILLS",
    "",
    "Read and follow the NCBPOWER core at the start of any project work:",
    `- Core instructions: \`${path.join(coreHome, "AGENTS.md")}\``,
    `- Design and coding floor: \`${path.join(memory, "CODING_CONSTITUTION.md")}\``,
    `- Language rules: \`${path.join(memory, "CODING_CONSTITUTION-LANGUAGES.md")}\` (project language section)`,
    `- Existing-project workflow: \`${path.join(memory, "EXISTING_PROJECT_CONSTITUTION.md")}\``,
    `- Project bootstrap: \`node "${path.join(coreHome, "scripts", "bootstrap-project.mjs")}" --root "."\``,
    `- Skills: \`${skillsDir}\``,
    END_MARKER,
  ];
  return lines.join(newline);
}

function planInstructionWrite(instructionFile, blockForNewline, force) {
  const targetStat = lstatOrNull(instructionFile);
  if (targetStat?.isSymbolicLink()) {
    throw new Error(`Instruction file is a symbolic link: ${instructionFile}`);
  }
  if (targetStat?.isDirectory()) {
    throw new Error(`Instruction file is a directory: ${instructionFile}`);
  }
  const exists = targetStat !== undefined;
  const original = exists ? fs.readFileSync(instructionFile, "utf8") : "";
  const startCount = original.split(START_MARKER).length - 1;
  const endCount = original.split(END_MARKER).length - 1;

  if (startCount !== endCount || startCount > 1) {
    throw new Error(
      `Instruction file has an incomplete or repeated NCBPOWER block: ${instructionFile}`,
    );
  }

  const hasBlock = startCount === 1;
  if (hasBlock && !force) {
    return { action: "skip", original, content: original, exists };
  }

  const newline = exists && original.includes("\r\n") ? "\r\n" : "\n";
  const block = blockForNewline(newline);

  if (hasBlock) {
    const start = original.indexOf(START_MARKER);
    const end = original.indexOf(END_MARKER);
    if (end < start) {
      throw new Error(`Instruction file has NCBPOWER markers in the wrong order: ${instructionFile}`);
    }
    return {
      action: "update",
      original,
      content: original.slice(0, start) + block + original.slice(end + END_MARKER.length),
      exists,
    };
  }

  let content;
  if (!exists || original.length === 0) {
    content = `${block}\n`;
  } else {
    const separator = original.endsWith(newline)
      ? newline
      : original.endsWith("\n")
        ? "\n"
        : `${newline}${newline}`;
    content = `${original}${separator}${block}${newline}`;
  }
  return { action: "append", original, content, exists };
}

function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) {
    printHelp();
    return;
  }

  for (const required of [payloadRoot, skillsRoot, licensesRoot, customLicense]) {
    if (!fs.existsSync(required)) throw new Error(`Missing source path: ${required}`);
  }

  const targets = resolveTargets(options);
  const { agent, coreHome, instructionFile, skillsDir, home } = targets;
  assertSafeWrite(coreHome, "core home", home);
  assertSafeWrite(skillsDir, "skills directory", home);
  assertSafeWrite(instructionFile, "instruction file", home);
  if (samePath(coreHome, skillsDir)) {
    throw new Error("Core home and skills directory must be different paths.");
  }
  if (samePath(instructionFile, coreHome) || samePath(instructionFile, skillsDir)) {
    throw new Error("Instruction file must be a file path, not the core home or skills directory.");
  }

  const useDirectCore = samePath(instructionFile, path.join(coreHome, "AGENTS.md"));
  if (!useDirectCore && isWithin(skillsDir, instructionFile)) {
    throw new Error("Instruction file must not be inside the skills directory.");
  }
  if (!useDirectCore && isWithin(coreHome, instructionFile)) {
    throw new Error("Instruction file must not be inside the core home unless it is the core AGENTS.md.");
  }

  const protectedPayloadTargets = new Set(
    [...PROTECTED_PAYLOAD_PATHS].map((relative) => path.resolve(coreHome, relative)),
  );
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const backupRoot = path.join(coreHome, ".ncbpower-backups", timestamp);

  function preflightSourceFile(_source, targetPath) {
    const targetStat = lstatOrNull(targetPath);
    if (targetStat?.isSymbolicLink()) {
      if (options.force && !protectedPayloadTargets.has(path.resolve(targetPath))) {
        throw new Error(`Refusing to replace symbolic link: ${targetPath}`);
      }
      return;
    }
    if (targetStat?.isDirectory() && options.force && !protectedPayloadTargets.has(path.resolve(targetPath))) {
      throw new Error(`Refusing to replace a directory with a file: ${targetPath}`);
    }
  }

  function preflightSourceTree(sourceDir, targetDir, label, anchor) {
    assertNoSymlinkWithin(anchor, targetDir, label);
    const targetDirStat = lstatOrNull(targetDir);
    if (targetDirStat && !targetDirStat.isDirectory()) {
      throw new Error(`Target ${label} path is not a directory: ${targetDir}`);
    }
    for (const entry of fs.readdirSync(sourceDir, { withFileTypes: true })) {
      const source = path.join(sourceDir, entry.name);
      const targetPath = path.join(targetDir, entry.name);
      if (entry.isSymbolicLink()) {
        throw new Error(`Refusing to install symbolic link from source: ${source}`);
      }
      if (entry.isDirectory()) {
        const targetStat = lstatOrNull(targetPath);
        if (targetStat) {
          if (targetStat.isSymbolicLink()) {
            throw new Error(`Refusing to follow symbolic link while installing ${label}: ${targetPath}`);
          }
          if (!targetStat.isDirectory()) {
            if (options.force) throw new Error(`Target ${label} path is not a directory: ${targetPath}`);
            continue;
          }
          preflightSourceTree(source, targetPath, label, anchor);
        }
      } else if (entry.isFile()) {
        preflightSourceFile(source, targetPath);
      }
    }
  }

  function preflightInstall() {
    if (!useDirectCore) {
      assertNoSymlinkWithin(path.dirname(instructionFile), instructionFile, "instruction file");
      const instructionStat = lstatOrNull(instructionFile);
      if (instructionStat?.isSymbolicLink()) {
        throw new Error(`Instruction file is a symbolic link: ${instructionFile}`);
      }
      if (instructionStat?.isDirectory()) {
        throw new Error(`Instruction file is a directory: ${instructionFile}`);
      }
    }
    for (const sourceTree of [
      path.join(payloadRoot, "memory"),
      path.join(payloadRoot, "bootstrap"),
      path.join(payloadRoot, "scripts"),
      path.join(payloadRoot, "lib"),
      path.join(payloadRoot, "config"),
      path.join(payloadRoot, "integrations"),
      licensesRoot,
    ]) {
      assertNoSymlinksInSource(sourceTree);
    }
    for (const entry of fs.readdirSync(skillsRoot, { withFileTypes: true })) {
      if (entry.isDirectory()) assertNoSymlinksInSource(path.join(skillsRoot, entry.name));
    }
    preflightSourceFile(null, path.join(coreHome, "AGENTS.md"));
    preflightSourceFile(null, path.join(coreHome, "skills-registry.json"));
    for (const [sourceDir, targetDir, label] of [
      [path.join(payloadRoot, "memory"), path.join(coreHome, "memory"), "core payload"],
      [path.join(payloadRoot, "bootstrap"), path.join(coreHome, "bootstrap"), "core payload"],
      [path.join(payloadRoot, "scripts"), path.join(coreHome, "scripts"), "core payload"],
      [path.join(payloadRoot, "lib"), path.join(coreHome, "lib"), "core payload"],
      [path.join(payloadRoot, "config"), path.join(coreHome, "config"), "core payload"],
      [path.join(payloadRoot, "integrations"), path.join(coreHome, "integrations"), "core payload"],
      [licensesRoot, path.join(coreHome, "memory", "licenses"), "licenses"],
    ]) {
      preflightSourceTree(sourceDir, targetDir, label, coreHome);
    }
    preflightSourceFile(null, path.join(coreHome, "memory", "licenses", "NCBPOWER-AI-SKILLS-MIT.txt"));
    assertNoSymlinkWithin(coreHome, backupRoot, "backup directory");
    const backupStat = lstatOrNull(backupRoot);
    if (backupStat && !backupStat.isDirectory()) {
      throw new Error(`Backup path is not a directory: ${backupRoot}`);
    }
    for (const entry of fs.readdirSync(skillsRoot, { withFileTypes: true })) {
      const source = path.join(skillsRoot, entry.name);
      const targetPath = path.join(skillsDir, entry.name);
      if (entry.isSymbolicLink()) {
        throw new Error(`Refusing to install symbolic link from source: ${source}`);
      }
      if (entry.isDirectory()) {
        const targetStat = lstatOrNull(targetPath);
        if (targetStat?.isSymbolicLink()) {
          if (options.force) {
            throw new Error(`Refusing to replace symbolic link skill directory: ${targetPath}`);
          }
          continue;
        }
        if (targetStat && !targetStat.isDirectory() && options.force) {
          throw new Error(`Refusing to replace a non-directory with skill directory: ${targetPath}`);
        }
        assertNoSymlinkWithin(skillsDir, targetPath, "skill directory");
      } else if (entry.isFile()) {
        preflightSourceFile(source, targetPath);
      }
    }
  }

  preflightInstall();

  const instructionPlan = useDirectCore
    ? null
    : planInstructionWrite(
        instructionFile,
        (newline) => buildInstructionBlock({ coreHome, skillsDir, newline }),
        options.force,
      );

  const stats = { copied: 0, overwritten: 0, skipped: 0, protected: 0 };
  const changed = [];
  let payloadBackups = 0;

  function record(action, targetPath, backupPath) {
    changed.push({ action, path: targetPath, backup: backupPath || null });
  }

  function render(text) {
    return text.replaceAll("{{CORE_HOME}}", () => coreHome);
  }

  function backupPayload(targetPath) {
    let relative;
    if (isWithin(coreHome, targetPath)) {
      relative = path.relative(coreHome, targetPath);
    } else if (isWithin(skillsDir, targetPath)) {
      relative = path.join("skills", path.relative(skillsDir, targetPath));
    } else {
      throw new Error(`Refusing to back up a path outside the core and skill directories: ${targetPath}`);
    }
    const destination = path.join(backupRoot, relative);
    if (!options.dryRun) {
      assertNoSymlinkWithin(coreHome, destination, "backup");
      fs.mkdirSync(path.dirname(destination), { recursive: true });
      fs.cpSync(targetPath, destination, { recursive: true, force: true, dereference: false });
    }
    payloadBackups += 1;
    return destination;
  }

  function backupInstructionFile() {
    let destination = `${instructionFile}.ncbpower-backup-${timestamp}`;
    let suffix = 1;
    while (fs.existsSync(destination)) {
      destination = `${instructionFile}.ncbpower-backup-${timestamp}-${suffix}`;
      suffix += 1;
    }
    if (!options.dryRun) {
      copyFileAtomic(instructionFile, destination);
    }
    return destination;
  }

  function removeIfNeeded(targetPath) {
    if (fs.existsSync(targetPath) || fs.lstatSync(targetPath, { throwIfNoEntry: false })) {
      const stat = fs.lstatSync(targetPath);
      if (stat.isDirectory()) fs.rmSync(targetPath, { recursive: true, force: true });
      else fs.unlinkSync(targetPath);
    }
  }

  function installFile(source, targetPath, { renderTokens = false } = {}) {
    const targetStat = lstatOrNull(targetPath);
    if (targetStat && !options.force) {
      stats.skipped += 1;
      record("skip", targetPath);
      return;
    }
    if (targetStat && protectedPayloadTargets.has(path.resolve(targetPath))) {
      stats.protected += 1;
      record("protect", targetPath);
      return;
    }
    if (targetStat?.isSymbolicLink()) {
      throw new Error(`Refusing to replace symbolic link: ${targetPath}`);
    }
    if (targetStat?.isDirectory()) {
      throw new Error(`Refusing to replace a directory with a file: ${targetPath}`);
    }

    let backupPath = null;
    if (targetStat) {
      backupPath = backupPayload(targetPath);
      stats.overwritten += 1;
      record("overwrite", targetPath, backupPath);
    } else {
      stats.copied += 1;
      record("copy", targetPath);
    }

    if (options.dryRun) return;
    if (renderTokens) {
      writeFileAtomic(targetPath, render(fs.readFileSync(source, "utf8")));
    } else {
      copyFileAtomic(source, targetPath);
    }
  }

  function installTree(sourceDir, targetDir, { renderTokens = false } = {}) {
    const targetDirStat = lstatOrNull(targetDir);
    if (targetDirStat?.isSymbolicLink()) {
      throw new Error(`Refusing to follow symbolic link while installing: ${targetDir}`);
    }
    if (targetDirStat && !targetDirStat.isDirectory()) {
      throw new Error(`Target is not a directory: ${targetDir}`);
    }
    if (!targetDirStat && !options.dryRun) fs.mkdirSync(targetDir, { recursive: true });
    for (const entry of fs.readdirSync(sourceDir, { withFileTypes: true })) {
      const source = path.join(sourceDir, entry.name);
      const targetPath = path.join(targetDir, entry.name);
      if (entry.isSymbolicLink()) {
        throw new Error(`Refusing to install symbolic link from source: ${source}`);
      }
      if (entry.isDirectory()) {
        const targetStat = lstatOrNull(targetPath);
        if (targetStat?.isSymbolicLink()) {
          throw new Error(`Refusing to follow symbolic link while installing: ${targetPath}`);
        }
        if (targetStat && !targetStat.isDirectory()) {
          if (options.force) {
            throw new Error(`Target is not a directory: ${targetPath}`);
          }
          stats.skipped += 1;
          record("skip", targetPath);
          continue;
        }
        installTree(source, targetPath, { renderTokens });
      } else if (entry.isFile()) {
        installFile(source, targetPath, { renderTokens });
      }
    }
  }

  function installSkills() {
    if (!lstatOrNull(skillsDir) && !options.dryRun) fs.mkdirSync(skillsDir, { recursive: true });
    for (const entry of fs.readdirSync(skillsRoot, { withFileTypes: true })) {
      const source = path.join(skillsRoot, entry.name);
      const targetPath = path.join(skillsDir, entry.name);
      if (entry.isSymbolicLink()) {
        throw new Error(`Refusing to install symbolic link from source: ${source}`);
      }
      if (entry.isDirectory()) {
        const targetStat = lstatOrNull(targetPath);
        if (targetStat && !options.force) {
          stats.skipped += 1;
          record("skip", targetPath);
          continue;
        }
        if (targetStat?.isSymbolicLink()) {
          throw new Error(`Refusing to replace symbolic link skill directory: ${targetPath}`);
        }
        if (targetStat && !targetStat.isDirectory()) {
          throw new Error(`Refusing to replace a non-directory with skill directory: ${targetPath}`);
        }
        let backupPath = null;
        if (targetStat) {
          backupPath = backupPayload(targetPath);
          stats.overwritten += 1;
          record("overwrite", targetPath, backupPath);
        } else {
          stats.copied += 1;
          record("copy", targetPath);
        }
        if (!options.dryRun) {
          if (targetStat) removeIfNeeded(targetPath);
          fs.cpSync(source, targetPath, { recursive: true, force: true, dereference: false });
        }
      } else if (entry.isFile()) {
        installFile(source, targetPath);
      }
    }
  }

  if (!options.dryRun) fs.mkdirSync(coreHome, { recursive: true });
  installFile(path.join(payloadRoot, "AGENTS.md"), path.join(coreHome, "AGENTS.md"), {
    renderTokens: true,
  });
  installFile(path.join(payloadRoot, "skills-registry.json"), path.join(coreHome, "skills-registry.json"));
  installTree(path.join(payloadRoot, "memory"), path.join(coreHome, "memory"), {
    renderTokens: true,
  });
  installTree(path.join(payloadRoot, "bootstrap"), path.join(coreHome, "bootstrap"), {
    renderTokens: true,
  });
  installTree(path.join(payloadRoot, "scripts"), path.join(coreHome, "scripts"), {
    renderTokens: true,
  });
  installTree(path.join(payloadRoot, "lib"), path.join(coreHome, "lib"));
  installTree(path.join(payloadRoot, "config"), path.join(coreHome, "config"));
  installTree(path.join(payloadRoot, "integrations"), path.join(coreHome, "integrations"));
  installTree(licensesRoot, path.join(coreHome, "memory", "licenses"));
  installFile(customLicense, path.join(coreHome, "memory", "licenses", "NCBPOWER-AI-SKILLS-MIT.txt"));
  installSkills();

  let instructionBackup = null;
  if (!useDirectCore) {
    if (instructionPlan.action === "skip") {
      stats.skipped += 1;
      record("skip-instruction", instructionFile);
    } else {
      if (instructionPlan.exists) instructionBackup = backupInstructionFile();
      if (instructionPlan.action === "append") {
        if (instructionPlan.exists) {
          stats.overwritten += 1;
          record("append-instruction", instructionFile, instructionBackup);
        } else {
          stats.copied += 1;
          record("create-instruction", instructionFile);
        }
      } else {
        stats.overwritten += 1;
        record("update-instruction", instructionFile, instructionBackup);
      }
      if (!options.dryRun) {
        writeFileAtomic(instructionFile, instructionPlan.content);
      }
    }
  }

  console.log("NCBPOWER AI SKILLS installer");
  console.log(`Source: ${repoRoot}`);
  console.log(`Agent: ${agent}`);
  console.log(`Core: ${coreHome}`);
  console.log(`Skills: ${skillsDir}`);
  console.log(`Instructions: ${instructionFile}${useDirectCore ? " (core AGENTS.md)" : ""}`);
  console.log(`Mode: ${options.dryRun ? "dry-run" : options.force ? "force" : "safe merge"}`);
  console.log("");
  for (const item of changed) {
    const suffix = item.backup ? ` (backup: ${item.backup})` : "";
    console.log(`${item.action.toUpperCase()} ${item.path}${suffix}`);
  }
  console.log("");
  console.log(`Summary: copied=${stats.copied}, overwritten=${stats.overwritten}, skipped=${stats.skipped}, protected=${stats.protected}`);
  if (!useDirectCore) {
    if (instructionPlan.action === "skip") {
      console.log("Existing NCBPOWER instruction block was left unchanged. Use --force to refresh it.");
    } else if (instructionPlan.action === "append") {
      console.log(instructionPlan.exists
        ? "NCBPOWER instructions were appended to the existing instruction file."
        : "NCBPOWER instructions were written to a new instruction file.");
    } else if (instructionPlan.action === "update") {
      console.log("NCBPOWER instruction block was refreshed; other content was preserved.");
    }
  }
  if (stats.protected > 0) {
    console.log("Protected user data was left in place (memory/PREFERENCES.md, memory/PROJECTS.md, config/governance.policy.json).");
  }
  if (stats.overwritten > 0 || stats.skipped > 0) {
    console.log(useDirectCore
      ? "Existing payload and skill files are preserved unless --force is used."
      : "Existing payload and skill files are preserved unless --force is used. Host instruction files receive only the managed block.");
  }
  if (options.dryRun) {
    console.log("Dry run: no files were written.");
  } else {
    console.log("Installation complete. Start a new agent session so the instruction file is reloaded.");
    if (payloadBackups > 0) console.log(`Backups: ${backupRoot}`);
  }
}

try {
  main();
} catch (error) {
  console.error(`ERROR: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}
