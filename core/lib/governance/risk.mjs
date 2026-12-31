import path from "node:path";
import { expandHome, isWithin, resolvePathForPolicy } from "./util.mjs";

const READ_ONLY_HEADS = new Set([
  "get-childitem", "gci", "dir", "ls", "get-content", "gc", "cat", "type",
  "get-location", "pwd", "get-item", "gi", "test-path", "resolve-path",
  "select-string", "sls", "get-process", "gps", "get-service", "gsv",
  "get-help", "get-command", "gcm", "get-date", "get-filehash",
  "get-alias", "get-member", "where-object", "select-object", "sort-object",
  "format-table", "format-list", "measure-object", "out-string", "write-output",
  "echo", "compare-object", "group-object", "convertfrom-json", "convertto-json",
  "node", "npm", "git", "cargo", "rustc", "go", "python", "python3", "py",
  "dotnet", "java", "where", "which", "whereis", "head", "tail", "less",
  "more", "grep", "rg", "stat", "file", "wc", "du", "df", "cut",
]);

const READ_ONLY_NPM_SUBCOMMANDS = new Set(["ls", "list"]);
const READ_ONLY_GIT_SUBCOMMANDS = new Set([
  "status", "diff", "log", "show", "rev-parse", "describe", "ls-files", "blame",
  "grep", "branch", "tag", "remote", "stash",
]);
const READ_ONLY_TOOL_FLAGS = new Set([
  "--version", "-version", "-v", "-V", "version",
]);

const SENSITIVE_PATH_RULES = [
  /(^|\/)\.env($|\.)/i,
  /(^|\/)(?:\.ssh|\.aws|\.gnupg|\.kube|\.docker)(\/|$)/i,
  /(^|\/)(?:id_rsa|id_ed25519|id_ecdsa|id_dsa|\.npmrc|\.pypirc|\.netrc|\.git-credentials)(\/|$)/i,
  /(^|\/)(?:credentials|secrets)\.(?:json|ya?ml)(\/|$)/i,
  /(^|\/)[^/]+\.(?:pem|key|p12|pfx|kdbx)$/i,
];

function riskRank(level) {
  switch (level) {
    case "low": return 0;
    case "medium": return 1;
    case "high": return 2;
    case "critical": return 3;
    default: return 1;
  }
}

export function normalizeRisk(level) {
  if (["low", "medium", "high", "critical"].includes(level)) return level;
  return "medium";
}

export function maxRisk(...levels) {
  let best = "low";
  for (const level of levels) {
    const candidate = normalizeRisk(level);
    if (riskRank(candidate) > riskRank(best)) best = candidate;
  }
  return best;
}

export function isSensitivePath(target) {
  const normalized = String(target).replaceAll("\\", "/");
  return SENSITIVE_PATH_RULES.some((pattern) => pattern.test(normalized));
}

function uniqueRoots(values) {
  const roots = [];
  for (const value of values ?? []) {
    if (typeof value !== "string" || !value.trim()) continue;
    const resolved = path.resolve(expandHome(value));
    if (!roots.some((existing) => isWithin(existing, resolved) && isWithin(resolved, existing))) {
      roots.push(resolved);
    }
  }
  return roots;
}

function preparedContext(context) {
  const projectRoot = path.resolve(expandHome(context.projectRoot || process.cwd()));
  const cwd = path.resolve(expandHome(context.cwd || projectRoot));
  return {
    ...context,
    projectRoot,
    cwd,
    readRoots: uniqueRoots([projectRoot, ...(context.readRoots ?? [])]),
    writeRoots: uniqueRoots([projectRoot, ...(context.writeRoots ?? [])]),
  };
}

export function classifyPath(target, context) {
  const prepared = preparedContext(context);
  const resolved = resolvePathForPolicy(expandHome(target), prepared.cwd);
  const real = resolved.path;
  const inProject = isWithin(prepared.projectRoot, real);
  const readAllowed = inProject || prepared.readRoots.some((root) => isWithin(root, real));
  const writeAllowed = inProject || prepared.writeRoots.some((root) => isWithin(root, real));
  return {
    target: String(target),
    path: real,
    exists: resolved.exists,
    brokenSymlink: resolved.brokenSymlink,
    error: resolved.error,
    scope: inProject ? "project" : writeAllowed ? "write-root" : readAllowed ? "read-root" : "outside",
    inProject,
    readAllowed,
    writeAllowed,
    sensitive: isSensitivePath(real),
  };
}

