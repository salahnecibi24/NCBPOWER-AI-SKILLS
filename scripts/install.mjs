#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const payloadRoot = path.join(repoRoot, "core");
const skillsRoot = path.join(repoRoot, "skills");
const licensesRoot = path.join(repoRoot, "licenses");
const customLicense = path.join(repoRoot, "LICENSE");
const packageJson = JSON.parse(fs.readFileSync(path.join(repoRoot, "package.json"), "utf8"));
const START_MARKER = "<!-- NCBPOWER-AI-SKILLS:START -->";
const END_MARKER = "<!-- NCBPOWER-AI-SKILLS:END -->";
const CORE_MANIFEST_SCHEMA_VERSION = 2;
const HOST_MANIFEST_SCHEMA_VERSION = 1;
const LEGACY_MANIFEST_SCHEMA_VERSION = 1;
const TRANSACTION_SCHEMA_VERSION = 1;
const HOST_MANIFEST_DIRECTORY = ".ncbpower-install.hosts";
const ALL_COMPONENTS = ["core", "skills", "instructions"];
const PROTECTED_PAYLOAD_PATHS = new Set([
  "memory/PREFERENCES.md",
  "memory/PROJECTS.md",
  "config/governance.policy.json",
]);
const LEGACY_HOME_TOKENS = ["{{CORE_HOME}}", "{{DSH_HOME}}"];
const MIGRATION_TEXT_EXTENSIONS = new Set([".md", ".mjs", ".js", ".json", ".txt"]);
const TRANSACTION_STATUSES = new Set(["in-progress", "committed", "rolled-back", "rollback-failed"]);

function toPosix(value) {
  return value.split(path.sep).join("/");
}

function printHelp() {
  console.log(`NCBPOWER AI SKILLS installer v${packageJson.version}

Usage:
  node scripts/install.mjs [options]
  node scripts/install.mjs --upgrade [options]
  node scripts/install.mjs --uninstall [options]
  node scripts/install.mjs --verify [options]
  node scripts/install.mjs --list-transactions
  node scripts/install.mjs --rollback [--transaction-id <id>] [options]
  node scripts/install.mjs --recover

Agents:
  dsh            DeepSeek Harness. Core: ~/.dsh. Skills: ~/.dsh/skills. (Default)
  claude-code    Claude Code. Core: ~/.ncbpower. Skills: ~/.claude/skills.
  codex          Codex. Core: ~/.ncbpower. Skills: ~/.agents/skills.
  generic        Any agent with a Markdown instruction file. Requires
                 --instructions-file and --skills-dir for installation.

Options:
  --agent <name>             Agent profile. Default: dsh
  --home <path>              Override the user home used for default paths
  --core-home <path>         Override the shared core directory. Default:
                             ~/.dsh for DSH; ~/.ncbpower for other agents
  --dsh-home <path>          DSH home. Default: DSH_HOME or ~/.dsh
  --instructions-file <path> Global instruction file to update. Required for
                             generic installation; overrides the profile default
  --skills-dir <path>        Skill directory. Required for generic installation;
                             overrides the profile default
  --component <list>         Install, upgrade, or remove only these components:
                             core, skills, instructions. Repeatable or comma
                             separated. With --skill, defaults to skills.
  --skill <list>             Install, upgrade, or remove only these skill ids.
                             Repeatable or comma separated.
  --force                    Replace existing files and skill directories, and
                             refresh an existing instruction block, after backup.
                             With --uninstall it also removes modified managed
                             files. With --rollback it allows an older transaction.
  --dry-run                  Show what would change without writing anything
  --transaction-id <id>      Rollback target transaction id; default is the
                             latest transaction that is not already rolled back
  --help, -h                 Show this help
  --version                  Show the installer version

Actions:
  --upgrade                  Update files tracked by the installation manifest
                             when they are unchanged since the last install.
                             Modified files are preserved. The manifest's
                             components are used by default. Without a manifest,
                             matching existing files are adopted and differing
                             files are preserved. Also runs the built-in legacy
                             placeholder migration over core files.
  --uninstall                Remove installation-manifest targets. Modified files
                             and protected user data are preserved unless --force
                             is given for modified files. The instruction block is
                             removed from the host file. A selective uninstall can
                             use --component and --skill.
  --verify                   Compare managed files with the manifest hashes and
                             check the managed instruction block. Exits non-zero
                             on missing or changed managed files.
  --list-transactions        List recorded install, upgrade, and uninstall
                             transactions.
  --rollback                 Restore files and the manifest from a transaction.
  --recover                  Roll back the newest interrupted or failed rollback.

Safe merge:
  Missing files and skills are installed. Existing payload files and skill
  directories are skipped unless --force or --upgrade applies. A host instruction
  file that uses a managed block is never replaced: NCBPOWER adds or refreshes a block
  between
  ${START_MARKER}
  and ${END_MARKER}
  and backs up the file first. Other content in that file is preserved.

Transactions and manifests:
  Each managed target operation is recorded in
  <core-home>/.ncbpower-transactions/core/<id>/ for shared core files or
  <core-home>/.ncbpower-transactions/hosts/<host-id>/<id>/ for one agent.
  On a handled error the installer rolls the transaction back. An interrupted
  transaction can be restored with --recover or --rollback. The shared core
  manifest is <core-home>/.ncbpower-install.json; each agent has a manifest at
  <core-home>/.ncbpower-install.hosts/host-<id>.json. They record the package
  version, roots, components, instruction metadata, and every managed file with
  its SHA-256. A legacy combined schema-1 manifest is split on the next mutating
  operation and preserved as .ncbpower-install.legacy-v1.json.
  --upgrade runs the legacy-token migration over core files before updating them.

Backups:
  Payload and skill backups: <core-home>/.ncbpower-backups/<timestamp>/
  Instruction-file backups: <instruction-file>.ncbpower-backup-<timestamp>

Protected user data:
  memory/PREFERENCES.md, memory/PROJECTS.md, and config/governance.policy.json
  are never replaced, even with --force. Uninstall keeps protected user data.
  Existing content is left in place and reported as PROTECT.

Symbolic links:
  The installer refuses to write through symbolic links below the core, skill,
  and instruction directories. Replace a linked target with a real directory
  or file before installing.
`);
}

function splitList(value, label) {
  const parts = String(value)
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length === 0) throw new Error(`${label} requires a value`);
  return parts;
}

function parseArgs(argv) {
  const options = {
    agent: "dsh",
    force: false,
    dryRun: false,
    help: false,
    version: false,
    upgrade: false,
    uninstall: false,
    verify: false,
    rollback: false,
    recover: false,
    listTransactions: false,
    home: null,
    coreHome: null,
    dshHome: null,
    instructionsFile: null,
    skillsDir: null,
    transactionId: null,
    components: [],
    skills: [],
  };
  const valueOptions = new Map([
    ["--agent", "agent"],
    ["--home", "home"],
    ["--core-home", "coreHome"],
    ["--dsh-home", "dshHome"],
    ["--instructions-file", "instructionsFile"],
    ["--skills-dir", "skillsDir"],
    ["--transaction-id", "transactionId"],
  ]);

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") {
      options.help = true;
      continue;
    }
    if (arg === "--version") {
      options.version = true;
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
    if (arg === "--upgrade") {
      options.upgrade = true;
      continue;
    }
    if (arg === "--uninstall") {
      options.uninstall = true;
      continue;
    }
    if (arg === "--verify") {
      options.verify = true;
      continue;
    }
    if (arg === "--rollback") {
      options.rollback = true;
      continue;
    }
    if (arg === "--recover") {
      options.recover = true;
      continue;
    }
    if (arg === "--list-transactions") {
      options.listTransactions = true;
      continue;
    }

    const equalsAt = arg.indexOf("=");
    const name = equalsAt === -1 ? arg : arg.slice(0, equalsAt);
    if (!valueOptions.has(name) && name !== "--component" && name !== "--skill") {
      throw new Error(`Unknown option: ${arg}`);
    }

    let value;
    if (equalsAt !== -1) {
      value = arg.slice(equalsAt + 1);
    } else {
      value = argv[++i];
    }
    if (!value) throw new Error(`${name} requires a value`);

    if (name === "--component") {
      for (const component of splitList(value, "--component")) {
        const normalized = component.toLowerCase();
        if (!ALL_COMPONENTS.includes(normalized)) {
          throw new Error(`Unknown component: ${component}. Use core, skills, or instructions.`);
        }
        options.components.push(normalized);
      }
      continue;
    }
    if (name === "--skill") {
      options.skills.push(...splitList(value, "--skill"));
      continue;
    }
    options[valueOptions.get(name)] = value;
  }

  const actions = [
    options.upgrade,
    options.uninstall,
    options.verify,
    options.rollback,
    options.recover,
    options.listTransactions,
  ].filter(Boolean);
  if (actions.length > 1) {
    throw new Error("Use only one action: --upgrade, --uninstall, --verify, --list-transactions, --rollback, or --recover.");
  }
  if (options.transactionId && !options.rollback) {
    throw new Error("--transaction-id can only be used with --rollback.");
  }
  if (options.rollback && options.transactionId === "") {
    throw new Error("--transaction-id requires a value.");
  }
  if (options.skills.length > 0 && options.components.length > 0 && !options.components.includes("skills")) {
    throw new Error("--skill requires the skills component.");
  }
  if ((options.verify || options.rollback || options.recover || options.listTransactions)
    && (options.components.length > 0 || options.skills.length > 0)) {
    throw new Error("--component and --skill are not supported with this action.");
  }

  options.components = [...new Set(options.components)];
  options.skills = [...new Set(options.skills)];
  return options;
}

function resolveBase(options) {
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

  return {
    agent,
    home,
    providerHome,
    coreHome: path.resolve(coreHome),
  };
}

function resolveTargets(options) {
  const base = resolveBase(options);
  const { agent, home, providerHome } = base;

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
    ...base,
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

function writeJsonAtomic(targetPath, value) {
  writeFileAtomic(targetPath, `${JSON.stringify(value, null, 2)}\n`);
}

function removePath(targetPath) {
  const stat = lstatOrNull(targetPath);
  if (!stat) return false;
  if (stat.isDirectory()) fs.rmSync(targetPath, { recursive: true, force: true });
  else fs.unlinkSync(targetPath);
  return true;
}

function copyPath(source, destination) {
  const stat = fs.lstatSync(source);
  if (stat.isSymbolicLink()) {
    throw new Error(`Refusing to copy symbolic link: ${source}`);
  }
  if (stat.isDirectory()) {
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    fs.cpSync(source, destination, { recursive: true, force: true, dereference: false });
    return;
  }
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.copyFileSync(source, destination);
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

function sha256Buffer(buffer) {
  return crypto.createHash("sha256").update(buffer).digest("hex");
}

function sha256File(filePath) {
  return sha256Buffer(fs.readFileSync(filePath));
}

function sha256Text(text) {
  return sha256Buffer(Buffer.from(text, "utf8"));
}

function hashManagedFile(filePath) {
  const stat = fs.lstatSync(filePath);
  if (stat.isSymbolicLink()) throw new Error(`Managed target is a symbolic link: ${filePath}`);
  if (!stat.isFile()) throw new Error(`Managed target is not a file: ${filePath}`);
  return {
    sha256: sha256File(filePath),
    bytes: stat.size,
  };
}

function coreManifestPath(coreHome) {
  return path.join(path.resolve(coreHome), ".ncbpower-install.json");
}

function installManifestPath(coreHome) {
  return coreManifestPath(coreHome);
}

function hostManifestDirectory(coreHome) {
  return path.join(path.resolve(coreHome), HOST_MANIFEST_DIRECTORY);
}

function hostManifestId(instructionFile) {
  return `host-${sha256Text(path.resolve(instructionFile)).slice(0, 16)}`;
}

function hostManifestPath(coreHome, instructionFile) {
  return path.join(hostManifestDirectory(coreHome), `${hostManifestId(instructionFile)}.json`);
}

function entryKey(entry) {
  return `${entry.component}:${entry.path}`;
}

function isSafeManifestRelative(relative) {
  if (typeof relative !== "string" || relative.length === 0) return false;
  if (relative.includes("\\") || relative.startsWith("/")) return false;
  const parts = relative.split("/");
  return parts.every((part) => part.length > 0 && part !== "." && part !== "..");
}

function validateManifestFiles(manifest, allowedComponents, fail) {
  if (!Array.isArray(manifest.files)) {
    fail("files must be an array");
    return;
  }
  const seen = new Set();
  for (const [index, entry] of manifest.files.entries()) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      fail(`files[${index}] must be an object`);
      continue;
    }
    if (!allowedComponents.includes(entry.component)) {
      fail(`files[${index}].component must be one of ${allowedComponents.join(", ")}`);
    }
    if (!isSafeManifestRelative(entry.path)) {
      fail(`files[${index}].path is not a safe relative path`);
    }
    if (typeof entry.sha256 !== "string" || !/^[a-f0-9]{64}$/.test(entry.sha256)) {
      fail(`files[${index}].sha256 must be a 64-character SHA-256 hex string`);
    }
    if (entry.bytes !== undefined && (!Number.isInteger(entry.bytes) || entry.bytes < 0)) {
      fail(`files[${index}].bytes must be a non-negative integer`);
    }
    if (entry.protected !== undefined && typeof entry.protected !== "boolean") {
      fail(`files[${index}].protected must be a boolean`);
    }
    if (entry.component === "skills") {
      const skill = typeof entry.path === "string" ? entry.path.split("/")[0] : "";
      if (entry.skill !== undefined && entry.skill !== skill) {
        fail(`files[${index}].skill does not match the path`);
      }
    } else if (entry.skill !== undefined) {
      fail(`files[${index}].skill is only valid for skills`);
    }
    const key = `${entry.component}:${entry.path}`;
    if (seen.has(key)) fail(`duplicate file entry: ${key}`);
    seen.add(key);
  }
}

