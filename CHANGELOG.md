# Changelog

## 2.3.0 — 2026-12-31

Audit fixes for routing and Skill Scout isolation, multilingual processing, multi-agent installation, governance defaults, supply-chain integrity, and validation.

### Added

- Unicode-aware text processing in `core/lib/text.mjs`: NFKD normalization, combining-mark removal, Arabic letter normalization, French accent handling, Arabic prefix/case-ending handling, multilingual stopwords, phrase aliases, and an explicit Arabic/French-to-English concept bridge. The same path is used by routing, memory retrieval, and context ranking.
- Extended routing coverage for Arabic, French, English, and mixed-language briefs, including accessibility, accessibility audits, PR review/body requests, Rust async/deadlock tasks, animation terminology, copywriting, security, and no-match cases.
- `core/lib/registry/integrity.mjs` and `ncbpower registry verify --skills-dir <dir>` for recomputing `SKILL.md` hashes, file counts, and skill tree hashes against a registry.
- `scripts/audit-supply-chain.mjs`: dependency-free package manifest checks, runtime network/process import scan, registry freshness and skill integrity, license/provenance checks, and static network/process/dynamic-code/encoded-payload capability reporting for third-party scripts.
- Split installation state: a shared schema-2 core manifest at `<core-home>/.ncbpower-install.json`, per-host schema-1 manifests under `<core-home>/.ncbpower-install.hosts/`, and separate `core/` and `hosts/<host-id>/` transaction trees.
- Automatic migration of the old combined schema-1 manifest on the next mutating operation, with `.ncbpower-install.legacy-v1.json` backup. The migration re-reads the split state for the command's targets so a subsequent different-host install does not adopt the legacy host as its own.
- Multi-host installer tests for Codex + Claude Code installation, verification, upgrade isolation, uninstall isolation, rollback isolation, legacy migration, and shared-skill-directory conflict refusal.
- Generated routing robustness suite (174 perturbed cases) and extended multilingual fixture (`benchmarks/routing-extended.json`, 28 cases) in the benchmark and gate.
- Optional `--performance` benchmark section with routing, extended-routing, and context latency samples.
- Skill Scout plugin 1.2.0 cleanup: the routing child mounts only the self-scoped guard and persona, no skill catalog or loader; the guard checks the calling agent preset and fails open outside the scout; the lead agent continues after no-match.
- Manual live DSH validation record in [BENCHMARK.md](BENCHMARK.md), including task completion, instruction loading, token use, and wall-clock latency.

### Changed

- Default governance mode is now `balanced` (from `strict`): ordinary low-risk in-project operations proceed, while sensitive, destructive, out-of-scope, tool-policy, and high-risk operations still require approval. Existing installed `config/governance.policy.json` files remain protected user configuration; `strict` remains selectable.
- The benchmark governance fixture now sets `mode: "strict"` explicitly for its strict group instead of relying on the old default.
- The router treats the short `pr` id as an explicit skill reference only with `/pr`, `pr skill`, or `skill pr`; ordinary “PR” mentions route as review/PR context rather than forcing the PR-body skill.
- CI now runs skill-tree integrity verification and the supply-chain/third-party audit in addition to the existing tests, registry checks, policy validation, memory scan, and deterministic benchmark.
- Documentation, help text, and registry/supply-chain guidance describe split manifests, migration, integrity verification, multilingual routing, and the new benchmark surfaces.

### Fixed

- Skill Scout no longer leaks its persona, tool restrictions, or guard into the lead agent; its child has no skill catalog or loader, and no-match continues main-agent execution.
- Arabic/French routing no longer relies on ASCII-only tokenization or exact uninflected spellings; previously mismatched review, accessibility, security, animation-term, copywriting, async/deadlock, and landing-page requests now route consistently.
- Legacy combined-manifest migration no longer confuses the migrated host with a different host being installed next. A `--dry-run` after a legacy manifest now previews the split state for the requested host without writing anything.
- Installer tests and helpers now handle nested transaction directories and core/host manifest paths.
- Registry integrity verification now covers every skill tree, not just the registry-level hash; it detects changed, added, missing, linked, and extra files.
- Supply-chain checks now cover every bundled package manifest and statically audit third-party script capabilities instead of claiming third-party code was not inspected.

### Limits