function testRules(rules, text) {
  return rules.filter((rule) => rule.test(text)).map((rule) => ({
    id: rule.id,
    description: rule.description,
  }));
}

const DESTRUCTIVE_RULES = [
  { id: "delete-command", description: "deletes files or directories", test: (text) => /\b(?:rm|unlink|shred|del|erase|rmdir|rd|remove-item|ri)\s+/i.test(text) },
  { id: "clear-content", description: "clears file content", test: (text) => /\bclear-content\b/i.test(text) },
  { id: "truncate", description: "truncates a file", test: (text) => /\btruncate\s+/i.test(text) },
  { id: "find-delete", description: "finds and deletes files", test: (text) => /\bfind\b[^\n;|&]*(?:-delete|-exec\b)/i.test(text) },
  { id: "git-reset-hard", description: "discards tracked and untracked changes", test: (text) => /\bgit\s+reset\s+--hard\b/i.test(text) },
  { id: "git-clean", description: "removes untracked files", test: (text) => /\bgit\s+clean\b[^\n;|&]*(?:-f|--force|-d|-x)/i.test(text) },
  { id: "git-push-force", description: "rewrites a remote branch", test: (text) => /\bgit\s+push\b[^\n;|&]*(?:--force|-f)(?:\s|$)/i.test(text) },
  { id: "git-stash-clear", description: "drops all stashes", test: (text) => /\bgit\s+stash\s+clear\b/i.test(text) },
  { id: "drop-sql", description: "drops or truncates database objects", test: (text) => /\b(?:drop|truncate)\s+(?:database|schema|table)\b/i.test(text) },
  { id: "delete-sql", description: "deletes rows from a table", test: (text) => /\bdelete\s+from\b/i.test(text) },
  { id: "disk-format", description: "formats or clears a disk", test: (text) => /\b(?:format(?:\.exe)?\s+[a-z]:|format-volume|clear-disk|remove-partition|diskpart)\b/i.test(text) },
  { id: "system-power", description: "shuts down or restarts the machine", test: (text) => /\b(?:shutdown|stop-computer|restart-computer)\b/i.test(text) },
  { id: "container-prune", description: "removes containers, volumes, or images", test: (text) => /\bdocker\s+(?:system|volume|image|container)\s+prune\b/i.test(text) },
  { id: "compose-down-volumes", description: "removes compose volumes", test: (text) => /\bdocker\s+compose\s+down\b[^\n;|&]*-v\b/i.test(text) },
  { id: "infra-destroy", description: "destroys infrastructure", test: (text) => /\b(?:terraform\s+destroy|pulumi\s+destroy|vagrant\s+destroy|kubectl\s+delete|helm\s+uninstall)\b/i.test(text) },
  { id: "registry-delete", description: "deletes registry entries", test: (text) => /\breg(?:\.exe)?\s+delete\b/i.test(text) },
  { id: "recursive-cloud-delete", description: "recursively deletes cloud data", test: (text) => /\b(?:aws\s+s3\s+rm\b[^\n;|&]*--recursive|gsutil\s+rm\b[^\n;|&]*-r\b)/i.test(text) },
];

