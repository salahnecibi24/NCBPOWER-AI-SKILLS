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

function readTextIfExists(root, relative) {
  try {
    return fs.readFileSync(path.join(root, relative), "utf8").replace(/^\uFEFF/, "");
  } catch {
    return null;
  }
}

function readJsonIfExists(root, relative) {
  const text = readTextIfExists(root, relative);
  if (text === null) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function dependencyNames(pkg) {
  const names = new Set();
  for (const field of ["dependencies", "devDependencies", "peerDependencies", "optionalDependencies"]) {
    const entries = pkg?.[field];
    if (entries && typeof entries === "object") {
      for (const name of Object.keys(entries)) names.add(name);
    }
  }
  return names;
}

function detectNodeCommands(pkg, root) {
  const commands = [];
  const scripts = pkg?.scripts ?? {};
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
  return commands;
}

function detectNodeFrameworks(pkg) {
  const names = dependencyNames(pkg);
  const frameworks = [];
  const add = (label) => {
    if (!frameworks.includes(label)) frameworks.push(label);
  };
  if (names.has("next")) add("Next.js");
  if (names.has("@remix-run/react") || names.has("@remix-run/node") || names.has("@remix-run/serve")) add("Remix");
  if (names.has("astro")) add("Astro");
  if (names.has("nuxt")) add("Nuxt");
  if (names.has("vue")) add("Vue");
  if (names.has("@angular/core")) add("Angular");
  if (names.has("@sveltejs/kit")) add("SvelteKit");
  if (names.has("svelte")) add("Svelte");
  if (names.has("react-native")) add("React Native");
  if (names.has("expo")) add("Expo");
  if (names.has("react") && !names.has("react-native") && !names.has("expo")) add("React");
  if (names.has("solid-js")) add("SolidJS");
  if (names.has("express")) add("Express");
  if (names.has("fastify")) add("Fastify");
  if (names.has("@nestjs/core")) add("NestJS");
  if (names.has("electron")) add("Electron");
  if (names.has("@tauri-apps/api")) add("Tauri");
  if (names.has("vite")) add("Vite");
  return frameworks;
}

function detectMonorepo(root, pkg) {
  const found = [];
  const add = (label) => {
    if (!found.includes(label)) found.push(label);
  };
  if (pkg?.workspaces) add("npm/yarn workspaces");
  if (fs.existsSync(path.join(root, "pnpm-workspace.yaml"))) add("pnpm workspace");
  if (fs.existsSync(path.join(root, "lerna.json"))) add("Lerna");
  if (fs.existsSync(path.join(root, "nx.json"))) add("Nx");
  if (fs.existsSync(path.join(root, "turbo.json"))) add("Turborepo");
  if (fs.existsSync(path.join(root, "rush.json"))) add("Rush");
  const cargo = readTextIfExists(root, "Cargo.toml");
  if (cargo && /^\s*\[workspace\]/m.test(cargo)) add("Cargo workspace");
  if (fs.existsSync(path.join(root, "go.work"))) add("Go workspace");
  return found;
}

function detectComposerFrameworks(root) {
  const composer = readJsonIfExists(root, "composer.json");
  if (!composer) return [];
  const names = [
    ...Object.keys(composer.require ?? {}),
    ...Object.keys(composer["require-dev"] ?? {}),
  ];
  const frameworks = [];
  const add = (label) => {
    if (!frameworks.includes(label)) frameworks.push(label);
  };
  if (names.some((name) => name === "laravel/framework" || name.startsWith("laravel/"))) add("Laravel");
  if (names.some((name) => name.startsWith("symfony/"))) add("Symfony");
  if (names.some((name) => name === "drupal/core" || name.startsWith("drupal/core-"))) add("Drupal");
  if (names.some((name) => name.startsWith("wordpress/") || name === "roots/wordpress")) add("WordPress");
  if (names.some((name) => name.startsWith("cakephp/"))) add("CakePHP");
  if (names.some((name) => name.startsWith("codeigniter4/"))) add("CodeIgniter");
  if (names.some((name) => name.startsWith("magento/"))) add("Magento");
  return frameworks;
}

function requirementName(spec) {
  const clean = String(spec).trim().replace(/^["']|["']$/g, "");
  const match = /^([A-Za-z0-9_.-]+)/.exec(clean);
  return match ? match[1].toLowerCase() : null;
}

function pythonRequirementNames(specs) {
  const names = [];
  for (const spec of specs) {
    const name = requirementName(spec);
    if (name) names.push(name);
  }
  return names;
}

function readPythonDependencyNames(root) {
  const names = [];
  for (const file of ["requirements.txt", "requirements-dev.txt", "requirements-test.txt"]) {
    const text = readTextIfExists(root, file);
    if (!text) continue;
    const specs = [];
    for (const raw of text.split(/\r?\n/)) {
      const line = raw.replace(/#.*$/, "").trim();
      if (!line || line.startsWith("-") || /^(?:git\+|https?:\/\/|@)/i.test(line)) continue;
      specs.push(line);
    }
    names.push(...pythonRequirementNames(specs));
  }

  const pipfile = readTextIfExists(root, "Pipfile");
  if (pipfile) {
    let section = "";
    for (const raw of pipfile.split(/\r?\n/)) {
      const line = raw.trim();
      if (!line || line.startsWith("#")) continue;
      if (line.startsWith("[") && line.endsWith("]")) {
        section = line.slice(1, -1).trim();
        continue;
      }
      if (section !== "packages" && section !== "dev-packages") continue;
      const match = /^["']?([A-Za-z0-9_.-]+)["']?\s*=/.exec(line);
      if (match) names.push(match[1].toLowerCase());
    }
  }

  const pyproject = readTextIfExists(root, "pyproject.toml");
  if (pyproject) {
    let section = "";
    let collectingArray = false;
    for (const raw of pyproject.split(/\r?\n/)) {
      const line = raw.trim();
      if (!line || line.startsWith("#")) continue;
      if (line.startsWith("[") && !collectingArray) {
        const end = line.indexOf("]");
        if (end > 0) section = line.slice(1, end).trim();
        continue;
      }
      if (section === "tool.poetry.dependencies"
        || section === "tool.poetry.dev-dependencies"
        || /^tool\.poetry\.group\.[^.]+\.dependencies$/.test(section)) {
        const match = /^([A-Za-z0-9_.-]+)\s*=/.exec(line);
        if (match && match[1].toLowerCase() !== "python") names.push(match[1].toLowerCase());
        continue;
      }
      if (section === "project") {
        if (/^dependencies\s*=\s*\[/.test(line)) collectingArray = true;
        if (collectingArray || /^dependencies\s*=/.test(line)) {
          for (const match of line.matchAll(/["']([^"']+)["']/g)) {
            const name = requirementName(match[1]);
            if (name) names.push(name);
          }
          if (collectingArray && line.includes("]")) collectingArray = false;
        }
        continue;
      }
      if (section === "project.optional-dependencies") {
        for (const match of line.matchAll(/["']([^"']+)["']/g)) {
          const name = requirementName(match[1]);
          if (name) names.push(name);
        }
      }
    }
  }
  return [...new Set(names)];
}

function detectPythonFrameworks(root) {
  const names = readPythonDependencyNames(root);
  const frameworks = [];
  const add = (label) => {
    if (!frameworks.includes(label)) frameworks.push(label);
  };
  if (names.some((name) => name === "django" || name === "djangorestframework")) add("Django");
  if (names.some((name) => name === "flask" || name.startsWith("flask-"))) add("Flask");
  if (names.some((name) => name === "fastapi")) add("FastAPI");
  if (names.some((name) => name === "starlette")) add("Starlette");
  if (names.some((name) => name === "streamlit")) add("Streamlit");
  if (names.some((name) => name === "airflow" || name === "apache-airflow")) add("Airflow");
  if (names.some((name) => name === "sanic")) add("Sanic");
  if (names.some((name) => name === "tornado")) add("Tornado");
  if (names.some((name) => name === "pyramid")) add("Pyramid");
  if (names.some((name) => name === "quart")) add("Quart");
  return frameworks;
}

function detectFlutterFrameworks(root) {
  const pubspec = readTextIfExists(root, "pubspec.yaml");
  if (!pubspec) return [];
  const packages = new Set();
  let section = "";
  for (const raw of pubspec.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    if (!raw.startsWith(" ") && line.endsWith(":")) {
      section = line.slice(0, -1).trim();
      continue;
    }
    if (section !== "dependencies" && section !== "dev_dependencies") continue;
    const match = /^([A-Za-z0-9_]+):/.exec(line);
    if (match) packages.add(match[1]);
  }
  const frameworks = [];
  const add = (label) => {
    if (!frameworks.includes(label)) frameworks.push(label);
  };
  if (packages.has("flutter_riverpod") || packages.has("riverpod")) add("Riverpod");
  if (packages.has("flutter_bloc") || packages.has("bloc")) add("Bloc");
  if (packages.has("provider")) add("Provider");
  if (packages.has("get")) add("GetX");
  if (packages.has("go_router")) add("go_router");
  if (packages.has("firebase_core") || packages.has("cloud_firestore")) add("Firebase");
  if (packages.has("supabase_flutter")) add("Supabase");
  if (packages.has("dio")) add("Dio");
  return frameworks;
}

function detectEnvironment(root) {
  const stack = [];
  const commands = [];
  const frameworks = [];
  const monorepo = [];
  let packageManifest = null;
  let projectName = path.basename(root) || "project";

  const packageFile = path.join(root, "package.json");
  if (fs.existsSync(packageFile)) {
    const typeScript = fs.existsSync(path.join(root, "tsconfig.json"));
    stack.push(typeScript ? "Node.js/TypeScript" : "Node.js");
    try {
      const pkg = JSON.parse(fs.readFileSync(packageFile, "utf8").replace(/^\uFEFF/, ""));
      packageManifest = pkg;
      if (typeof pkg.name === "string" && pkg.name.trim()) {
        projectName = pkg.name.trim().split("/").pop() || projectName;
      }
      commands.push(...detectNodeCommands(pkg, root));
      frameworks.push(...detectNodeFrameworks(pkg));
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
  if ([
    "pyproject.toml",
    "requirements.txt",
    "requirements-dev.txt",
    "Pipfile",
    "setup.py",
  ].some((name) => fs.existsSync(path.join(root, name)))) {
    stack.push("Python");
    frameworks.push(...detectPythonFrameworks(root));
  }
  if (fs.existsSync(path.join(root, "go.mod"))) {
    stack.push("Go");
    commands.push("go build ./...", "go test ./...");
  }
  if (fs.existsSync(path.join(root, "composer.json"))) {
    stack.push("PHP");
    frameworks.push(...detectComposerFrameworks(root));
  }
  if (fs.existsSync(path.join(root, "Gemfile"))) stack.push("Ruby");
  if (fs.existsSync(path.join(root, "pubspec.yaml"))) {
    stack.push("Flutter/Dart");
    frameworks.push(...detectFlutterFrameworks(root));
  }
  try {
    if (fs.readdirSync(root).some((name) => name.endsWith(".sln") || name.endsWith(".csproj"))) {
      stack.push(".NET");
      commands.push("dotnet build", "dotnet test");
    }
  } catch {
    // Root visibility was checked by the caller.
  }

  monorepo.push(...detectMonorepo(root, packageManifest));
  const uniqueFrameworks = [...new Set(frameworks)];
  const uniqueMonorepo = [...new Set(monorepo)];

  return {
    projectName,
    stack: [...new Set([...stack, ...uniqueFrameworks, ...uniqueMonorepo])].join(" / ")
      || "not detected yet — discover the stack before editing",
    frameworks: uniqueFrameworks,
    monorepo: uniqueMonorepo,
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
    detectedFrameworks: environment.frameworks,
    detectedMonorepo: environment.monorepo,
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