- The deterministic benchmark remains fixture- and perturbation-based; it is not a broad accuracy sample. The generated robustness suite only perturbs the existing base briefs.
- Live DSH validation used `dsh`/headless packages 0.1.1-rc.2; the optional Skill Scout plugin requires DSH `>=0.2.2-rc.5` and was not live-enabled. Live plugin activation remains unverified.
- Claude Code 2.1.177 was installed in an isolated config, but live task completion was blocked by account credit (`Credit balance is too low`; the OAuth-only path returned `Not logged in`). Codex was not installed. These are unresolved live-validation limits.
- Shared core upgrades are performed by the host upgrade that runs them. Other host skill directories are not automatically upgraded with it; upgrade each installed host after a release that changes skill or core content. Host manifests and transactions remain isolated, and uninstall/rollback of one host keeps the shared core while another host references it.
- Registry, installer manifest, and audit hashes are local integrity evidence, not signatures. The Cloudflare Security Audit source snapshot remains unpinned.

## 2.2.0 — 2026-12-31

Reliability, governance, registry, context and memory, transactional installation, benchmarks, and supply-chain checks across Phases 1–6.

### Phase 6 — benchmarks, supply chain, and release

#### Added

- Deterministic benchmark at `scripts/benchmark.mjs` for routing, governance, and context, with JSON reports keyed to the registry hash and fixture hashes.
- `benchmarks/` fixtures: 29 routing cases, a 29-case governance fixture, two skills at context levels 0–3, and a recorded mock provider with intentional errors.
- A guarded external-provider path that requires `--allow-provider`, records a redacted configuration and its SHA-256, and does not store raw task text.
- `tests/benchmark.test.mjs` and `tests/supply-chain.test.mjs`; the full suite is **78 tests**.
- [BENCHMARK.md](BENCHMARK.md) with commands, fixture coverage, recorded results, the provider protocol, and limits.
- Bootstrap framework and workspace detection for Node, PHP, Python, and Flutter projects plus npm/yarn/pnpm/Lerna/Nx/Turborepo/Rush, Cargo, and Go workspace layouts, with tests.
- Supply-chain guards for zero dependencies, the Node.js 18 floor, and network, `fetch`, and `node:child_process` imports in the installed runtime, installer, and registry builder.

#### Changed

- Package and core version are **2.2.0**; README, AUDIT, ROUTING, CONTEXT, SECURITY, COMPATIBILITY, ARCHITECTURE, CONTRIBUTING, THIRD_PARTY, and SKILL_LIBRARIES describe the Phase 6 surface.
- CI runs the deterministic benchmark gate after the test and validation steps.
- Generated project instructions describe the project root portably instead of embedding the absolute project path.
- Governance roots, cwd values, read/write roots, and approval project paths are canonicalized through existing symlinks; the policy engine now keeps project scope for projects under a symlinked ancestor.

#### Fixed

- macOS temp paths under `/var -> /private/var` (and linked TEMP roots generally) no longer misclassify project files and read-only shell commands as out of scope. The regression test covers a project root reached through a symlink.

#### Limits

- The benchmark is a fixed authored fixture, not a broad accuracy sample. The recorded mock is not a model and contains deliberate errors.
- No real provider, real model, or live host was run. The external-provider interface was tested with a local stub; authorization is not a sandbox.
- Supply-chain checks are static guards, not a vulnerability scanner, and do not audit third-party skill code.
- Bootstrap framework detection is manifest/name-based and does not validate installed toolchains.

### Phase 5 — transactional installer

#### Added

- Installation manifest at `<core-home>/.ncbpower-install.json` with schema/package versions, roots, components, instruction metadata including the managed-block SHA-256, registry hash, and per-file source path, byte size, and SHA-256.
- Append-only transaction journal under `<core-home>/.ncbpower-transactions/<id>/` with a manifest snapshot, automatic rollback on handled failure, and created-directory tracking.
- Installer actions: `--upgrade`, `--verify`, `--uninstall`, `--rollback`, `--recover`, `--list-transactions`, `--component`, `--skill`, and `--transaction-id`.
- Upgrade migration for legacy `{{CORE_HOME}}` and `{{DSH_HOME}}` tokens in installed core files and memory, with backups.
- Selective install, upgrade, and uninstall by component or skill id.
- Installer tests for manifest contents and verification, upgrade replacement/adoption, migration, selective operations, rollback, injected-failure rollback, interrupted-journal recovery, uninstall preservation, and instruction-only installs.
- CI coverage for Node.js 18/20/22/24 on Linux, Node.js 24 on Windows, and Node.js 24 on macOS.

#### Changed

- The installer writes every managed target mutation to the transaction journal before changing the target. Skill-directory replacement is now a recorded tree operation.
- Existing payload/skill skipping now has a manifest-aware `--upgrade` path that preserves modified managed files and defaults to the manifest's recorded components. `--force` remains an explicit replacement path with backup.
- `--uninstall` preserves protected user data and, without `--force`, modified managed files. It removes only the managed instruction block and deletes an installer-created instruction file only when it becomes empty.
- The installer tests now total 21 cases, and the full suite totals **71 tests**.
- `.gitattributes` normalizes text checkouts to LF, keeps Windows command scripts CRLF, and marks binary assets. The generated registry was rebuilt from the normalized working tree so its byte hashes match Linux and Windows checkouts.
- INSTALL, README, ARCHITECTURE, SECURITY, COMPATIBILITY, USAGE, CONTRIBUTING, and AUDIT describe the new behavior.

