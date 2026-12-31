import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { canonicalJson, sha256 } from "./util.mjs";

const moduleDirectory = path.dirname(fileURLToPath(import.meta.url));
const defaultCoreHome = path.resolve(moduleDirectory, "../..");

export const DEFAULT_POLICY = {
  schemaVersion: 1,
  mode: "balanced",
  project: {
    readRoots: [],
    writeRoots: [],
  },
  permissions: {
    tools: {
      default: "ask",
      allow: [
        "read", "glob", "grep", "write", "edit", "pwsh", "skill",
        "web_search", "web_fetch", "subagent", "subagent_fork", "workflow",
        "skill_scout", "skill_route", "list_agents", "send_message", "wait_agent",
        "job_list", "job_output", "job_kill", "present",
        "load_workspace_dependencies", "working_directory", "todo_write",
        "get_goal", "update_goal", "create_goal", "ask_user_question",
        "schedule_list", "schedule_view", "list_subagent_models",
        "exit_plan_mode", "team_task_create", "team_task_list", "team_task_get",
        "team_task_update",
      ],
      ask: ["plugin_manager", "schedule_create", "schedule_edit"],
      deny: [],
    },
    skills: {
      default: "ask",
      allow: [],
      ask: [],
      deny: [],
    },
    network: {
      allowHosts: [],
    },
    shell: {
      allow: [],
    },
  },
  approval: {
    defaultTtlSeconds: 3600,
  },
  audit: {
    enabled: true,
    maxStringLength: 2000,
  },
  custom: {
    default: "ask",
    rules: [],
  },
};

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function merge(base, override) {
  if (!isPlainObject(base) || !isPlainObject(override)) return override;
  const output = { ...base };
  for (const [key, value] of Object.entries(override)) {
    output[key] = key in base ? merge(base[key], value) : value;
  }
  return output;
}