function validateManifestInstruction(manifest, fail) {
  if (manifest.instruction === null || manifest.instruction === undefined) return;
  if (typeof manifest.instruction !== "object" || Array.isArray(manifest.instruction)) {
    fail("instruction must be null or an object");
    return;
  }
  if (typeof manifest.instruction.path !== "string" || !path.isAbsolute(manifest.instruction.path)) {
    fail("instruction.path must be an absolute path");
  }
  if (manifest.instruction.createdFile !== undefined && typeof manifest.instruction.createdFile !== "boolean") {
    fail("instruction.createdFile must be a boolean");
  }
  if (manifest.instruction.blockSha256 !== undefined
    && (typeof manifest.instruction.blockSha256 !== "string" || !/^[a-f0-9]{64}$/.test(manifest.instruction.blockSha256))) {
    fail("instruction.blockSha256 must be a 64-character SHA-256 hex string");
  }
}

function validateManifestPackageAndTimes(manifest, fail) {
  if (!manifest.package || typeof manifest.package.name !== "string" || typeof manifest.package.version !== "string") {
    fail("package name and version are required");
  }
  for (const key of ["installedAt", "updatedAt"]) {
    if (typeof manifest[key] !== "string" || Number.isNaN(Date.parse(manifest[key]))) {
      fail(`${key} must be an ISO timestamp`);
    }
  }
  if (manifest.registryHash !== undefined
    && (typeof manifest.registryHash !== "string" || !/^[a-f0-9]{64}$/.test(manifest.registryHash))) {
    fail("registryHash must be a 64-character SHA-256 hex string");
  }
}

function validateLegacyInstallManifest(manifest) {
  const errors = [];
  const fail = (message) => errors.push(message);
  if (manifest.schemaVersion !== LEGACY_MANIFEST_SCHEMA_VERSION) {
    fail(`unsupported schemaVersion: ${manifest.schemaVersion}`);
  }
  validateManifestPackageAndTimes(manifest, fail);
  if (!manifest.roots || typeof manifest.roots !== "object") {
    fail("roots are required");
  } else {
    for (const key of ["coreHome", "skillsDir", "instructionFile"]) {
      if (typeof manifest.roots[key] !== "string" || !path.isAbsolute(manifest.roots[key])) {
        fail(`roots.${key} must be an absolute path`);
      }
    }
  }
  validateManifestFiles(manifest, ["core", "skills"], fail);
  if (!Array.isArray(manifest.components) || manifest.components.some((component) => !ALL_COMPONENTS.includes(component))) {
    fail("components must be an array of core, skills, instructions");
  }
  validateManifestInstruction(manifest, fail);
  return errors;
}

function validateCoreInstallManifest(manifest) {
  const errors = [];
  const fail = (message) => errors.push(message);
  if (manifest.kind !== "core") fail("kind must be core");
  if (manifest.schemaVersion !== CORE_MANIFEST_SCHEMA_VERSION) {
    fail(`unsupported core schemaVersion: ${manifest.schemaVersion}`);
  }
  validateManifestPackageAndTimes(manifest, fail);
  if (!manifest.roots || typeof manifest.roots !== "object") {
    fail("roots are required");
  } else if (typeof manifest.roots.coreHome !== "string" || !path.isAbsolute(manifest.roots.coreHome)) {
    fail("roots.coreHome must be an absolute path");
  }
  validateManifestFiles(manifest, ["core"], fail);
  if (!Array.isArray(manifest.components) || manifest.components.some((component) => component !== "core")) {
    fail("components must contain only core");
  }
  return errors;
}

function validateHostInstallManifest(manifest) {
  const errors = [];
  const fail = (message) => errors.push(message);
  if (manifest.kind !== "host") fail("kind must be host");
  if (manifest.schemaVersion !== HOST_MANIFEST_SCHEMA_VERSION) {
    fail(`unsupported host schemaVersion: ${manifest.schemaVersion}`);
  }
  if (!["dsh", "claude-code", "codex", "generic"].includes(manifest.agent)) {
    fail("agent must be dsh, claude-code, codex, or generic");
  }
  validateManifestPackageAndTimes(manifest, fail);
  if (!manifest.roots || typeof manifest.roots !== "object") {
    fail("roots are required");
  } else {
    for (const key of ["coreHome", "skillsDir", "instructionFile"]) {
      if (typeof manifest.roots[key] !== "string" || !path.isAbsolute(manifest.roots[key])) {
        fail(`roots.${key} must be an absolute path`);
      }
    }
  }
  validateManifestFiles(manifest, ["skills"], fail);
  if (!Array.isArray(manifest.components)
    || manifest.components.some((component) => !["skills", "instructions"].includes(component))) {
    fail("host components must be skills and/or instructions");
  }
  validateManifestInstruction(manifest, fail);
  return errors;
}

function validateInstallManifest(manifest) {
  if (!manifest || typeof manifest !== "object" || Array.isArray(manifest)) {
    return ["manifest must be a JSON object"];
  }
  if (manifest.kind === "core") return validateCoreInstallManifest(manifest);
  if (manifest.kind === "host") return validateHostInstallManifest(manifest);
  return validateLegacyInstallManifest(manifest);
}

function readManifestFile(manifestPath, label = "installation manifest") {
  const stat = lstatOrNull(manifestPath);
  if (!stat) return { path: manifestPath, exists: false, manifest: null };
  if (stat.isSymbolicLink()) {
    throw new Error(`${label} is a symbolic link: ${manifestPath}`);
  }
  if (!stat.isFile()) {
    throw new Error(`${label} is not a file: ${manifestPath}`);
  }
  let manifest;
  try {
    manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8").replace(/^\uFEFF/, ""));
  } catch (error) {
    throw new Error(`${label} is not valid JSON: ${manifestPath}: ${error instanceof Error ? error.message : String(error)}`);
  }
  const errors = validateInstallManifest(manifest);
  if (errors.length > 0) {
    throw new Error(`${label} is invalid (${manifestPath}): ${errors[0]}`);
  }
  return { path: manifestPath, exists: true, manifest };
}

function readPrimaryManifest(coreHome) {
  const record = readManifestFile(coreManifestPath(coreHome), "installation manifest");
  if (!record.exists) return { ...record, kind: "none" };
  if (record.manifest.kind === "host") {
    throw new Error(`Host manifest found at the core manifest path: ${record.path}`);
  }
  return { ...record, kind: record.manifest.kind === "core" ? "core" : "legacy" };
}

function readHostManifest(coreHome, instructionFile) {
  const manifestPath = hostManifestPath(coreHome, instructionFile);
  const record = readManifestFile(manifestPath, "host installation manifest");
  if (record.exists && record.manifest.kind !== "host") {
    throw new Error(`Host manifest is not a host manifest: ${manifestPath}`);
  }
  return record;
}

function listHostManifests(coreHome) {
  const directory = hostManifestDirectory(coreHome);
  const stat = lstatOrNull(directory);
  if (!stat) return [];
  if (stat.isSymbolicLink() || !stat.isDirectory()) {
    throw new Error(`Host manifest directory is not a regular directory: ${directory}`);
  }
  const records = [];
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith(".json")) continue;
    const record = readManifestFile(path.join(directory, entry.name), "host installation manifest");
    if (record.exists && record.manifest.kind !== "host") {
      throw new Error(`Host manifest is not a host manifest: ${record.path}`);
    }
    if (record.exists) records.push(record);
  }
  return records;
}

function writeInstallManifest(manifestPath, manifest) {
  writeJsonAtomic(manifestPath, manifest);
}

function assertHostTargets(manifest, targets) {
  if (!samePath(manifest.roots.coreHome, targets.coreHome)) {
    throw new Error("Host manifest belongs to a different core home.");
  }
  if (!samePath(manifest.roots.skillsDir, targets.skillsDir)) {
    throw new Error(
      `Host manifest skills directory does not match this command (${manifest.roots.skillsDir} != ${targets.skillsDir}). `
      + "Use the same target paths or a different instruction file.",
    );
  }
  if (!samePath(manifest.roots.instructionFile, targets.instructionFile)) {
    throw new Error("Host manifest instruction file does not match this command.");
  }
}

function resolveManagedTarget(roots, entry) {
  const base = entry.component === "core" ? roots.coreHome : roots.skillsDir;
  const relative = entry.path.split("/").join(path.sep);
  const target = path.resolve(base, relative);
  if (!isWithin(base, target) || samePath(base, target)) {
    throw new Error(`Refusing a manifest path outside its root: ${entry.component}:${entry.path}`);
  }
  return target;
}

function inferAgentFromLegacyManifest(manifest) {
  const instruction = toPosix(path.resolve(manifest.roots.instructionFile)).toLowerCase();
  const skills = toPosix(path.resolve(manifest.roots.skillsDir)).toLowerCase();
  if (instruction.endsWith("/.claude/claude.md") || instruction.endsWith("/claude.md")) return "claude-code";
  if (instruction.endsWith("/.codex/agents.md")) return "codex";
  if (instruction.endsWith("/.dsh/agents.md")
    || (instruction.endsWith("/agents.md")
      && samePath(manifest.roots.skillsDir, path.join(manifest.roots.coreHome, "skills")))) {
    return "dsh";
  }
  return "generic";
}

function legacyCoreManifest(legacy, now) {
  return {
    schemaVersion: CORE_MANIFEST_SCHEMA_VERSION,
    kind: "core",
    package: legacy.package,
    installedAt: legacy.installedAt,
    updatedAt: now,
    roots: { coreHome: legacy.roots.coreHome },
    components: ["core"],
    files: legacy.files.filter((entry) => entry.component === "core"),
    registryHash: legacy.registryHash,
  };
}

function legacyHostManifest(legacy, now) {
  const files = legacy.files.filter((entry) => entry.component === "skills");
  const instruction = legacy.instruction ?? null;
  const components = [];
  if (files.length > 0) components.push("skills");
  if (instruction) components.push("instructions");
  if (components.length === 0) return null;
  return {
    schemaVersion: HOST_MANIFEST_SCHEMA_VERSION,
    kind: "host",
    agent: inferAgentFromLegacyManifest(legacy),
    package: legacy.package,
    installedAt: legacy.installedAt,
    updatedAt: now,
    roots: legacy.roots,
    components,
    instruction,
    files,
    registryHash: legacy.registryHash,
  };
}

/**
 * A v2.2.0 installation stored core and one host in the same schema-1 manifest.
 * On the first mutating operation, split that manifest into the shared core
 * manifest and one host manifest. The original file is kept as a recovery
 * backup. The operation is idempotent: a crash before the core manifest is
 * written leaves the legacy manifest in place for the next attempt.
 */