#### Limits

- The manifest and transaction journals are local recovery/integrity evidence, not signatures or tamper-proof logs.
- Backups and transaction records are retained after rollback and uninstall; `--rollback` targets the latest non-rolled-back transaction unless forced to an older one.
- `--force` deliberately replaces non-protected managed files, including local edits; `--uninstall --force` removes modified managed files but still preserves protected user data.
- Live-host behavior and real-provider benchmarks remain outside this phase.

### Phase 4 — context and memory

#### Added

- Progressive context loader at `core/lib/context/` with levels 0–3, an explicit token budget, integrity checks, deterministic reference ranking, stable prefix hashes, and duplicate-block evidence.
- Shared tokenizer at `core/lib/text.mjs`.
- Memory 2.0 at `core/lib/memory/`: separated global/project layers, schema-versioned hash manifests, BM25-style lexical retrieval, polarity conflicts, redacted secret scanning, combined scan, and dry-run/backup migration.
- `ncbpower context load`, `context duplicates`, and `memory layers|manifest|verify|search|scan|migrate` commands.
- [CONTEXT.md](CONTEXT.md) and [MEMORY.md](MEMORY.md).
- Context and memory suites; `npm test` now runs 63 tests.

#### Changed

- Core instructions, preferences, and the project skills template describe progressive context loading and Memory 2.0.
- The installer test's unresolved-placeholder scan explicitly exempts the migration module that defines legacy token literals.
- README, ARCHITECTURE, INSTALL, USAGE, SECURITY, REGISTRY, AUDIT, and CHANGELOG describe the new behavior.

#### Limits

- Token counts are byte-derived estimates.
- Context and memory tools are local CLI/library features; they are not wired into the DSH tool pipeline and do not grant approval.
- Memory conflict detection is a lexical polarity heuristic; retrieval is lexical.
- Manifests and integrity hashes are local evidence, not signatures.
- Package and core version bump remains deferred to the release phase.

### Phase 3 — registry and routing

#### Added

- Generated skill registry at `core/skills-registry.json`, built from `registry/sources.json`, `registry/taxonomy.json`, and the skill folders.
- Source/commit/license provenance, risk classification, requirements, context cost, integrity hashes, and retired aliases in the registry.
- Deterministic metadata router at `core/lib/registry/router.mjs` with task-type/stack detection, primary/supporting selection, confidence, uncertainty, conflicts/overlap, delegation guidance, and a registry-hash-keyed cache.
- `registry validate`, `registry info`, and `route` commands in `core/scripts/ncbpower.mjs`.
- Host adapter formatters and guidance for DSH, Claude Code, Codex, and generic hosts.
- Optional DSH `skill_route` tool, guarded routing child, and `/name` skill-body injection filter.
- Registry, router, adapter, CLI, and plugin-handler tests; `npm test` now runs 48 tests.
- [REGISTRY.md](REGISTRY.md) and [ROUTING.md](ROUTING.md).

#### Changed

- The core skill gate and existing-project flow mention deterministic routing before the optional routing child.
- The installer payload now includes the registry, registry/router modules, and routing adapter guidance.
- The default governance tool allow list includes `skill_route`; the DSH mapping treats it as a read-only skill-route operation.
- The Skill Scout skill body, DSH persona, locale, and plugin README describe routing 2.0 and its scoped guard.

#### Limits

- The optional DSH plugin and guard are tested with simulated Host contracts, not a live DSH profile.
- Routing accuracy uses a small fixed fixture, not a broad benchmark.
- Claude Code and Codex have no implemented hook; they use the instruction+CLI adapter.
- Package and core version bump remains deferred to the release phase.

### Phase 2 — governance

#### Added

- Local governance engine at `core/lib/governance/`: policy, risk, approvals, redaction, audit, and engine modules.
- `ncbpower` CLI at `core/scripts/ncbpower.mjs` for policy validation, evaluation, approvals, revocation, and audit checks.
- Default policy at `core/config/governance.policy.json` with `strict`, `balanced`, `autonomous`, and `custom` modes.
- Scoped approval records and a redacted, hash-chained audit log.
- Optional DSH Host plugin at `core/integrations/dsh-governance/` using `tools/pre-execute`, `tools.guard`, `tools/result`, and `approval/request`.
- Governance documentation at [GOVERNANCE.md](GOVERNANCE.md).
- Governance and DSH integration tests, including a simulated Host call path.

#### Changed

