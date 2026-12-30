#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const scriptsDir = path.dirname(fileURLToPath(import.meta.url));
const coreHome = path.resolve(scriptsDir, "..");
const templatesDir = path.join(coreHome, "bootstrap", "templates");
const agentsTemplate = path.join(templatesDir, "AGENTS.md");
const docsTemplatesDir = path.join(templatesDir, "docs", "agents");
const projectsLog = path.join(coreHome, "memory", "PROJECTS.md");

function fail(message) {
  console.error(`ERROR: ${message}`);
  process.exitCode = 1;
}

function findProjectRoot(start) {
  let current = path.resolve(start);
  for (;;) {
    if (fs.existsSync(path.join(current, ".git"))) return current;
    const parent = path.dirname(current);
    if (parent === current) return path.resolve(start);
    current = parent;
  }
}

function parseArgs(argv) {
  let root = process.cwd();
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--root") {
      if (!argv[i + 1]) throw new Error("--root requires a directory");
      root = argv[++i];
    } else if (!arg.startsWith("--")) {
      root = arg;
    }
  }
  return { root };
}

function detectEnvironment(root) {
  const stack = [];
  const commands = [];
  let projectName = path.basename(root) || "project";

  const packageFile = path.join(root, "package.json");
  if (fs.existsSync(packageFile)) {
    const typeScript = fs.existsSync(path.join(root, "tsconfig.json"));
    stack.push(typeScript ? "Node.js/TypeScript" : "Node.js");
    try {
      const pkg = JSON.parse(fs.readFileSync(packageFile, "utf8").replace(/^\uFEFF/, ""));
      if (typeof pkg.name === "string" && pkg.name.trim()) {
        projectName = pkg.name.trim().split("/").pop() || projectName;
      }
      const scripts = pkg.scripts ?? {};
      const packageManager = fs.existsSync(path.join(root, "pnpm-lock.yaml"))
        ? "pnpm"
        : fs.existsSync(path.join(root, "yarn.lock"))
          ? "yarn"
          : fs.existsSync(path.join(root, "bun.lockb")) || fs.existsSync(path.join(root, "bun.lock"))
            ? "bun"
            : "npm";
      for (const key of ["dev", "start", "build", "test", "lint", "typecheck"]) {
        if (scripts[key]) commands.push(`${packageManager} run ${key}`);
      }
    } catch {
      stack.push("invalid package.json");
    }
  }

  if (fs.existsSync(path.join(root, "Cargo.toml"))) {
    stack.push("Rust");
    commands.push("cargo build", "cargo test");
  }
  if (fs.existsSync(path.join(root, "src-tauri", "Cargo.toml"))) {
    stack.push("Tauri");
    commands.push("cargo test --manifest-path src-tauri/Cargo.toml");
  }
  if (fs.existsSync(path.join(root, "pyproject.toml")) || fs.existsSync(path.join(root, "requirements.txt"))) {
    stack.push("Python");
  }
  if (fs.existsSync(path.join(root, "go.mod"))) {
    stack.push("Go");
    commands.push("go build ./...", "go test ./...");
  }
  if (fs.existsSync(path.join(root, "composer.json"))) stack.push("PHP");
  if (fs.existsSync(path.join(root, "Gemfile"))) stack.push("Ruby");
  if (fs.existsSync(path.join(root, "pubspec.yaml"))) stack.push("Flutter/Dart");
  try {
    if (fs.readdirSync(root).some((name) => name.endsWith(".sln") || name.endsWith(".csproj"))) {
      stack.push(".NET");
      commands.push("dotnet build", "dotnet test");
    }
  } catch {
    // Root visibility was checked by the caller.
  }

  return {
    projectName,
    stack: [...new Set(stack)].join(" / ") || "not detected yet — discover the stack before editing",
    commands: [...new Set(commands)].join(", ") || "no commands discovered yet — check README/package.json",
  };
}

function applyTokens(template, values) {
  return template.replace(/\{\{([A-Z_]+)\}\}/g, (match, key) =>
    Object.prototype.hasOwnProperty.call(values, key) ? values[key] : match,
  );
}

function writeNewFile(file, content) {
  fs.writeFileSync(file, content, { encoding: "utf8", flag: "wx" });
}

