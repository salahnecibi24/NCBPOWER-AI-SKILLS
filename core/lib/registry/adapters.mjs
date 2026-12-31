export const HOST_ADAPTERS = Object.freeze({
  dsh: {
    id: "dsh",
    name: "DeepSeek Harness",
    mechanism: "optional-host-plugin",
    deterministicTool: "skill_route",
    optionalSubagent: "skill_scout",
    hookImplemented: true,
    verification: "Repository tests simulate the Host contract. The optional plugin is not enabled by the installer and has not been live-enabled in a DSH profile by this repository.",
    guidance: "Install skills/skill-scout/dsh-plugin/ only when you want the deterministic tool and the optional routing subagent. The routing subagent has a scoped guard that denies the skill loader; the catalog still publishes because the skill tool remains registered.",
  },
  "claude-code": {
    id: "claude-code",
    name: "Claude Code",
    mechanism: "instruction-and-cli",
    deterministicTool: null,
    optionalSubagent: null,
    hookImplemented: false,
    verification: "Adapter guidance only; no Claude Code hook or plugin was executed by this repository.",
    guidance: "After the skill gate is due, run the local router CLI and present the result. Then follow the normal host approval step before reading an approved skill folder.",
  },
  codex: {
    id: "codex",
    name: "Codex",
    mechanism: "instruction-and-cli",
    deterministicTool: null,
    optionalSubagent: null,
    hookImplemented: false,
    verification: "Adapter guidance only; no Codex hook or plugin was executed by this repository.",
    guidance: "After the skill gate is due, run the local router CLI and present the result. Then follow the normal host approval step before reading an approved skill folder.",
  },
  generic: {
    id: "generic",
    name: "Generic agent",
    mechanism: "instruction-and-cli",
    deterministicTool: null,
    optionalSubagent: null,
    hookImplemented: false,
    verification: "Core CLI and JSON output only; no host integration is assumed.",
    guidance: "Use the CLI when the host can run a shell or read JSON. Otherwise apply the same metadata fields directly from the registry.",
  },
});

export function getHostAdapter(host = "generic") {
  const adapter = HOST_ADAPTERS[String(host)];
  if (!adapter) throw new Error(`Unknown host adapter "${host}". Use one of: ${Object.keys(HOST_ADAPTERS).join(", ")}.`);
  return adapter;
}

export function formatRouteText(result, host = "generic", options = {}) {
  const adapter = getHostAdapter(host);
  const includeDescriptions = options.includeDescriptions !== false;
  const lines = [];
  lines.push(adapter.id === "dsh" ? "# Skill route (DeepSeek Harness)" : `# Skill route (${adapter.name})`);
  lines.push(`Metadata only: yes; skill bodies loaded: ${result.skillBodiesLoaded}.`);
  lines.push(`Registry: ${result.registry.hash.slice(0, 12)} (${result.registry.totalSkills} skills).`);
  lines.push(`Task signals: type=${result.task.taskTypes.join(",") || "none"}; stack=${result.task.stack.join(",") || "none"}; complexity=${result.task.complexity}.`);
  lines.push(`Verdict: ${result.verdict}; confidence=${result.confidence.level} (score ${result.confidence.score}, margin ${result.confidence.margin}).`);

  if (result.primary) {
    lines.push("");
    lines.push(`Primary: ${result.primary.id}`);
    lines.push(`  Risk: ${result.primary.risk}`);
    lines.push(`  Why: ${result.primary.reasons.join("; ")}`);
    if (includeDescriptions) lines.push(`  Description: ${result.primary.description}`);
  } else {
    lines.push("");
    lines.push("Primary: none");
  }
  if (result.supporting.length > 0) {
    lines.push("");
    lines.push("Supporting:");
    for (const skill of result.supporting) {
      lines.push(`- ${skill.id}: ${skill.reasons.join("; ")}`);
      if (includeDescriptions) lines.push(`  ${skill.description}`);
    }
  }
  if (result.uncertainty.reasons.length > 0) {
    lines.push("");
    lines.push("Uncertainty:");
    for (const reason of result.uncertainty.reasons) lines.push(`- ${reason}`);
  }
  lines.push("");
  lines.push(`Subagent: ${result.delegation.subagent} — ${result.delegation.reason}`);
  lines.push(`Cache: ${result.cache.hit ? "hit" : "miss"}; key ${result.cache.key.slice(0, 12)}.`);
  if (!adapter.hookImplemented) {
    lines.push("Integration: instruction+CLI adapter; this host has no installed NCBPOWER hook.");
  }
  if (result.verdict === "recommend") {
    lines.push("Next: present the proposed primary (and any supporting skill) to the user and wait for approval before loading skill bodies.");
  } else {
    lines.push("Next: do not force a skill; continue with direct work or ask a clarifying question.");
  }
  return lines.join("\n");
}

export function adapterManifest() {
  return Object.values(HOST_ADAPTERS).map((adapter) => ({
    id: adapter.id,
    name: adapter.name,
    mechanism: adapter.mechanism,
    deterministicTool: adapter.deterministicTool,
    optionalSubagent: adapter.optionalSubagent,
    hookImplemented: adapter.hookImplemented,
    verification: adapter.verification,
  }));
}
