# Skill Scout DSH plugin

A configuration-only DeepSeek Harness bundle that adds a deterministic metadata router and an optional routing-only agent. It ships inside the `skill-scout` skill.

## Tools and preset

- `skill_route`: a Host tool that reads `<core-home>/skills-registry.json` and returns one primary skill plus at most two supporting skills with confidence, uncertainty, and a subagent recommendation. It never reads a `SKILL.md` body. The tool reuses an in-memory route cache keyed by the registry hash and task signal; changing the registry invalidates the cache.
- `skill_scout`: an in-process routing child. It has `skill_route` and a scoped guard. It has no skill catalog, no skill loader, no filesystem or shell tools, and no delegation. The child is optional; the root can use `skill_route` directly for simple tasks.
- `skill-scout` guard: mounted inside the routing child's preset. It allows only `skill_route`, denies every other tool call, and removes `/name` skill-body injections from the routing child's pre-step messages. The guard also checks the calling agent's preset at runtime, so a misplaced root-level mount cannot restrict the lead agent. Its persona and guard live only in the child preset.

The bundle has no npm dependencies or build step. It requires the NCBPOWER core at the installed core home, including `lib/registry/` and `skills-registry.json`. The bundle is not enabled by the installer. The `persona` and `skill-scout-guard` rows must stay inside `preset-skill-scout`'s `plugins` list; moving either to the Host/root list would leak the routing identity or restrictions into the lead agent. The child no longer mounts `skill-filesystem` or `tool-skill`, so there is no catalog or skill-body path to guard.

## Install

1. Open **Plugins** in DSH.
2. Choose **Add plugin** and select this `dsh-plugin` directory.
3. Confirm that the `tool-skill-route`, `preset-skill-scout`, and `tool-skill-scout` rows are enabled, and that `skill_route` and `skill_scout` appear in the root agent's tool list.
4. Ensure the installed global instruction file describes both the deterministic router and the approval gate. The current NCBPOWER core `AGENTS.md` remains the authority.
5. Start a new session to reload instructions and load the new bundle generation.

The plugin resolves the core home from its config, `NCBPOWER_CORE_HOME`, `DSH_HOME`, or its installed location. If the registry cannot be found, `skill_route` activation fails with an actionable error instead of guessing.

## Flow

1. The root agent calls `skill_route` with the task brief and optional signal hints.
2. If the deterministic result is clear, the root presents the shortlist and waits for approval. It does not need to start the routing child.
3. If the task is complex or ambiguous, the root may call `skill_scout`. The child calls `skill_route` and returns a compact shortlist; it cannot load bodies, read files, run shell commands, or delegate.
4. If the routing result is `no-match`, low-confidence, or unavailable, the root continues the user's task without loading a skill. A no-match is a routing outcome, not a stop instruction.
5. After approval, the root asks for missing details, loads each approved skill once, and executes.

The `skill_scout` tool remains available for compatibility. Later tasks in the same project should reuse the same child through `send_message`; a new project or working directory opens a new scout. The lead retains its own persona, tools, and approval gate before, during, and after routing.

## Cache behavior

The router cache is keyed by the verified registry hash and normalized task signals. It is in memory only. Because the result contains no raw task text (only a hash), the cache is safe to reuse across sessions while the registry generation is unchanged. The optional child still has a stable persona and tool set, so its prompt prefix stays cache-friendly.

## Limits and verification

The repository tests the router, adapter formatters, tool handlers, and guard handlers with simulated DSH Host contracts. It also includes an integration test showing that the lead keeps its tools and executes a file write after a `no-match` route while the routing guard is active. It does not enable the bundle in a live DSH profile in the test command, so live route visibility, scoped guard behavior, and prompt-cache effects remain unverified unless a live run is recorded. The original instruction-only gate still applies to hosts without a hook. The deterministic router returns metadata only; the model still needs the normal approval step before loading a selected skill.

The bundle is DSH-specific. Moving or deleting its directory breaks the linked plugin until it is removed in **Plugins** and installed again.

## License

Custom NCBPOWER content in this bundle is MIT licensed. The icon is original NCBPOWER artwork.