function splitStateFromLegacy(coreHome, legacy, now) {
  const coreManifest = legacyCoreManifest(legacy, now);
  const hostManifest = legacyHostManifest(legacy, now);
  const hostPath = hostManifestPath(coreHome, legacy.roots.instructionFile);
  return {
    core: { path: coreManifestPath(coreHome), exists: true, manifest: coreManifest },
    host: hostManifest ? { path: hostPath, exists: true, manifest: hostManifest } : { path: hostPath, exists: false, manifest: null },
    hosts: hostManifest ? [{ path: hostPath, exists: true, manifest: hostManifest }] : [],
    primary: { path: coreManifestPath(coreHome), exists: true, manifest: coreManifest },
  };
}

/**
 * A v2.2.0 installation stored core and one host in the same schema-1 manifest.
 * On the first mutating operation, split that manifest into the shared core
 * manifest and one host manifest. The original file is kept as a recovery
 * backup. The operation is idempotent: a crash before the core manifest is
 * written leaves the legacy manifest in place for the next attempt.
 */
function ensureSplitInstallState(coreHome, targets, { dryRun = false } = {}) {
  const primary = readPrimaryManifest(coreHome);
  if (primary.kind !== "legacy") {
    return { migrated: false, state: readSplitInstallState(coreHome, targets) };
  }
  const legacy = primary.manifest;
  if (!samePath(legacy.roots.coreHome, coreHome)) {
    throw new Error("Legacy installation manifest belongs to a different core home.");
  }
  const now = new Date().toISOString();
  const state = splitStateFromLegacy(coreHome, legacy, now);
  if (dryRun) {
    const currentHostPath = hostManifestPath(coreHome, targets.instructionFile);
    const hostsByPath = new Map(listHostManifests(coreHome).map((record) => [path.resolve(record.path), record]));
    if (state.host.exists) hostsByPath.set(path.resolve(state.host.path), state.host);
    const host = hostsByPath.get(path.resolve(currentHostPath)) ?? {
      path: currentHostPath,
      exists: false,
      manifest: null,
    };
    return {
      migrated: false,
      dryRun: true,
      state: {
        core: state.core,
        host,
        hosts: [...hostsByPath.values()],
        primary: state.primary,
      },
    };
  }
  const hostManifest = state.host.manifest;
  const backupPath = path.join(path.resolve(coreHome), ".ncbpower-install.legacy-v1.json");
  if (!lstatOrNull(backupPath)) {
    assertNoSymlinkWithin(coreHome, backupPath, "legacy manifest backup");
    writeFileAtomic(backupPath, fs.readFileSync(primary.path));
  }
  if (hostManifest) {
    assertNoSymlinkWithin(coreHome, state.host.path, "host manifest");
    writeInstallManifest(state.host.path, hostManifest);
  }
  writeInstallManifest(primary.path, state.core.manifest);
  // The legacy host belongs to the old combined manifest. Re-read the split
  // state for the current command targets so installing a different agent
  // does not adopt the migrated host as its own manifest.
  return { migrated: true, state: readSplitInstallState(coreHome, targets), backupPath };
}

function readSplitInstallState(coreHome, targets) {
  const primary = readPrimaryManifest(coreHome);
  if (primary.kind === "legacy") return { core: null, host: null, hosts: [], primary };
  const core = primary.kind === "core" ? primary : null;
  const hosts = listHostManifests(coreHome);
  const host = readHostManifest(coreHome, targets.instructionFile);
  if (host.exists) assertHostTargets(host.manifest, targets);
  return {
    core,
    host,
    hosts,
    primary,
  };
}

function transactionRoot(coreHome) {
  return path.join(path.resolve(coreHome), ".ncbpower-transactions");
}

function readJournal(transactionDir) {
  const journalPath = path.join(transactionDir, "journal.json");
  let journal;
  try {
    journal = JSON.parse(fs.readFileSync(journalPath, "utf8").replace(/^\uFEFF/, ""));
  } catch (error) {
    throw new Error(`Transaction journal is unreadable (${journalPath}): ${error instanceof Error ? error.message : String(error)}`);
  }
  if (!journal || journal.schemaVersion !== TRANSACTION_SCHEMA_VERSION
    || typeof journal.transactionId !== "string"
    || !TRANSACTION_STATUSES.has(journal.status)
    || !journal.roots
    || !["coreHome", "skillsDir", "instructionFile"].every(
      (key) => typeof journal.roots[key] === "string" && path.isAbsolute(journal.roots[key]),
    )) {
    throw new Error(`Transaction journal is invalid: ${journalPath}`);
  }
  const eventLog = journal.eventLog || "events.jsonl";
  if (path.basename(eventLog) !== eventLog) {
    throw new Error(`Transaction event log must be a local file: ${eventLog}`);
  }
  const operations = [];
  const createdDirectories = [];
  const eventPath = path.join(transactionDir, eventLog);
  if (lstatOrNull(eventPath)) {
    const lines = fs.readFileSync(eventPath, "utf8").split(/\r?\n/);
    for (let index = 0; index < lines.length; index += 1) {
      const line = lines[index];
      if (!line.trim()) continue;
      let event;
      try {
        event = JSON.parse(line);
      } catch (error) {
        if (index === lines.length - 1 || (index === lines.length - 2 && lines[lines.length - 1] === "")) {
          continue;
        }
        throw new Error(`Transaction event log is invalid (${eventPath}, line ${index + 1}): ${error instanceof Error ? error.message : String(error)}`);
      }
      if (!event || typeof event !== "object") continue;
      if (event.type === "operation") {
        const { type: _type, ...operation } = event;
        operations.push(operation);
      } else if (event.type === "directory" && typeof event.path === "string") {
        createdDirectories.push(event.path);
      }
    }
  } else if (Array.isArray(journal.operations)) {
    operations.push(...journal.operations);
  }
  if (Array.isArray(journal.createdDirectories)) {
    createdDirectories.push(...journal.createdDirectories);
  }
  journal.operations = operations;
  journal.createdDirectories = [...new Set(createdDirectories)];
  return journal;
}

function writeJournal(transactionDir, journal) {
  const { operations: _operations, createdDirectories: _createdDirectories, ...header } = journal;
  writeJsonAtomic(path.join(transactionDir, "journal.json"), header);
}

function appendTransactionEvent(transactionDir, event) {
  fs.appendFileSync(path.join(transactionDir, "events.jsonl"), `${JSON.stringify(event)}\n`, "utf8");
}

function collectJournalDirectories(root) {
  const found = [];
  const walk = (directory) => {
    const stat = lstatOrNull(directory);
    if (!stat || stat.isSymbolicLink() || !stat.isDirectory()) return;
    if (lstatOrNull(path.join(directory, "journal.json"))) {
      found.push(directory);
      return;
    }
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      if (entry.isDirectory()) walk(path.join(directory, entry.name));
    }
  };
  walk(root);
  return found;
}

function listTransactions(coreHome) {
  const root = transactionRoot(coreHome);
  if (!lstatOrNull(root)) return [];
  const records = [];
  for (const dir of collectJournalDirectories(root)) {
    const journal = readJournal(dir);
    records.push({ id: journal.transactionId, dir, journal });
  }
  records.sort((left, right) => {
    const byTime = String(right.journal.startedAt).localeCompare(String(left.journal.startedAt));
    if (byTime !== 0) return byTime;
    return right.id.localeCompare(left.id);
  });
  return records;
}

function findTransaction(coreHome, id) {
  const records = listTransactions(coreHome);
  if (id) {
    const found = records.find((record) => record.id === id);
    if (!found) throw new Error(`Transaction not found: ${id}`);
    return { record: found, records };
  }
  return { record: null, records };
}

function assertNoUnresolvedTransactions(coreHome) {
  const unresolved = listTransactions(coreHome)
    .filter((record) => record.journal.status === "in-progress" || record.journal.status === "rollback-failed");
  if (unresolved.length > 0) {
    const latest = unresolved[0];
    throw new Error(
      `An unfinished installation transaction exists: ${latest.id} (${latest.journal.status}). `
      + `Run --recover or --rollback --transaction-id ${latest.id} before installing or uninstalling.`,
    );
  }
}

function transactionAllowsTarget(roots, target) {
  const resolved = path.resolve(target);
  if (samePath(resolved, roots.instructionFile)) return true;
  return isWithin(roots.coreHome, resolved) || isWithin(roots.skillsDir, resolved);
}

function transactionTargetRoot(roots, target) {
  const resolved = path.resolve(target);
  if (samePath(resolved, roots.instructionFile)) return path.dirname(roots.instructionFile);
  if (isWithin(roots.coreHome, resolved)) return roots.coreHome;
  if (isWithin(roots.skillsDir, resolved)) return roots.skillsDir;
  return null;
}

function assertNoSymlinkParents(root, target, label) {
  const rootResolved = path.resolve(root);
  const targetResolved = path.resolve(target);
  if (!isWithin(rootResolved, targetResolved)) {
    throw new Error(`Refusing to touch ${label} outside its root: ${targetResolved}`);
  }
  const parts = path.relative(rootResolved, targetResolved).split(path.sep).filter(Boolean);
  let current = rootResolved;
  for (let index = 0; index < parts.length - 1; index += 1) {
    current = path.join(current, parts[index]);
    const stat = lstatOrNull(current);
    if (stat?.isSymbolicLink()) {
      throw new Error(`Refusing to follow symbolic link while restoring ${label}: ${current}`);
    }
  }
}

function restoreTransaction(journal, transactionDir, { dryRun = false } = {}) {
  if (!journal.roots) throw new Error("Transaction has no roots.");
  const roots = journal.roots;
  const expectedCoreManifest = coreManifestPath(roots.coreHome);
  const manifestPath = journal.manifest?.path ? path.resolve(journal.manifest.path) : expectedCoreManifest;
  if (!isWithin(roots.coreHome, manifestPath)) {
    throw new Error(`Refusing a transaction manifest path outside the core home: ${manifestPath}`);
  }
  if (journal.scope === "core" && !samePath(manifestPath, expectedCoreManifest)) {
    throw new Error(`Refusing a core transaction manifest outside the core manifest: ${manifestPath}`);
  }
  if (journal.scope === "host") {
    if (!isWithin(hostManifestDirectory(roots.coreHome), manifestPath)) {
      throw new Error(`Refusing a host transaction manifest outside the host manifest directory: ${manifestPath}`);
    }
    const expectedHostManifest = hostManifestPath(roots.coreHome, roots.instructionFile);
    if (!samePath(manifestPath, expectedHostManifest)) {
      throw new Error(`Refusing a host transaction manifest for a different instruction file: ${manifestPath}`);
    }
    if (journal.hostId && journal.hostId !== hostManifestId(roots.instructionFile)) {
      throw new Error(`Host transaction host id does not match its instruction file: ${journal.hostId}`);
    }
  }
  const operations = [...journal.operations].reverse();
  for (const operation of operations) {
    if (!transactionAllowsTarget(roots, operation.target)) {
      throw new Error(`Refusing to restore a target outside the transaction roots: ${operation.target}`);
    }
    if (samePath(operation.target, roots.coreHome) || samePath(operation.target, roots.skillsDir)) {
      throw new Error(`Refusing to restore a transaction root as a file operation: ${operation.target}`);
    }
    if (!dryRun) {
      const root = transactionTargetRoot(roots, operation.target);
      if (!root) throw new Error(`Transaction target has no root: ${operation.target}`);
      assertNoSymlinkParents(root, operation.target, "transaction target");
    }
    if (operation.before) {
      if (!isWithin(roots.coreHome, operation.before)) {
        throw new Error(`Refusing to restore from a backup outside the core home: ${operation.before}`);
      }
      if (!lstatOrNull(operation.before)) {
        throw new Error(`Transaction backup is missing: ${operation.before}`);
      }
      if (!dryRun) {
        removePath(operation.target);
        copyPath(operation.before, operation.target);
      }
    } else if (!dryRun) {
      removePath(operation.target);
    }
  }

  if (journal.manifest?.existed) {
    const snapshot = journal.manifest.snapshot ? path.join(transactionDir, journal.manifest.snapshot) : null;
    if (journal.manifest.snapshot && path.basename(journal.manifest.snapshot) !== journal.manifest.snapshot) {
      throw new Error(`Transaction manifest snapshot must be a local file: ${journal.manifest.snapshot}`);
    }
    if (!snapshot || !lstatOrNull(snapshot)) {
      throw new Error(`Transaction manifest snapshot is missing: ${snapshot || "(none)"}`);
    }
    if (!dryRun) {
      writeFileAtomic(manifestPath, fs.readFileSync(snapshot));
    }
  } else if (!dryRun) {
    removePath(manifestPath);
  }

  if (!dryRun && Array.isArray(journal.createdDirectories)) {
    for (const directory of [...journal.createdDirectories].reverse()) {
      if (!transactionAllowsTarget(roots, directory)) continue;
      try {
        fs.rmdirSync(directory);
      } catch (error) {
        if (!["ENOENT", "ENOTEMPTY", "EEXIST"].includes(error.code)) throw error;
      }
    }
  }
}