const HIGH_RISK_RULES = [
  { id: "privilege", description: "requests elevated privileges", test: (text) => /\b(?:sudo|runas|start-process\b[^\n;|&]*-verb\s+runas)\b/i.test(text) },
  { id: "force-transfer", description: "overwrites remote or external content", test: (text) => /\b(?:rsync\b[^\n;|&]*--delete|scp\b|ssh\b)/i.test(text) },
  { id: "move-or-rename", description: "moves or renames files", test: (text) => /\b(?:mv|move|move-item|rename-item)\s+/i.test(text) },
  { id: "git-history", description: "rewrites Git history or discards local changes", test: (text) => /\bgit\s+(?:checkout|restore)\b[^\n;|&]*(?:--\s|\.\s*$)/i.test(text) || /\bgit\s+(?:filter-branch|filter-repo)\b/i.test(text) },
  { id: "permissions-change", description: "changes permissions recursively", test: (text) => /\b(?:chmod|chown)\s+-r\b/i.test(text) },
  { id: "remote-code-execution", description: "executes remote content", test: (text) => /(?:curl|wget)\b[^\n;|]*\|\s*(?:sh|bash|zsh|pwsh|powershell|cmd)\b/i.test(text) || /\b(?:invoke-expression|iex)\b/i.test(text) || /(?:-encodedcommand|-enc\b)/i.test(text) },
  { id: "publish", description: "publishes a package", test: (text) => /\b(?:npm|pnpm|yarn)\s+(?:publish|unpublish)\b/i.test(text) || /\b(?:cargo\s+publish|twine\s+upload|gem\s+push)\b/i.test(text) },
  { id: "git-branch-delete", description: "deletes a Git branch or tag", test: (text) => /\bgit\s+(?:branch\s+-D|tag\s+-d)\b/i.test(text) },
  { id: "sensitive-environment", description: "lists process environment variables", test: (text) => /\b(?:printenv|get-childitem\s+env:|gci\s+env:)\b/i.test(text) },
];

