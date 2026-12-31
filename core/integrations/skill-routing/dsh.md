# DeepSeek Harness adapter

The optional bundle at `skills/skill-scout/dsh-plugin/` adds:

- `skill_route`: deterministic metadata router, visible to the root agent.
- `skill_scout`: optional in-process routing child.
- a scoped guard inside the routing child that allows only `skill_route`, denies other tool calls, and removes `/name` skill-body injections from the child's pre-step messages.

The installer copies the skill folder but does not enable the bundle. Install it from **Plugins** > **Add plugin** by selecting `skills/skill-scout/dsh-plugin/`. The bundle requires the NCBPOWER core with `lib/registry/` and `skills-registry.json`.

The guard keeps the ordinary `skill` tool registered so the session catalog still publishes. The routing child can see catalog summaries but cannot load bodies or use general tools.

Verification: repository tests exercise the plugin manifest, router tool handler, guard handler, and simulated Host contracts. This repository does not enable the bundle in a live DSH profile.
