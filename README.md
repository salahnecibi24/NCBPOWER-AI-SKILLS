# NCBPOWER AI SKILLS

**A reusable, approval-first skill and governance system for any coding agent.**

NCBPOWER AI SKILLS is not a hosted service or a framework. It is a host-neutral set of local instructions, a deterministic project bootstrap, a safe installer, a local governance engine, and a curated Agent Skills catalog. The same library works in DeepSeek Harness (DSH), Claude Code, Codex, and any other agent that loads a Markdown instruction file and can discover or read `SKILL.md` files. Node.js is required for the installer, bootstrap, and governance tools.

The repository contains **81 active skills**, **6 retired compatibility aliases**, a host-neutral Global Agent Constitution, a Design and Coding Constitution, a workflow for existing projects, memory templates, and install adapters for DSH, Claude Code, Codex, and arbitrary agents. All NCBPOWER-authored documentation and instructions are in English; a small number of upstream reference and test files include non-English Unicode examples to exercise internationalization. The installed assistant still replies in the user's language.

## Contents

- [Why this exists](#why-this-exists)
- [At a glance](#at-a-glance)
- [Agent compatibility](#agent-compatibility)
- [Quick start](#quick-start)
- [What gets installed](#what-gets-installed)
- [How a session runs](#how-a-session-runs)
- [Included skills](#included-skills)
- [Documentation](#documentation)
- [Design choices](#design-choices)
- [Limitations](#limitations)
- [Testing](#testing)
- [License](#license)
- [Repository layout](#repository-layout)

## Why this exists

Agent systems fail in predictable ways: skills load when they do not fit, new projects get inconsistent instructions, existing projects get redesigned without being asked, and code grows without a shared standard. NCBPOWER AI SKILLS makes those decisions explicit:

- Skills are proposed and explained before use.
- New projects receive project instructions automatically.
- Existing projects use a short work-type intake before a skill is chosen.
- Design and code follow one written floor, including language-specific rules.
- Memory is plain Markdown with one source of truth.
- The governance layer belongs to your agent, not to one vendor.

## At a glance

| Part | What it does |
|---|---|
| Global Agent Constitution | Priority, skill approval gate, automatic bootstrap, routing, memory, safety, existing-project intake |
| Design and Coding Constitution | Duplication, sensitive data, code protection, deliberate design, performance, resistance to AI clichés |
| Language appendix | 11 language/framework profiles and a rule for other languages |
| Existing-project constitution | Asks what kind of work is needed, then maps the answer to a skill |
| Bootstrap script | Creates `AGENTS.md` and `docs/agents/` in a new project |
| Installer | Installs the core and skills for DSH, Claude Code, Codex, or a generic agent with safe merge, dry-run, managed instruction blocks, backups, protected user memory, and symlink checks |
| Governance engine | Local policy evaluation with four modes, tool and skill permissions, project scope, sensitive and destructive operation checks, scoped approvals, redaction, and a hash-chained audit log |
| DSH governance plugin (optional) | A Host plugin at `core/integrations/dsh-governance` that evaluates DSH tool calls through `tools/pre-execute` and uses `tools.guard` for hard denials. The installer copies it but does not enable it. |
| Skill catalog | Matt Pocock, Emil Kowalski, Taste, Impeccable, Cloudflare Security Audit, Rust/OpenSpec, and NCBPOWER custom |
| Skill Scout (optional) | Catalog-only routing child and DSH plugin for pre-task skill approval; instruction-enforced |
| Agent Skills CLI support | Skill-only installation into the agents supported by `npx skills` |
| Tests | Exercises the installer, safe merge, force backups, instruction blocks, profiles, bootstrap, generated files, policy decisions, approvals, audit integrity, and a simulated DSH Host call path |

## Agent compatibility

| Agent | Install command | Core | Global instruction file | Skills |
|---|---|---|---|---|
| DeepSeek Harness (default) | `node scripts/install.mjs` | `~/.dsh` | `~/.dsh/AGENTS.md` | `~/.dsh/skills` |
| Claude Code | `node scripts/install.mjs --agent claude-code` | `~/.ncbpower` | managed block in `~/.claude/CLAUDE.md` | `~/.claude/skills` |
| Codex | `node scripts/install.mjs --agent codex` | `~/.ncbpower` | managed block in `~/.codex/AGENTS.md` | `~/.agents/skills` |
| Any other agent | `node scripts/install.mjs --agent generic --instructions-file <file> --skills-dir <dir>` | `~/.ncbpower` by default | the file you name | the directory you name |

The core and skills are host-neutral. The installer only adapts the core path, the native instruction file, and the skills directory. Use `--core-home` to share one core between hosts, `--home` to test paths, and `--dsh-home` to keep a custom DSH home.

Project instructions are portable too. The bootstrap always creates `AGENTS.md`, and the Global Agent Constitution tells every agent to read both `AGENTS.md` and `CLAUDE.md` when they exist, even if the host normally loads a different filename. See [COMPATIBILITY.md](COMPATIBILITY.md) for the full model and the skills-only route.

The approval gate is advisory unless a host hook is installed. DSH has an optional governance plugin that evaluates tool calls and skill loads against `<core-home>/config/governance.policy.json`. Claude Code, Codex, and generic hosts remain advisory in this release. See [GOVERNANCE.md](GOVERNANCE.md) for the policy, modes, approvals, audit format, and limitations.

## Quick start

Requirements: Node.js 18 or newer for the installer and bootstrap. Git for cloning. No agent-specific runtime is required to install the files.

```powershell
git clone https://github.com/salahnecibi24/NCBPOWER-AI-SKILLS.git
cd NCBPOWER-AI-SKILLS
node scripts/install.mjs --dry-run
node scripts/install.mjs
```

That is the existing DSH behavior. For another built-in profile:

```powershell
node scripts/install.mjs --agent claude-code --dry-run
node scripts/install.mjs --agent claude-code

node scripts/install.mjs --agent codex --dry-run
node scripts/install.mjs --agent codex
```

For an arbitrary agent with a global instruction file and a skill directory:

```powershell
node scripts/install.mjs --agent generic `
  --instructions-file "$HOME\.my-agent\GLOBAL.md" `
  --skills-dir "$HOME\.my-agent\skills"
```

Start a new agent session after installation so the instruction file is reloaded.

Existing payload files and skill directories are treated as a **safe merge**: missing files and skills are added, while existing ones are skipped. `memory/PREFERENCES.md`, `memory/PROJECTS.md`, and `config/governance.policy.json` are protected: they are created when missing but never replaced, even with `--force`. The installer refuses to write through symbolic links below the core, skill, or instruction roots. For Claude Code, Codex, and generic installs, an existing host instruction file is never replaced: the installer appends or refreshes a managed NCBPOWER block and backs the file up first. DSH's default core `AGENTS.md` is a payload file and follows payload rules. Use `--force` to replace other payload files or skill directories and to refresh a block after review. To target a custom DSH home:

```powershell
node scripts/install.mjs --dsh-home "D:\dsh-home"
node scripts/install.mjs --dsh-home "D:\dsh-home" --force
node scripts/install.mjs --help
```

### Skills-only route

If your agent already supports Agent Skills and you only need the skill folders, the official skills CLI can copy them into the agents it supports:

```powershell
npx skills add salahnecibi24/NCBPOWER-AI-SKILLS -g -a '*' --copy
```

This route does not install the NCBPOWER core, project bootstrap, memory templates, or managed instruction block. Use the full installer when you want the governed system. See [COMPATIBILITY.md](COMPATIBILITY.md) for guidance on combining both routes.

## What gets installed

| Profile | Core | Native instruction integration | Skill directory |
|---|---|---|---|
| `dsh` | `~/.dsh/AGENTS.md`, `memory/`, `bootstrap/`, `scripts/` | The core `AGENTS.md` is the global instruction file | `~/.dsh/skills/` |
| `claude-code` | `~/.ncbpower/` | Managed block in `~/.claude/CLAUDE.md` | `~/.claude/skills/` |
| `codex` | `~/.ncbpower/` | Managed block in `~/.codex/AGENTS.md` | `~/.agents/skills/` |
| `generic` | `--core-home` or `~/.ncbpower/` | Managed block in the file named by `--instructions-file` | The directory named by `--skills-dir` |

The core contains `AGENTS.md`, the constitution and memory files, the bootstrap templates, the bootstrap script, the governance engine, the default policy, the optional DSH governance integration, and the license texts. The skill directory contains 87 skill folders: 81 active skills and 6 retired aliases.

The managed block is delimited by:

```text
<!-- NCBPOWER-AI-SKILLS:START -->
...
<!-- NCBPOWER-AI-SKILLS:END -->
```

It points to the absolute core path, the project bootstrap, and the active skill directory. Other content in the native instruction file is left in place. Use `--force` to refresh an existing block.

Backups go to:

- `<core-home>/.ncbpower-backups/<timestamp>/` for payload files and skill directories;
- `<instruction-file>.ncbpower-backup-<timestamp>` for an instruction file.

DSH keeps the v1 layout by default: its core is `~/.dsh`. Claude Code, Codex, and generic agents use the shared `~/.ncbpower` core. See [INSTALL.md](INSTALL.md) for the full installation, update, verification, and rollback instructions.

## How a session runs

1. The host loads its native instruction file. For DSH that is `<core>/AGENTS.md`; for other profiles it is an instruction file containing the managed block that points to `<core>/AGENTS.md`.
2. The agent reads the Global Agent Constitution and, at the start of work, reads the project's `AGENTS.md` and `CLAUDE.md` when present. A project without either file triggers the automatic bootstrap.
3. In a new project, the agent runs the bootstrap and creates the project instructions.
4. In an existing project, the agent reads the project first. If the request does not state what kind of work is needed, it asks one multi-select question: design, modification, bug fix, security, review, performance, restructuring, documentation/setup, research, or unsure.
5. After the work type is known, the root agent runs the host's `skill_scout` tool when available, or proposes the primary and supporting skill directly otherwise; it explains the shortlist and waits for approval.
6. Work follows the Global Design and Coding Constitution, the project instructions, and the relevant language profile.

The skill approval gate applies unless the user typed a skill name directly, explicitly requested the skill or automatic mode, or a sub-skill belongs to an approved primary skill. The agent must explain any deviation. If a host has no native skill tool, the agent can read the chosen `SKILL.md` and its references after approval. The optional `skill_scout` step can be skipped only when the user explicitly asks.

## Included skills

The package contains:

| Source | Skills | License |
|---|---:|---|
| Matt Pocock Skills 1.3.2 | 27 | MIT |
| Emil Kowalski Skills | 16 | MIT |
| Taste Skill 2.6.0 | 2 | MIT |
| Impeccable 4.13.22 | 1 | Apache-2.0 |
| Cloudflare Security Audit | 1 | MIT |
| Rust Skills / OpenSpec | 33 | Apache-2.0 |
| NCBPOWER custom (including the `skill-scout` DSH plugin) | 1 | MIT |
| NCBPOWER compatibility aliases | 6 | MIT |

The full list, retired-name map, and source commits are in [SKILLS.md](SKILLS.md) and [core/memory/SKILL_LIBRARIES.md](core/memory/SKILL_LIBRARIES.md). Third-party attribution and license texts are in [THIRD_PARTY.md](THIRD_PARTY.md) and [licenses/](licenses/). The Impeccable skill's script references are agent-relative (`<skill-base-dir>/scripts`), and its optional DeepSeek Harness hook bundle remains in the skill folder. The NCBPOWER-authored `skill-scout` skill packages an optional DSH plugin at `skills/skill-scout/dsh-plugin/` for a catalog-only pre-task routing child.

## Documentation

- [AUDIT.md](AUDIT.md) — the Phase 1 repository and architecture audit.
- [COMPATIBILITY.md](COMPATIBILITY.md) — supported agents, the core-plus-adapter model, the generic route, and the skills CLI.
- [GOVERNANCE.md](GOVERNANCE.md) — policy modes, tool and skill permissions, approvals, audit, the optional DSH plugin, and limitations.
- [INSTALL.md](INSTALL.md) — profiles, managed instruction blocks, safe merge, force and backups, custom paths, verification, rollback.
- [USAGE.md](USAGE.md) — how the approval gate, bootstrap, existing-project intake, and skill routing work in practice.
- [ARCHITECTURE.md](ARCHITECTURE.md) — layers, execution flow, adapters, design decisions, and limitations.
- [SKILLS.md](SKILLS.md) — bundled skill catalog and retired aliases.
- [CONTRIBUTING.md](CONTRIBUTING.md) — adding skills, updating libraries, and validating changes.
- [SECURITY.md](SECURITY.md) — reporting and scope.
- [THIRD_PARTY.md](THIRD_PARTY.md) — upstream sources, versions, licenses, and modifications.
- [CHANGELOG.md](CHANGELOG.md) — release history.

## Design choices

- **One host-neutral core, thin adapters.** The constitution, memory, templates, and skills do not depend on one agent. Profiles only choose paths and the native instruction file.
- **Local by default.** No server, database, hosted control plane, or telemetry.
- **Safe install.** Existing payload files and skill directories are preserved unless the user explicitly asks to replace them. `memory/PREFERENCES.md`, `memory/PROJECTS.md`, and `config/governance.policy.json` are protected and are never replaced. Linked target paths are refused. A separate host instruction file is never replaced; only the managed block is appended or refreshed, with a backup. DSH's direct core `AGENTS.md` is a payload file and follows payload rules.
- **Portable project instructions.** `AGENTS.md` is canonical. The core tells any agent to read `AGENTS.md` and `CLAUDE.md` even when the host uses a different project instruction filename.
- **Explicit approval.** The model can discover all active skills but must explain and request approval before loading one.
- **One primary skill per stage.** Overlapping design or engineering skills are not stacked.
- **A written floor.** Project files may make the design/coding rules stricter, not weaker.
- **Human-readable source.** Constitutions, memory, and templates are Markdown; the scripts are plain Node.js.
- **English repository, user's language at runtime.** Documentation and custom instructions are English; the installed agent follows the user's language.
- **Two install routes.** The full installer governs a session; the Agent Skills CLI can install only the skill catalog where that is enough.

## Limitations

- Compatibility is instruction-level. The repository tests verify the installed layout and files; they do not launch DSH, Claude Code, Codex, or another host. The host must load its instruction file and follow it.
- The built-in profiles cover DSH, Claude Code, and Codex. Other hosts use the generic profile with a valid instruction file and skill directory, or the skills-only CLI. An agent whose global rules live only in a settings UI needs that block pasted into the UI.
- The automatic project bootstrap requires an agent that can run the installed Node.js script. An agent with no shell can still read the constitution and follow its rules, but it cannot create the project bootstrap files itself.
- The approval gate is a written policy, not an operating-system sandbox or a hard technical lock. It reduces variance; it is not a security boundary. The optional DSH governance plugin adds a local tool-path check when it is installed and enabled, but it is not a sandbox either.
- The optional `skill-scout` DSH plugin adds a dedicated routing tool, but the pre-task scout step is still instruction-level. Hosts that do not install the plugin keep the standard proposal gate.
- Host-level governance is implemented only for DSH in this release, and only when the optional `ncbpower-governance` plugin is installed and enabled. Claude Code, Codex, and generic hosts can use the `ncbpower` CLI and the instruction gate, but have no tool-hook integration here.
- Automatic project bootstrap is triggered by agent instructions, not by a background filesystem watcher.
- Installation targets that contain symbolic links below the core, skill, or instruction roots are refused. Replace the linked target with a real directory or file before installing.
- Upstream Impeccable/Taste hooks and provider plugins are not activated by the installer. Their skill files are included, and some skill folders may contain upstream plugin files; the Impeccable skill includes an optional DSH hook bundle. Follow each upstream README for optional integration.
- The skills-only CLI installs skill folders only. It does not install the core, the project bootstrap, the memory templates, or the license texts stored at the repository root. Use the full installer when those matter.
- Third-party skills keep their own scripts, dependencies, and behaviors. Review a skill before using it on sensitive work.
- The bundled upstream tests under `skills/security-audit` are not part of this repository's test command; `npm test` runs the installer and bootstrap tests only. Some upstream test fixtures and reference examples intentionally include non-English Unicode data for internationalization checks.

## Testing

```powershell
npm test
```

The test command runs the installer, governance, and DSH integration suites. They check help, dry-run, default DSH installation, safe merge, force backups, protected user memory and policy, symlink refusal, the bootstrap, generated project files, the Claude Code profile, the Codex profile, the generic profile, managed instruction blocks, four policy modes, tool and skill permissions, approval scopes, expiry and revocation, redaction, audit chain verification and tamper detection, the DSH mapping, and a simulated DSH Host call path. The tests do not need network access and do not launch a real agent host.

## License

Custom NCBPOWER content is MIT licensed; see [LICENSE](LICENSE). Bundled third-party skills remain under their upstream licenses; see [THIRD_PARTY.md](THIRD_PARTY.md). NCBPOWER is not affiliated with DeepSeek, Matt Pocock, Emil Kowalski, Taste Skill, Impeccable, Cloudflare, or the Rust Skills maintainers.

## Repository layout

```text
.
├─ README.md, AUDIT.md, GOVERNANCE.md
├─ COMPATIBILITY.md, INSTALL.md, USAGE.md, ARCHITECTURE.md, SKILLS.md
├─ CONTRIBUTING.md, SECURITY.md, THIRD_PARTY.md, CHANGELOG.md
├─ LICENSE, package.json, .gitignore
├─ core/
│  ├─ AGENTS.md
│  ├─ memory/
│  ├─ bootstrap/templates/
│  ├─ scripts/          # bootstrap-project.mjs, ncbpower.mjs
│  ├─ lib/governance/   # policy, risk, approvals, audit, engine
│  ├─ config/governance.policy.json
│  └─ integrations/dsh-governance/
├─ skills/       # 81 active skills + 6 retired aliases
├─ licenses/     # third-party license texts
├─ scripts/install.mjs
├─ tests/install.test.mjs, governance.test.mjs, dsh-governance.test.mjs
└─ .github/workflows/ci.yml
```