const READ_ONLY_BLOCKERS = [
  /[>]{1,2}/,
  /<<?/,
  /\$\(/,
  /`/,
  /(?:^|\s)&\s*(?:[A-Za-z]:|\/|\.)/,
  /\b(?:tee|sed\s+-i|perl\s+-i|find\b[^\n;|&]*(?:-delete|-exec))\b/i,
  /\b(?:for-each-object|foreach-object|%)\s*\{/i,
  /\b(?:set-content|out-file|add-content|new-item|remove-item|move-item|copy-item|rename-item|clear-content|mkdir|md|rmdir|touch|chmod|chown|cp|mv|ln|truncate|dd)\b/i,
];

function commandSegments(command) {
  return String(command)
    .split(/\s*(?:\|\||&&|[;\n|])\s*/)
    .map((segment) => segment.trim())
    .filter(Boolean);
}

function firstToken(segment) {
  const token = segment.trim().split(/\s+/)[0] ?? "";
  return path.basename(token.replace(/^["']|["']$/g, "")).replace(/\.exe$/i, "").toLowerCase();
}

function isReadOnlySegment(segment) {
  const head = firstToken(segment);
  if (!READ_ONLY_HEADS.has(head)) return false;
  if (head === "git") {
    const parts = segment.trim().split(/\s+/);
    const subcommand = (parts[1] ?? "").toLowerCase();
    if (!READ_ONLY_GIT_SUBCOMMANDS.has(subcommand)) return false;
    if (parts.some((part) => part === "--output" || part.startsWith("--output="))) return false;
    if (subcommand === "branch" || subcommand === "tag") {
      return parts.some((part) => part === "--list" || part === "-l" || part === "-a");
    }
    if (subcommand === "stash") {
      return ["list", "show"].includes((parts[2] ?? "").toLowerCase());
    }
    if (subcommand === "remote") {
      return parts.length <= 2 || parts.some((part) => part === "-v" || part === "--verbose");
    }
    return true;
  }
  if (head === "npm") {
    const parts = segment.trim().split(/\s+/);
    const subcommand = (parts[1] ?? "").toLowerCase();
    if (subcommand === "--version" || subcommand === "-v") return true;
    return READ_ONLY_NPM_SUBCOMMANDS.has(subcommand);
  }
  if (["node", "python", "python3", "py", "cargo", "rustc", "go", "dotnet", "java"].includes(head)) {
    const parts = segment.trim().split(/\s+/);
    const second = (parts[1] ?? "").toLowerCase();
    if (head === "node") return second === "--version" || second === "-v";
    if (["python", "python3", "py"].includes(head)) return second === "--version" || second === "-v" || second === "-V";
    if (head === "go") return second === "version";
    return READ_ONLY_TOOL_FLAGS.has(second);
  }
  return true;
}

export function isReadOnlyShellCommand(command) {
  const text = String(command);
  if (!text.trim()) return false;
  if (READ_ONLY_BLOCKERS.some((pattern) => pattern.test(text))) return false;
  const segments = commandSegments(text);
  if (segments.length === 0) return false;
  return segments.every((segment) => isReadOnlySegment(segment));
}

function extractPathCandidates(command) {
  const patterns = [
    /(?:^|[\s"'(=])([A-Za-z]:[\\/][^\s"'`<>|;]+)/g,
    /(?:^|[\s"'(=])((?:~[\\/])[^\s"'`<>|;]+)/g,
    /(?:^|[\s"'(=])(\.\.[\\/][^\s"'`<>|;]+)/g,
    /(?:^|[\s"'(=])((?:\/[A-Za-z0-9._-]+){2,})/g,
  ];
  const found = [];
  for (const pattern of patterns) {
    for (const match of String(command).matchAll(pattern)) {
      const candidate = match[1].replace(/[,:)\]}]+$/g, "");
      if (!candidate) continue;
      if (/^\/dev\/(?:null|stdout|stderr|tty|pts\/)/.test(candidate)) continue;
      found.push(candidate);
    }
  }
  return [...new Set(found)];
}

export function classifyShellCommand(command, context) {
  const prepared = preparedContext(context);
  const text = String(command);
  const destructive = testRules(DESTRUCTIVE_RULES, text);
  const highRisk = testRules(HIGH_RISK_RULES, text);
  const reasons = [...destructive, ...highRisk].map((rule) => `${rule.id}: ${rule.description}`);
  const readOnly = destructive.length === 0 && highRisk.length === 0 && isReadOnlyShellCommand(text);
  const violations = [];
  const pathChecks = [];
  const writes = !readOnly;
  for (const candidate of extractPathCandidates(text)) {
    const check = classifyPath(candidate, prepared);
    pathChecks.push(check);
    if (check.brokenSymlink) {
      violations.push(`unresolved-symlink:${check.path}`);
      reasons.push(`unresolved symlink in command path: ${check.path}`);
    }
    if (check.sensitive) {
      violations.push(`sensitive-path:${check.path}`);
      reasons.push(`sensitive path referenced by command: ${check.path}`);
    }
    if (writes && !check.writeAllowed) {
      violations.push(`outside-write-root:${check.path}`);
      reasons.push(`command writes outside the allowed roots: ${check.path}`);
    }
    if (readOnly && !check.readAllowed) {
      reasons.push(`command reads outside the allowed roots: ${check.path}`);
    }
  }
  const cwdCheck = classifyPath(prepared.cwd, prepared);
  pathChecks.push(cwdCheck);
  if (cwdCheck.brokenSymlink) {
    violations.push(`unresolved-symlink:${cwdCheck.path}`);
    reasons.push(`unresolved symlink in shell working directory: ${cwdCheck.path}`);
  }
  if (cwdCheck.sensitive) {
    violations.push(`sensitive-path:${cwdCheck.path}`);
    reasons.push(`shell working directory is sensitive: ${cwdCheck.path}`);
  }
  if (writes && !cwdCheck.writeAllowed) {
    violations.push(`outside-write-root:${cwdCheck.path}`);
    reasons.push(`shell working directory is outside the allowed write roots: ${cwdCheck.path}`);
  }
  const hasSensitivePath = pathChecks.some((check) => check.sensitive || check.brokenSymlink);
  const outsideWrite = pathChecks.some((check) => writes && !check.writeAllowed);
  const outsideRead = pathChecks.some((check) => readOnly && !check.readAllowed);
  const sensitiveTokens = [];
  for (const raw of text.split(/\s+/)) {
    const token = raw.replace(/^[\s"'([{]+/, "").replace(/[\s"')\]},;]+$/, "");
    if (!token) continue;
    if (isSensitivePath(token)) sensitiveTokens.push(token);
  }
  for (const token of sensitiveTokens) {
    violations.push(`sensitive-path-token:${token}`);
    reasons.push(`command references a sensitive file or path: ${token}`);
  }
  const hasSensitiveToken = sensitiveTokens.length > 0;
  let risk = "medium";
  if (destructive.length > 0) risk = "critical";
  else if (highRisk.length > 0 || hasSensitivePath || hasSensitiveToken || outsideWrite) risk = "high";
  else if (readOnly && !outsideRead) risk = "low";
  return {
    risk,
    readOnly,
    mutating: !readOnly,
    destructive: destructive.length > 0,
    sensitive: highRisk.length > 0 || hasSensitivePath || hasSensitiveToken || outsideWrite,
    reasons: [...new Set(reasons)],
    violations: [...new Set(violations)],
    pathChecks,
  };
}

function networkHost(url) {
  if (typeof url !== "string") return null;
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return null;
  }
}

export function classifyOperation(operation, context) {
  const prepared = preparedContext(context);
  const kind = String(operation.kind || "tool.call");
  const base = {
    kind,
    tool: operation.tool ?? null,
    subject: operation.subject ?? null,
  };

  if (kind === "skill.load") {
    const skillRisk = normalizeRisk(operation.skillRisk || "unknown");
    return {
      ...base,
      risk: skillRisk,
      readOnly: false,
      mutating: true,
      destructive: skillRisk === "critical",
      sensitive: skillRisk === "high" || skillRisk === "critical",
      reasons: [`skill risk: ${String(operation.skillRisk || "unknown")}`],
      violations: [],
    };
  }

  if (kind === "file.read" || kind === "file.write" || kind === "file.delete") {
    if (!operation.path) {
      return {
        ...base,
        risk: "high",
        readOnly: false,
        mutating: true,
        destructive: kind === "file.delete",
        sensitive: true,
        reasons: ["file operation has no path"],
        violations: ["missing-path"],
      };
    }
    const check = classifyPath(operation.path, prepared);
    const reasons = [];
    const violations = [];
    if (check.brokenSymlink) {
      reasons.push(`unresolved symlink: ${check.path}`);
      violations.push(`unresolved-symlink:${check.path}`);
    }
    if (check.error) {
      reasons.push(`path error: ${check.error}`);
      violations.push(`path-error:${check.path}`);
    }
    if (check.sensitive) {
      reasons.push(`sensitive path: ${check.path}`);
      violations.push(`sensitive-path:${check.path}`);
    }
    if (kind === "file.delete") {
      return {
        ...base,
        risk: "critical",
        readOnly: false,
        mutating: true,
        destructive: true,
        sensitive: check.sensitive,
        reasons: [...reasons, "delete is destructive"],
        violations,
        path: check,
      };
    }
    if (kind === "file.read") {
      const risk = check.sensitive || check.brokenSymlink || check.error
        ? "high"
        : check.readAllowed ? "low" : "high";
      if (!check.readAllowed) violations.push(`outside-read-root:${check.path}`);
      if (!check.readAllowed) reasons.push(`read outside the allowed roots: ${check.path}`);
      return {
        ...base,
        risk,
        readOnly: true,
        mutating: false,
        destructive: false,
        sensitive: risk === "high",
        reasons,
        violations,
        path: check,
      };
    }
    const risk = check.sensitive || check.brokenSymlink || check.error
      ? "high"
      : check.inProject ? "low" : check.writeAllowed ? "medium" : "high";
    if (!check.writeAllowed) violations.push(`outside-write-root:${check.path}`);
    if (!check.writeAllowed) reasons.push(`write outside the allowed roots: ${check.path}`);
    const escalated = operation.privilegeEscalation === true;
    if (escalated) {
      reasons.push("requests a wider sandbox permission");
      violations.push("sandbox-escalation");
    }
    return {
      ...base,
      risk: maxRisk(risk, escalated ? "high" : "low"),
      readOnly: false,
      mutating: true,
      destructive: false,
      sensitive: risk === "high" || escalated,
      reasons,
      violations,
      path: check,
    };
  }

  if (kind === "shell.exec") {
    if (!operation.command) {
      return {
        ...base,
        risk: "high",
        readOnly: false,
        mutating: true,
        destructive: false,
        sensitive: true,
        reasons: ["shell operation has no command"],
        violations: ["missing-command"],
      };
    }
    const effectiveContext = operation.workdir
      ? { ...prepared, cwd: path.resolve(prepared.cwd, expandHome(operation.workdir)) }
      : prepared;
    const commandRisk = classifyShellCommand(operation.command, effectiveContext);
    const reasons = [...commandRisk.reasons];
    const violations = [...commandRisk.violations];
    let risk = commandRisk.risk;
    if (operation.workdir) {
      const workdir = classifyPath(operation.workdir, prepared);
      if (!workdir.readAllowed) {
        reasons.push(`shell workdir is outside the allowed roots: ${workdir.path}`);
        violations.push(`outside-workdir:${workdir.path}`);
        risk = maxRisk(risk, "high");
      }
    }
    return {
      ...base,
      risk,
      readOnly: commandRisk.readOnly,
      mutating: commandRisk.mutating,
      destructive: commandRisk.destructive,
      sensitive: commandRisk.sensitive,
      reasons,
      violations: [...new Set(violations)],
      command: commandRisk,
    };
  }

  if (kind === "network.search") {
    return {
      ...base,
      risk: "low",
      readOnly: true,
      mutating: false,
      destructive: false,
      sensitive: false,
      reasons: ["read-only web search"],
      violations: [],
    };
  }

  if (kind === "directory.change") {
    if (!operation.path) {
      return {
        ...base,
        risk: "high",
        readOnly: false,
        mutating: true,
        destructive: false,
        sensitive: true,
        reasons: ["directory change has no path"],
        violations: ["missing-path"],
      };
    }
    const check = classifyPath(operation.path, prepared);
    const reasons = [];
    const violations = [];
    if (check.brokenSymlink) {
      reasons.push(`unresolved symlink: ${check.path}`);
      violations.push(`unresolved-symlink:${check.path}`);
    }
    if (check.sensitive) {
      reasons.push(`sensitive directory: ${check.path}`);
      violations.push(`sensitive-path:${check.path}`);
    }
    if (!check.writeAllowed) {
      reasons.push(`directory change outside the allowed roots: ${check.path}`);
      violations.push(`outside-write-root:${check.path}`);
    }
    const risk = check.sensitive || check.brokenSymlink || !check.writeAllowed
      ? "high"
      : check.inProject ? "low" : "medium";
    return {
      ...base,
      risk,
      readOnly: false,
      mutating: true,
      destructive: false,
      sensitive: risk === "high",
      reasons,
      violations,
      path: check,
    };
  }

  if (kind === "network.fetch") {
    const host = networkHost(operation.url);
    return {
      ...base,
      risk: "medium",
      readOnly: false,
      mutating: false,
      destructive: false,
      sensitive: false,
      reasons: [`network fetch to ${host || "unknown host"}`],
      violations: [],
      host,
    };
  }

  if (kind === "skill.route") {
    return {
      ...base,
      risk: "low",
      readOnly: true,
      mutating: false,
      destructive: false,
      sensitive: false,
      reasons: ["catalog-only routing"],
      violations: [],
    };
  }

  if (kind === "plugin.manage") {
    return {
      ...base,
      risk: "high",
      readOnly: false,
      mutating: true,
      destructive: false,
      sensitive: true,
      reasons: ["plugin and profile changes require explicit permission"],
      violations: [],
    };
  }

  if (kind === "schedule.write") {
    return {
      ...base,
      risk: "high",
      readOnly: false,
      mutating: true,
      destructive: false,
      sensitive: true,
      reasons: ["scheduled work persists across sessions"],
      violations: [],
    };
  }

  if (kind === "subagent.spawn") {
    return {
      ...base,
      risk: "medium",
      readOnly: false,
      mutating: true,
      destructive: false,
      sensitive: false,
      reasons: ["delegates work to another agent"],
      violations: [],
    };
  }

  if (kind === "mcp.call" || kind === "tool.call" || kind === "goal.update" || kind === "team.task.write" || kind === "job.kill") {
    const risk = operation.readOnly ? "low" : "medium";
    return {
      ...base,
      risk,
      readOnly: operation.readOnly === true,
      mutating: operation.readOnly !== true,
      destructive: false,
      sensitive: false,
      reasons: operation.readOnly ? ["declared read-only tool"] : ["tool call"],
      violations: [],
    };
  }

  return {
    ...base,
    risk: "medium",
    readOnly: false,
    mutating: true,
    destructive: false,
    sensitive: false,
    reasons: [`unclassified operation: ${kind}`],
    violations: [],
  };
}
