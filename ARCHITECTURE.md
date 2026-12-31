# Architecture

## Purpose

NCBPOWER AI SKILLS packages a local, host-neutral governance layer for coding agents. It has four jobs:

1. Decide when a skill may be used.
2. Create project instructions for new projects.
3. Ask the right question when work starts on an existing project.
4. Keep design and programming rules visible across projects, languages, and agent hosts.

It is intentionally file-based. There is no runtime server, database, account, or dashboard.

## Layers

```text
Host agent runtime
        |
Native global instruction file (CLAUDE.md, .codex/AGENTS.md, ...)
        |
NCBPOWER core AGENTS.md (directly for DSH; through a managed block for other hosts)
        |
Project instructions (AGENTS.md / CLAUDE.md / docs/agents)
        |
Global design and coding constitution
        |
Selected skill content
```

The user's direct request is above all of these. System and developer instructions are above the user-level files. The Global Design and Coding Constitution is a floor: a project can add to it but cannot weaken it without the user's direct request.

DSH uses the core `AGENTS.md` directly as its native global instruction file. Claude Code, Codex, and generic hosts load their own native instruction file; the installer adds a managed block that points to the core.

Project instructions are portable across hosts. The core tells every agent to read `AGENTS.md` and `CLAUDE.md` at the start of work, even when the host normally loads a different project filename. The bootstrap therefore only needs to write one canonical project file, `AGENTS.md`.

## Governance runtime

The optional governance runtime adds policy evaluation to the instruction-first model. It is host-neutral code under `core/lib/governance/`, with a CLI at `core/scripts/ncbpower.mjs` and an optional DSH Host integration under `core/integrations/dsh-governance/`.

```text
tool call or CLI operation
        |
        v
risk and scope classification
        |
        v
tool and skill permissions + existing approvals
        |
        v
mode decision (strict / balanced / autonomous / custom)
        |
        +--> allow / ask / deny
        |
        v
redacted, hash-chained audit record
```

The engine loads `<core-home>/config/governance.policy.json` (merged over the built-in defaults). It stores scoped approvals in `<core-home>/state/approvals.jsonl` and audit records in `<core-home>/state/audit.jsonl`. The DSH plugin maps tool calls to policy operations and uses `tools/pre-execute` for `ask`/`deny`/`allow` decisions, `tools.guard` for hard denials, and `approval/request` plus `tools/result` for audit records.

The engine and the DSH plugin are optional enforcement layers. The installer copies them but does not enable the plugin. The repository does not test a live DSH profile; it tests the policy engine and a simulated Host contract. [GOVERNANCE.md](GOVERNANCE.md) is the policy and capability reference.

## Skill registry and routing

The runtime registry is `core/skills-registry.json`, generated from `registry/sources.json`, `registry/taxonomy.json`, and the skill folders. It records source/commit/license provenance, risk, requirements, context cost, integrity hashes, and the retired-alias map. `core/lib/registry/` validates it and provides the deterministic metadata router. The router never reads `SKILL.md` bodies; it returns a primary skill, at most two supporting skills, confidence, uncertainty, overlap/conflict data, cache metadata, and `skillBodiesLoaded: 0`.

The optional DSH bundle adds `skill_route`, an optional catalog-only `skill_scout` child, and a scoped guard. The guard allows only `skill_route` in the child's scope, denies all other tool calls, and removes `/name` skill-body injections from the child's pre-step messages. The ordinary skill tool remains registered so the catalog still publishes. The guard is a scoped Host guard, not an OS sandbox. Claude Code, Codex, and generic hosts use the instruction+CLI adapter and have no installed hook. [REGISTRY.md](REGISTRY.md) and [ROUTING.md](ROUTING.md) are the contract references.

## Context and memory

The context loader at `core/lib/context/` implements levels 0–3: metadata only, skill body, task-relevant references, and all references within a budget. It verifies the body hash, reports estimated tokens and omissions, and emits a stable metadata/body prefix hash. Duplicate instruction blocks are reported with file paths and line ranges. The loader is a local CLI/library, not an automatic host hook, and it never grants approval.

