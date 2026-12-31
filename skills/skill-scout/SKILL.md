---
name: skill-scout
description: Use when installing, enabling, operating, or troubleshooting the Skill Scout pre-task router in DeepSeek Harness; includes the optional DSH plugin. Not for ordinary skill selection.
---

# Skill Scout

Skill Scout is an optional DeepSeek Harness (DSH) integration and a host-neutral workflow for a dedicated routing agent. The routing agent reads the session skill catalog, returns a compact shortlist of relevant skills for approval, and never loads skill bodies. The root agent presents the shortlist and loads only the skills the user approves.

The DSH plugin in [`dsh-plugin/`](dsh-plugin/README.md) adds the `skill_scout` tool and the internal `skill-scout` agent preset. The plugin is not a skill; do not call the skill loader for it.

## When to use this skill

- Installing, enabling, disabling, or troubleshooting the optional DSH plugin.
- Configuring a project's pre-task skill routing gate.
- Explaining how the routing agent, approval step, and cached scout work.

Do not load this skill for ordinary skill selection. Use the catalog and the host's normal approval gate.

## DSH installation

1. The plugin travels with this skill at `dsh-plugin/`.
2. In DSH, open **Plugins**, choose **Add plugin**, and select the `dsh-plugin` directory.
3. Verify that the plugin manager shows the `preset-skill-scout` and `tool-skill-scout` rows as enabled, and that the root agent's tool list includes `skill_scout`.
4. The installed global agent constitution must contain the Skill Scout section. The current NCBPOWER core `AGENTS.md` includes it conditionally when the host exposes `skill_scout`. If your installed core predates that section, back up your instruction file and add the section from the current core; do not replace unrelated custom instructions.
5. Start a new session so the host exposes the new tool and reloads the instruction file.

The plugin package is configuration-only. It has no npm dependencies or build step. The DSH profile links to the directory selected in step 2.

## Running the gate

When the root agent has `skill_scout`:

1. Before task work, call `skill_scout` with the task brief, work type, project directory, constraints, and any relevant files or components. Use the initial name `skill-scout`.
2. Wait for the shortlist with `wait_agent`. Do not start task work or load a skill while waiting.
3. Present the shortlist to the user. Include the skill names, why each fits, the proposed scope, expected output, overlap, and the details needed for approval.
4. Wait for explicit approval of the list. Approval covers only the listed skills. If the user asks for changes, message the same scout with `send_message` before presenting again.
5. After approval, ask for missing details for each approved skill. Load each approved skill once with the `skill` tool, propose how it will be used, then execute.
6. For later tasks in the same project, reuse the same scout with `send_message`; do not create a new scout per task. If the project or working directory changes, create a new scout with a free name such as `skill-scout-2`.
7. Working subagents execute their assigned tasks and do not repeat the scout step. The tool has a depth limit of 1.

The scout must not load skill bodies; it works only from catalog summaries. Keep its persona and tool set stable and do not re-insert the catalog in repeated prompts. This preserves provider prompt caching.

## Exceptions and limits

- The user may explicitly skip the scout for a task. A direct `/name` request, an explicit skill request, "automatic"/"no questions" for a task, a sub-skill of an approved skill, and the automatic project bootstrap waive the approval step as described in the global constitution; they do not skip the scout step unless the user says so.
- The gate is instruction-enforced. It is not a hard tool guard or a security boundary.
- The plugin is DSH-specific and uses DSH subagent tools. Other hosts keep the normal approval gate.
- Removing the plugin removes the capability. Do not delete the skill folder while the plugin is linked to it.
- The scout never chooses the final work; it only proposes a shortlist. The user and the root agent retain the approval decision.

## Completion criteria

- The plugin rows are enabled and `skill_scout` is visible to the root agent.
- The installed global constitution includes the conditional Scout section or an equivalent explicit rule.
- A test call returns a shortlist, and the user's approval flow is followed before loading any skill.
- The same scout is reused for subsequent tasks in the project, unless the working directory changed.

## Details

See [`dsh-plugin/README.md`](dsh-plugin/README.md) for the plugin's components, install and cache behavior, and limits.