function parseTestFaultAfter() {
  const raw = process.env.NCBPOWER_INSTALL_TEST_FAIL_AFTER;
  if (!raw) return null;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 1) return null;
  return value;
}

class InstallTransaction {
  constructor({
    coreHome,
    roots,
    manifestPath,
    action,
    packageVersion,
    dryRun = false,
    transactionRoot: rootOverride = null,
    scope = "core",
    operationId = null,
    agent = null,
    hostId = null,
  }) {
    this.coreHome = path.resolve(coreHome);
    this.roots = roots;
    this.manifestPath = manifestPath;
    this.action = action;
    this.packageVersion = packageVersion;
    this.dryRun = dryRun;
    this.transactionRoot = rootOverride
      ? path.resolve(rootOverride)
      : path.join(this.coreHome, ".ncbpower-transactions");
    this.scope = scope;
    this.operationId = operationId;
    this.agent = agent;
    this.hostId = hostId;
    this.started = false;
    this.id = null;
    this.dir = null;
    this.journal = null;
    this.operationCount = 0;
    this.faultAfter = parseTestFaultAfter();
  }

  existingBefore(target) {
    if (!this.journal) return null;
    const resolved = path.resolve(target);
    for (const operation of this.journal.operations) {
      if (operation.target === resolved && operation.before) return operation.before;
    }
    return null;
  }

  start() {
    if (this.started || this.dryRun) return;
    const root = this.transactionRoot;
    assertNoSymlinkWithin(this.coreHome, root, "transaction directory");
    const rootStat = lstatOrNull(root);
    if (rootStat && !rootStat.isDirectory()) {
      throw new Error(`Transaction root is not a directory: ${root}`);
    }
    fs.mkdirSync(root, { recursive: true });
    const now = new Date();
    const slug = now.toISOString().replace(/[:.]/g, "-");
    let id = `${slug}-${process.pid}`;
    let dir = path.join(root, id);
    let suffix = 1;
    while (lstatOrNull(dir)) {
      id = `${slug}-${process.pid}-${suffix}`;
      suffix += 1;
      dir = path.join(root, id);
    }
    fs.mkdirSync(dir);

    const manifestExists = Boolean(lstatOrNull(this.manifestPath));
    let manifestSnapshot = null;
    if (manifestExists) {
      const destination = path.join(dir, "manifest-before.json");
      fs.copyFileSync(this.manifestPath, destination);
      manifestSnapshot = path.basename(destination);
    }

    this.id = id;
    this.dir = dir;
    this.started = true;
    this.journal = {
      schemaVersion: TRANSACTION_SCHEMA_VERSION,
      transactionId: id,
      action: this.action,
      status: "in-progress",
      scope: this.scope,
      operationId: this.operationId,
      agent: this.agent,
      hostId: this.hostId,
      startedAt: now.toISOString(),
      endedAt: null,
      packageVersion: this.packageVersion,
      roots: this.roots,
      manifest: {
        path: this.manifestPath,
        existed: manifestExists,
        snapshot: manifestSnapshot,
      },
      eventLog: "events.jsonl",
      operations: [],
      createdDirectories: [],
    };
    this.save();
  }

  save() {
    if (!this.journal || !this.dir) return;
    writeJournal(this.dir, this.journal);
  }

  ensureDirectory(directory) {
    if (this.dryRun) return;
    const resolved = path.resolve(directory);
    if (lstatOrNull(resolved)) return;
    this.start();
    if (lstatOrNull(resolved)) return;
    const missing = [];
    let current = resolved;
    while (!lstatOrNull(current)) {
      missing.unshift(current);
      const parent = path.dirname(current);
      if (parent === current) break;
      current = parent;
    }
    if (missing.length === 0) return;
    const knownRoots = [this.roots.coreHome, this.roots.skillsDir, this.roots.instructionFile];
    for (const item of missing) {
      const allowed = transactionAllowsTarget(this.roots, item);
      const ancestorOfRoot = knownRoots.some((root) => isWithin(item, root));
      if (!allowed && !ancestorOfRoot) {
        throw new Error(`Refusing to create a directory outside the transaction roots: ${item}`);
      }
      if (allowed && !this.journal.createdDirectories.includes(item)) {
        this.journal.createdDirectories.push(item);
        appendTransactionEvent(this.dir, { type: "directory", path: item });
      }
      fs.mkdirSync(item);
    }
  }

  snapshot(target, label) {
    if (this.dryRun) return null;
    this.start();
    const stat = lstatOrNull(target);
    if (!stat) return null;
    if (stat.isSymbolicLink()) {
      throw new Error(`Refusing to snapshot symbolic link for ${label}: ${target}`);
    }
    const root = transactionTargetRoot(this.roots, target);
    if (!root) {
      throw new Error(`Refusing to snapshot ${label} outside the transaction roots: ${target}`);
    }
    assertNoSymlinkParents(root, target, label);
    const beforeRoot = path.join(this.dir, "before");
    fs.mkdirSync(beforeRoot, { recursive: true });
    const destination = path.join(
      beforeRoot,
      `${String(this.journal.operations.length + 1).padStart(4, "0")}-${path.basename(target)}`,
    );
    copyPath(target, destination);
    return destination;
  }

  recordOperation({ kind, target, before = null, label = null }) {
    if (this.dryRun) return;
    this.start();
    if (this.faultAfter !== null && this.operationCount >= this.faultAfter) {
      throw new Error(`Injected install failure after ${this.operationCount} operations (NCBPOWER_INSTALL_TEST_FAIL_AFTER).`);
    }
    const resolved = path.resolve(target);
    if (!transactionAllowsTarget(this.roots, resolved)) {
      throw new Error(`Refusing to record a transaction operation outside its roots: ${resolved}`);
    }
    if (samePath(resolved, this.roots.coreHome) || samePath(resolved, this.roots.skillsDir)) {
      throw new Error(`Refusing to record a file operation on a transaction root: ${resolved}`);
    }
    if (before && !isWithin(this.roots.coreHome, before)) {
      throw new Error(`Refusing to record a backup outside the core home: ${before}`);
    }
    const operation = {
      kind,
      target: resolved,
      before: before || null,
      label,
    };
    appendTransactionEvent(this.dir, { type: "operation", ...operation });
    this.journal.operations.push(operation);
    this.operationCount += 1;
  }

  commit() {
    if (!this.started) return;
    this.journal.status = "committed";
    this.journal.endedAt = new Date().toISOString();
    this.save();
  }

  rollback(error) {
    if (!this.started) return;
    try {
      restoreTransaction(this.journal, this.dir);
      this.journal.status = "rolled-back";
      this.journal.endedAt = new Date().toISOString();
      this.journal.rollbackError = error instanceof Error ? error.message : String(error);
      this.save();
    } catch (rollbackError) {
      this.journal.status = "rollback-failed";
      this.journal.endedAt = new Date().toISOString();
      this.journal.rollbackError = rollbackError instanceof Error ? rollbackError.message : String(rollbackError);
      this.save();
      throw rollbackError;
    }
  }
}

class InstallTransactionGroup {
  constructor({
    coreHome,
    roots,
    coreManifestPath: corePath,
    hostManifestPath: hostPath,
    hostId,
    action,
    packageVersion,
    dryRun = false,
    operationId = crypto.randomUUID(),
    agent = null,
  }) {
    this.operationId = operationId;
    this.core = new InstallTransaction({
      coreHome,
      roots: {
        coreHome,
        skillsDir: path.join(coreHome, "skills"),
        instructionFile: path.join(coreHome, "AGENTS.md"),
      },
      manifestPath: corePath,
      action,
      packageVersion,
      dryRun,
      transactionRoot: path.join(coreHome, ".ncbpower-transactions", "core"),
      scope: "core",
      operationId,
    });
    this.host = new InstallTransaction({
      coreHome,
      roots,
      manifestPath: hostPath,
      action,
      packageVersion,
      dryRun,
      transactionRoot: path.join(coreHome, ".ncbpower-transactions", "hosts", hostId),
      scope: "host",
      operationId,
      agent,
      hostId,
    });
  }

  forComponent(component) {
    return component === "core" ? this.core : this.host;
  }

  existingBefore(target) {
    return this.core.existingBefore(target) ?? this.host.existingBefore(target);
  }

  commitAll() {
    this.core.commit();
    this.host.commit();
  }

