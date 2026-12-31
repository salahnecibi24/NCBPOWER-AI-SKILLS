# Skill Scout DSH plugin

A configuration-only DeepSeek Harness bundle that adds a catalog-only routing agent. It ships inside the `skill-scout` skill.

The bundle adds the `skill_scout` tool and the internal `skill-scout` agent preset. The tool starts a routing child through the in-process `spawn` provider and caps depth at 1, so the routing child cannot delegate further. The preset has no shell, file-editing, or general coding tools; it reads the session skill catalog and returns a compact shortlist. It is an agent preset, not a loadable skill: call `skill_scout`, not the skill loader.

## Install

1. Open **Plugins** in DSH.
2. Choose **Add plugin** and select this `dsh-plugin` directory.
3. Confirm that the `preset-skill-scout` and `tool-skill-scout` rows are enabled, and that `skill_scout` appears in the root agent's tool list.
4. Ensure the installed global instruction file contains the Skill Scout section. The current NCBPOWER core `AGENTS.md` includes it conditionally when the host exposes `skill_scout`.
5. Start a new session to reload the instructions and expose the tool.

The bundle has no npm dependencies or build step. DSH links the selected directory into the profile; moving or deleting it breaks the installed plugin until it is removed and reinstalled.

## Components

- `skill_scout` tool: starts the routing child through the in-process `spawn` provider. The tool has a depth cap of 1, so the routing child cannot delegate further.
- `skill-scout` agent preset: an internal, catalog-only router. It mounts the persona, the same filesystem skill discovery as the standard preset, and the skill loader that publishes the catalog.
- Workflow policy: the installed global `AGENTS.md` section for the dedicated skill scout. The optional plugin supplies the capability; the instructions supply the gate.

## Flow

1. The root agent calls `skill_scout` before task work and passes the task brief, work type, project directory, constraints, and relevant files or components.
2. The root agent waits for the child's completion notice with `wait_agent`, then presents the shortlist for approval.
3. The user approves the list and supplies missing details for each approved skill.
4. The root agent loads only the approved skills, proposes how each fits the task, then executes.
5. Later tasks in the same project reuse the same child through `send_message`; a new project or working directory opens a new scout.

## Cache behavior

The scout has a stable persona and tool set, receives the session skill catalog once, and is reused across tasks. Its prompt prefix can therefore stay in the provider's request cache. The root agent avoids re-inserting the catalog, avoids loading full skill bodies before approval, and loads each approved skill once.

## Limits

The gate is enforced by profile instructions, not by a hard tool guard: an agent that ignores those instructions can still call other tools. The tool and preset make the routing step cheap and consistent, but they do not block execution on their own. The scout reads only catalog names and descriptions from the working directory where it was created; switch projects by creating a new scout. The tool and preset rows activate live, and the instruction loader can reload `AGENTS.md` in an existing session. Existing sessions keep their own preset; start a new session to select the new preset or to test from a clean context.

The DSH profile links to the directory you install. Moving or deleting it breaks the installed plugin until it is removed in **Plugins** and installed again from its new location.

## License

Custom NCBPOWER content in this bundle is MIT licensed. The icon is original NCBPOWER artwork.
