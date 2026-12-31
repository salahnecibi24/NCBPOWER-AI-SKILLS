# Skill routing adapters

The host-neutral router lives in `core/lib/registry/`. It reads `skills-registry.json`, returns a metadata-only shortlist, and never opens a `SKILL.md` body.

| Host | Mechanism | Deterministic tool | Optional subagent | Hook implemented | Verification in this repository |
|---|---|---|---|---|---|
| DSH | optional Host plugin | `skill_route` | `skill_scout` | yes, inside the optional plugin | simulated Host contract only; not live-enabled in a profile |
| Claude Code | instruction + CLI | no | no | no | guidance only; no Claude Code hook was executed |
| Codex | instruction + CLI | no | no | no | guidance only; no Codex hook was executed |
| Generic | instruction + CLI/JSON | no | no | no | CLI tests only |

## Core CLI

```powershell
node "<core-home>/scripts/ncbpower.mjs" registry validate
node "<core-home>/scripts/ncbpower.mjs" route --task "<task brief>" --json
```

Use `--host dsh`, `--host claude-code`, `--host codex`, or `--host generic` to select the text formatter. `--json` returns the full result for any host. Use `--task-file` or `--task -` for long or stdin briefs. Optional hints: `--task-type`, `--stack`, and `--complexity`.

## Approval gate

The router is a proposal aid. The user's approval still covers only the named skills. After approval, the agent may load those skill bodies one at a time. A host without an installed hook remains instruction-enforced.

## Host guidance

- [DSH](dsh.md)
- [Claude Code](claude-code.md)
- [Codex](codex.md)
- [Generic](generic.md)

## Registry and router contract

See the repository's top-level `REGISTRY.md` and `ROUTING.md`. Those files are documentation; the installed runtime data is `<core-home>/skills-registry.json` and the installed code is `<core-home>/lib/registry/`.