Memory 2.0 at `core/lib/memory/` keeps global and project layers separate and adds a schema-versioned hash manifest, lexical BM25-style retrieval, polarity-based conflict evidence, block deduplication, credential-pattern scanning with redacted previews, and a dry-run migration that backs up files, replaces legacy placeholders, and writes a manifest. It stays plain Markdown with no database or embeddings. [CONTEXT.md](CONTEXT.md) and [MEMORY.md](MEMORY.md) are the references.

## Installable payload

The `core/` directory is host-neutral content. The `skills/` directory follows the Agent Skills convention. The installer copies them to the adapter's paths.

| Repository source | Installed role |
|---|---|
| `core/AGENTS.md` | Global Agent Constitution |
| `core/memory/` | Preferences, skill metadata, project log, constitutions |
| `core/bootstrap/` | Project instruction templates |
| `core/scripts/bootstrap-project.mjs` | Project bootstrap |
| `core/lib/governance/` | Policy evaluation, risk, approvals, audit, and the engine |
| `core/lib/registry/` | Registry validation, deterministic router, and host adapter formatters |
| `core/lib/context/` | Progressive context loader, budgets, and duplicate-instruction detection |
| `core/lib/memory/` | Memory layers, manifests, retrieval, conflicts, secrets, scanning, and migration |
| `core/lib/text.mjs` | Shared tokenization and stemming |
| `core/skills-registry.json` | Generated machine-readable skill registry |
| `core/scripts/ncbpower.mjs` | Local governance, registry/routing, context, and memory CLI |
| `core/config/governance.policy.json` | Default governance policy (protected user configuration) |
| `core/integrations/dsh-governance/` | Optional DSH Host plugin; copied but not enabled |
| `core/integrations/skill-routing/` | Host adapter guidance; no non-DSH hooks |
| `skills/` | 81 active skills + 6 retired aliases |
| `licenses/` | Third-party license texts |
| `LICENSE` | Custom MIT license |

The installer also writes a managed instruction block into the host's native instruction file unless the core `AGENTS.md` is itself that native file (DSH's default). It writes generated records at `<core-home>/.ncbpower-install.json`, `<core-home>/.ncbpower-install.hosts/`, and `<core-home>/.ncbpower-transactions/`; these are installer state, not source payload.

## Path tokens

Core files and project templates use `{{CORE_HOME}}`. The installer replaces it with the absolute core path when copying. The bootstrap can also substitute it if the templates are read directly from the source tree.

Project templates contain two kinds of placeholders:

- `{{CORE_HOME}}`: rendered by the installer.
- `{{PROJECT_NAME}}`, `{{DATE}}`, `{{STACK}}`, `{{COMMANDS}}`, `{{TRACKER_NAME}}`, and `{{TRACKER_SUMMARY}}`: rendered by the project bootstrap. The generated project instructions describe the root portably instead of embedding the absolute project path.

The native instruction block uses absolute paths for the core, the bootstrap, and the skill directory. That keeps it independent of the agent's working directory.

## Adapters

An adapter decides the core path, the native instruction file, and the skills directory.

| Profile | Core | Native instruction file | Skills |
|---|---|---|---|
| `dsh` | `~/.dsh` | `<core>/AGENTS.md` directly | `~/.dsh/skills` |
| `claude-code` | `~/.ncbpower` | `<home>/.claude/CLAUDE.md` plus managed block | `<home>/.claude/skills` |
| `codex` | `~/.ncbpower` | `<home>/.codex/AGENTS.md` plus managed block | `<home>/.agents/skills` |
| `generic` | `--core-home` or `~/.ncbpower` | `--instructions-file` plus managed block | `--skills-dir` |

