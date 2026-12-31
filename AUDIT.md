# Repository and Architecture Audit — Phase 1

> Audited: 2026-12-31.
> Phase 2 update: the governance engine, CLI, and optional DSH Host plugin are now implemented; see [GOVERNANCE.md](GOVERNANCE.md) and the updated status below.
> Phase 3 update: the generated skill registry, deterministic metadata router, host adapters, and a scoped guard inside the optional DSH routing child are now implemented; see [REGISTRY.md](REGISTRY.md) and [ROUTING.md](ROUTING.md). Live host activation and broader benchmarks remain open.
> Phase 4 update: progressive context levels 0–3 with budgets, reference ranking, duplicate detection, and Memory 2.0 with layers, manifests, lexical retrieval, conflict/secret evidence, and dry-run migration are now implemented; see [CONTEXT.md](CONTEXT.md) and [MEMORY.md](MEMORY.md).
> Phase 5 update: the installer now has a hashed installation manifest, append-only transaction journal, rollback/recovery, verification, upgrade with legacy-token migration, selective component/skill operations, uninstall, and CI runs on Linux, Windows, and macOS; see [INSTALL.md](INSTALL.md).
> Phase 6 update: the deterministic benchmark and supply-chain suites, framework/workspace detection in the bootstrap, portable project-root text, macOS symlinked-temp-root handling, and the 2.2.0 release metadata are implemented; see [BENCHMARK.md](BENCHMARK.md) and the Phase 6 changes below.
> Phase 7 update (2.3.0): Skill Scout routing-child isolation, Unicode/multilingual text processing, split core/host manifests and transactions with legacy migration, a balanced governance default, registry skill-tree verification, a supply-chain/third-party audit, generated and multilingual benchmark suites, and one recorded DSH live run. Claude Code live task completion was blocked by account credit; Codex was unavailable.
> Scope: the repository structure, instructions, Agent Skills metadata, installer, bootstrap, memory files, tests, CI, documentation, and host integration claims.
> Method: source inspection, deterministic metadata scan of all 87 skill directories, a read-only inspection of the installed DeepSeek Harness (DSH) Service and Event catalogs, and the existing test suite. No third-party skill was executed during this audit.

## Executive summary

NCBPOWER AI SKILLS already had a coherent host-neutral core, clear priority rules, an approval-first workflow, a working installer for four profiles, a deterministic bootstrap, and a well-attributed skill catalog. Phase 2 added the governance runtime, four policy modes, approvals, audit, and optional DSH enforcement. Phase 3 added the generated machine-readable registry, deterministic metadata routing, host adapter guidance, and the scoped routing-child guard. Phase 4 added progressive context levels 0–3 with budgets and reference ranking, plus Memory 2.0 layers, manifests, lexical retrieval, conflict/secret evidence, and migration. Phase 5 added a hashed installation manifest, transactional journal and rollback/recovery, verification, safe upgrade with legacy-token migration, selective component/skill operations, uninstall, and Node 18/Windows/macOS CI. Phase 6 added the deterministic benchmark and recorded-mock provider path, supply-chain guards, bootstrap framework/workspace detection, portable generated project-root text, and a macOS symlinked-root fix. Phase 7 adds routing-only Skill Scout isolation, multilingual processing, split shared-core/host installation state, a balanced governance default, skill-tree integrity verification, third-party script auditing, expanded generated/multilingual benchmarks, and a recorded DSH live run. Claude Code and Codex live-task limits remain explicit.

Two confirmed data/safety defects were fixed in Phase 1:

1. `--force` replaced `memory/PREFERENCES.md` and `memory/PROJECTS.md`, destroying user preferences and project history.
2. The installer followed a linked target directory such as `core/memory` and wrote outside the selected installation root.

The instruction file write is now atomic, and target-path preflight rejects symlink traversal before any write begins. The existing test suite was extended from 10 to 13 tests; all pass.

## Measured repository facts