  rollbackAll(error) {
    let firstError = null;
    for (const transaction of [this.host, this.core]) {
      if (!transaction.started) continue;
      try {
        transaction.rollback(error);
      } catch (rollbackError) {
        firstError ??= rollbackError;
      }
    }
    if (firstError) throw firstError;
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

function planInstructionWrite(instructionFile, blockForNewline, refresh) {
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
  if (hasBlock && !refresh) {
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

function managedInstructionBlock(original) {
  const startCount = original.split(START_MARKER).length - 1;
  const endCount = original.split(END_MARKER).length - 1;
  if (startCount !== 1 || endCount !== 1) return null;
  const start = original.indexOf(START_MARKER);
  const end = original.indexOf(END_MARKER);
  if (end < start) return null;
  return original.slice(start, end + END_MARKER.length);
}

function removeInstructionBlock(original) {
  const startCount = original.split(START_MARKER).length - 1;
  const endCount = original.split(END_MARKER).length - 1;
  if (startCount !== endCount || startCount > 1) {
    throw new Error("Instruction file has an incomplete or repeated NCBPOWER block.");
  }
  if (startCount === 0) return { found: false, content: original };
  const start = original.indexOf(START_MARKER);
  const end = original.indexOf(END_MARKER);
  if (end < start) throw new Error("Instruction file has NCBPOWER markers in the wrong order.");
  let before = original.slice(0, start);
  let after = original.slice(end + END_MARKER.length);
  if (after.startsWith("\r\n")) after = after.slice(2);
  else if (after.startsWith("\n")) after = after.slice(1);
  if (before.endsWith("\r\n\r\n")) before = before.slice(0, -2);
  else if (before.endsWith("\n\n")) before = before.slice(0, -1);
  return { found: true, content: before + after };
}

function walkSourceFiles(rootPath, relativeBase = "") {
  const files = [];
  for (const entry of fs.readdirSync(rootPath, { withFileTypes: true })) {
    const full = path.join(rootPath, entry.name);
    const relative = relativeBase ? path.join(relativeBase, entry.name) : entry.name;
    if (entry.isSymbolicLink()) {
      throw new Error(`Refusing to install symbolic link from source: ${full}`);
    }
    if (entry.isDirectory()) {
      files.push(...walkSourceFiles(full, relative));
    } else if (entry.isFile()) {
      files.push({ source: full, relative: toPosix(relative) });
    }
  }
  return files.sort((left, right) => left.relative.localeCompare(right.relative));
}

function buildCoreTargetPlan(coreHome) {
  const plan = [];
  const add = ({ source, target, relative, renderTokens }) => {
    plan.push({
      component: "core",
      source,
      target,
      relative,
      sourceRelative: toPosix(path.relative(repoRoot, source)),
      renderTokens,
      protectedFile: PROTECTED_PAYLOAD_PATHS.has(relative),
      skill: undefined,
    });
  };
  const addTree = (sourceDir, targetRoot, renderTokens) => {
    for (const file of walkSourceFiles(sourceDir)) {
      const relative = targetRoot ? `${targetRoot}/${file.relative}` : file.relative;
      add({
        source: file.source,
        target: path.join(coreHome, relative.split("/").join(path.sep)),
        relative,
        renderTokens,
      });
    }
  };

  add({
    source: path.join(payloadRoot, "AGENTS.md"),
    target: path.join(coreHome, "AGENTS.md"),
    relative: "AGENTS.md",
    renderTokens: true,
  });
  add({
    source: path.join(payloadRoot, "skills-registry.json"),
    target: path.join(coreHome, "skills-registry.json"),
    relative: "skills-registry.json",
    renderTokens: false,
  });
  addTree(path.join(payloadRoot, "memory"), "memory", true);
  addTree(path.join(payloadRoot, "bootstrap"), "bootstrap", true);
  addTree(path.join(payloadRoot, "scripts"), "scripts", true);
  addTree(path.join(payloadRoot, "lib"), "lib", false);
  addTree(path.join(payloadRoot, "config"), "config", false);
  addTree(path.join(payloadRoot, "integrations"), "integrations", false);
  addTree(licensesRoot, "memory/licenses", false);
  add({
    source: customLicense,
    target: path.join(coreHome, "memory", "licenses", "NCBPOWER-AI-SKILLS-MIT.txt"),
    relative: "memory/licenses/NCBPOWER-AI-SKILLS-MIT.txt",
    renderTokens: false,
  });
  return plan.sort((left, right) => left.relative.localeCompare(right.relative));
}

function sourceSkillIds() {
  return fs.readdirSync(skillsRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
}

function buildSkillTargetPlan(skillsDir, selectedSkillIds) {
  const files = [];
  for (const skillId of selectedSkillIds) {
    const sourceDir = path.join(skillsRoot, skillId);
    for (const file of walkSourceFiles(sourceDir)) {
      const relative = `${skillId}/${file.relative}`;
      files.push({
        component: "skills",
        skill: skillId,
        source: file.source,
        target: path.join(skillsDir, relative.split("/").join(path.sep)),
        relative,
        sourceRelative: toPosix(path.relative(repoRoot, file.source)),
        renderTokens: false,
        protectedFile: false,
      });
    }
  }
  return files.sort((left, right) => left.relative.localeCompare(right.relative));
}

function isLegacyTokenDefinition(targetPath) {
  return toPosix(targetPath).endsWith("lib/memory/migrate.mjs");
}

function resolveComponentsForInstall(options, useDirectCore, priorCore, priorHost) {
  const explicit = options.components.length > 0;
  let components;
  if (explicit) components = [...options.components];
  else if (options.skills.length > 0) components = ["skills"];
  else if (options.upgrade && (priorCore || priorHost)) {
    components = [];
    if (priorCore) components.push("core");
    if (priorHost) components.push(...(priorHost.components?.length ? priorHost.components : ["skills", "instructions"]));
    if (components.length === 0) components = [...ALL_COMPONENTS];
  } else components = [...ALL_COMPONENTS];

  if (useDirectCore && components.includes("instructions")) {
    if (explicit) {
      throw new Error("This profile uses core AGENTS.md as its instruction file; use --component core, not instructions.");
    }
    components = components.filter((component) => component !== "instructions");
  }
  if (options.skills.length > 0 && !components.includes("skills")) {
    throw new Error("--skill requires the skills component.");
  }
  return new Set(components);
}

function resolveComponentsForUninstall(options, coreManifest, hostManifest) {
  const available = [];
  if (coreManifest) available.push("core");
  if (hostManifest) available.push(...(hostManifest.components ?? []));
  if (options.components.length > 0) return new Set(options.components);
  if (options.skills.length > 0) return new Set(["skills"]);
  return new Set(available);
}

function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) {
    printHelp();
    return;
  }
  if (options.version) {
    console.log(packageJson.version);
    return;
  }

  if (options.verify) {
    runVerify(options);
    return;
  }
  if (options.listTransactions) {
    runListTransactions(options);
    return;
  }
  if (options.rollback) {
    runRollback(options);
    return;
  }
  if (options.recover) {
    runRecover(options);
    return;
  }
  if (options.uninstall) {
    runUninstall(options);
    return;
  }

  runInstall(options);
}

function runListTransactions(options) {
  const base = resolveBase(options);
  const records = listTransactions(base.coreHome);
  if (records.length === 0) {
    console.log(`No transactions recorded under ${transactionRoot(base.coreHome)}.`);
    return;
  }
  for (const record of records) {
    const { journal } = record;
    const scope = `${journal.scope ?? "legacy"}${journal.agent ? `:${journal.agent}` : ""}`;
    console.log(`${journal.transactionId}  ${journal.status}  ${journal.action}  ${scope}  ${journal.startedAt}  ops=${journal.operations.length}  v${journal.packageVersion}`);
  }
}

function describeRollback(journal) {
  const lines = [];
  for (const operation of [...journal.operations].reverse()) {
    if (operation.before) lines.push(`RESTORE ${operation.target}`);
    else lines.push(`REMOVE ${operation.target}`);
  }
  if (journal.manifest?.existed) lines.push(`RESTORE ${journal.manifest.path}`);
  else if (journal.manifest?.path) lines.push(`REMOVE ${journal.manifest.path}`);
  return lines;
}

function applyRollbackRecord(record, { dryRun = false } = {}) {
  if (dryRun) {
    for (const line of describeRollback(record.journal)) console.log(`DRY-RUN ${line}`);
    console.log(`DRY-RUN transaction ${record.id} would become rolled-back.`);
    return;
  }
  try {
    restoreTransaction(record.journal, record.dir);
    record.journal.status = "rolled-back";
    record.journal.endedAt = new Date().toISOString();
    writeJournal(record.dir, record.journal);
  } catch (error) {
    record.journal.status = "rollback-failed";
    record.journal.endedAt = new Date().toISOString();
    record.journal.rollbackError = error instanceof Error ? error.message : String(error);
    writeJournal(record.dir, record.journal);
    throw error;
  }
}

function validateRollbackRecord(record, base) {
  const roots = record.journal.roots;
  if (!samePath(roots.coreHome, base.coreHome)) {
    throw new Error(`Transaction ${record.id} belongs to a different core home.`);
  }
  for (const [target, label] of [
    [roots.coreHome, "core home"],
    [roots.skillsDir, "skills directory"],
    [roots.instructionFile, "instruction file"],
  ]) {
    assertSafeWrite(target, label, base.home);
  }
}

function runRollback(options) {
  const base = resolveBase(options);
  const targets = resolveTargets(options);
  const primary = readPrimaryManifest(base.coreHome);
  const { record, records } = findTransaction(base.coreHome, options.transactionId);
  const active = records.filter((item) => item.journal.status !== "rolled-back");
  let target = record;
  if (record) {
    if (record.journal.status === "rolled-back") {
      throw new Error(`Transaction is already rolled back: ${record.id}`);
    }
    const latest = active[0];
    if (latest && latest.id !== record.id && !options.force) {
      throw new Error(
        `Transaction ${record.id} is not the latest active transaction (${latest.id}). Use --transaction-id ${latest.id} or --force.`,
      );
    }
  } else if (primary.kind === "legacy") {
    target = active[0];
  } else {
    const hostId = hostManifestId(targets.instructionFile);
    target = active.find((item) => item.journal.scope === "host" && item.journal.hostId === hostId)
      ?? active.find((item) => item.journal.scope === "core")
      ?? active[0];
  }
  if (!target) {
    throw new Error("No transaction is available to roll back.");
  }
  validateRollbackRecord(target, base);

  const rollbackTargets = [target];
  if (!record && target.journal.operationId) {
    const state = readSplitInstallState(base.coreHome, targets);
    const currentHostPath = hostManifestPath(base.coreHome, targets.instructionFile);
    const otherHosts = state.hosts.filter((item) => !samePath(item.path, currentHostPath));
    if (otherHosts.length > 0 && target.journal.scope === "core") {
      throw new Error(
        `Transaction ${target.id} changes the shared core, which is still used by ${otherHosts.length} other host installation(s).`,
      );
    }
    if (otherHosts.length === 0) {
      for (const sibling of active) {
        if (sibling.journal.operationId === target.journal.operationId && sibling.id !== target.id) {
          rollbackTargets.push(sibling);
        }
      }
    }
  }

  for (const item of rollbackTargets) {
    validateRollbackRecord(item, base);
    applyRollbackRecord(item, { dryRun: options.dryRun });
    if (!options.dryRun) console.log(`Rolled back transaction ${item.id} (${item.journal.scope ?? "legacy"}${item.journal.agent ? `:${item.journal.agent}` : ""}).`);
  }
  if (options.dryRun) console.log("Dry run: no files were written.");
}

function runRecover(options) {
  const base = resolveBase(options);
  const records = listTransactions(base.coreHome)
    .filter((record) => ["in-progress", "rollback-failed"].includes(record.journal.status));
  if (records.length === 0) {
    console.log("No interrupted or failed-rollback transaction was found.");
    return;
  }
  for (const target of records) {
    validateRollbackRecord(target, base);
    applyRollbackRecord(target, { dryRun: options.dryRun });
    if (!options.dryRun) console.log(`Recovered transaction ${target.id} (${target.journal.scope ?? "legacy"}${target.journal.agent ? `:${target.journal.agent}` : ""}).`);
  }
  if (options.dryRun) console.log("Dry run: no files were written.");
}

function verifyManagedEntries(manifest, issues) {
  let checked = 0;
  let protectedCount = 0;
  for (const entry of manifest.files) {
    if (entry.protected || PROTECTED_PAYLOAD_PATHS.has(entry.path)) {
      protectedCount += 1;
      continue;
    }
    const target = resolveManagedTarget(manifest.roots, entry);
    const stat = lstatOrNull(target);
    checked += 1;
    if (!stat) {
      issues.push({ kind: "missing", target });
      continue;
    }
    if (stat.isSymbolicLink() || !stat.isFile()) {
      issues.push({ kind: "not-a-regular-file", target });
      continue;
    }
    const actual = sha256File(target);
    if (actual !== entry.sha256) {
      issues.push({ kind: "changed", target, expected: entry.sha256, actual });
    }
  }
  if (manifest.instruction) {
    const instructionFile = manifest.instruction.path;
    const stat = lstatOrNull(instructionFile);
    checked += 1;
    if (!stat) {
      issues.push({ kind: "missing", target: instructionFile });
    } else if (stat.isSymbolicLink() || !stat.isFile()) {
      issues.push({ kind: "not-a-regular-file", target: instructionFile });
    } else {
      const content = fs.readFileSync(instructionFile, "utf8");
      const block = managedInstructionBlock(content);
      if (!block) {
        issues.push({ kind: "missing-or-invalid-instruction-block", target: instructionFile });
      } else if (manifest.instruction.blockSha256 && sha256Text(block) !== manifest.instruction.blockSha256) {
        issues.push({ kind: "changed-instruction-block", target: instructionFile });
      }
    }
  }
  return { checked, protectedCount };
}

function runVerify(options) {
  const base = resolveBase(options);
  const targets = resolveTargets(options);
  const primary = readPrimaryManifest(base.coreHome);
  const splitState = primary.kind === "legacy" ? null : readSplitInstallState(base.coreHome, targets);
  if (primary.kind === "none" && !splitState.host.exists) {
    throw new Error(`No installation manifest found at ${coreManifestPath(base.coreHome)} or for ${targets.instructionFile}.`);
  }
  const issues = [];
  let checked = 0;
  let protectedCount = 0;
  const manifests = [];

  if (primary.kind === "legacy") {
    const manifest = primary.manifest;
    if (!samePath(manifest.roots.coreHome, base.coreHome)) {
      throw new Error("The installation manifest belongs to a different core home.");
    }
    if (options.skillsDir && !samePath(path.resolve(options.skillsDir), manifest.roots.skillsDir)) {
      throw new Error("--skills-dir does not match the installation manifest.");
    }
    if (options.instructionsFile && !samePath(path.resolve(options.instructionsFile), manifest.roots.instructionFile)) {
      throw new Error("--instructions-file does not match the installation manifest.");
    }
    manifests.push({ label: "Manifest", path: primary.path, result: verifyManagedEntries(manifest, issues) });
  } else {
    if (!splitState.core && !splitState.host.exists) {
      throw new Error(`No installation manifest found at ${coreManifestPath(base.coreHome)} or for ${targets.instructionFile}.`);
    }
    if (splitState.core) {
      if (!samePath(splitState.core.manifest.roots.coreHome, base.coreHome)) {
        throw new Error("The core installation manifest belongs to a different core home.");
      }
      manifests.push({
        label: "Core manifest",
        path: splitState.core.path,
        result: verifyManagedEntries(splitState.core.manifest, issues),
      });
    }
    if (splitState.host.exists) {
      manifests.push({
        label: "Host manifest",
        path: splitState.host.path,
        result: verifyManagedEntries(splitState.host.manifest, issues),
      });
    }
  }

  for (const manifest of manifests) {
    checked += manifest.result.checked;
    protectedCount += manifest.result.protectedCount;
  }

  console.log("NCBPOWER AI SKILLS verification");
  for (const manifest of manifests) console.log(`${manifest.label}: ${manifest.path}`);
  if (primary.kind !== "legacy" && !splitState.host.exists) {
    console.log(`Host manifest: none for ${targets.instructionFile}`);
  }
  console.log(`Checked managed files: ${checked}; protected entries skipped: ${protectedCount}; issues: ${issues.length}`);
  for (const issue of issues) {
    console.log(`${issue.kind.toUpperCase()} ${issue.target}`);
  }
  if (issues.length > 0) {
    process.exitCode = 1;
    console.log("Verification failed.");
  } else {
    console.log("Verification passed.");
  }
}

function runUninstall(options) {
  const base = resolveBase(options);
  const targets = resolveTargets(options);
  const { coreHome, skillsDir, instructionFile, agent, home } = targets;
  const roots = { coreHome, skillsDir, instructionFile };
  for (const [target, label] of [
    [coreHome, "core home"],
    [skillsDir, "skills directory"],
    [instructionFile, "instruction file"],
  ]) {
    assertSafeWrite(target, label, home);
  }
  if (!options.dryRun) assertNoUnresolvedTransactions(coreHome);
  const split = ensureSplitInstallState(coreHome, targets, { dryRun: options.dryRun });
  if (split.migrated) console.log("Migrated legacy installation manifest to split core and host manifests.");
  const state = split.state;
  const coreManifest = state.core?.manifest ?? null;
  const hostManifest = state.host?.manifest ?? null;
  if (!coreManifest && !hostManifest) {
    throw new Error(`No installation manifest found for ${coreHome} and ${instructionFile}.`);
  }
  if (hostManifest) assertHostTargets(hostManifest, targets);
  const hostPath = hostManifestPath(coreHome, instructionFile);
  const hostId = hostManifestId(instructionFile);
  const otherHosts = state.hosts.filter((record) => !samePath(record.path, hostPath));

  const components = resolveComponentsForUninstall(options, coreManifest, hostManifest);
  const explicitCore = options.components.includes("core");
  if (components.has("core") && otherHosts.length > 0) {
    if (explicitCore) {
      throw new Error(
        `The shared core is still used by ${otherHosts.length} other host installation(s). `
        + "Uninstall those hosts first; removing the core would break them.",
      );
    }
    components.delete("core");
    console.log(`KEEP ${coreHome} (shared core used by ${otherHosts.length} other host installation(s))`);
  }
  const selectedSkills = new Set(options.skills);
  if (selectedSkills.size > 0) {
    if (!components.has("skills")) throw new Error("--skill requires the skills component.");
    const installedSkills = new Set(
      (hostManifest?.files ?? []).filter((entry) => entry.component === "skills").map((entry) => entry.path.split("/")[0]),
    );
    for (const skill of selectedSkills) {
      if (!installedSkills.has(skill)) throw new Error(`Skill is not managed by this installation: ${skill}`);
    }
  }

  const transaction = new InstallTransactionGroup({
    coreHome,
    roots,
    coreManifestPath: coreManifestPath(coreHome),
    hostManifestPath: hostPath,
    hostId,
    action: "uninstall",
    packageVersion: packageJson.version,
    dryRun: options.dryRun,
    agent,
  });

  try {
    const removedTargets = [];
    let removed = 0;
    let preserved = 0;
    let missing = 0;
    let instructionRemoved = false;
    let instruction = hostManifest?.instruction ? { ...hostManifest.instruction } : null;
    const remainingHost = new Map((hostManifest?.files ?? []).map((entry) => [entryKey(entry), { ...entry }]));
    const remainingCore = new Map((coreManifest?.files ?? []).map((entry) => [entryKey(entry), { ...entry }]));

    function removeManagedEntries(manifest, remaining, selectedComponent, component) {
      if (!manifest || !components.has(selectedComponent)) return;
      for (const entry of [...manifest.files]) {
        if (entry.component !== component) continue;
        if (component === "skills" && selectedSkills.size > 0 && !selectedSkills.has(entry.path.split("/")[0])) continue;
        const key = entryKey(entry);
        remaining.delete(key);
        const target = resolveManagedTarget(manifest.roots, entry);
        const root = component === "core" ? manifest.roots.coreHome : manifest.roots.skillsDir;
        if (entry.protected || PROTECTED_PAYLOAD_PATHS.has(entry.path)) {
          preserved += 1;
          console.log(`PRESERVE ${target} (protected user data)`);
          continue;
        }
        const stat = lstatOrNull(target);
        if (!stat) {
          missing += 1;
          console.log(`MISSING ${target}`);
          continue;
        }
        if (stat.isSymbolicLink() || !stat.isFile()) {
          throw new Error(`Refusing to uninstall a non-regular managed file: ${target}`);
        }
        assertNoSymlinkWithin(root, target, "managed file");
        const current = sha256File(target);
        if (current !== entry.sha256 && !options.force) {
          preserved += 1;
          console.log(`PRESERVE-MODIFIED ${target}`);
          continue;
        }
        const tx = transaction.forComponent(component);
        const before = tx.snapshot(target, "managed file");
        tx.recordOperation({ kind: "remove", target, before, label: "uninstall" });
        if (!options.dryRun) {
          removePath(target);
          removedTargets.push({ target, root });
        }
        removed += 1;
        console.log(`REMOVE ${target}`);
      }
    }

    removeManagedEntries(coreManifest, remainingCore, "core", "core");
    removeManagedEntries(hostManifest, remainingHost, "skills", "skills");

    if (!instruction) {
      // Nothing to remove.
    } else if (!components.has("instructions")) {
      // The instruction file remains managed.
    } else {
      const targetFile = instruction.path;
      const stat = lstatOrNull(targetFile);
      if (!stat) {
        console.log(`MISSING ${targetFile}`);
        instruction = null;
      } else if (stat.isSymbolicLink() || !stat.isFile()) {
        throw new Error(`Refusing to uninstall a non-regular instruction file: ${targetFile}`);
      } else {
        assertNoSymlinkWithin(path.dirname(targetFile), targetFile, "instruction file");
        const original = fs.readFileSync(targetFile, "utf8");
        const result = removeInstructionBlock(original);
        if (!result.found) {
          console.log(`NO-BLOCK ${targetFile}`);
          instruction = null;
        } else {
          const before = transaction.host.snapshot(targetFile, "instruction file");
          const removeFile = instruction.createdFile && result.content.trim() === "";
          transaction.host.recordOperation({
            kind: removeFile ? "remove" : "write",
            target: targetFile,
            before,
            label: "uninstall instruction",
          });
          if (!options.dryRun) {
            if (removeFile) removePath(targetFile);
            else writeFileAtomic(targetFile, result.content);
          }
          removedTargets.push({ target: targetFile, root: path.dirname(targetFile) });
          removed += 1;
          instructionRemoved = true;
          instruction = null;
          console.log(`${removeFile ? "REMOVE" : "REMOVE-INSTRUCTION-BLOCK"} ${targetFile}`);
        }
      }
    }

    if (!options.dryRun) {
      for (const { target, root } of removedTargets) pruneEmptyParents(target, root);
    }

    const finalCoreFiles = [...remainingCore.values()].sort((left, right) => entryKey(left).localeCompare(entryKey(right)));
    const finalHostFiles = [...remainingHost.values()].sort((left, right) => entryKey(left).localeCompare(entryKey(right)));
    const finalHostComponents = [
      ...(finalHostFiles.length > 0 ? ["skills"] : []),
      ...(instruction !== null ? ["instructions"] : []),
    ];
    const hostWouldRemain = finalHostFiles.length > 0 || instruction !== null;
    if (coreManifest && components.has("core") && hostWouldRemain) {
      throw new Error(
        "Refusing to remove the shared core while this host or another host still has a host manifest. "
        + "Uninstall the host components first.",
      );
    }

    const now = new Date().toISOString();
    if (hostManifest) {
      const nextHost = {
        schemaVersion: HOST_MANIFEST_SCHEMA_VERSION,
        kind: "host",
        agent,
        package: hostManifest.package,
        installedAt: hostManifest.installedAt,
        updatedAt: now,
        roots: hostManifest.roots,
        components: finalHostComponents,
        instruction,
        files: finalHostFiles,
        registryHash: hostManifest.registryHash,
      };
      const comparable = (manifest) => {
        const { updatedAt: _updatedAt, ...rest } = manifest;
        return JSON.stringify(rest);
      };
      if (!hostWouldRemain) {
        if (!options.dryRun) {
          transaction.host.start();
          removePath(hostPath);
        }
      } else if (comparable(hostManifest) !== comparable(nextHost)) {
        if (!options.dryRun) {
          transaction.host.start();
          writeInstallManifest(hostPath, nextHost);
        }
      }
    }

    if (coreManifest && components.has("core")) {
      if (finalCoreFiles.length === 0) {
        if (!options.dryRun) {
          transaction.core.start();
          removePath(coreManifestPath(coreHome));
        }
      } else {
        const nextCore = {
          schemaVersion: CORE_MANIFEST_SCHEMA_VERSION,
          kind: "core",
          package: coreManifest.package,
          installedAt: coreManifest.installedAt,
          updatedAt: now,
          roots: { coreHome },
          components: ["core"],
          files: finalCoreFiles,
          registryHash: coreManifest.registryHash,
        };
        const comparable = (manifest) => {
          const { updatedAt: _updatedAt, ...rest } = manifest;
          return JSON.stringify(rest);
        };
        if (comparable(coreManifest) !== comparable(nextCore)) {
          if (!options.dryRun) {
            transaction.core.start();
            writeInstallManifest(coreManifestPath(coreHome), nextCore);
          }
        }
      }
    }

    transaction.commitAll();

    console.log("NCBPOWER AI SKILLS uninstall");
    console.log(`Core: ${coreHome}`);
    console.log(`Skills: ${skillsDir}`);
    console.log(`Instructions: ${instructionFile}`);
    console.log(`Mode: ${options.dryRun ? "dry-run" : options.force ? "force" : "safe"}`);
    console.log(`Removed: ${removed}; preserved: ${preserved}; missing: ${missing}; instruction block removed: ${instructionRemoved}`);
    if (options.dryRun) console.log("Dry run: no files were written.");
    else console.log("Uninstall complete. Backups and transaction journals were retained.");
  } catch (error) {
    if (transaction.core.started || transaction.host.started) {
      try {
        transaction.rollbackAll(error);
      } catch (rollbackError) {
        throw new Error(`${error instanceof Error ? error.message : String(error)}; rollback failed: ${rollbackError instanceof Error ? rollbackError.message : String(rollbackError)}`);
      }
      throw new Error(`${error instanceof Error ? error.message : String(error)}; the transaction was rolled back.`);
    }
    throw error;
  }
}

function pruneEmptyParents(target, root) {
  const rootResolved = path.resolve(root);
  let current = path.dirname(path.resolve(target));
  while (isWithin(rootResolved, current) && !samePath(rootResolved, current)) {
    try {
      fs.rmdirSync(current);
    } catch (error) {
      if (["ENOENT", "ENOTEMPTY", "EEXIST"].includes(error.code)) return;
      throw error;
    }
    current = path.dirname(current);
  }
}

function runInstall(options) {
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

  if (!options.dryRun) assertNoUnresolvedTransactions(coreHome);
  const split = ensureSplitInstallState(coreHome, targets, { dryRun: options.dryRun });
  if (split.migrated) console.log("Migrated legacy installation manifest to split core and host manifests.");
  const state = split.state;
  const priorCoreManifest = state.core?.manifest ?? null;
  const priorHostManifest = state.host?.manifest ?? null;
  const managedRoots = { coreHome, skillsDir, instructionFile };
  const hostPath = hostManifestPath(coreHome, instructionFile);
  const hostId = hostManifestId(instructionFile);
  if (priorHostManifest) assertHostTargets(priorHostManifest, targets);
  for (const other of state.hosts) {
    if (!samePath(other.path, hostPath) && samePath(other.manifest.roots.skillsDir, skillsDir)) {
      throw new Error(`Skills directory is already managed by another host manifest (${other.manifest.roots.instructionFile}).`);
    }
  }
  const priorManifest = priorCoreManifest || priorHostManifest ? {
    roots: managedRoots,
    files: [...(priorCoreManifest?.files ?? []), ...(priorHostManifest?.files ?? [])],
    components: [
      ...(priorCoreManifest ? ["core"] : []),
      ...(priorHostManifest?.components ?? []),
    ],
    instruction: priorHostManifest?.instruction ?? null,
  } : null;

  let components = resolveComponentsForInstall(options, useDirectCore, priorCoreManifest, priorHostManifest);
  if (components.size === 0) throw new Error("At least one component must be selected.");

  const allSourceSkills = sourceSkillIds();
  for (const skill of options.skills) {
    if (!/^[a-z0-9][a-z0-9-]*$/.test(skill) || !allSourceSkills.includes(skill)) {
      throw new Error(`Unknown skill: ${skill}`);
    }
  }
  const selectedSkills = options.skills.length > 0 ? options.skills : allSourceSkills;
  if (components.has("skills") && selectedSkills.length === 0) {
    throw new Error("No skills were found to install.");
  }

  const priorEntries = new Map();
  const priorByAbsolute = new Map();
  for (const entry of priorManifest?.files ?? []) {
    const copy = { ...entry };
    priorEntries.set(entryKey(copy), copy);
    priorByAbsolute.set(resolveManagedTarget(priorManifest.roots, copy), copy);
  }
  const nextEntries = new Map(priorEntries);

  const transaction = new InstallTransactionGroup({
    coreHome,
    roots: managedRoots,
    coreManifestPath: coreManifestPath(coreHome),
    hostManifestPath: hostPath,
    hostId,
    action: options.upgrade && (priorCoreManifest || priorHostManifest) ? "upgrade" : options.upgrade ? "adopt" : "install",
    packageVersion: packageJson.version,
    dryRun: options.dryRun,
    agent,
  });
  const txFor = (component) => transaction.forComponent(component);

  const protectedPayloadTargets = new Set(
    [...PROTECTED_PAYLOAD_PATHS].map((relative) => path.resolve(coreHome, relative.split("/").join(path.sep))),
  );
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const backupRoot = path.join(coreHome, ".ncbpower-backups", timestamp);
  const stats = {
    copied: 0,
    overwritten: 0,
    skipped: 0,
    protected: 0,
    unchanged: 0,
    adopted: 0,
    removed: 0,
  };
  const changed = [];
  let payloadBackups = 0;
  let coreManifestChanged = false;
  let hostManifestChanged = false;
  let instructionMetadata = priorHostManifest?.instruction ? { ...priorHostManifest.instruction } : null;
  let sourceCorePlan = [];
  let skillPlan = [];
  const migrationReport = { changed: [], files: 0 };

  function record(action, targetPath, backupPath, extra = {}) {
    changed.push({ action, path: targetPath, backup: backupPath || null, ...extra });
  }

  function render(text) {
    return text.replaceAll("{{CORE_HOME}}", () => coreHome);
  }

  function backupPayload(targetPath) {
    const existing = transaction.existingBefore(targetPath);
    if (existing) return existing;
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

  function sourceDescriptor(source, renderTokens) {
    if (renderTokens) {
      const text = render(fs.readFileSync(source, "utf8"));
      return {
        text,
        sha256: sha256Text(text),
        bytes: Buffer.byteLength(text, "utf8"),
      };
    }
    const bytes = fs.lstatSync(source).size;
    return { text: null, sha256: sha256File(source), bytes };
  }

  function targetDecision(targetPath, descriptor, protectedFile) {
    const targetStat = lstatOrNull(targetPath);
    if (!targetStat) return "create";
    if (options.force) return protectedFile ? "protect" : "overwrite";
    if (options.upgrade) {
      if (protectedFile) return "protect";
      const actual = hashManagedFile(targetPath).sha256;
      const priorEntry = priorByAbsolute.get(path.resolve(targetPath));
      if (priorEntry) {
        if (actual !== priorEntry.sha256) return "skip";
        if (actual === descriptor.sha256) return "unchanged";
        return "overwrite";
      }
      if (actual === descriptor.sha256) return "adopt";
      return "skip";
    }
    return "skip";
  }

  function managedMetadata(entry) {
    return {
      component: entry.component,
      ...(entry.skill ? { skill: entry.skill } : {}),
      path: entry.relative,
      source: entry.sourceRelative,
      ...(entry.protectedFile ? { protected: true } : {}),
    };
  }

  function setManaged(entry, targetPath, hash) {
    const updated = { ...managedMetadata(entry), ...hash };
    nextEntries.set(entryKey(updated), updated);
    priorByAbsolute.set(path.resolve(targetPath), updated);
  }

  function applyManagedCurrent(entry, targetPath) {
    const updated = { ...managedMetadata(entry), ...hashManagedFile(targetPath) };
    nextEntries.set(entryKey(updated), updated);
    priorByAbsolute.set(path.resolve(targetPath), updated);
  }

  function installFile(entry) {
    const { source, target, relative, component, skill, renderTokens, protectedFile, sourceRelative } = entry;
    const targetStat = lstatOrNull(target);
    if (targetStat && !options.force && !options.upgrade) {
      stats.skipped += 1;
      record("skip", target);
      return;
    }
    const descriptor = sourceDescriptor(source, renderTokens);
    const decision = targetDecision(target, descriptor, protectedFile);
    if (decision === "skip") {
      stats.skipped += 1;
      record("skip", target);
      return;
    }
    if (decision === "protect") {
      stats.protected += 1;
      record("protect", target);
      const priorEntry = priorByAbsolute.get(path.resolve(target));
      if (options.upgrade && (priorEntry || priorManifest === null)) {
        const managed = {
          component,
          ...(skill ? { skill } : {}),
          relative,
          sourceRelative,
          protectedFile,
        };
        applyManagedCurrent(managed, target);
      } else if (priorEntry) {
        nextEntries.set(entryKey(priorEntry), priorEntry);
      }
      return;
    }
    if (decision === "unchanged" || decision === "adopt") {
      const actual = hashManagedFile(target);
      if (decision === "unchanged") stats.unchanged += 1;
      else stats.adopted += 1;
      record(decision, target);
      const managed = {
        component,
        ...(skill ? { skill } : {}),
        relative,
        sourceRelative,
        protectedFile,
      };
      setManaged(managed, target, actual);
      return;
    }

    let backupPath = null;
    if (decision === "overwrite") {
      backupPath = backupPayload(target);
      stats.overwritten += 1;
      record("overwrite", target, backupPath);
    } else {
      stats.copied += 1;
      record("copy", target);
    }
    const tx = txFor(component);
    tx.recordOperation({
      kind: "write",
      target,
      before: backupPath,
      label: "install file",
    });
    if (!options.dryRun) {
      tx.ensureDirectory(path.dirname(target));
      if (renderTokens) writeFileAtomic(target, descriptor.text);
      else copyFileAtomic(source, target);
    }
    const managed = {
      component,
      ...(skill ? { skill } : {}),
      relative,
      sourceRelative,
      protectedFile,
    };
    setManaged(managed, target, { sha256: descriptor.sha256, bytes: descriptor.bytes });
  }

  function installTargetPlan(plan) {
    for (const entry of plan) installFile(entry);
  }

  function addTreeEntriesForSkill(skillId, targetDir) {
    for (const file of walkSourceFiles(path.join(skillsRoot, skillId))) {
      const relative = `${skillId}/${file.relative}`;
      const target = path.join(targetDir, file.relative.split("/").join(path.sep));
      const descriptor = sourceDescriptor(file.source, false);
      const managed = {
        component: "skills",
        skill: skillId,
        relative,
        sourceRelative: toPosix(path.relative(repoRoot, file.source)),
        protectedFile: false,
      };
      setManaged(managed, target, { sha256: descriptor.sha256, bytes: descriptor.bytes });
    }
  }

  function dropSkillEntries(skillId) {
    for (const [key, entry] of [...nextEntries.entries()]) {
      if (entry.component === "skills" && entry.skill === skillId) nextEntries.delete(key);
    }
  }

  function replaceSkillDirectory(skillId) {
    const sourceDir = path.join(skillsRoot, skillId);
    const targetDir = path.join(skillsDir, skillId);
    const targetStat = lstatOrNull(targetDir);
    if (!targetStat) {
      transaction.host.ensureDirectory(skillsDir);
      transaction.host.recordOperation({ kind: "create-tree", target: targetDir, before: null, label: "skill directory" });
      if (!options.dryRun) {
        transaction.host.ensureDirectory(path.dirname(targetDir));
        fs.cpSync(sourceDir, targetDir, { recursive: true, force: true, dereference: false });
      }
      stats.copied += 1;
      record("copy", targetDir);
      addTreeEntriesForSkill(skillId, targetDir);
      return;
    }
    const backupPath = backupPayload(targetDir);
    stats.overwritten += 1;
    record("overwrite", targetDir, backupPath);
    transaction.host.recordOperation({
      kind: "replace-tree",
      target: targetDir,
      before: backupPath,
      label: "skill directory",
    });
    if (!options.dryRun) {
      removePath(targetDir);
      fs.cpSync(sourceDir, targetDir, { recursive: true, force: true, dereference: false });
    }
    dropSkillEntries(skillId);
    addTreeEntriesForSkill(skillId, targetDir);
  }

  function installSkillsPlan() {
    const planGroups = new Map();
    for (const entry of skillPlan) {
      if (!planGroups.has(entry.skill)) planGroups.set(entry.skill, []);
      planGroups.get(entry.skill).push(entry);
    }
    transaction.host.ensureDirectory(skillsDir);
    for (const skillId of selectedSkills) {
      const targetDir = path.join(skillsDir, skillId);
      const targetStat = lstatOrNull(targetDir);
      if (options.force && targetStat) {
        replaceSkillDirectory(skillId);
        continue;
      }
      if (targetStat && !options.upgrade) {
        stats.skipped += 1;
        record("skip", targetDir);
        continue;
      }
      if (targetStat && options.upgrade && !targetStat.isDirectory()) {
        throw new Error(`Target skill path is not a directory: ${targetDir}`);
      }
      installTargetPlan(planGroups.get(skillId) ?? []);
    }
  }

  function coreTargets() {
    return buildCoreTargetPlan(coreHome);
  }

  function sourceSkillPlan() {
    return buildSkillTargetPlan(skillsDir, selectedSkills);
  }

  function initializeCoreSourcePlan() {
    return components.has("core") ? coreTargets() : [];
  }

  function sourceTargetSets() {
    const core = new Set();
    const skills = new Set();
    if (components.has("core")) {
      for (const entry of sourceCorePlan) core.add(path.resolve(entry.target));
    }
    if (components.has("skills")) {
      for (const entry of skillPlan) skills.add(path.resolve(entry.target));
    }
    return { core, skills };
  }

  function migrateLegacyPlaceholders() {
    if (!options.upgrade || !components.has("core")) return;
    const candidates = new Map();
    if (priorManifest) {
      for (const entry of priorManifest.files) {
        if (entry.component !== "core") continue;
        const target = resolveManagedTarget(priorManifest.roots, entry);
        candidates.set(path.resolve(target), { target, priorEntry: entry, sourceRelative: entry.source });
      }
    } else {
      for (const entry of sourceCorePlan) {
        candidates.set(path.resolve(entry.target), {
          target: entry.target,
          priorEntry: null,
          sourceRelative: entry.sourceRelative,
        });
      }
    }

    for (const [target, candidate] of candidates) {
      const stat = lstatOrNull(target);
      if (!stat || stat.isSymbolicLink() || !stat.isFile()) continue;
      if (isLegacyTokenDefinition(target)) continue;
      if (!MIGRATION_TEXT_EXTENSIONS.has(path.extname(target).toLowerCase())) continue;
      const original = fs.readFileSync(target, "utf8");
      let next = original;
      let replacements = 0;
      for (const token of LEGACY_HOME_TOKENS) {
        const parts = next.split(token);
        replacements += parts.length - 1;
        next = parts.join(coreHome);
      }
      if (replacements === 0) continue;
      const backupPath = backupPayload(target);
      transaction.core.recordOperation({
        kind: "write",
        target,
        before: backupPath,
        label: "upgrade migration",
      });
      if (!options.dryRun) {
        transaction.core.ensureDirectory(path.dirname(target));
        writeFileAtomic(target, next);
      }
      const updated = {
        ...(candidate.priorEntry ?? {}),
        component: "core",
        path: toPosix(path.relative(coreHome, target)),
        sha256: sha256Text(next),
        bytes: Buffer.byteLength(next, "utf8"),
        source: candidate.priorEntry?.source ?? candidate.sourceRelative,
      };
      nextEntries.set(entryKey(updated), updated);
      priorByAbsolute.set(path.resolve(target), updated);
      if (candidate.priorEntry) {
        priorEntries.set(entryKey(updated), updated);
      }
      migrationReport.files += 1;
      migrationReport.changed.push({ target, replacements, backup: backupPath });
      record("migrate", target, backupPath, { replacements });
    }
  }

  function cleanupStaleUpgradeEntries() {
    if (!options.upgrade) return;
    const { core: sourceCore, skills: sourceSkills } = sourceTargetSets();
    for (const [key, entry] of [...nextEntries.entries()]) {
      let inScope = false;
      let sourceSet = null;
      if (entry.component === "core" && components.has("core")) {
        inScope = true;
        sourceSet = sourceCore;
      } else if (entry.component === "skills" && components.has("skills")) {
        const skill = entry.path.split("/")[0];
        if (selectedSkills.includes(skill)) {
          inScope = true;
          sourceSet = sourceSkills;
        }
      }
      if (!inScope || !sourceSet || sourceSet.has(path.resolve(resolveManagedTarget(managedRoots, entry)))) continue;
      const target = resolveManagedTarget(managedRoots, entry);
      if (entry.protected || PROTECTED_PAYLOAD_PATHS.has(entry.path)) continue;
      const stat = lstatOrNull(target);
      if (!stat) {
        nextEntries.delete(key);
        continue;
      }
      if (stat.isSymbolicLink() || !stat.isFile()) {
        nextEntries.delete(key);
        continue;
      }
      const actual = sha256File(target);
      if (actual !== entry.sha256) {
        nextEntries.delete(key);
        continue;
      }
      const tx = txFor(entry.component);
      const before = tx.snapshot(target, "stale managed file");
      tx.recordOperation({ kind: "remove", target, before, label: "stale managed file" });
      if (!options.dryRun) {
        removePath(target);
        pruneEmptyParents(target, entry.component === "core" ? coreHome : skillsDir);
      }
      nextEntries.delete(key);
      stats.removed += 1;
      record("remove", target, before);
    }
  }

  function preflightInstall(selectedSkillIds) {
    if (!useDirectCore && components.has("instructions")) {
      assertNoSymlinkWithin(path.dirname(instructionFile), instructionFile, "instruction file");
      const instructionStat = lstatOrNull(instructionFile);
      if (instructionStat?.isSymbolicLink()) {
        throw new Error(`Instruction file is a symbolic link: ${instructionFile}`);
      }
      if (instructionStat?.isDirectory()) {
        throw new Error(`Instruction file is a directory: ${instructionFile}`);
      }
    }
    if (components.has("core")) {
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
    }
    for (const skill of components.has("skills") ? selectedSkillIds : []) {
      assertNoSymlinksInSource(path.join(skillsRoot, skill));
    }
    if (components.has("core")) {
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
    }
    assertNoSymlinkWithin(coreHome, backupRoot, "backup directory");
    const backupStat = lstatOrNull(backupRoot);
    if (backupStat && !backupStat.isDirectory()) {
      throw new Error(`Backup path is not a directory: ${backupRoot}`);
    }
    if (components.has("skills")) {
      for (const skillId of selectedSkillIds) {
        const targetPath = path.join(skillsDir, skillId);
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
      }
    }
  }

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

  try {
    preflightInstall(selectedSkills);

    sourceCorePlan = initializeCoreSourcePlan();
    skillPlan = components.has("skills") ? sourceSkillPlan() : [];

    if (options.upgrade) migrateLegacyPlaceholders();

    if (components.has("core")) installTargetPlan(sourceCorePlan);
    if (components.has("skills")) installSkillsPlan();

    let instructionPlan = null;
    if (!useDirectCore && components.has("instructions")) {
      instructionPlan = planInstructionWrite(
        instructionFile,
        (newline) => buildInstructionBlock({ coreHome, skillsDir, newline }),
        options.force || options.upgrade,
      );
      if (instructionPlan.action === "skip") {
        stats.skipped += 1;
        record("skip-instruction", instructionFile);
        const block = managedInstructionBlock(instructionPlan.original);
        instructionMetadata = {
          path: instructionFile,
          createdFile: instructionMetadata?.createdFile ?? false,
          managed: true,
          ...(block ? { blockSha256: sha256Text(block) } : {}),
        };
      } else if (options.upgrade && instructionPlan.content === instructionPlan.original) {
        stats.unchanged += 1;
        record("unchanged-instruction", instructionFile);
        const block = managedInstructionBlock(instructionPlan.original);
        instructionMetadata = {
          path: instructionFile,
          createdFile: instructionMetadata?.createdFile ?? !instructionPlan.exists,
          managed: true,
          ...(block ? { blockSha256: sha256Text(block) } : {}),
        };
      } else {
        const before = instructionPlan.exists ? transaction.host.snapshot(instructionFile, "instruction file") : null;
        let instructionBackup = null;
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
        transaction.host.recordOperation({
          kind: "write",
          target: instructionFile,
          before,
          label: "instruction file",
        });
        if (!options.dryRun) {
          transaction.host.ensureDirectory(path.dirname(instructionFile));
          writeFileAtomic(instructionFile, instructionPlan.content);
        }
        const block = managedInstructionBlock(instructionPlan.content);
        instructionMetadata = {
          path: instructionFile,
          createdFile: instructionPlan.exists ? (instructionMetadata?.createdFile ?? false) : true,
          managed: true,
          ...(block ? { blockSha256: sha256Text(block) } : {}),
        };
      }
    }

    cleanupStaleUpgradeEntries();

    const sortEntries = (entries) => entries.sort((left, right) => entryKey(left).localeCompare(entryKey(right)));
    const finalCoreFiles = sortEntries([...nextEntries.values()].filter((entry) => entry.component === "core"));
    const finalHostFiles = sortEntries([...nextEntries.values()].filter((entry) => entry.component === "skills"));
    const finalHostComponents = [
      ...(finalHostFiles.length > 0 ? ["skills"] : []),
      ...(instructionMetadata !== null ? ["instructions"] : []),
    ];
    const now = new Date().toISOString();
    const registryHash = sha256File(path.join(payloadRoot, "skills-registry.json"));
    const nextCoreManifest = {
      schemaVersion: CORE_MANIFEST_SCHEMA_VERSION,
      kind: "core",
      package: { name: packageJson.name, version: packageJson.version },
      installedAt: priorCoreManifest?.installedAt ?? now,
      updatedAt: now,
      roots: { coreHome },
      components: ["core"],
      files: finalCoreFiles,
      registryHash,
    };
    const nextHostManifest = {
      schemaVersion: HOST_MANIFEST_SCHEMA_VERSION,
      kind: "host",
      agent,
      package: { name: packageJson.name, version: packageJson.version },
      installedAt: priorHostManifest?.installedAt ?? now,
      updatedAt: now,
      roots: managedRoots,
      components: finalHostComponents,
      instruction: instructionMetadata,
      files: finalHostFiles,
      registryHash,
    };
    const comparable = (manifest) => {
      const { updatedAt: _updatedAt, ...rest } = manifest;
      return JSON.stringify(rest);
    };

    const shouldWriteCore = finalCoreFiles.length > 0
      && (!priorCoreManifest || comparable(priorCoreManifest) !== comparable(nextCoreManifest));
    if (shouldWriteCore) {
      coreManifestChanged = true;
      if (!options.dryRun) {
        transaction.core.start();
        writeInstallManifest(coreManifestPath(coreHome), nextCoreManifest);
      }
    }
    const shouldWriteHost = finalHostFiles.length > 0 || instructionMetadata !== null;
    const hostChanged = shouldWriteHost
      && (!priorHostManifest || comparable(priorHostManifest) !== comparable(nextHostManifest));
    if (hostChanged) {
      hostManifestChanged = true;
      if (!options.dryRun) {
        transaction.host.start();
        writeInstallManifest(hostPath, nextHostManifest);
      }
    }

    transaction.commitAll();

    console.log("NCBPOWER AI SKILLS installer");
    console.log(`Source: ${repoRoot}`);
    console.log(`Agent: ${agent}`);
    console.log(`Core: ${coreHome}`);
    console.log(`Skills: ${skillsDir}`);
    console.log(`Instructions: ${instructionFile}${useDirectCore ? " (core AGENTS.md)" : ""}`);
    console.log(`Components: ${ALL_COMPONENTS.filter((component) => components.has(component)).join(", ")}`);
    console.log(`Mode: ${options.dryRun ? "dry-run" : options.force ? "force" : options.upgrade ? "upgrade" : "safe merge"}`);
    if (options.upgrade && !priorManifest) {
      console.log("Adoption upgrade: no installation manifest existed; matching files were adopted and differing files were preserved. Use --force to replace differing files.");
    }
    console.log("");
    for (const item of changed) {
      const suffix = item.backup ? ` (backup: ${item.backup})` : "";
      const replacements = item.replacements ? ` [${item.replacements} replacements]` : "";
      console.log(`${item.action.toUpperCase()} ${item.path}${suffix}${replacements}`);
    }
    console.log("");
    console.log(`Summary: copied=${stats.copied}, overwritten=${stats.overwritten}, skipped=${stats.skipped}, protected=${stats.protected}, unchanged=${stats.unchanged}, adopted=${stats.adopted}, removed=${stats.removed}`);
    if (migrationReport.files > 0) {
      console.log(`Upgrade migration: replaced legacy home tokens in ${migrationReport.files} file(s).`);
    }
    if (!useDirectCore) {
      if (instructionPlan?.action === "skip") {
        console.log("Existing NCBPOWER instruction block was left unchanged. Use --force or --upgrade to refresh it.");
      } else if (instructionPlan?.action === "append") {
        console.log(instructionPlan.exists
          ? "NCBPOWER instructions were appended to the existing instruction file."
          : "NCBPOWER instructions were written to a new instruction file.");
      } else if (instructionPlan?.action === "update") {
        console.log("NCBPOWER instruction block was refreshed; other content was preserved.");
      }
    }
    if (stats.protected > 0) {
      console.log("Protected user data was left in place (memory/PREFERENCES.md, memory/PROJECTS.md, config/governance.policy.json).");
    }
    if (stats.overwritten > 0 || stats.skipped > 0) {
      console.log(useDirectCore
        ? "Existing payload and skill files are preserved unless --force or --upgrade is used."
        : "Existing payload and skill files are preserved unless --force or --upgrade is used. Host instruction files receive only the managed block.");
    }
    console.log(`Manifest: ${coreManifestPath(coreHome)}${coreManifestChanged ? " (updated)" : " (unchanged)"}`);
    if (priorHostManifest || hostChanged) {
      console.log(`Host manifest: ${hostPath}${hostManifestChanged ? " (updated)" : " (unchanged)"}`);
    }
    if (options.dryRun) {
      console.log("Dry run: no files were written.");
    } else {
      console.log("Installation complete. Start a new agent session so the instruction file is reloaded.");
      if (payloadBackups > 0) console.log(`Backups: ${backupRoot}`);
      if (transaction.core.started) console.log(`Transaction: ${transaction.core.id} (core)`);
      if (transaction.host.started) console.log(`Transaction: ${transaction.host.id} (host ${agent})`);
    }
  } catch (error) {
    if (transaction.core.started || transaction.host.started) {
      try {
        transaction.rollbackAll(error);
      } catch (rollbackError) {
        throw new Error(`${error instanceof Error ? error.message : String(error)}; rollback failed: ${rollbackError instanceof Error ? rollbackError.message : String(rollbackError)}`);
      }
      throw new Error(`${error instanceof Error ? error.message : String(error)}; the transaction was rolled back.`);
    }
    throw error;
  }
}

try {
  main();
} catch (error) {
  console.error(`ERROR: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}
