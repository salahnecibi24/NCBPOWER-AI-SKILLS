#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const payloadRoot = path.join(repoRoot, "dsh");
const skillsRoot = path.join(repoRoot, "skills");
const licensesRoot = path.join(repoRoot, "licenses");
const customLicense = path.join(repoRoot, "LICENSE");

function printHelp() {
  console.log(`NCBPOWER AI SKILLS installer

Usage:
  node scripts/install.mjs [options]

Options:
  --dsh-home <path>   Target DeepSeek Harness home. Default: DSH_HOME or ~/.dsh
  --force             Replace existing files and skill directories, after backing them up
  --dry-run           Show what would change without writing anything
  --help              Show this help

Default behavior is a safe merge:
  - missing files and skills are installed;
  - existing files and skill directories are skipped;
  - use --force to replace them. Existing targets are copied to
    <dsh-home>/.ncbpower-backups/<timestamp>/ first.
`);
}

function parseArgs(argv) {
  const options = { force: false, dryRun: false, help: false, dshHome: null };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") {
      options.help = true;
    } else if (arg === "--force") {
      options.force = true;
    } else if (arg === "--dry-run") {
      options.dryRun = true;
    } else if (arg === "--dsh-home") {
      if (!argv[i + 1]) throw new Error("--dsh-home requires a directory");
      options.dshHome = argv[++i];
    } else if (arg.startsWith("--dsh-home=")) {
      options.dshHome = arg.slice("--dsh-home=".length);
    } else {
      throw new Error(`Unknown option: ${arg}`);
    }
  }
  return options;
}

function assertPath(value, label) {
  if (!value || typeof value !== "string") throw new Error(`${label} is required`);
}

function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) {
    printHelp();
    return;
  }

  assertPath(payloadRoot, "payload");
  for (const required of [payloadRoot, skillsRoot, licensesRoot, customLicense]) {
    if (!fs.existsSync(required)) throw new Error(`Missing source path: ${required}`);
  }

  const home = os.homedir();
  const target = path.resolve(
    options.dshHome || process.env.DSH_HOME || path.join(home, ".dsh"),
  );
  const parsedRoot = path.parse(target).root;
  if (target === home || target === parsedRoot) {
    throw new Error(`Refusing to install directly into home or filesystem root: ${target}`);
  }
  if (target === repoRoot || target.startsWith(`${repoRoot}${path.sep}`)) {
    throw new Error(`Refusing to install into the source repository: ${target}`);
  }

  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const backupRoot = path.join(target, ".ncbpower-backups", timestamp);
  const stats = { copied: 0, overwritten: 0, skipped: 0 };
  const changed = [];

  function render(text) {
    return text.replaceAll("{{DSH_HOME}}", () => target);
  }

  function record(action, targetPath, backupPath) {
    changed.push({ action, path: targetPath, backup: backupPath || null });
  }

  function backup(targetPath) {
    const relative = path.relative(target, targetPath);
    const destination = path.join(backupRoot, relative);
    if (!options.dryRun) {
      fs.mkdirSync(path.dirname(destination), { recursive: true });
      fs.cpSync(targetPath, destination, { recursive: true, force: true });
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
    const exists = fs.existsSync(targetPath);
    if (exists && !options.force) {
      stats.skipped += 1;
      record("skip", targetPath);
      return;
    }

    let backupPath = null;
    if (exists) {
      backupPath = backup(targetPath);
      stats.overwritten += 1;
      record("overwrite", targetPath, backupPath);
    } else {
      stats.copied += 1;
      record("copy", targetPath);
    }

    if (options.dryRun) return;
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
    if (exists) removeIfNeeded(targetPath);
    if (renderTokens) {
      fs.writeFileSync(targetPath, render(fs.readFileSync(source, "utf8")), "utf8");
    } else {
      fs.copyFileSync(source, targetPath);
    }
  }

  function installTree(sourceDir, targetDir, { renderTokens = false } = {}) {
    if (!fs.existsSync(targetDir)) {
      if (!options.dryRun) fs.mkdirSync(targetDir, { recursive: true });
    }
    for (const entry of fs.readdirSync(sourceDir, { withFileTypes: true })) {
      const source = path.join(sourceDir, entry.name);
      const targetPath = path.join(targetDir, entry.name);
      if (entry.isDirectory()) {
        if (fs.existsSync(targetPath) && !fs.statSync(targetPath).isDirectory()) {
          installFile(source, targetPath, { renderTokens });
          continue;
        }
        installTree(source, targetPath, { renderTokens });
      } else if (entry.isFile()) {
        installFile(source, targetPath, { renderTokens });
      }
    }
  }

  function installSkills() {
    const targetSkills = path.join(target, "skills");
    if (!fs.existsSync(targetSkills) && !options.dryRun) fs.mkdirSync(targetSkills, { recursive: true });
    for (const entry of fs.readdirSync(skillsRoot, { withFileTypes: true })) {
      const source = path.join(skillsRoot, entry.name);
      const targetPath = path.join(targetSkills, entry.name);
      if (entry.isDirectory()) {
        const exists = fs.existsSync(targetPath);
        if (exists && !options.force) {
          stats.skipped += 1;
          record("skip", targetPath);
          continue;
        }
        let backupPath = null;
        if (exists) {
          backupPath = backup(targetPath);
          stats.overwritten += 1;
          record("overwrite", targetPath, backupPath);
        } else {
          stats.copied += 1;
          record("copy", targetPath);
        }
        if (!options.dryRun) {
          if (exists) removeIfNeeded(targetPath);
          fs.cpSync(source, targetPath, { recursive: true, force: true });
        }
      } else if (entry.isFile()) {
        installFile(source, targetPath);
      }
    }
  }

  if (!options.dryRun) fs.mkdirSync(target, { recursive: true });

  installFile(path.join(payloadRoot, "AGENTS.md"), path.join(target, "AGENTS.md"), { renderTokens: true });
  installTree(path.join(payloadRoot, "memory"), path.join(target, "memory"), { renderTokens: true });
  installTree(path.join(payloadRoot, "bootstrap"), path.join(target, "bootstrap"), { renderTokens: true });
  installTree(path.join(payloadRoot, "scripts"), path.join(target, "scripts"), { renderTokens: true });
  installTree(licensesRoot, path.join(target, "memory", "licenses"));
  installFile(customLicense, path.join(target, "memory", "licenses", "NCBPOWER-AI-SKILLS-MIT.txt"));
  installSkills();

  console.log("NCBPOWER AI SKILLS installer");
  console.log(`Source: ${repoRoot}`);
  console.log(`Target: ${target}`);
  console.log(`Mode: ${options.dryRun ? "dry-run" : options.force ? "force" : "safe merge"}`);
  console.log("");
  for (const item of changed) {
    const suffix = item.backup ? ` (backup: ${item.backup})` : "";
    console.log(`${item.action.toUpperCase()} ${item.path}${suffix}`);
  }
  console.log("");
  console.log(`Summary: copied=${stats.copied}, overwritten=${stats.overwritten}, skipped=${stats.skipped}`);
  if (stats.overwritten > 0 || stats.skipped > 0) {
    console.log("Existing files were preserved unless --force was used.");
  }
  if (options.dryRun) {
    console.log("Dry run: no files were written.");
  } else {
    console.log("Installation complete. Review the installed files and start a new DSH session.");
    if (stats.overwritten > 0) console.log(`Backups: ${backupRoot}`);
  }
}

try {
  main();
} catch (error) {
  console.error(`ERROR: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}