Claude Code and Codex share the `~/.ncbpower` core by default. DSH keeps `~/.dsh` to preserve its existing layout and memory. `--core-home` can unify cores or use a custom location; `--home`, `--dsh-home`, `--instructions-file`, and `--skills-dir` override individual paths.

The managed block is delimited by `<!-- NCBPOWER-AI-SKILLS:START -->` and `<!-- NCBPOWER-AI-SKILLS:END -->`. For a host that uses it, the installer appends it when absent and refreshes it with `--force` or `--upgrade`. It records a before-snapshot, backs up the host instruction file before any change, and never replaces the whole file. DSH's default core `AGENTS.md` is the native file itself and follows payload rules. The installer records the creation/ownership state and SHA-256 of the managed block in the host manifest.

The shared core has one manifest; each agent instruction file has its own host manifest keyed by instruction-path hash. Core and host operations use separate transaction directories and share an operation id, which lets the default rollback restore a single-host operation while protecting the core when other host manifests still reference it.

## Session flow

1. The host loads its native instruction file.
2. The agent reads the Global Agent Constitution. For DSH that is the native file itself; for other profiles the native file contains the managed block that points to it.
3. At the start of project work, the agent reads `AGENTS.md` and `CLAUDE.md` when present. A new project without either file triggers the bootstrap.
4. In an existing project, the agent performs a read-only exploration and, if the requested work type is unclear, asks one multi-select intake question.
5. The root agent runs a host-provided `skill_route` (deterministic, metadata-only), then optionally `skill_scout`, or proposes the primary and supporting skill directly, and waits for approval.
6. On approval, it loads the skill body and then only the references the task needs, within a reported budget, and works under the project instructions and the design/coding constitution.
7. At the end, it records work and updates project docs or memory when required.

## Skill catalog

The `skills/` directory contains 87 skill directories. Each uses the Agent Skills convention of a `SKILL.md` file with frontmatter. The custom `skill-scout` skill includes an optional DSH plugin under `skill-scout/dsh-plugin/`.

Active skills are model-invocable. There are no `disable-model-invocation` flags on active skills, so the agent may propose any of them, but the approval gate still applies. The generated registry records the same catalog with provenance, risk, requirements, context cost, and integrity data; see [REGISTRY.md](REGISTRY.md) and [ROUTING.md](ROUTING.md).

Six retired aliases keep `disable-model-invocation: true`. They are user-invocable compatibility shims for old animation skill names. They redirect to `emil-design-eng` or `improve-animations` modes.

Retired alias map:

| Alias | Replacement |
|---|---|
| `animate` | `emil-design-eng` |
| `animation-performance` | `improve-animations performance` |
| `find-animation-opportunities` | `improve-animations find` |
| `remove-animations` | `improve-animations remove` |
| `review-animations` | `improve-animations review` |
| `interrupt-ui` | `improve-animations interrupt` |

A host without a native skill tool can still use the catalog: the global constitution says each skill is a folder with `SKILL.md`, and the instruction block names the skills directory. After approval, the agent reads the selected `SKILL.md` and its references.

## Project bootstrap

`bootstrap-project.mjs` is a single-file Node script installed in the core. It:

- resolves a project root from the nearest `.git` directory or the supplied directory;
- refuses to treat the home directory, a drive root, or a core directory as a project root;
- detects Node.js/TypeScript, Tauri, Rust, Python, Go, PHP, Ruby, Flutter/Dart, and .NET;
- detects common frameworks from dependency manifests (Next.js, Remix, Astro, Nuxt, Vue, Angular, Svelte/SvelteKit, React, React Native, Expo, SolidJS, Express, Fastify, NestJS, Electron, Tauri, Vite; Laravel and other PHP frameworks; Django, Flask, FastAPI; Flutter packages) and reports them in JSON and the generated instructions;
- detects common workspace layouts (npm/yarn/pnpm workspaces, Lerna, Nx, Turborepo, Rush, Cargo workspace, Go workspace);
- reads package scripts and package-manager lockfiles to suggest commands;
- writes `AGENTS.md` and six `docs/agents/` files;
- skips a project that already has `AGENTS.md` or `CLAUDE.md`;
- appends the project to `memory/PROJECTS.md` without duplicating a path;
- never writes application code. Detection is manifest/name-based and does not validate installed toolchains.

