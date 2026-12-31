import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const name = "skill-scout-router";
export const inject = ["tools"];

const pluginDirectory = path.dirname(fileURLToPath(import.meta.url));
const stateByCore = new Map();
const modulesByCore = new Map();

function safeResolve(value) {
  try {
    return value ? path.resolve(value) : null;
  } catch {
    return null;
  }
}

function hasCoreLayout(directory) {
  return fs.existsSync(path.join(directory, "skills-registry.json"))
    && fs.existsSync(path.join(directory, "lib", "registry", "router.mjs"));
}

function coreCandidates(config) {
  const candidates = [];
  const add = (value) => {
    const resolved = safeResolve(value);
    if (resolved) candidates.push(resolved);
  };
  add(config.coreHome);
  add(process.env.NCBPOWER_CORE_HOME);
  add(process.env.DSH_HOME);
  const parent = path.resolve(pluginDirectory, "../../..");
  add(parent);
  add(path.join(parent, "core"));
  return [...new Set(candidates)];
}

function resolveCoreHome(config) {
  for (const candidate of coreCandidates(config)) {
    if (hasCoreLayout(candidate)) return candidate;
    const nested = path.join(candidate, "core");
    if (hasCoreLayout(nested)) return nested;
  }
  throw new Error("NCBPOWER skill registry not found. Set config.coreHome or NCBPOWER_CORE_HOME to the installed core home.");
}

async function loadCoreModules(coreHome) {
  if (modulesByCore.has(coreHome)) return modulesByCore.get(coreHome);
  const [registryModule, routerModule, adaptersModule] = await Promise.all([
    import(pathToFileURL(path.join(coreHome, "lib", "registry", "registry.mjs")).href),
    import(pathToFileURL(path.join(coreHome, "lib", "registry", "router.mjs")).href),
    import(pathToFileURL(path.join(coreHome, "lib", "registry", "adapters.mjs")).href),
  ]);
  const modules = {
    loadRegistry: registryModule.loadRegistry,
    createRouter: routerModule.createRouter,
    formatRouteText: adaptersModule.formatRouteText,
  };
  modulesByCore.set(coreHome, modules);
  return modules;
}

function loadRouterState(modules, coreHome) {
  const loaded = modules.loadRegistry({ coreHome });
  let state = stateByCore.get(coreHome);
  if (!state || state.hash !== loaded.hash) {
    state = {
      hash: loaded.hash,
      router: modules.createRouter({ registry: loaded.registry }),
    };
    stateByCore.set(coreHome, state);
  }
  return state;
}

function normaliseHints(args) {
  const hints = {};
  if (Array.isArray(args.taskTypes)) hints.taskTypes = args.taskTypes.map(String);
  if (Array.isArray(args.stack)) hints.stack = args.stack.map(String);
  if (typeof args.complexity === "string" && args.complexity) hints.complexity = args.complexity;
  return hints;
}

export async function apply(ctx, config = {}) {
  const coreHome = resolveCoreHome(config);
  const modules = await loadCoreModules(coreHome);
  ctx.effect(() => ctx.tools.register({
    name: "skill_route",
    description: "Deterministically route a task brief to installed skills using registry metadata only. Returns one primary and up to two supporting skills with confidence, uncertainty, and delegation guidance. Never loads skill bodies. Use before the skill gate when available.",
    parameters: {
      type: "object",
      properties: {
        task: {
          type: "string",
          description: "The concrete task brief to route.",
        },
        taskTypes: {
          type: "array",
          items: { type: "string" },
          description: "Optional task-type hints such as review, implement, test, design, or migrate.",
        },
        stack: {
          type: "array",
          items: { type: "string" },
          description: "Optional stack hints such as rust, react, expo, swift, or dsh.",
        },
        complexity: {
          type: "string",
          enum: ["trivial", "simple", "moderate", "complex"],
          description: "Optional complexity override.",
        },
      },
      required: ["task"],
      additionalProperties: false,
    },
    output: {
      schema: {
        type: "object",
        additionalProperties: true,
        properties: {
          verdict: { type: "string" },
          metadataOnly: { type: "boolean" },
          skillBodiesLoaded: { type: "integer" },
        },
      },
      render: (_args, value) => [{
        type: "text",
        text: modules.formatRouteText(value, "dsh", { includeDescriptions: false }),
      }],
    },
    async execute(args) {
      if (!args || typeof args.task !== "string" || args.task.trim() === "") {
        throw new Error("skill_route requires a non-empty task brief");
      }
      const state = loadRouterState(modules, coreHome);
      return state.router.route(args.task, { hints: normaliseHints(args) });
    },
  }));
}

export { resolveCoreHome };