| Fact | Value |
|---|---:|
| Skill directories | 87 |
| Active skills | 81 |
| Retired compatibility aliases | 6 |
| Skill payload bytes | ~7.75 MB |
| `SKILL.md` bytes | 857,877 |
| Maximum `SKILL.md` size | 43,134 bytes (`write-swift`) |
| Skills with bundled executable files | 8 |
| Required Agent Skills fields present | 87 / 87 |
| Name matches directory | 87 / 87 |
| Description length maximum | 912 characters |
| Duplicate descriptions | 2 skills (`ask-emil`, `ask-matt`) |
| Skills whose body exceeds ~5,000 estimated tokens (4 bytes/token) | 7 |
| Existing tests before Phase 1 | 10 pass |
| Tests after Phase 1 | 13 pass |
| Tests after Phase 6 | 78 pass locally |
| Tests after Phase 7 | 96 pass locally |

## Layers inspected

| Layer | What was checked | Result |
|---|---|---|
| Global instructions | Priority, approval gate, bootstrap, routing, memory, safety, existing-project intake | Consistent and host-neutral; no policy conflict found. |
| Project templates | `AGENTS.md` and `docs/agents/*` | Created safely; absolute paths are used for the core and repository root, which limits portability. |
| Agent Skills format | Directory layout, `SKILL.md`, frontmatter fields, names, descriptions, local links | Required spec fields pass. Three skills use non-spec top-level fields. Links flagged by the scan are template examples, not broken references. |
| Skill catalog | Sources, versions, licenses, retired aliases, script presence | Attribution is documented. Phase 3 adds the generated registry, risk, context cost, and integrity checks. Eight skills carry scripts or script-like assets. |
| Installer | Profiles, path handling, merge/force, backups, instruction block, manifest, transactions, upgrade, uninstall | Safe merge works; two Phase 1 defects fixed. Phase 5 adds manifest file/hash records, append-only transaction journal, rollback/recovery, verification, upgrade adoption/migration, selective component/skill operations, and uninstall. Phase 7 splits the shared core and each host into separate manifests and transaction trees, adds legacy combined-manifest migration, and tests Codex + Claude Code co-installation, upgrade, uninstall, and rollback isolation. |
| Bootstrap | Project detection, templates, project log | Node/Rust/Python/Go/PHP/Ruby/Flutter/Dart/.NET basics plus framework and workspace detection are covered by tests; generated project text no longer embeds the absolute project root. Detection remains best-effort manifest/name evidence. |
| Context management | Progressive disclosure, budgets, duplicate instructions, cache ordering | Phase 4 adds levels 0–3, explicit budgets, reference ranking, stable prefix hashes, and duplicate-block evidence. Not automatically wired into the DSH tool pipeline. |
| Memory | Preferences, project log, skill sources, licenses, constitution | Plain Markdown with one source of truth. Phase 4 adds global/project layers, schema-versioned manifests, lexical retrieval, duplicate/conflict/secret evidence, and dry-run migration. |
| Tests and CI | Installer, governance, routing, registry, context, memory, benchmark, supply-chain, and simulated DSH suites; workflow matrix | 96 tests pass locally; CI runs Node 18/20/22/24 on Linux, Node 24 on Windows, and Node 24 on macOS, plus the deterministic benchmark gate, skill-tree integrity, and supply-chain audit. One recorded DSH live run is in BENCHMARK.md; Claude Code and Codex live-task behavior remain unverified. |
| Documentation | README, ARCHITECTURE, INSTALL, USAGE, COMPATIBILITY, GOVERNANCE, REGISTRY, ROUTING, CONTEXT, MEMORY, SECURITY, SKILLS, THIRD_PARTY, BENCHMARK, CHANGELOG | Updated through Phase 7 for the 2.3.0 release, including split manifests, multilingual routing, balanced governance, integrity/third-party auditing, expanded benchmarks, and live-validation limits. |
| Host integration | DSH Event and Service catalogs | DSH exposes `tools/pre-execute`, `tools/post-execute`, `approval/request`, and a tools guard surface. Phase 2 added the optional governance plugin. Phase 3 added a deterministic `skill_route` tool and a scoped guard inside the optional routing child; the guard and tool handlers were tested against simulated Host contracts, not a live profile. |

## Agent Skills specification check