function main() {
  const { root: requestedRoot } = parseArgs(process.argv.slice(2));
  const absoluteRequested = path.resolve(requestedRoot);
  if (!fs.existsSync(absoluteRequested) || !fs.statSync(absoluteRequested).isDirectory()) {
    throw new Error(`Project directory not found: ${absoluteRequested}`);
  }

  const projectRoot = findProjectRoot(absoluteRequested);
  const home = os.homedir();
  const parsedRoot = path.parse(projectRoot).root;
  if (
    projectRoot === home ||
    projectRoot === parsedRoot ||
    projectRoot === coreHome ||
    projectRoot.startsWith(`${coreHome}${path.sep}`)
  ) {
    console.log(JSON.stringify({
      status: "skipped",
      reason: "not-a-project-root",
      projectRoot,
    }, null, 2));
    return;
  }

  const instructionNames = ["AGENTS.md", "CLAUDE.md"];
  const existingInstruction = instructionNames.find((name) => fs.existsSync(path.join(projectRoot, name)));
  if (existingInstruction) {
    console.log(JSON.stringify({
      status: "skipped",
      reason: "instruction-file-exists",
      projectRoot,
      instructionFile: path.join(projectRoot, existingInstruction),
    }, null, 2));
    return;
  }

  if (!fs.existsSync(agentsTemplate)) throw new Error(`Missing template: ${agentsTemplate}`);
  if (!fs.existsSync(docsTemplatesDir)) throw new Error(`Missing docs templates: ${docsTemplatesDir}`);

  const environment = detectEnvironment(projectRoot);
  const date = new Date().toISOString().slice(0, 10);
  const trackerName = "Local Markdown";
  const trackerSummary = "Issues and specs are local Markdown files under `.scratch/`.";

  const agentsText = applyTokens(fs.readFileSync(agentsTemplate, "utf8"), {
    PROJECT_NAME: environment.projectName,
    DATE: date,
    ROOT: projectRoot,
    STACK: environment.stack,
    COMMANDS: environment.commands,
    TRACKER_NAME: trackerName,
    TRACKER_SUMMARY: trackerSummary,
    CORE_HOME: coreHome,
  });

  const docsRoot = path.join(projectRoot, "docs", "agents");
  fs.mkdirSync(docsRoot, { recursive: true });
  const docSources = new Map([
    ["issue-tracker.md", "issue-tracker-local.md"],
    ["triage-labels.md", "triage-labels.md"],
    ["domain.md", "domain.md"],
    ["design.md", "design.md"],
    ["programming.md", "programming.md"],
    ["skills.md", "skills.md"],
  ]);
  const created = [];
  const skipped = [];
  for (const [targetName, sourceName] of docSources) {
    const target = path.join(docsRoot, targetName);
    const source = path.join(docsTemplatesDir, sourceName);
    if (fs.existsSync(target)) {
      skipped.push(target);
      continue;
    }
    if (!fs.existsSync(source)) throw new Error(`Missing docs template: ${source}`);
    writeNewFile(target, applyTokens(fs.readFileSync(source, "utf8"), {
      CORE_HOME: coreHome,
      ROOT: projectRoot,
    }));
    created.push(target);
  }

  const agentsPath = path.join(projectRoot, "AGENTS.md");
  writeNewFile(agentsPath, agentsText);
  created.push(agentsPath);

  fs.mkdirSync(path.dirname(projectsLog), { recursive: true });
  if (!fs.existsSync(projectsLog)) {
    fs.writeFileSync(
      projectsLog,
      "# Project Log\n\nThis file records projects that received automatic NCBPOWER instruction bootstrap. It is a setup memory, not a list of every project.\n\n| Date | Path | Tracker | Status |\n|---|---|---|---|\n",
      "utf8",
    );
  }
  const existingLog = fs.readFileSync(projectsLog, "utf8");
  if (!existingLog.split(/\r?\n/).some((line) => line.includes(`| ${projectRoot} |`))) {
    fs.appendFileSync(projectsLog, `| ${date} | ${projectRoot} | ${trackerName} | Auto-created |\n`, "utf8");
  }

  console.log(JSON.stringify({
    status: "created",
    projectRoot,
    instructionFile: agentsPath,
    tracker: trackerName,
    detectedStack: environment.stack,
    detectedCommands: environment.commands,
    created,
    skippedExisting: skipped,
    memoryLog: projectsLog,
  }, null, 2));
}

try {
  main();
} catch (error) {
  fail(error instanceof Error ? error.message : String(error));
}
