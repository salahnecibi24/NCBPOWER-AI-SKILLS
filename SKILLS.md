# Skills

This package contains **87 skill directories**: **81 active skills** and **6 retired compatibility aliases**.

Each active skill follows the Agent Skills convention: a directory under `skills/` with a `SKILL.md` file. The same directories work in DSH, Claude Code, Codex, and other Agent Skills-compatible hosts. Active skills are model-invocable, but the global approval gate still requires the agent to propose and explain a skill before loading it.

The skill catalog can be installed with the Agent Skills CLI:

```powershell
npx skills add salahnecibi24/NCBPOWER-AI-SKILLS -g -a '*' --copy
```

That route installs the skill folders only. The full installer also installs the host-neutral core, the project bootstrap, and the license texts. See [COMPATIBILITY.md](COMPATIBILITY.md).

## Bundled libraries

| Library | Skills | Upstream | License |
|---|---:|---|---|
| Matt Pocock Skills | 27 | https://github.com/mattpocock/skills | MIT |
| Emil Kowalski Skills | 16 | https://github.com/emilkowalski/skills | MIT |
| Taste Skill | 2 | https://github.com/Leonxlnx/taste-skill | MIT |
| Impeccable | 1 | https://github.com/pbakaus/impeccable | Apache-2.0 |
| Cloudflare Security Audit | 1 | https://github.com/cloudflare/security-audit-skill | MIT |
| Rust Skills / OpenSpec | 33 | https://github.com/full-stack-skills/rust-skills | Apache-2.0 |
| NCBPOWER custom skills | 1 | This repository | MIT |
| NCBPOWER compatibility aliases | 6 | This repository | MIT |

Source versions and commits are in [core/memory/SKILL_LIBRARIES.md](core/memory/SKILL_LIBRARIES.md) and the generated [core/skills-registry.json](core/skills-registry.json). License texts and attribution are in [THIRD_PARTY.md](THIRD_PARTY.md) and [licenses/](licenses/). Registry schema, risk, integrity, and context cost are documented in [REGISTRY.md](REGISTRY.md); routing signals and confidence are in [ROUTING.md](ROUTING.md).

## Matt Pocock skills (27)

`ask-matt`, `codebase-design`, `code-review`, `diagnosing-bugs`, `domain-modeling`, `grill-me`, `grill-with-docs`, `grilling`, `handoff`, `implement`, `implement-spec`, `improve-codebase-architecture`, `pr`, `prototype`, `research`, `retro`, `setup-matt-pocock-skills`, `tdd`, `teach`, `to-questionnaire`, `to-spec`, `to-tickets`, `triage`, `wait-what`, `wayfinder`, `wizard`, `writing-for-agents`.

## Emil Kowalski skills (16)

`animate-expo`, `animation-vocabulary`, `apple-design`, `ask-emil`, `ask-sonner`, `break-ui`, `choreograph`, `emil-design-eng`, `fix-layout-shift`, `gestures`, `improve-animations`, `learn-taste`, `mobile-native`, `pick-ui-library`, `ui-research`, `write-swift`.

Emil's `prototype` is not installed because Matt's `prototype` is the canonical version in this package.

## Taste Skill (2)

`design-taste-frontend`, `taste-copywriting`.

## Impeccable (1)

`impeccable`. Its script references are relative to the skill folder (`<skill-base-dir>/scripts`), so the skill works outside DSH. The optional DeepSeek Harness hook bundle remains at `skills/impeccable/dsh-plugin/`.

## Cloudflare Security Audit (1)

`security-audit`. This is guidance by default; a full audit runs only when explicitly requested.

## Rust Skills (29)

`rust-api-design`, `rust-by-example`, `rust-cargo-build`, `rust-cli`, `rust-code-review`, `rust-concurrency`, `rust-crate-discovery`, `rust-database`, `rust-dependencies`, `rust-documentation`, `rust-embedded`, `rust-http-client`, `rust-java-migration`, `rust-java-migration-testing`, `rust-lombok-macros`, `rust-macros`, `rust-module-layout`, `rust-observability`, `rust-performance`, `rust-semver`, `rust-stable`, `rust-stdlib`, `rust-style-clippy`, `rust-testing`, `rust-uniffi-building`, `rust-unsafe-ffi`, `rust-web`, `rust-web-security`, `rust-workspace`.

## OpenSpec (4)

`openspec-apply-change`, `openspec-archive-change`, `openspec-explore`, `openspec-propose`.

## NCBPOWER custom skills (1)

`skill-scout`. A host-neutral workflow plus optional DSH integration for pre-task routing. The optional DSH plugin in `skills/skill-scout/dsh-plugin/` adds the deterministic `skill_route` tool, an optional routing-only `skill_scout` child with no skill catalog or loader, and a self-scoped guard that blocks skill-body loading and general tool use in the child. The child's persona, tools, and guard do not apply to the lead agent. See `skills/skill-scout/SKILL.md`.

## Retired compatibility aliases (6)

These are hidden from the model and remain available as user invocation shims.

| Old name | Replacement |
|---|---|
| `animate` | `emil-design-eng` |
| `animation-performance` | `improve-animations performance` |
| `find-animation-opportunities` | `improve-animations find` |
| `remove-animations` | `improve-animations remove` |
| `review-animations` | `improve-animations review` |
| `interrupt-ui` | `improve-animations interrupt` |

## Approvals and primary skills

- All active skills are visible to the model; retired aliases are not.
- The agent must explain a skill and wait for approval before loading it, except for a direct `/name` request, explicit request, "automatic" mode, or a sub-skill of an approved skill.
- When the host exposes `skill_route` or `skill_scout`, the root agent runs it before task work; the shortlist still needs approval, and only listed skills may be loaded. `skill_route` is deterministic and metadata-only; `skill_scout` is optional. The user can explicitly skip the routing step. The optional DSH plugin is in `skills/skill-scout/dsh-plugin/`.
- One primary skill per stage. For design, never use `design-taste-frontend` and `impeccable` as primaries in the same pass.
- `prototype` is Matt's version. `security-audit` is guidance by default; a full audit is explicit.
- For skill routing, see [core/AGENTS.md](core/AGENTS.md) and `docs/agents/skills.md` in each bootstrapped project.

## Scope

This distribution does not include the duplicate legacy skill copies, the HyperFrames video bundle, GitNexus, or the Vercel `find-skills` utility. Those may be installed separately by a project that needs them.

## Inspect or extend

- Read `skills/<name>/SKILL.md` for a specific skill.
- Read [CONTRIBUTING.md](CONTRIBUTING.md) before adding or updating one.
- Keep source records current in [core/memory/SKILL_LIBRARIES.md](core/memory/SKILL_LIBRARIES.md), [THIRD_PARTY.md](THIRD_PARTY.md), and [licenses/](licenses/).
