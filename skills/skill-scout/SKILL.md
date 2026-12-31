---
name: skill-scout
description: Use when installing, enabling, operating, or troubleshooting the Skill Scout pre-task router in DeepSeek Harness; includes the deterministic metadata router and optional DSH plugin. Not for ordinary skill selection.
---

# Skill Scout

Skill Scout 2.0 has two layers:

1. A **deterministic metadata router** in the NCBPOWER core. It reads the generated skill registry, scores task signals, and returns one primary skill plus up to two supporting skills with confidence and uncertainty. It never reads a `SKILL.md` body.
2. An **optional DSH routing child**. It uses the same router and has its own persona and guard. The child is routing-only: it has no skill catalog, no skill loader, no file or shell access, and no delegation. Its persona, guard, and tool restrictions apply only to that child preset and never to the root agent.

The root agent remains the decision owner. It presents the shortlist, waits for approval, and loads only approved skills. **Routing never stops project execution:** if the result is `no-match`, low-confidence, or unavailable, the root continues the user's task without loading a skill. The routing child's "no-match" is a routing result, not an instruction to abandon the task.

The DSH plugin in [`dsh-plugin/`](dsh-plugin/README.md) adds the `skill_route` tool, the `skill_scout` subagent tool, and the internal `skill-scout` agent preset. The plugin is not a skill; do not call the skill loader for it.

## When to use this skill

- Installing, enabling, disabling, or troubleshooting the optional DSH plugin.
- Configuring a project's pre-task skill routing gate.
- Explaining the registry, deterministic router, guarded routing child, and adapters.

Do not load this skill for ordinary skill selection. Use the router, the catalog, and the host's normal approval gate.

## Deterministic router

The core CLI is available in every profile:

```powershell
node "<core-home>/scripts/ncbpower.mjs" registry validate
node "<core-home>/scripts/ncbpower.mjs" route --task "<task brief>" --json
```

The router returns:

- primary skill and at most two supporting skills;
- task type, stack, and complexity signals;
- confidence, score margin, and uncertainty reasons;
- a subagent recommendation (`skip` or `optional`);
- conflict and overlap information;
- a cache key and hit flag.

The result is metadata only and reports `skillBodiesLoaded: 0`. The registry is generated from the repository's `registry/sources.json`, `registry/taxonomy.json`, and the bundled skill files. It contains source/commit/license records, risk, context cost, integrity hashes, and the retired-alias map. See `REGISTRY.md` and `ROUTING.md` in the NCBPOWER repository.

## DSH installation

1. The plugin travels with this skill at `dsh-plugin/`.
2. In DSH, open **Plugins**, choose **Add plugin**, and select the `dsh-plugin` directory.
3. Verify that the `tool-skill-route`, `preset-skill-scout`, and `tool-skill-scout` rows are enabled, and that the root agent's tool list includes `skill_route` and `skill_scout`.
4. The installed global agent constitution must contain the Skill Scout section. The current NCBPOWER core `AGENTS.md` includes it conditionally when the host exposes the router or scout. If your installed core predates that section, back up your instruction file and add the section from the current core; do not replace unrelated custom instructions.
5. Start a new session so the host exposes the new tools and reloads the instruction file.

The plugin package is configuration plus two small JavaScript modules. It has no npm dependencies or build step. The DSH profile links to the directory selected in step 2.

## Running the gate

When the root agent has `skill_route`:

1. Before task work, call `skill_route` with the task brief, work type, project directory, constraints, and any relevant files or components.
2. If the result is clear, present the primary and any supporting skills, then wait for explicit approval. A simple task does not require the routing child.
3. If the task is complex or ambiguous, the root may call `skill_scout` with the same brief. Wait for the shortlist with `wait_agent`. Do not start task work or load a skill while waiting. When the child returns, the root's own persona and tools are unchanged; continue at the next step.
4. Present the shortlist to the user. Include the skill names, why each fits, the proposed scope, expected output, overlap, and the details needed for approval.
5. Wait for explicit approval of the list. Approval covers only the listed skills. If the user asks for changes, rerun the router or message the same scout before presenting again.
6. After approval, ask for missing details for each approved skill. Load each approved skill once with the `skill` tool, propose how it will be used, then execute.
7. For later tasks in the same project, reuse the same scout with `send_message`; do not create a new scout per task. If the project or working directory changes, create a new scout with a free name such as `skill-scout-2`.
8. Working subagents execute their assigned tasks and do not repeat the scout step. The subagent tool has a depth limit of 1.

The routing child's guard allows only `skill_route` and denies every other tool call inside that child. It also checks the calling agent's preset at runtime, so even a misplaced guard mount cannot deny the root agent; the pre-step filter removes injected skill bodies only for the routing child. The child has no skill loader or catalog and formats its shortlist from the router's metadata.

## Exceptions and limits

- The user may explicitly skip the scout for a task. A direct `/name` request, an explicit skill request, "automatic"/"no questions" for a task, a sub-skill of an approved skill, and the automatic project bootstrap waive the approval step as described in the global constitution; they do not skip the scout step unless the user says so.
- The deterministic router is metadata-only. It cannot verify that the chosen skill's files are present, trusted, or compatible with the local project; the integrity fields are evidence, not a runtime sandbox.
- The gate is instruction-enforced for the root agent. The DSH plugin adds a hard guard only inside the routing child. It is not a security boundary for an unguarded lead agent.
- The plugin is DSH-specific. Claude Code, Codex, and generic hosts use the instruction+CLI adapter and keep their normal approval gate.
- Removing the plugin removes the capability. Do not delete the skill folder while the plugin is linked to it.
- The scout never chooses the final work; it only proposes a shortlist. The user and the root agent retain the approval decision.
- The routing child is advisory. A `no-match` result does not stop the root; the root continues the task using its normal tools and no skill.
- The router is tested with simulated Host contracts and an integration test for the root's retained tools and post-route execution. The optional DSH plugin is not enabled by the installer. Live DSH activation is verified separately where the host is available; do not treat the simulated tests as a live profile.

## Completion criteria

- The registry validates and the router returns a shortlist with confidence and uncertainty.
- The plugin rows are enabled and `skill_route` is visible to the root agent.
- The installed global constitution includes the conditional Scout section or an equivalent explicit rule.
- A test call returns a shortlist, and the user's approval flow is followed before loading any skill.
- The same scout is reused for subsequent tasks in the project, unless the working directory changed.

## Details

See [`dsh-plugin/README.md`](dsh-plugin/README.md) for the plugin's components, install, guard, cache behavior, and limits. See `REGISTRY.md` and `ROUTING.md` in the NCBPOWER repository for the registry schema and routing contract.