The bootstrap is the only instruction-writing action allowed without the skill approval gate.

## Existing-project intake

The existing-project workflow is a global behavior. It is triggered at the start of work on a project with existing files or instructions. It does not replace the design/coding constitution; it runs before it.

- If the work type is clear, the agent classifies it and moves to skill proposal.
- If the work type is unclear, the agent asks one multi-select question.
- If a choice has branches (for example existing product UI vs a new page), the agent may ask one follow-up or infer the branch from the request.
- A work-type choice is not skill approval.
- The agent does not assume a redesign, audit, or restructuring because the project exists.

The detailed workflow and skill map live in [core/memory/EXISTING_PROJECT_CONSTITUTION.md](core/memory/EXISTING_PROJECT_CONSTITUTION.md).

## Memory model

Memory is split by scope:

- **Global:** user preferences, the constitution, the design/coding constitution, existing-project rules, skill metadata, and installation records.
- **Project:** `AGENTS.md`, `docs/agents/`, ADRs, glossary, product/design docs, and the project's own files.

Project memory is not copied into global memory. Administrative records are updated automatically; explicit user preferences are recorded immediately, while inferred preferences are shown first.

Memory 2.0 keeps the same Markdown files but adds explicit global/project layers, a versioned hash manifest, lexical retrieval, duplicate/conflict/secret evidence, and a safe dry-run migration. The manifest and scan tools are local evidence; they do not auto-resolve conflicts or rewrite memory. See [MEMORY.md](MEMORY.md).

## Installer

`scripts/install.mjs` is a cross-platform Node.js script with no third-party dependencies.

- Profiles: `dsh`, `claude-code`, `codex`, and `generic`.
- Default DSH target: `DSH_HOME` or `~/.dsh`.
- Default other core: `~/.ncbpower`.
- Default behavior: safe merge. Existing payload files, skill directories, and managed instruction blocks are skipped. `memory/PREFERENCES.md`, `memory/PROJECTS.md`, and `config/governance.policy.json` are protected user data and are never replaced.
- `--force`: backs up payload targets under `<core-home>/.ncbpower-backups/<timestamp>/`, backs up the native instruction file next to itself, and replaces or refreshes the existing targets except the protected memory files.
- `--upgrade`: uses the manifest to replace unchanged managed files, preserve modified managed files, install missing managed files, run the legacy-token migration, refresh the managed instruction block, and default to the components recorded in the manifest. Without a manifest it adopts matching files and preserves differing files. It is the non-destructive update path.
- `--uninstall`: removes manifest targets, supports `--component` and `--skill`, preserves protected data, and preserves modified managed files unless `--force` is given. It removes the managed instruction block and deletes the instruction file only when that file was created by the installer and becomes empty.
- `--verify`: compares managed files with manifest SHA-256 values and checks the managed instruction block.
- `--dry-run`: prints what would happen without writing.
- `--dsh-home`: selects a non-default DSH home.
- `--instructions-file` and `--skills-dir`: select native paths explicitly; both are required for `generic`.
- `--component` and `--skill`: restrict install, upgrade, or uninstall to selected components or skill ids.

The installer writes a schema-2 core manifest at `<core-home>/.ncbpower-install.json` and a schema-1 host manifest at `<core-home>/.ncbpower-install.hosts/host-<id>.json`. The core manifest records package version, roots, components, registry hash, and managed core files. The host manifest records the agent profile, roots, components, instruction metadata including the managed-block SHA-256, managed skill files, and the registry hash. Each file entry has a relative path, source path, byte size, and SHA-256. Every managed target mutation is written to an append-only event log under `<core-home>/.ncbpower-transactions/core/<id>/` or `hosts/<host-id>/<id>/` before the target changes. A handled error rolls the operation back by restoring the previous files, manifest, and created-directory state. `--rollback` restores a recorded transaction, and `--recover` restores the newest interrupted or failed-rollback transaction. Backups and transaction records remain after rollback and uninstall. The journals and manifests are local recovery/integrity evidence, not signatures.