- The installer copies the governance engine, default policy, CLI, and optional DSH integration.
- `config/governance.policy.json` is protected user configuration and is not replaced by `--force`.
- CI now runs the full test command and validates the default policy.

### Phase 1 — audit fixes

#### Added

- Repository and architecture audit: [AUDIT.md](AUDIT.md).
- Installer regression tests for protected user memory, linked core directories, and linked instruction files.

#### Fixed

- `--force` no longer replaces `memory/PREFERENCES.md` or `memory/PROJECTS.md`.
- The installer no longer follows symbolic links below the selected core, skill, or instruction roots.
- Payload and instruction writes use an atomic temporary-file-and-rename path.
- `THIRD_PARTY.md` now reports the custom content version as 2.1.0, matching `package.json`.

## 2.1.0 — 2026-12-31

Skill Scout and custom skill packaging.

### Added

- First NCBPOWER-authored active skill: `skill-scout`, with a host-neutral workflow for a dedicated pre-task routing agent.
- Optional DSH plugin at `skills/skill-scout/dsh-plugin/` supplying the `skill_scout` tool and the internal `skill-scout` agent preset.
- Conditional pre-task skill scout section in the Global Agent Constitution when the host exposes `skill_scout`, plus reuse and caching guidance in the default preferences.
- Presence checks for the new skill and its plugin in the installer tests.

### Changed

- Core constitution version 2.1; package version 2.1.0.
- README, skill catalog, counts, and installation, architecture, and usage docs include the new custom skill.

## 2.0.0 — 2026-12-30

Multi-agent compatibility.

### Added

- Host-neutral `core/` payload. The installed DSH layout remains `~/.dsh`.
- Installer profiles: `dsh` (default), `claude-code`, `codex`, and `generic`; `--agent`, `--home`, `--core-home`, `--instructions-file`, and `--skills-dir`.
- Managed instruction block for agents whose native global file differs from the core `AGENTS.md`. The installer preserves existing content, appends the block when absent, refreshes it only with `--force`, and backs up the instruction file first.
- Shared `~/.ncbpower` core for Claude Code and Codex by default, with per-profile skills directories.
- Portable project-instruction rule: the Global Agent Constitution tells every agent to read `AGENTS.md` and `CLAUDE.md` at the start of work, even when the host normally loads a different project filename.
- Agent Skills CLI installation route for the skill catalog.
- [COMPATIBILITY.md](COMPATIBILITY.md) with the adapter model, generic route, and verification limits.
- Tests for the Claude Code, Codex, and generic profiles and for instruction-block append, skip, refresh, and backup behavior.

### Changed

- Renamed the payload directory from `dsh/` to `core/` and the path token from `{{DSH_HOME}}` to `{{CORE_HOME}}`. Contributors and custom template users should update references.
- Replaced the "Global DSH Constitution" with the host-neutral "Global Agent Constitution"; the DSH profile remains the default and keeps `--dsh-home` and `DSH_HOME` support.
- Bootstrap variables and generated project text are host-neutral. The generated project file is still `AGENTS.md`.
- The Impeccable skill's script references use `<skill-base-dir>/scripts` instead of hardcoded `.dsh/skills/impeccable/scripts`.
- Documentation now covers DSH, Claude Code, Codex, generic agents, the Agent Skills CLI, and the limits of instruction-level compatibility.

### Migration

- DSH users keep the existing `~/.dsh` layout. Run the normal installer on a v1 installation; use `--force` after reviewing it to refresh the core and skills.
- Non-DSH users: run the profile for the agent. A DSH core switch via `--core-home` uses a managed block in `~/.dsh/AGENTS.md`; remove an older full NCBPOWER `AGENTS.md` first if you want only the block there.

## 1.0.0 — 2026-12-30

Initial public release.

### Added

- Global DSH constitution with priority, skill approval gate, automatic new-project bootstrap, skill routing, memory rules, safety, and existing-project intake.
- Global Design and Coding Constitution and a language appendix with 11 language profiles plus an extension rule.
- Existing-project constitution with a multi-select work-type question and a skill map.
- Default user preferences, skill library metadata, and project log template.
- English project instruction templates and a deterministic `bootstrap-project.mjs`.
- Cross-platform `scripts/install.mjs` with safe merge, dry-run, `--force` backups, and path-token rendering.
- 80 active skills and 6 retired compatibility aliases.
- Bundles: Matt Pocock, Emil Kowalski, Taste, Impeccable, Cloudflare Security Audit, Rust Skills/OpenSpec, and NCBPOWER aliases.
- English translation of the Chinese reference documentation and template filenames in the Rust migration and workspace skills.
- Installer and bootstrap tests.
- Documentation for installation, usage, architecture, skills, contribution, security, and third-party attribution.
- MIT license for custom content and preserved third-party license texts.