function stringArray(value) {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

export function validatePolicy(policy) {
  const errors = [];
  if (!isPlainObject(policy)) return ["policy must be a JSON object"];
  if (policy.schemaVersion !== 1) errors.push("schemaVersion must be 1");
  if (!["strict", "balanced", "autonomous", "custom"].includes(policy.mode)) {
    errors.push('mode must be "strict", "balanced", "autonomous", or "custom"');
  }
  for (const [section, value] of [["project", policy.project], ["permissions", policy.permissions], ["approval", policy.approval], ["audit", policy.audit], ["custom", policy.custom]]) {
    if (!isPlainObject(value)) errors.push(`${section} must be an object`);
  }
  if (isPlainObject(policy.project)) {
    if (!stringArray(policy.project.readRoots ?? [])) errors.push("project.readRoots must be an array of strings");
    if (!stringArray(policy.project.writeRoots ?? [])) errors.push("project.writeRoots must be an array of strings");
  }
  if (isPlainObject(policy.permissions)) {
    const tools = policy.permissions.tools;
    if (!isPlainObject(tools)) {
      errors.push("permissions.tools must be an object");
    } else {
      if (!["allow", "ask", "deny"].includes(tools.default)) errors.push("permissions.tools.default must be allow, ask, or deny");
      for (const name of ["allow", "ask", "deny"]) {
        if (!stringArray(tools[name] ?? [])) errors.push(`permissions.tools.${name} must be an array of strings`);
      }
    }
    const skills = policy.permissions.skills;
    if (!isPlainObject(skills)) {
      errors.push("permissions.skills must be an object");
    } else {
      if (!["allow", "ask", "deny"].includes(skills.default)) errors.push("permissions.skills.default must be allow, ask, or deny");
      for (const name of ["allow", "ask", "deny"]) {
        if (!stringArray(skills[name] ?? [])) errors.push(`permissions.skills.${name} must be an array of strings`);
      }
    }
    if (!isPlainObject(policy.permissions.network) || !stringArray(policy.permissions.network.allowHosts ?? [])) {
      errors.push("permissions.network.allowHosts must be an array of strings");
    }
    if (!isPlainObject(policy.permissions.shell) || !stringArray(policy.permissions.shell.allow ?? [])) {
      errors.push("permissions.shell.allow must be an array of strings");
    } else {
      for (const pattern of policy.permissions.shell.allow ?? []) {
        try {
          new RegExp(pattern, "i");
        } catch {
          errors.push(`invalid shell allow regular expression: ${pattern}`);
        }
      }
    }
  }
  if (isPlainObject(policy.approval)) {
    if (!Number.isInteger(policy.approval.defaultTtlSeconds) || policy.approval.defaultTtlSeconds <= 0) {
      errors.push("approval.defaultTtlSeconds must be a positive integer");
    }
  }
  if (isPlainObject(policy.audit)) {
    if (typeof policy.audit.enabled !== "boolean") errors.push("audit.enabled must be a boolean");
    if (!Number.isInteger(policy.audit.maxStringLength) || policy.audit.maxStringLength <= 0) {
      errors.push("audit.maxStringLength must be a positive integer");
    }
  }
  if (isPlainObject(policy.custom)) {
    if (!["allow", "ask", "deny"].includes(policy.custom.default)) errors.push("custom.default must be allow, ask, or deny");
    if (!Array.isArray(policy.custom.rules)) {
      errors.push("custom.rules must be an array");
    } else {
      for (const [index, rule] of policy.custom.rules.entries()) {
        if (!isPlainObject(rule)) {
          errors.push(`custom.rules[${index}] must be an object`);
          continue;
        }
        if (!["allow", "ask", "deny"].includes(rule.decision)) errors.push(`custom.rules[${index}].decision must be allow, ask, or deny`);
        if (!isPlainObject(rule.match)) {
          errors.push(`custom.rules[${index}].match must be an object`);
          continue;
        }
        for (const field of ["kinds", "tools", "risks", "skills", "commands"]) {
          if (rule.match[field] !== undefined && !stringArray(rule.match[field])) {
            errors.push(`custom.rules[${index}].match.${field} must be an array of strings`);
          }
        }
        for (const pattern of rule.match.commands ?? []) {
          try {
            new RegExp(pattern, "i");
          } catch {
            errors.push(`custom.rules[${index}] has an invalid command regular expression: ${pattern}`);
          }
        }
      }
    }
  }
  return errors;
}

export function resolvePolicyPath({ coreHome = defaultCoreHome, policyPath } = {}) {
  return policyPath ? path.resolve(policyPath) : path.join(path.resolve(coreHome), "config", "governance.policy.json");
}

export function loadPolicy({ coreHome = defaultCoreHome, policyPath, fsImpl = fs } = {}) {
  const resolvedPath = resolvePolicyPath({ coreHome, policyPath });
  let source = "defaults";
  let override = {};
  if (fsImpl.existsSync(resolvedPath)) {
    const text = fsImpl.readFileSync(resolvedPath, "utf8").replace(/^\uFEFF/, "");
    const parsed = JSON.parse(text);
    if (!isPlainObject(parsed)) throw new Error(`Governance policy must be a JSON object: ${resolvedPath}`);
    override = parsed;
    source = "file";
  }
  const policy = merge(DEFAULT_POLICY, override);
  const errors = validatePolicy(policy);
  if (errors.length > 0) {
    throw new Error(`Invalid governance policy at ${resolvedPath}: ${errors.join("; ")}`);
  }
  return { policy, source, path: resolvedPath, hash: policyHash(policy) };
}

export function policyHash(policy) {
  return sha256(canonicalJson(policy));
}

function listDecision(list, value) {
  if (Array.isArray(list) && list.includes("*")) return true;
  return Array.isArray(list) && list.includes(value);
}

export function toolPermission(policy, toolName) {
  const tools = policy.permissions.tools;
  if (listDecision(tools.deny, toolName)) return "deny";
  if (listDecision(tools.ask, toolName)) return "ask";
  if (listDecision(tools.allow, toolName)) return "allow";
  return tools.default;
}

export function skillPermission(policy, skillName) {
  const skills = policy.permissions.skills;
  if (listDecision(skills.deny, skillName)) return "deny";
  if (listDecision(skills.ask, skillName)) return "ask";
  if (listDecision(skills.allow, skillName)) return "allow";
  return skills.default;
}

export function isShellAutoAllowed(policy, command) {
  const patterns = policy.permissions.shell.allow ?? [];
  return patterns.some((pattern) => {
    try {
      return new RegExp(pattern, "i").test(String(command));
    } catch {
      return false;
    }
  });
}

export function isNetworkHostAllowed(policy, host) {
  if (!host) return false;
  const allowed = policy.permissions.network.allowHosts ?? [];
  const normalized = String(host).toLowerCase();
  return allowed.some((entry) => {
    const pattern = String(entry).toLowerCase();
    if (pattern === "*") return true;
    if (pattern.startsWith("*.")) return normalized === pattern.slice(2) || normalized.endsWith(pattern.slice(1));
    return normalized === pattern;
  });
}
