const READ_ONLY_TOOLS = new Set([
  "list_agents",
  "wait_agent",
  "job_list",
  "job_output",
  "present",
  "load_workspace_dependencies",
  "todo_write",
  "get_goal",
  "schedule_list",
  "schedule_view",
  "list_subagent_models",
  "exit_plan_mode",
  "team_task_list",
  "team_task_get",
  "ask_user_question",
  "send_message",
]);

export function toolToOperation(toolName, argsInput, context = {}) {
  const args = argsInput && typeof argsInput === "object" ? argsInput : {};
  const tool = String(toolName);
  const base = { tool };

  if (tool === "skill") {
    return { ...base, kind: "skill.load", subject: args.name ? String(args.name) : null, skillRisk: context.skillRisk ?? null };
  }
  if (tool === "read" || tool === "glob" || tool === "grep") {
    const target = tool === "read" ? args.file_path : (args.path ?? context.cwd);
    return { ...base, kind: "file.read", path: target };
  }
  if (tool === "write" || tool === "edit") {
    return {
      ...base,
      kind: "file.write",
      path: args.file_path,
      privilegeEscalation: Boolean(args.sandbox_permissions),
    };
  }
  if (tool === "pwsh") {
    return { ...base, kind: "shell.exec", command: args.command, workdir: args.workdir };
  }
  if (tool === "web_search") {
    return { ...base, kind: "network.search" };
  }
  if (tool === "web_fetch") {
    return { ...base, kind: "network.fetch", url: args.url };
  }
  if (tool === "skill_scout" || tool === "skill_route") {
    return { ...base, kind: "skill.route" };
  }
  if (tool === "subagent" || tool === "subagent_fork" || tool === "workflow") {
    return { ...base, kind: "subagent.spawn" };
  }
  if (tool === "plugin_manager") {
    return { ...base, kind: "plugin.manage" };
  }
  if (tool === "schedule_create" || tool === "schedule_edit") {
    return { ...base, kind: "schedule.write" };
  }
  if (tool === "create_goal" || tool === "update_goal") {
    return { ...base, kind: "goal.update" };
  }
  if (tool === "job_kill") {
    return { ...base, kind: "job.kill" };
  }
  if (tool === "team_task_create" || tool === "team_task_update") {
    return { ...base, kind: "team.task.write" };
  }
  if (tool === "working_directory") {
    if (args.cd) return { ...base, kind: "directory.change", path: args.cd };
    return { ...base, kind: "tool.call", readOnly: true };
  }
  if (READ_ONLY_TOOLS.has(tool)) {
    return { ...base, kind: "tool.call", readOnly: true };
  }
  return { ...base, kind: "tool.call", readOnly: false };
}

export function hardDenyOperation(toolName, argsInput) {
  const args = argsInput && typeof argsInput === "object" ? argsInput : {};
  if (toolName === "skill") {
    return { kind: "skill.load", tool: "skill", subject: args.name ? String(args.name) : null };
  }
  return { kind: "tool.call", tool: String(toolName) };
}