Core payload files and instruction files are written atomically; skill directories are replaced as a recorded tree operation; target paths below the core, skill, and instruction roots are checked for symbolic links before any write starts. The installer also rejects a linked transaction root and invalid manifests.

The installer refuses the user's home directory, a filesystem root, the source repository, and identical core and skill directories. It writes only the selected core, skill directory, instruction file, manifest, and transaction records. It does not use the network.

## Skills-only install

The Agent Skills CLI can install only the `skills/` content:

```powershell
npx skills add salahnecibi24/NCBPOWER-AI-SKILLS -g -a '*' --copy
```

That route bypasses the installer, the core, the project bootstrap, the memory files, and the license texts stored at the repository root. It is for hosts that already have their own instruction system. The full installer remains the route for the governed behavior.

## Tests

The test command runs Node's built-in test runner and only Node APIs. The installer suite covers:

- help and dry-run;
- default DSH installation and file/token checks;
- safe merge and skip behavior;
- force-mode backups and replacement;
- protected user memory and policy under force;
- refusal of linked core and instruction-file targets;
- the installed bootstrap and its generated project files, including framework/workspace detection and portable root wording;
- the Claude Code profile and its managed instruction block, including append, skip, and force-refresh;
- the Codex profile paths;
- the generic profile and its required options;
- core and per-host manifest schemas, roots, components, instruction metadata, file lists, source paths, and SHA-256 values;
- Codex and Claude Code sharing one core with isolated manifests, skill directories, and transactions;
- host install, upgrade, uninstall, and rollback isolation, explicit core-operation refusal, and legacy schema-1 migration;
- verification success and drift reporting;
- transactional rollback of install and uninstall, injected-failure rollback, and interrupted-journal recovery;
- upgrade behavior for managed, modified, missing, legacy-placeholder, and adopted files;
- selective component and skill install, upgrade, and uninstall;
- uninstall preservation of protected data and modified managed files, including instruction-block removal.

The governance and DSH integration suites cover:

- policy validation and default synchronization;
- strict, balanced, autonomous, and custom decisions;
- tool and skill permissions;
- task, session, project, skill, and operation approvals;
- expiry and revocation;
- redaction, hash-chain verification, and tamper detection;
- sensitive-path, destructive-command, and high-risk checks;
- project scope through a symlinked project root;
- the DSH mapping and a simulated DSH Host call path.

The registry, router, and routing-plugin suites cover:

- registry counts, source/skill coverage, provenance, risk, and context cost;
- skill integrity hashes, generated-file freshness, tamper rejection, and stale-hash rejection;
- deterministic primary selection across 25 fixed task briefs;
- supporting-skill precision, conflicts, overlap, aliases, and no-match behavior;
- confidence, uncertainty, hints, delegation, and cache invalidation;
- host adapter labels for implemented and unimplemented hooks;
- the CLI's registry validation and JSON route path;
- the optional DSH router tool handler, guarded scope, and `/name` injection filter.

The context and memory suites cover:

- level 0 proving no file read, and levels 1–3 adding progressively more material;
- budget refusal for an oversized body and omission reporting for references;
- stable metadata/body prefix hashes across different reference selections;
- duplicate block evidence with source paths and line ranges;
- separated global and project memory layers;
- manifest hashes with changed, missing, and extra file detection;
- opposite-polarity conflict evidence and same-polarity non-conflicts;
- redacted secret findings without the raw value;
- lexical retrieval with line evidence;
- dry-run migration, backups, token replacement, manifest creation, and secret refusal.