Source checked: [Agent Skills specification](https://agentskills.io/specification) and the pinned specification source at commit `2d3e01f590f68bee2cb76a3200823e93b2cc9eaa`.

Confirmed:

- Every skill directory has `SKILL.md`.
- Every skill has a `name` and a non-empty `description`.
- Every `name` matches its directory and uses lowercase letters, digits, and hyphens.
- All names are under 64 characters and all descriptions are under 1,024 characters.
- Progressive-disclosure directories (`references/`, `scripts/`, `assets/`) are allowed by the spec; the repository uses them in the expected way.
- Retired aliases use the host-compatible `disable-model-invocation` extension; they are intentionally not model-invocable.

Compatibility notes:

- `argument-hint` is present on `handoff` and `teach`, and `version` and `user-invocable` are present on `impeccable`. These are host-specific top-level fields, not fields in the Agent Skills table. They are currently tolerated but should be understood as host extensions, not portable spec metadata.
- The OpenSpec skills declare `allowed-tools: Bash(openspec:*)` and `compatibility: Requires openspec CLI.` These are valid shape-wise, but tool-pattern support is host-dependent.
- Several skills leave `license` absent; their licenses are recorded by library metadata rather than each skill. The registry planned for Phase 3 must make that provenance explicit.

## Confirmed capabilities versus instruction-level assumptions

Confirmed by executable tests:

- Installation into the DSH, Claude Code, Codex, and generic profiles creates the expected layout.
- Safe merge skips existing payload and skill directories.
- `--force` creates backups and replaces non-protected targets.
- A managed instruction block is appended, skipped, refreshed, and backed up.
- The bootstrap creates project instructions once and skips a second run.
- Protected user memory is preserved under `--force`.
- Linked target directories are rejected before writes.
- The shared core manifest and per-host manifests record versions, roots, components, instruction metadata with the managed-block SHA-256, and per-file SHA-256 values; `--verify` passes and reports file and block drift. Codex and Claude Code can share one core with separate skill directories, manifests, and transactions.
- Installing, upgrading, uninstalling, or rolling back one host does not replace the other host's instruction file or skill directory; an explicit core uninstall/rollback is refused while another host uses the core. A legacy combined schema-1 manifest migrates to split state with a backup.
- Upgrade replaces unchanged managed files, preserves modified files, adopts a legacy installation without a manifest, and migrates legacy home tokens.
- Selective component and skill install/upgrade/uninstall preserve the other components.
- Transactions roll back on injected failure, `--rollback` restores install and uninstall states, and `--recover` restores an interrupted journal.
- Uninstall preserves protected data and modified managed files, while `--force` removes modified managed files but not protected data.
- Registry validation detects stale hashes and tampering; `registry verify` detects changed, added, missing, linked, and extra files in every skill tree; context levels 0–3, budgets, and reference selection behave as specified.
- Arabic, French, English, and mixed-language text normalization, alias expansion, routing, memory retrieval, and context ranking are covered by tests; generated perturbation and extended multilingual benchmark suites pass their gates.
- Balance-mode low-risk writes proceed while sensitive, destructive, high-risk, tool-deny, and skill-deny rules remain blocks; strict mode remains available and explicitly tested.
- Memory layers, manifests, lexical retrieval, conflict/secret evidence, and dry-run migration are covered by tests.
- The deterministic benchmark is repeatable, reports base, generated-robustness, extended-multilingual, governance, and context results plus the registry hash, supports optional latency samples, and its gate rejects missing routing guarantees or governance security regressions.
- The external-provider path refuses to run without `--allow-provider`, records a redacted config and its hash, and does not store raw task text; the mock provider is recorded fixture data with deliberate errors.
- The package declares no dependencies, keeps the Node.js 18 floor, all bundled package manifests declare no dependencies, and the installed runtime, installer, registry builder, and audit script have no network, `fetch`, or `node:child_process` imports. The supply-chain audit checks licenses, provenance, and third-party script capabilities.
- The bootstrap detects Node, PHP, Python, and Flutter frameworks plus common workspace layouts, and generated project instructions use portable root wording.
- A governance project root reached through a symlinked ancestor (the macOS `/var` temp-path case) keeps its project scope and policy decisions.

Confirmed by source inspection:

- DSH provides a `tools/pre-execute` waterfall, a `tools/post-execute` waterfall, `tools/guard`, and an `approval/request` waterfall. A DSH governance plugin can use these surfaces.
- The Skill Scout routing child now mounts only the self-scoped guard and persona; it has no skill catalog, no skill loader, and no file or shell tools. The guard checks the calling agent preset and fails open for non-scout agents. The lead agent retains its tools and continues after a no-match route, as exercised with simulated Host callbacks.
- The optional routing bundle is tested with simulated Host contracts and was not live-enabled. The recorded DSH live run in BENCHMARK.md used the installed core and skills with the headless profile, not the optional plugin.

Not verified in this audit:

- Real Claude Code or Codex host hook execution. An isolated Claude Code install and launch was attempted, but task completion was blocked by account credit; Codex was not installed.
- Real-provider benchmark behavior; the benchmark's provider path was exercised only with a local stub, and its recorded mock is not a model. The manual DSH run used `deepseek-v4-flash` but is not a routing/provider-benchmark gate.
- Runtime load of the governance plugin or the Skill Scout routing bundle inside a live DSH profile. The DSH CLI/headless version used for the live core run (0.1.1-rc.2) is below the plugin engine requirement.
- Broad routing accuracy beyond the curated, generated, and multilingual fixtures; no large held-out corpus was run.

## Findings and priority

Severity reflects impact on the repository's stated goals. "Resolved" means the Phase 1 change includes a regression test.

| ID | Severity | Finding | Status |
|---|---|---|---|
| F1 | High | `--force` overwrote `memory/PREFERENCES.md` and `memory/PROJECTS.md`, destroying user preferences and project history. Reproduced with sentinel text. | Resolved in Phase 1. |
| F2 | High | A linked `memory` directory (Windows junction or symlink) was followed and wrote outside the selected installation root. Reproduced with a sentinel outside the root. | Resolved in Phase 1: preflight and per-write checks reject links. |
| F3 | Medium | The managed instruction file was written with a truncate-then-write operation; an interruption could lose the host's instruction file. | Resolved in Phase 1: atomic temp-file plus rename, with backup. |
| F4 | High | Enforcement is instruction-level only. There is no skill authorization engine, tool permission check, project-scope check, destructive-operation guard, structured approval record, or audit trail. | Resolved in Phase 2 for the DSH tool pipeline when the optional Host plugin is enabled. Other hosts remain advisory. |
| F5 | Medium | Skill Scout's routing child has the `skill` loading capability available even though its persona forbids use. The capability is required to publish the DSH catalog, so it needs a scoped guard rather than removal. | Resolved in Phase 3 with a scoped guard; superseded in Phase 7: the child now mounts no skill catalog or loader and only its self-scoped guard/persona, with simulated Host tests. |
| F6 | Medium | No machine-readable skill registry, pinned integrity checks, risk classification, dependency/tool data, or license/compatibility validation. Eight skills carry scripts. | Resolved in Phase 3: generated registry with source/commit/license provenance, risk, requirements, context cost, integrity hashes, and validation tests. The Cloudflare snapshot remains unpinned. |
| F7 | Medium | Routing has no deterministic fallback, no confidence or uncertainty output, no overlap/conflict detection, no cache-validity model, and no trivial-task bypass. `ask-emil` and `ask-matt` have identical descriptions. | Resolved in Phase 3: deterministic metadata router, confidence/uncertainty, conflicts/overlap groups, cache validation, trivial-task skip, and fixed routing fixtures. The duplicate descriptions remain, but both router helpers are excluded from automatic routing. |
| F8 | Medium | Project bootstrap detects languages but not Laravel/PHP frameworks, React/Vue/Angular/Svelte, Python frameworks, Flutter packages, or monorepos. It writes absolute paths into generated project instructions. | Resolved in Phase 6: the bootstrap detects Node, PHP, Python, and Flutter frameworks plus npm/yarn/pnpm/Lerna/Nx/Turborepo/Rush, Cargo, and Go workspace layouts, and generated project instructions describe the root portably instead of embedding the absolute project path. Status is manifest/name-based, not toolchain validation. |
| F9 | Medium | Memory has no versioning, conflict detection, deduplication, relevance retrieval, migration, or secret detection. `--force` could also replace other user-customized core files; only the two highest-risk files are protected now. | Resolved for the update path in Phase 5: `--upgrade` preserves modified managed files using the manifest, and `--uninstall` preserves modified files unless forced. `--force` remains an explicit replacement of non-protected files after backup. |
| F10 | Medium | The installer has no transaction, uninstall, rollback command, selective installation, independent core/skill updates, upgrade migrations, integrity verification, or installation manifest. An interruption can leave a partial install. | Resolved in Phase 5: manifest with file hashes, append-only transaction journal, automatic rollback, explicit rollback/recovery, verify, upgrade with legacy-token migration, selective components/skills, and uninstall. |
| F11 | Medium | No benchmark or evaluation harness. There are no reproducible metrics for routing accuracy, context cost, approval interruptions, correctness, or security regressions. | Resolved in Phase 6: deterministic routing/governance/context fixtures, recorded-mock provider, guarded local external-provider path, JSON reports keyed to the registry hash, and a CI gate. Coverage is a fixed authored fixture; no real provider or broad corpus was run. |
| F12 | Medium | Test coverage is limited to installation and bootstrap. There are no governance, registry, routing, memory, security, or adapter tests, and CI does not run any of the planned layers. | Resolved in Phase 6: 78 tests cover governance, approvals, audit, simulated DSH, registry, router, plugin handlers, adapters, context, memory, secret scanning, migration, benchmark, supply-chain guards, bootstrap framework/workspace detection, and installer transactions/recovery; CI runs all suites plus the deterministic benchmark. Live-host execution and real-provider measurements remain out of scope and are labeled unverified. |
| F13 | Low | `THIRD_PARTY.md` reported the custom content as version 2.0.0 while the package is 2.1.0. | Fixed in Phase 1. |
| F14 | Low | The documented Node floor is 18, but CI covers only 20, 22, and 24. Cross-platform CI lacks macOS. | Resolved in Phase 5: CI covers Node 18/20/22/24 on Linux, Node 24 on Windows, and Node 24 on macOS. |
| F15 | Low | Optional host-specific frontmatter fields (`argument-hint`, `version`, `user-invocable`) are outside the Agent Skills field table. | Documented; no behavior change planned. |
| F16 | Medium | Third-party skills include executable scripts, DSH plugin folders, and hook bundles without a risk classification or approval flag. | Resolved in Phase 3: registry risk classification covers the 8 script-bearing skills (5 medium, 3 high) plus the custom routing skill at medium; the governance engine consumes it. Risk labels remain author-assigned. |
| F17 | Low | The audit's local-link scan produced false positives for intentional template examples in `domain-modeling` and `wayfinder`. | No change; these are documentation examples. |
| F18 | High | The Skill Scout routing child still carried a skill catalog/loader, and its restrictions risked constraining the lead agent instead of only the child. | Resolved in Phase 7: the child mounts only its self-scoped guard and persona, the guard checks the calling preset and fails open for non-scout agents, and no-match continues lead execution. Covered by plugin integration tests and the simulated lead-capability test. |
| F19 | Medium | Routing, memory retrieval, and context ranking used ASCII-only tokenization and a narrow alias map; Arabic and French requests were misrouted or missed. | Resolved in Phase 7: Unicode normalization, Arabic prefix/case handling, French accent/plural normalization, phrase aliases, explicit concept mapping, and language gating. Covered by router, memory, context, and extended benchmark tests. |
| F20 | High | Codex and Claude Code shared one schema-1 manifest and flat transaction history; installing or removing one agent could overwrite or invalidate the other's state. | Resolved in Phase 7: shared core manifest, per-host manifests and skill dirs, separate transaction trees, host-isolation tests, explicit core-operation refusal, and automatic legacy migration with backup. |
| F21 | Medium | The default `strict` governance mode asked for every low-risk in-project write, creating avoidable interruptions. | Resolved in Phase 7: default `balanced`, with `strict` retained and sensitive/destructive/high-risk/deny rules still mandatory. |
| F22 | Medium | `registry validate` checked registry structure and the registry hash but not each skill tree, and supply-chain checks did not audit third-party scripts. | Resolved in Phase 7: `registry verify` recomputes skill hashes/counts/trees; `audit-supply-chain.mjs` checks manifests, licenses, provenance, integrity, and static third-party script capabilities. |
| F23 | Medium | Benchmarks used only fixed authored routing cases and had no generated robustness or multilingual suite and no latency samples. | Resolved in Phase 7: 174 generated perturbation cases, a 28-case multilingual fixture, optional latency measurement, and updated gates/tests. |
| F24 | Medium | No live task-completion evidence existed for real hosts. | Partially resolved in Phase 7: one manual DSH headless run completed a file task and recorded instructions, token use, and wall time. Claude Code live completion was blocked by account credit; Codex was unavailable; the optional DSH plugin was not live-enabled. |
| F25 | Low | The short `pr` skill id matched ordinary “PR” mentions as an explicit skill name and could override review routing. | Resolved in Phase 7: ordinary PR text routes as review/PR context; `/pr`, `pr skill`, and `skill pr` remain explicit. |

## Phase 1 changes

- `scripts/install.mjs`
  - Added protected target handling for `memory/PREFERENCES.md` and `memory/PROJECTS.md`.
  - Added symlink detection for installation roots and nested target paths.
  - Added a preflight pass that checks source trees, target directories, instruction file targets, and the backup directory before writes begin.
  - Added atomic file write and atomic copy helpers for payload and instruction files.
  - Added type-conflict checks (file vs directory) and explicit errors for unsupported layouts.
  - Added an action count for protected targets in the installer summary.
- `tests/install.test.mjs`
  - Added tests for protected user memory, linked core directories, and linked instruction files.
  - Added a cross-platform symlink helper that skips unsupported environments rather than failing incorrectly.
- `README.md`, `INSTALL.md`, `ARCHITECTURE.md`, `SECURITY.md`, `THIRD_PARTY.md`, and `CHANGELOG.md`
  - Document the new protection and symlink behavior and the corrected version reference.

## Phase 3 changes

- `registry/sources.json`, `registry/taxonomy.json`, and `scripts/build-registry.mjs` now generate `core/skills-registry.json`.
- The registry records all 87 entries, 7 sources, source/commit/license provenance, risk, requirements, context cost, 8 script-bearing skill sets, integrity hashes, and the retired-alias map.
- `core/lib/registry/` adds validation, the deterministic router, cache handling, and host adapter formatters.
- `core/scripts/ncbpower.mjs` adds `registry validate`, `registry info`, and `route`.
- The optional DSH bundle adds the `skill_route` tool, the guarded routing child, and the `/name` injection filter.
- Host adapter guidance exists for DSH, Claude Code, Codex, and generic hosts; only the optional DSH plugin implements a hook.
- The new registry, router, and plugin suites plus the existing installer, governance, and DSH suites bring the total to **48 passing tests**.
- Documentation: [REGISTRY.md](REGISTRY.md), [ROUTING.md](ROUTING.md), README, ARCHITECTURE, INSTALL, USAGE, GOVERNANCE, SKILLS, and this audit.

## Phase 4 changes

- `core/lib/context/` adds levels 0–3, a shared tokenizer in `core/lib/text.mjs`, budget enforcement, reference ranking, integrity checks, stable prefix hashes, and duplicate-block evidence.
- `core/lib/memory/` adds separated layers, schema-versioned manifests, BM25-style lexical retrieval, polarity-conflict evidence, redacted secret scanning, combined scanning, and dry-run/backup migration.
- `core/scripts/ncbpower.mjs` adds `context load`, `context duplicates`, and the `memory layers|manifest|verify|search|scan|migrate` commands.
- Core instructions, preferences, and the bootstrap skill template describe progressive loading and Memory 2.0. The installer test scan explicitly exempts only the migration module that defines the legacy token literals.
- The context and memory suites plus the previous suites bring the total to **63 passing tests**.
- Documentation: [CONTEXT.md](CONTEXT.md), [MEMORY.md](MEMORY.md), README, ARCHITECTURE, INSTALL, USAGE, SECURITY, REGISTRY, and this audit.

## Phase 5 changes

- `scripts/install.mjs` adds a schema-versioned installation manifest at `<core-home>/.ncbpower-install.json` with package version, roots, components, instruction metadata including the managed-block SHA-256, registry hash, and per-file source path, byte size, and SHA-256.
- The installer adds an append-only transaction event log under `<core-home>/.ncbpower-transactions/<id>/`, a manifest snapshot, automatic rollback on a handled failure, `--rollback`, `--recover`, and `--list-transactions`. File targets are validated against the transaction roots before restore.
- `--upgrade` replaces unchanged managed files, preserves modified managed files, installs missing files, adopts a legacy installation without a manifest, cleans up unchanged orphaned managed files, and runs the legacy-token migration over core files and protected memory. `--force` remains an explicit replacement path.
- `--component core|skills|instructions`, `--skill`, `--uninstall`, and `--verify` provide selective and atomic maintenance. Uninstall preserves protected data and modified managed files unless `--force`; it removes the managed instruction block and deletes an installer-created instruction file only when it becomes empty.
- The installer tests expand from 13 to 21 cases, covering manifest contents, verification, upgrade replacement/adoption, migration, selective operations, rollback, injected-failure rollback, interrupted-journal recovery, uninstall preservation, and instruction-only installs. The full suite is **71 passing tests**.
- CI now runs Node 18/20/22/24 on Linux, Node 24 on Windows, and Node 24 on macOS.
- `.gitattributes` standardizes text line endings to LF (CRLF for Windows command scripts, binary for assets), and the registry is rebuilt from the normalized working tree so integrity hashes and context-cost measurements agree across checkouts. The normalized registry hash is `759423d5cdc1959b60a677355e318537db6cff2fe83d92a94023599c709623d8`.
- Documentation: [INSTALL.md](INSTALL.md), [SECURITY.md](SECURITY.md), [ARCHITECTURE.md](ARCHITECTURE.md), [COMPATIBILITY.md](COMPATIBILITY.md), [USAGE.md](USAGE.md), README, CONTRIBUTING, and this audit.

## Phase 6 changes

- `benchmarks/` adds fixed routing, governance, and context fixtures plus a recorded mock provider with intentional errors; `scripts/benchmark.mjs` runs them, emits a registry-hash-keyed JSON report, and gates the deterministic routing and governance guarantees. The external-provider path requires explicit authorization and records only redacted configuration and results. See [BENCHMARK.md](BENCHMARK.md).
- `tests/benchmark.test.mjs` verifies repeatability, fixture counts, mock-provider differences, authorization refusal, config redaction, and config hashing. `tests/supply-chain.test.mjs` verifies zero dependencies, the Node.js 18 floor, and no network, `fetch`, or child-process imports in the installed surface.
- `core/scripts/bootstrap-project.mjs` detects Node, PHP, Python, and Flutter frameworks and npm/yarn/pnpm/Lerna/Nx/Turborepo/Rush, Cargo, and Go workspace layouts, and reports them in JSON; the bootstrap suite covers these cases. Generated project instructions no longer embed the absolute project root.
- Governance roots, cwd values, read/write roots, and approval project paths are canonicalized through existing symlinks. This fixes macOS temp roots under `/var -> /private/var` (and linked TEMP roots generally) without changing project-relative policy semantics; a regression test covers a project root reached through a symlink.
- The full suite is **78 passing tests** locally. The deterministic benchmark records 27/27 primary, 2/2 no-match, 2/2 alias, 100% supporting precision/recall, 0 skill bodies loaded, 29/29 governance decisions, 16 approval interruptions, and 0 security regressions at registry hash `759423d5cdc1959b60a677355e318537db6cff2fe83d92a94023599c709623d8`. The recorded mock provider measures 24/27 primary and 1/2 no-match. No real provider was run.
- Version metadata moves to package/core 2.2.0; README, BENCHMARK, SECURITY, CONTRIBUTING, THIRD_PARTY, SKILL_LIBRARIES, and CHANGELOG describe the Phase 6 surface. The release adds no live-host or real-provider claim.

## Phase 7 changes (2.3.0)

- `skills/skill-scout/dsh-plugin/`: the routing child now mounts only its self-scoped guard and persona. The skill catalog and skill loader were removed from the child. `guard.js` checks the calling agent's preset, fails open for non-scout agents, and removes injected skill bodies only for the child. The persona requires the lead to continue after a no-match. Plugin version is 1.2.0.
- `core/lib/text.mjs`: Unicode-aware normalization and tokenization, Arabic/French stopwords, Arabic prefix/case ending handling, phrase aliases, explicit concept mappings, and language gating. `core/lib/registry/router.mjs` now preserves explicit short `pr` references, phrase matching, and multilingual concept text without regressing English routing.
- `scripts/install.mjs`: split shared-core and per-host manifests (`kind: core`, `kind: host`), per-host skill/instruction ownership, separate core/host transaction trees with a shared operation id, multi-host conflict checks, protected core operations, and legacy schema-1 migration with `.ncbpower-install.legacy-v1.json`. The migration bug found by the new multi-host test (adopting the migrated legacy host as the next host's manifest) was fixed by re-reading split state for the current targets; dry-run previews the same split state without writing.
- `core/lib/registry/integrity.mjs`, `core/scripts/ncbpower.mjs`: skill-tree integrity verification and the `registry verify` command. `scripts/build-registry.mjs` now shares the same file-walk and tree-hash implementation.
- `scripts/audit-supply-chain.mjs`, `tests/supply-chain.test.mjs`: package-manifest, runtime-import, registry freshness/integrity, license, provenance-pin, and third-party script capability auditing, with a machine-readable report and failing gate.
- `benchmarks/routing-extended.json`, `scripts/benchmark.mjs`, `tests/benchmark.test.mjs`: 174 generated robustness cases, 28 extended multilingual cases, and optional latency sampling. The governance fixture now sets strict mode explicitly.
- `core/lib/governance/policy.mjs`, `core/config/governance.policy.json`: default mode changed to `balanced`; `strict` remains available and is tested explicitly.
- Installer, registry, router, governance, memory, context, plugin, benchmark, and supply-chain tests now total **96**.
- One manual DSH headless run completed a file task in an isolated `DSH_HOME`; the session contained the NCBPOWER core and recorded three model calls. Claude Code live completion was blocked by account credit and Codex was unavailable. Details and exact token/latency observations are in [BENCHMARK.md](BENCHMARK.md).
- Documentation: README, INSTALL, COMPATIBILITY, ARCHITECTURE, GOVERNANCE, USAGE, REGISTRY, ROUTING, SECURITY, BENCHMARK, CHANGELOG, THIRD_PARTY, and this audit updated for 2.3.0.

## Phase acceptance criteria

| Phase | Acceptance criteria for this upgrade |
|---|---|
| 1 — Audit and critical fixes | Audit recorded; user memory and symlink defects reproduced and fixed; 13+ tests pass; docs updated. |
| 2 — Governance enforcement and security | Policy engine supports strict/balanced/autonomous/custom; approvals carry task/session/project/skill/operation scope; destructive and sensitive operations are blocked without approval; audit records are redacted and hash-chained; DSH integration is labeled enforced only when the optional hook plugin is installed; unsupported hosts degrade to advisory behavior; tests cover every rule and decision. |
| 3 — Registry and routing | `skills-registry.json` validates with zero errors and zero integrity mismatches; routing uses metadata only; deterministic routing reports confidence and uncertainty; overlap/conflict detection works; cache invalidates on context change; trivial tasks do not spawn a subagent; fallback works without subagents; adapters exist for DSH, Claude Code, Codex, and generic hosts; routing accuracy is measured on a fixed fixture set. |
| 4 — Context and memory | Level 0 never reads a skill body; levels 1–3 load progressively; budgets are enforced and reported; duplicate-instruction detection reports evidence; memory layers are separated; manifest versioning, conflict detection, lexical retrieval, secret scanning, and safe migration have tests; no benchmark claim is made without recorded results. |
| 5 — Installer and host compatibility | Installation is transactional or recoverable from a journal; rollback and uninstall restore/remove exactly the managed targets; installation manifests record version, files, and hashes; selective and independent updates work; upgrades run migrations; all platforms are tested; user data and existing configuration are preserved. |
| 6 — Tests, benchmark, and documentation | Unit, integration, recovery, security, registry, routing, memory, and adapter tests run in CI; benchmark fixtures and a mocked-provider path are deterministic; real-provider runs require explicit authorization and record model/config; documentation matches the implementation and states verified versus simulated compatibility. |
