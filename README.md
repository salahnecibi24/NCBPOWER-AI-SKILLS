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
- [Registry and skill routing](#registry-and-skill-routing)
- [Context and memory](#context-and-memory)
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
| Installer | Installs the core and skills for DSH, Claude Code, Codex, or a generic agent with safe merge, dry-run, managed instruction blocks, backups, protected user memory, symlink checks, split core/host manifests, host-isolated transactions, legacy migration, rollback, upgrade, uninstall, and selective components |
| Governance engine | Local policy evaluation with four modes, tool and skill permissions, project scope, sensitive and destructive operation checks, scoped approvals, redaction, and a hash-chained audit log |
| DSH governance plugin (optional) | A Host plugin at `core/integrations/dsh-governance` that evaluates DSH tool calls through `tools/pre-execute` and uses `tools.guard` for hard denials. The installer copies it but does not enable it. |
| Skill catalog | Matt Pocock, Emil Kowalski, Taste, Impeccable, Cloudflare Security Audit, Rust/OpenSpec, and NCBPOWER custom |
| Skill registry | Generated `core/skills-registry.json` with source/commit/license provenance, risk, requirements, context cost, integrity hashes, and retired aliases |
| Deterministic skill router | Local metadata-only router with confidence, uncertainty, conflict/overlap, cache, and no skill-body loading; CLI and optional DSH tool |
| Context loader | Progressive context levels 0–3, explicit token budgets, deterministic reference ranking, integrity checks, and duplicate-instruction evidence |
| Memory 2.0 | Separated global/project layers, versioned hash manifest, lexical retrieval, duplicate/conflict/secret evidence, and safe dry-run migration |
| Skill Scout (optional) | Deterministic `skill_route` tool, optional catalog-only routing child, and a scoped guard; DSH plugin remains opt-in |
| Agent Skills CLI support | Skill-only installation into the agents supported by `npx skills` |
| Benchmark and supply-chain checks | Deterministic routing/governance/context fixtures, 174 generated routing perturbations, 28 extended multilingual cases, optional latency samples, a recorded mock provider, a guarded local external-provider path, registry skill-tree verification, and a supply-chain/third-party capability audit |
| Tests | Exercises the installer, safe merge, force backups, instruction blocks, profiles, bootstrap framework and workspace detection, split core/host manifests, multi-host isolation and legacy migration, transactional rollback, recovery, uninstall, policy decisions, approvals, audit integrity, registry skill-tree integrity, multilingual deterministic routing, context levels and budgets, memory layers, manifests, retrieval, conflicts, secret scanning, migration, generated/extended benchmarks, supply-chain and third-party auditing, a simulated DSH Host call path, and the optional routing plugin handlers |

## Agent compatibility

| Agent | Install command | Core | Global instruction file | Skills |
|---|---|---|---|---|
| DeepSeek Harness (default) | `node scripts/install.mjs` | `~/.dsh` | `~/.dsh/AGENTS.md` | `~/.dsh/skills` |
| Claude Code | `node scripts/install.mjs --agent claude-code` | `~/.ncbpower` | managed block in `~/.claude/CLAUDE.md` | `~/.claude/skills` |
| Codex | `node scripts/install.mjs --agent codex` | `~/.ncbpower` | managed block in `~/.codex/AGENTS.md` | `~/.agents/skills` |
| Any other agent | `node scripts/install.mjs --agent generic --instructions-file <file> --skills-dir <dir>` | `~/.ncbpower` by default | the file you name | the directory you name |

The core and skills are host-neutral. The installer only adapts the core path, the native instruction file, and the skills directory. Use `--core-home` to share one core between hosts, `--home` to test paths, and `--dsh-home` to keep a custom DSH home.

Project instructions are portable too. The bootstrap always creates `AGENTS.md`, and the Global Agent Constitution tells every agent to read both `AGENTS.md` and `CLAUDE.md` when they exist, even if the host normally loads a different filename. See [COMPATIBILITY.md](COMPATIBILITY.md) for the full model and the skills-only route.

The approval gate is advisory unless a host hook is installed. DSH has an optional governance plugin that evaluates tool calls and skill loads against `<core-home>/config/governance.policy.json`, and an optional Skill Scout routing plugin with a scoped guard. Claude Code, Codex, and generic hosts remain advisory in this release; they can use the local router CLI. See [GOVERNANCE.md](GOVERNANCE.md) and [ROUTING.md](ROUTING.md) for the policy, modes, approvals, audit format, routing contract, and limitations.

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

Maintenance uses the shared core manifest at `<core-home>/.ncbpower-install.json` and one host manifest per agent under `<core-home>/.ncbpower-install.hosts/`:

```powershell
node scripts/install.mjs --verify
node scripts/install.mjs --upgrade
node scripts/install.mjs --list-transactions
node scripts/install.mjs --rollback
node scripts/install.mjs --uninstall
```

Use the same profile and core-home flags as the original install. The host manifest supplies the skill directory and instruction file for verification, rollback, and uninstall, while the core manifest covers the files shared by every installed agent. `--upgrade` updates managed files that are unchanged since the last install, preserves modified files, keeps the components recorded in the manifest by default, and runs the legacy-home token migration. `--rollback` restores the latest transaction, and `--recover` repairs an interrupted transaction. `--component core|skills|instructions` and `--skill <id>` restrict an install, upgrade, or uninstall.

Installing Codex and Claude Code into the same home now gives them one shared `~/.ncbpower` core and two independent host manifests, skill directories, and transactions. Uninstalling or rolling back one host keeps the shared core while another host still uses it; removing the core explicitly is refused in that state. A pre-2.3.0 combined schema-1 manifest is split on the next mutating operation, with the original kept as `.ncbpower-install.legacy-v1.json`.

Existing payload files and skill directories are treated as a **safe merge**: missing files and skills are added, while existing ones are skipped. `memory/PREFERENCES.md`, `memory/PROJECTS.md`, and `config/governance.policy.json` are protected: they are created when missing but never replaced, even with `--force`. The installer refuses to write through symbolic links below the core, skill, or instruction roots. For Claude Code, Codex, and generic installs, an existing host instruction file is never replaced: the installer appends or refreshes a managed NCBPOWER block and backs the file up first. DSH's default core `AGENTS.md` is a payload file and follows payload rules. Use `--upgrade` to update managed files that are unchanged while preserving edits, or `--force` to replace other payload files or skill directories and to refresh a block after review. To target a custom DSH home:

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
| `dsh` | `~/.dsh/AGENTS.md`, `memory/`, `bootstrap/`, `scripts/`, `lib/`, `config/`, `integrations/`, `skills-registry.json` | The core `AGENTS.md` is the global instruction file | `~/.dsh/skills/` |
| `claude-code` | `~/.ncbpower/` | Managed block in `~/.claude/CLAUDE.md` | `~/.claude/skills/` |
| `codex` | `~/.ncbpower/` | Managed block in `~/.codex/AGENTS.md` | `~/.agents/skills/` |
| `generic` | `--core-home` or `~/.ncbpower/` | Managed block in the file named by `--instructions-file` | The directory named by `--skills-dir` |

The core contains `AGENTS.md`, the constitution and memory files, the bootstrap templates, the bootstrap script, the governance engine, the default policy, the skill registry and router, the context loader, the Memory 2.0 tools, the optional DSH governance integration, the routing adapter guidance, and the license texts. The skill directory contains 87 skill folders: 81 active skills and 6 retired aliases. The installer also maintains `<core-home>/.ncbpower-install.json` for the shared core, `<core-home>/.ncbpower-install.hosts/` for per-host manifests, and transaction records under `<core-home>/.ncbpower-transactions/`.

The managed block is delimited by:

```text
<!-- NCBPOWER-AI-SKILLS:START -->
...
<!-- NCBPOWER-AI-SKILLS:END -->
```

It points to the absolute core path, the project bootstrap, and the active skill directory. Other content in the native instruction file is left in place. Use `--force` or `--upgrade` to refresh an existing block.

Backups go to:

- `<core-home>/.ncbpower-backups/<timestamp>/` for payload files and skill directories;
- `<instruction-file>.ncbpower-backup-<timestamp>` for an instruction file;
- `<core-home>/.ncbpower-install.json` for the shared core manifest, `<core-home>/.ncbpower-install.hosts/host-<id>.json` for each host manifest, and `<core-home>/.ncbpower-transactions/core/<id>/` or `<core-home>/.ncbpower-transactions/hosts/<host-id>/<id>/` for the transaction journal, manifest snapshot, and uninstall snapshots. These installer records remain after uninstall so a later `--rollback` can restore the uninstalled state.

DSH keeps the v1 layout by default: its core is `~/.dsh`. Claude Code, Codex, and generic agents use the shared `~/.ncbpower` core. See [INSTALL.md](INSTALL.md) for the full installation, update, verification, and rollback instructions.

## How a session runs

1. The host loads its native instruction file. For DSH that is `<core>/AGENTS.md`; for other profiles it is an instruction file containing the managed block that points to `<core>/AGENTS.md`.
2. The agent reads the Global Agent Constitution and, at the start of work, reads the project's `AGENTS.md` and `CLAUDE.md` when present. A project without either file triggers the automatic bootstrap.
3. In a new project, the agent runs the bootstrap and creates the project instructions.
4. In an existing project, the agent reads the project first. If the request does not state what kind of work is needed, it asks one multi-select question: design, modification, bug fix, security, review, performance, restructuring, documentation/setup, research, or unsure.
5. After the work type is known, the root agent runs the deterministic `skill_route` tool when available, or the host's `skill_scout` tool, or proposes the primary and supporting skill directly otherwise; it explains the shortlist and waits for approval.
6. After approval, the agent loads the skill body and then only the references the task needs (levels 0–3, with a reported budget). Work follows the Global Design and Coding Constitution, the project instructions, and the relevant language profile.

The skill approval gate applies unless the user typed a skill name directly, explicitly requested the skill or automatic mode, or a sub-skill belongs to an approved primary skill. The agent must explain any deviation. If a host has no native skill tool, the agent can read the chosen `SKILL.md` and its references after approval. The optional routing step can be skipped only when the user explicitly asks. The router never loads a skill body; approval still covers only the named skills.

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

The full list, retired-name map, and source commits are in [SKILLS.md](SKILLS.md), [core/skills-registry.json](core/skills-registry.json), and [core/memory/SKILL_LIBRARIES.md](core/memory/SKILL_LIBRARIES.md). Third-party attribution and license texts are in [THIRD_PARTY.md](THIRD_PARTY.md) and [licenses/](licenses/). The Impeccable skill's script references are agent-relative (`<skill-base-dir>/scripts`), and its optional DeepSeek Harness hook bundle remains in the skill folder. The NCBPOWER-authored `skill-scout` skill packages an optional DSH plugin at `skills/skill-scout/dsh-plugin/` with a deterministic `skill_route` tool, an optional routing-only child with no skill catalog or loader, and a self-scoped guard.

## Registry and skill routing

The registry is generated from `registry/sources.json`, `registry/taxonomy.json`, and the skill folders. It records provenance, licenses, risk, requirements, context cost, integrity hashes, and the retired-alias map. See [REGISTRY.md](REGISTRY.md).

The deterministic router reads only registry metadata. It returns one primary skill plus at most two supporting skills, with confidence, uncertainty, overlap/conflict information, cache metadata, and a `skillBodiesLoaded: 0` guarantee. See [ROUTING.md](ROUTING.md).

```powershell
node "<core-home>/scripts/ncbpower.mjs" registry validate
node "<core-home>/scripts/ncbpower.mjs" registry verify --skills-dir "<skills-dir>"
node "<core-home>/scripts/ncbpower.mjs" route --task "Review this Rust code for unsafe" --json
```

In this repository checkout, `<core-home>` is `core`.

The optional DSH plugin adds `skill_route`, the `skill_scout` routing child, and a scoped guard. Claude Code, Codex, and generic hosts use the instruction+CLI adapter; no non-DSH hook is implemented. The approval gate remains authoritative in every host.

## Context and memory

The context loader loads a selected skill at levels 0–3. Level 0 is registry metadata only and never reads the skill body; level 1 is `SKILL.md`; level 2 adds task-relevant references; level 3 adds all references within an explicit budget. Every result reports bytes, estimated tokens, remaining budget, omitted references, and a stable metadata/body prefix hash.

```powershell
node "<core-home>/scripts/ncbpower.mjs" context load --skill tdd --level 1 --task "write tests first" --json
node "<core-home>/scripts/ncbpower.mjs" context duplicates --files "one.md,two.md"
```

Memory 2.0 keeps global and project layers separate and adds a versioned hash manifest, lexical search, duplicate/conflict/secret evidence, and a dry-run migration that backs up before applying. It stays plain Markdown and uses no database or embeddings.

```powershell
node "<core-home>/scripts/ncbpower.mjs" memory layers --project <project>
node "<core-home>/scripts/ncbpower.mjs" memory search --query "skill approval"
node "<core-home>/scripts/ncbpower.mjs" memory scan
node "<core-home>/scripts/ncbpower.mjs" memory migrate
```

See [CONTEXT.md](CONTEXT.md) and [MEMORY.md](MEMORY.md) for levels, budgets, evidence formats, commands, measurements, and limits. The context loader is a local CLI/library and is not automatically wired into the DSH tool pipeline in this release.

## Benchmarks and supply-chain checks

The deterministic benchmark runs a fixed routing fixture (27 recommendation cases, 2 no-match cases, and 2 alias cases), 174 generated perturbations of those briefs, a 28-case Arabic/French/English/mixed routing fixture, a 29-case governance fixture over five groups, and two skills at context levels 0–3. It writes a machine-readable report with the registry hash, fixture results, approval interruptions, and security-regression counts. `--performance` adds measured routing and context latency samples.

```powershell
npm run benchmark
npm run benchmark:mock
node scripts/benchmark.mjs --json --out benchmark-report.json
```

A provider run is opt-in. `--provider mock` reads recorded responses from `benchmarks/mock-provider.json`; it is a fixture, not a model, and deliberately includes errors to show that differences are measured. `--provider external` refuses to run unless `--allow-provider`, `--provider-command`, and `--provider-model` are supplied. The external wrapper is a local Node.js script that receives the routing tasks as JSON on stdin and returns predictions as JSON on stdout. The report records the provider name, model, redacted config, config hash, and results, but not raw task text.

No real-provider or network benchmark is run by this repository's tests. The supply-chain suite checks that the package and bundled manifests have no dependencies, keeps the Node.js 18 floor, guards the installed runtime, installer, registry builder, and audit script against network/process imports, verifies registry skill trees, and audits source licenses, provenance pins, and static third-party script capabilities. See [BENCHMARK.md](BENCHMARK.md) for fixtures, recorded results, and live-validation limits, and [SECURITY.md](SECURITY.md) for the supply-chain scope.

## Documentation

- [AUDIT.md](AUDIT.md) — the Phase 1 repository and architecture audit, with later phase status.
- [COMPATIBILITY.md](COMPATIBILITY.md) — supported agents, the core-plus-adapter model, the generic route, and the skills CLI.
- [GOVERNANCE.md](GOVERNANCE.md) — policy modes, tool and skill permissions, approvals, audit, the optional DSH plugin, and limitations.
- [REGISTRY.md](REGISTRY.md) — registry schema, provenance, risk, integrity, context cost, and update workflow.
- [ROUTING.md](ROUTING.md) — deterministic routing signals, scoring, confidence, cache, host adapters, and limits.
- [CONTEXT.md](CONTEXT.md) — context levels, budgets, reference ranking, cache-friendly ordering, duplicate detection, and measurements.
- [MEMORY.md](MEMORY.md) — memory layers, manifest hashing, lexical retrieval, conflict/secret evidence, and safe migration.
- [INSTALL.md](INSTALL.md) — profiles, managed instruction blocks, safe merge, manifest and transactions, upgrade, selective install, verification, rollback, and uninstall.
- [USAGE.md](USAGE.md) — how the approval gate, bootstrap, existing-project intake, and skill routing work in practice.
- [ARCHITECTURE.md](ARCHITECTURE.md) — layers, execution flow, adapters, design decisions, and limitations.
- [SKILLS.md](SKILLS.md) — bundled skill catalog and retired aliases.
- [CONTRIBUTING.md](CONTRIBUTING.md) — adding skills, updating libraries, and validating changes.
- [SECURITY.md](SECURITY.md) — reporting and scope.
- [THIRD_PARTY.md](THIRD_PARTY.md) — upstream sources, versions, licenses, and modifications.
- [BENCHMARK.md](BENCHMARK.md) — deterministic fixtures, provider protocol, recorded results, and measurement limits.
- [CHANGELOG.md](CHANGELOG.md) — release history.

## Design choices

- **One host-neutral core, thin adapters.** The constitution, memory, templates, and skills do not depend on one agent. Profiles only choose paths and the native instruction file.
- **Local by default.** No server, database, hosted control plane, or telemetry.
- **Safe install.** Existing payload files and skill directories are preserved unless the user explicitly asks to replace them. `memory/PREFERENCES.md`, `memory/PROJECTS.md`, and `config/governance.policy.json` are protected and are never replaced. Linked target paths are refused. A separate host instruction file is never replaced; only the managed block is appended or refreshed, with a backup. DSH's direct core `AGENTS.md` is a payload file and follows payload rules.
- **Recoverable installation.** The installer records every managed target operation in a transaction journal before mutating the target, and writes a shared core manifest plus one manifest per host with roots, components, instruction metadata (including the managed-block SHA-256), package version, files, and SHA-256 hashes. A handled failure rolls back automatically; `--rollback` restores an earlier transaction; `--recover` repairs the newest interrupted transaction; `--verify` reports drift. Upgrade preserves managed files that the manifest shows as user-modified.
- **Portable project instructions.** `AGENTS.md` is canonical. The core tells any agent to read `AGENTS.md` and `CLAUDE.md` even when the host uses a different project instruction filename.
- **Explicit approval.** The model can discover all active skills but must explain and request approval before loading one.
- **One primary skill per stage.** Overlapping design or engineering skills are not stacked.
- **A written floor.** Project files may make the design/coding rules stricter, not weaker.
- **Human-readable source.** Constitutions, memory, and templates are Markdown; the scripts are plain Node.js.
- **Measured metadata, not vibes.** The registry carries provenance, risk, context cost, and integrity hashes; routing reports scores, confidence, uncertainty, and cache state without reading skill bodies.
- **Budgeted progressive context.** The loader starts with metadata, adds the body only after approval, ranks references lexically, and reports exactly what fit or was omitted. It never silently truncates a body.
- **Evidence-first memory.** Memory stays in Markdown with explicit layers; manifests, lexical retrieval, duplicate/conflict reports, secret scanning, and migration are local tools, not hidden writes.
- **English repository, user's language at runtime.** Documentation and custom instructions are English; the installed agent follows the user's language.
- **Two install routes.** The full installer governs a session; the Agent Skills CLI can install only the skill catalog where that is enough.
- **No runtime dependencies, no hidden network.** The package is private and dependency-free; its tests use local fixtures and never call a provider. Provider benchmarks require explicit authorization and a local wrapper.
- **Measured, not asserted.** The benchmark records routing, generated robustness, multilingual, approval, context-cost, latency, and security-regression numbers against the generated registry, and the supply-chain audit guards the installed surface against network/process imports and checks third-party script capabilities.

## Limitations

- Compatibility is instruction-level. The automated tests verify the installed layout and files; they do not launch DSH, Claude Code, Codex, or another host. A separate manual DSH run is recorded in [BENCHMARK.md](BENCHMARK.md); Claude Code live completion was blocked by account credit and Codex was unavailable. The host must load its instruction file and follow it.
- The built-in profiles cover DSH, Claude Code, and Codex. Other hosts use the generic profile with a valid instruction file and skill directory, or the skills-only CLI. An agent whose global rules live only in a settings UI needs that block pasted into the UI.
- The automatic project bootstrap requires an agent that can run the installed Node.js script. An agent with no shell can still read the constitution and follow its rules, but it cannot create the project bootstrap files itself.
- The approval gate is a written policy, not an operating-system sandbox or a hard technical lock. It reduces variance; it is not a security boundary. The optional DSH governance plugin adds a local tool-path check when it is installed and enabled, but it is not a sandbox either.
- The optional `skill-scout` DSH plugin adds a deterministic `skill_route` tool, an optional routing child, and a scoped guard. The guard is tested with simulated Host handlers but was not live-enabled in a DSH profile. Hosts that do not install the plugin use the CLI or keep the standard proposal gate.
- The router is deterministic but heuristic. Its confidence is not a probability, and its curated fixtures and generated perturbations are not a broad accuracy sample. It cannot validate the local project's actual stack, files, or permissions beyond the brief and optional hints.
- The benchmark uses authored and generated fixtures, not a representative sample of all tasks. The recorded mock provider is fixture data, not a model, and deliberately includes wrong predictions. One manual DSH run used `deepseek-v4-flash` and is recorded in [BENCHMARK.md](BENCHMARK.md); Claude Code live completion was blocked by account credit and Codex was unavailable. The external-provider path sends the base fixture tasks to a local wrapper the user supplies; it is an authorization gate, not a sandbox or a network policy.
- Supply-chain and third-party checks are static metadata, integrity, and capability scans. They are not a vulnerability scanner or a signature; they report script capabilities and provenance, not whether upstream code is safe.
- Project bootstrap framework and workspace detection is best-effort manifest/name detection. It does not validate that a framework is installed or infer one from arbitrary source files; review the generated instructions before relying on them.
- The registry's risk labels and integrity hashes are local author-assigned evidence, not a signature, a vulnerability scan, or a runtime sandbox. The Cloudflare Security Audit snapshot remains unpinned.
- The context loader is a local CLI/library. It is not automatically invoked by the DSH routing child or the host tool pipeline; the approval gate still precedes it. Token counts are byte-derived estimates, not tokenizer measurements, and reference ranking is lexical.
- Memory conflicts are detected with a lexical polarity heuristic; review the evidence before editing. The manifest is local integrity evidence, not a signature, and lexical retrieval is not semantic search.
- Host-level governance is implemented only for DSH in this release, and only when the optional `ncbpower-governance` plugin is installed and enabled. Claude Code, Codex, and generic hosts can use the `ncbpower` CLI and the instruction gate, but have no tool-hook integration here.
- Automatic project bootstrap is triggered by agent instructions, not by a background filesystem watcher.
- The core/host manifests and transaction journals are local integrity and recovery records, not signatures. `--rollback` defaults to the latest transaction for the current host that is not already rolled back; rolling an older transaction requires `--force`. The installer keeps backups and transaction records after uninstall so the uninstall can itself be rolled back. Uninstall or rollback of one host preserves the shared core while another host manifest references it.
- Shared core upgrades are performed by the host upgrade that runs them. Other host skill directories are not automatically upgraded with it; upgrade each installed host after a release that changes skill or core content.
- `--force` remains an explicit destructive update: it replaces non-protected managed files and skill directories after backup, including local edits that have not been preserved with `--upgrade`. `--uninstall` preserves protected user data and, without `--force`, modified managed files.
- Installation targets that contain symbolic links below the core, skill, or instruction roots are refused. Replace the linked target with a real directory or file before installing.
- Upstream Impeccable/Taste hooks and provider plugins are not activated by the installer. Their skill files are included, and some skill folders may contain upstream plugin files; the Impeccable skill includes an optional DSH hook bundle. Follow each upstream README for optional integration.
- The skills-only CLI installs skill folders only. It does not install the core, the project bootstrap, the memory templates, or the license texts stored at the repository root. Use the full installer when those matter.
- Third-party skills keep their own scripts, dependencies, and behaviors. Review a skill before using it on sensitive work.
- The bundled upstream tests under `skills/security-audit` are not part of this repository's test command. `npm test` runs this repository's installer, governance, registry, router, plugin, context, and memory suites. Some upstream test fixtures and reference examples intentionally include non-English Unicode data for internationalization checks.

## Testing

```powershell
npm test
```

The test command runs the installer, governance, DSH integration, registry, router, Skill Scout plugin, context, memory, benchmark, and supply-chain suites. The suite currently has **96 tests**. It checks help, dry-run, default DSH installation, safe merge, force backups, protected user memory and policy, symlink refusal, the bootstrap, framework and workspace detection, generated project files, the Claude Code profile, the Codex profile, the generic profile, split core/host manifest contents and hashes, Codex + Claude Code co-installation, upgrade/uninstall/rollback isolation, legacy migration, verification, upgrade adoption and replacement, legacy-token migration, selective component and skill operations, rollback, interrupted-transaction recovery, uninstall preservation, injected-failure rollback, managed instruction blocks, four policy modes, the balanced default, tool and skill permissions, approval scopes, expiry and revocation, redaction, audit chain verification and tamper detection, the DSH mapping, a simulated DSH Host call path, registry freshness, skill-tree integrity verification, multilingual routing and no-match behavior, confidence and uncertainty, aliases, cache invalidation, host adapters, the routing tool and guard handlers, lead-agent continuation after no-match, context levels 0–3, budgets, reference ranking, duplicate blocks, memory layers, manifests, lexical retrieval in Arabic/French/English/mixed text, conflicts, secret scanning, safe migration, deterministic benchmark repeatability, generated robustness and extended multilingual fixtures, optional latency samples, recorded-mock and guarded external-provider paths, zero-dependency and imported-network/process guards, the supply-chain audit, third-party script capability scanning, and a project root reached through a symlink. The tests do not need network access and do not launch a real agent host. CI runs the suite on Node.js 18, 20, 22, and 24 on Linux, Node.js 24 on Windows, and Node.js 24 on macOS.

## License

Custom NCBPOWER content is MIT licensed; see [LICENSE](LICENSE). Bundled third-party skills remain under their upstream licenses; see [THIRD_PARTY.md](THIRD_PARTY.md). NCBPOWER is not affiliated with DeepSeek, Matt Pocock, Emil Kowalski, Taste Skill, Impeccable, Cloudflare, or the Rust Skills maintainers.

## Repository layout

```text
.
├─ README.md, AUDIT.md, GOVERNANCE.md, REGISTRY.md, ROUTING.md
├─ CONTEXT.md, MEMORY.md, BENCHMARK.md
├─ COMPATIBILITY.md, INSTALL.md, USAGE.md, ARCHITECTURE.md, SKILLS.md
├─ CONTRIBUTING.md, SECURITY.md, THIRD_PARTY.md, CHANGELOG.md
├─ LICENSE, package.json, .gitignore
├─ core/
│  ├─ AGENTS.md
│  ├─ skills-registry.json
│  ├─ memory/
│  ├─ bootstrap/templates/
│  ├─ scripts/          # bootstrap-project.mjs, ncbpower.mjs
│  ├─ lib/governance/   # policy, risk, approvals, audit, engine
│  ├─ lib/registry/     # registry validation, router, adapters
│  ├─ lib/context/      # progressive loader, budgets, duplicate blocks
│  ├─ lib/memory/       # layers, manifests, retrieval, conflicts, secrets, migration
│  ├─ lib/text.mjs      # shared tokenizer/stemmer
│  ├─ config/governance.policy.json
│  └─ integrations/     # optional DSH governance and routing adapter guidance
├─ benchmarks/   # routing, extended multilingual, governance, context, and recorded-mock fixtures
├─ registry/     # sources.json, taxonomy.json
├─ scripts/      # transactional installer, registry builder, benchmark runner, supply-chain audit
├─ skills/       # 81 active skills + 6 retired aliases
├─ licenses/     # third-party license texts
├─ tests/        # installer, governance, DSH, registry, router, plugin, context, memory, benchmark, supply chain
└─ .github/workflows/ci.yml
```