The benchmark and supply-chain suites cover:

- deterministic repeatability and the routing/governance/context fixture metrics;
- the recorded mock provider and its deliberate errors;
- external-provider authorization refusal, config redaction, and config hashing;
- zero runtime/development dependencies, the Node.js 18 floor, and network/process imports in the installed surface.

The command is:

```powershell
npm test
```

CI runs that command on Node.js 18, 20, 22, and 24 on Linux, Node.js 24 on Windows, and Node.js 24 on macOS. It also validates the default policy, the generated registry, deterministic routing, progressive context, memory hygiene, and the deterministic benchmark gate. The third-party test files inside `skills/security-audit` are upstream tests and are intentionally not part of this repository's test command. They exercise the bundled security-audit skill itself and depend on upstream tooling.

## Design decisions

- **Host-neutral core, thin adapters.** The content is shared and the host differences stay in installer path resolution and the native instruction integration. Adding a host should not require rewriting the constitution.
- **Portable project instructions.** `AGENTS.md` is canonical and the core tells every agent to read it, so a project does not need one instruction file per host.
- **Instructions first, enforcement when the host allows it.** The core stays readable Markdown and a small Node.js bootstrap. The optional DSH Host plugin adds a technical check for the DSH tool pipeline; other hosts remain advisory. Neither layer is an operating-system sandbox.
- **English repository, user-language runtime.** Documentation and custom instructions are English; upstream test fixtures may include non-English Unicode sample data. The installed agent responds in the user's language.
- **One primary skill per stage.** This prevents conflicting design and engineering processes from being stacked.
- **No mandatory network.** The installer and bootstrap do not require network access. The package declares no dependencies, the installed runtime has no network or child-process imports, and provider benchmarks require explicit authorization. Some individual skills may fetch data when used; review them before use.
- **Measurements that can fail.** The benchmark records routing, governance, context, and provider results against a hash of the registry and fails its deterministic gate when a routing guarantee or a governance safeguard regresses.
- **Progressive context with visible budgets.** Routing uses metadata; after approval the loader adds the body and references in a stable order, reports estimated tokens and omissions, and fails closed when the body does not fit.
- **Evidence-first memory.** Memory stays Markdown with explicit layers, versioned hashes, lexical retrieval, and redacted duplicate/conflict/secret reports rather than hidden writes.
- **Enforcement only where the host allows it.** The policy engine and CLI are host-neutral. The only host hooks provided in this release are the optional DSH governance plugin and the scoped routing-child guard inside the optional Skill Scout bundle; other hosts remain advisory unless they supply an adapter.
- **Metadata before bodies.** Routing uses a generated registry and deterministic scoring rather than loading full skill instructions. The registry is data, not a security boundary; its hashes detect drift, while approvals and host hooks govern execution.
- **No duplicate production data.** Project data and personal paths are excluded from this repository.
- **Third-party content stays attributed.** Active third-party skills are bundled as-is except for the model-invocation flag change, the English translation of Chinese reference documentation in three Rust skills, and the host-neutral script path in the Impeccable skill (`<skill-base-dir>/scripts`); licenses remain in `licenses/`.

## Deliberate scope limits

This repository bundles the curated core and the Rust/OpenSpec bundle. It does not include the old duplicate copies, the HyperFrames video bundle, GitNexus, or the Vercel `find-skills` utility. Those were outside the approved package scope. Projects can install them separately.

The installer includes transactional recovery, upgrade, verify, selective operations, and uninstall. Transaction journals and manifests are local, unsigned evidence; they are not tamper-proof against a user with file access. Host-level governance is provided only for DSH in this release, through the optional `core/integrations/dsh-governance` plugin.

Upstream hooks and provider plugins are not activated by the installer. Their skill files are present, and the Impeccable skill includes an optional DeepSeek Harness hook bundle; optional integrations must be configured from their upstream documentation.
