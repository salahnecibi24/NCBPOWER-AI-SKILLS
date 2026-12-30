# {{MODULE_NAME}} Java → Rust Full Migration Roadmap

> Generated: {{GENERATED_DATE}}
> Java baseline: `{{JAVA_BASELINE}}`
> Rust baseline: `{{RUST_BASELINE}}`
> Last audited against the Rust baseline: {{AUDITED_DATE}}
> Document status: `{{DOCUMENT_STATUS}}`
> Java module: `{{JAVA_ROOT}}`
> Java package root: `{{JAVA_PACKAGE_ROOT}}`
> Rust target: `{{RUST_ROOT}}`
> Maintenance rule: this document must be updated together with the object table, semantic table, name check, and code in the same change.

<!-- current-migration-contract-start -->
## Current Migration Contract

- This document is the current authoritative roadmap and must use the object ledger's current facts as input; template generation represents only `DRAFT`.
- The path algorithm retains the last `{{RETAIN_SEGMENTS}}` package directories from `{{JAVA_PACKAGE_ROOT}}`; fix `MISPLACED` first, then `MISSING`, `STUB`/`PARTIAL`, and `UNVERIFIED`.
- Dependency reuse does not replace the Spring/Java structural backbone; mark `DEPENDENCY_REUSED` only when the exact symbol, version/commit, local adapter, and integration test are complete.
- Passing tests, coverage, or successful compilation cannot override incomplete objects; do not declare a module complete while any strict blocker state exists.
- Merge effective design content from an old roadmap edition into this document's historical appendix; the plan recomputed from the current source and worktree comes first.
<!-- current-migration-contract-end -->

## 1. Migration Goals and Boundaries

### Overall Goal

<!-- TODO: describe public API, behavior, examples, documentation, test, and production-replacement goals. -->

### In Scope

| Scope | Java entry point | Rust target | Completion criteria |
|---|---|---|---|
| Production objects | <!-- TODO --> | <!-- TODO --> | Objects, methods, parameters, and logic are traceable |
| Examples/scripts | <!-- TODO --> | <!-- TODO --> | Real replay passes |
| Tests/fixtures | <!-- TODO --> | <!-- TODO --> | 100% lossless source tests/cases, exact SHA-256 test-asset copies, full differential all `MATCH`; Rust-native tests are incremental |
| Whole-project acceptance module | Source system/templatesuite/test-utils | `<project>-test` (`publish = false`) | Unifies cross-crate, binding/adapter, full replay, and differential execution; local tests cannot substitute |
| Host integration | <!-- TODO --> | <!-- TODO --> | Real dependency integration passes |

### Rust Crate Boundaries and Workspace Topology

| Java module/responsibility | Rust crate | Basis for an independent boundary | Member path | Publish/test lifecycle |
|---|---|---|---|---|
| <!-- TODO --> | <!-- TODO --> | publish/dependency/feature/target/proc-macro/FFI/test | <!-- TODO --> | <!-- TODO --> |

| Candidate topology | Project evidence | Conclusion |
|---|---|---|
| Root-flat / hybrid domain-grouped / contained `crates/` | Crate count, stable families, root noise, multiple languages, existing-path compatibility | <!-- Adopt/reject and why; counts are only review signals --> |

> Do not generate one crate per Maven/Gradle module. Determine Rust crate boundaries first, then choose a root-flat workspace for a small project, hybrid grouping for a growing project, or a contained layout for a large or multi-language repository. The parent directory of `<project>-test` follows this decision.

### Explicit Exclusions and Blockers

| Scope | State | Reason/dependency | Exposed | Coverage treatment | Exit criteria |
|---|---|---|---|---|---|
| <!-- TODO --> | `MISSING` / `STUB` / `PLATFORM_NA` | <!-- TODO; record the blocker as metadata without changing the factual state --> | <!-- TODO --> | Incomplete states are excluded; platform exclusions are listed separately | <!-- TODO --> |

## 2. Baseline Inventory

| Dimension | Java current value | Rust current value | Target | Evidence command/file |
|---|---:|---:|---:|---|
| Modules/crates | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
| Objects/primary files | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
| Public methods/constructors | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
| Examples/scripts | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
| Tests | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |

> Every statistic must include a replayable command or machine-readable manifest. Statistics from an old SHA must not be used for the current completion rate.

## 3. Design Principles

1. Align functional semantics and observable behavior; make the implementation Rust-native.
2. Map each Java class, interface, enum, or record to one primary `.rs` file.
3. Use `snake_case` for directories, files, methods, and parameters and `PascalCase` for types.
4. `lib.rs` and `mod.rs` contain declarations and re-exports only; do not define migrated objects there.
5. Migrate every existing Java object, constructor, method, generic/value parameter, return, exception, metadata tag, and key logic comment into traceable English Rust documentation.
6. Do not remove working Rust implementations; continue migrating incrementally with compatibility wrappers.
7. Compilation, registration, or file existence does not mean behavioral completion.
8. Promote component choices through semantic contracts, hard constraints, risk POCs, shared contract tests, and real-host evidence; do not replace components mechanically by Java/Rust framework names.
9. Use idiomatic naming for the public Rust API; adapt JavaBean, script-property, or reflection compatibility through an explicit registry/member resolver rather than mechanically generating `get_*`.
10. `ADAPTED` describes only the mapping form and must be accompanied by a factual state such as `MISSING`, `UNVERIFIED`, or `IMPLEMENTED`.
11. Migrated public APIs follow the local `rust-api-design` conventions: use `get_*` only for lookup, name conversions by `as_`/`to_`/`into_` and `From`/`TryFrom` semantics, and do not use `Deref` to fake inheritance.
12. Treat a complete Java source module as one migration batch by default; implement all semantic migrations continuously in dependency order during implementation.
13. Do not run a "migrate one object → compare one object → test one object" loop; complete all implementations before static audit and verification.
14. Object-level rows support full traceability and final coverage accounting, not intermediate acceptance checkpoints.
15. Java source determines the object denominator and the deterministic `src/` path within the target crate; Rust publishing, dependency, feature, target, macro/FFI, and lifecycle decisions determine crate boundaries, while project scale and families determine workspace member directories.
16. `DEPENDENCY_REUSED` must identify the exact crate, version/commit, upstream source symbol, local call site, and integration test.
17. Only non-migratable capabilities such as JVM, bytecode, or class-loader behavior may be marked `PLATFORM_NA`.
18. An authored `.rs` file with ≤500 lines is normal, 501–800 lines requires a cohesion review, and >800 lines blocks completion; functions/methods above Clippy's 100-line signal require review, and a split must not introduce a second Java object.
19. Focused Rust unit tests for private behavior may be inline; integration, differential, host, load, and whole-project acceptance tests belong under `tests/` or in a test package.
20. Repository/product-level migrations must create a non-published `<project>-test` workspace package that owns whole-project functional acceptance; this is especially mandatory for multiple crates, bindings/adapters, or a source system suite.

## 4. Dependencies and Call Chains

```mermaid
flowchart LR
    J["Java public entry point"] --> JC["Java core call chain"]
    JC --> E["External dependency/dynamic boundary"]
    R["Rust public entry point"] --> RC["Rust core call chain"]
    RC --> RE["Rust ecosystem component/adapter"]
    J -. differential contract .-> R
```

| Call chain | Java semantics | Rust design | Dynamic boundary | Verification |
|---|---|---|---|---|
| <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |

### Component Replacement Decisions

| Java responsibility | Contract to preserve | Search terms/source/observation date | Rust shape/candidates | Hard gates | Fit/ecosystem health/confidence | Dependency ownership | Adoption state | Risk POC/next gate |
|---|---|---|---|---|---|---|---|---|
| <!-- TODO --> | API/data/error/lifecycle/concurrency/security/operations | <!-- Record at least capability/protocol/constraint search terms and primary sources --> | std/direct/wrapper/trait+adapters/SPI/macro/redesign/host/exempt | contract/license/MSRV/target/runtime/security/maintenance | <!-- Per-dimension evidence; unknown items must not be scored optimistically --> | <!-- TODO --> | `CANDIDATE` / `DEPENDENCY_DECLARED` / `SPIKE_VERIFIED` / `CONTRACT_VERIFIED` / `HOST_VERIFIED` / `PRODUCTION_READY` | <!-- TODO --> |

## 5. Phase Overview

| Phase | Content | State | Deliverable | Phase exit |
|---|---|---|---|---|
| B0 | Freeze the full baseline, four documents, and batch manifest | <!-- TODO --> | SHAs, toolchains, complete object/signature/test/exception denominator | Scope, contracts, dependency order, and accounting locked |
| B1 | Lock architecture and component replacements | <!-- TODO --> | Shared errors, traits, registries, adapters, concurrency, and dependency decisions | Blocking decisions resolved or approved |
| B2 | Complete the entire semantic batch in one pass | <!-- TODO --> | All objects, methods, overloads, comments, examples, and test code | Every non-exempt row has real implementation; acceptance not yet run |
| V0 | Implementation freeze and unified static audit | <!-- TODO --> | Full CodeGraph/static differential, batch backfill of all four documents | No gaps in the full denominator, no `STUB` |
| V1 | Unified engineering verification | <!-- TODO --> | fmt/check/test/doc/Clippy/feature/target results | Whole-batch engineering gates pass |
| V2 | Unified behavioral verification | <!-- TODO --> | `<project>-test` executes complete mirror, golden/live differential, and real-script replay | Every source case `MATCH`, no skipped/not-run cases |
| V3 | Unified non-functional verification | <!-- TODO --> | Concurrency, load, soak, property/fuzz, and security reports | Thresholds pass |
| V4 | Host, gray rollout, and rollback | <!-- TODO --> | Real integration, gray rollout, and rollback records | Production-replacement gates pass |

## 6. Phase Tasks

### Current Batch: <!-- TODO: must be a complete module or a multi-module scope explicitly authorized by the user -->

| Java object/capability | Rust file/capability | Prerequisite | Work item | Final acceptance owner | State |
|---|---|---|---|---|---|
| <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | `MISPLACED` / `MISSING` / `STUB` / `PARTIAL` / `UNVERIFIED` |

> Do not run tests row by row during B2 or promote rows to "accepted". After all
> implementations are frozen, complete the static comparison and batch status
> backfill once at V0, then enter V1–V4.

## 7. Engineering and Quality Gates

Run the following commands together only after the complete B2 implementation is frozen; they are not per-object checkpoints:

```bash
cargo fmt --all --check
cargo check --workspace --all-targets --all-features
cargo test --workspace --all-targets --all-features
cargo clippy --workspace --all-targets --all-features -- -D warnings
```

Supplementary gates:

- Diff objects, methods, overloads, and parameters;
- `SOURCE_PARITY/TEST_CASE`: every Java test and concrete parameterized/dynamic case is implemented losslessly, with inputs, assertions, errors, state, side effects, and cleanup preserved;
- `SOURCE_PARITY/TEST_ASSET`: every fixture/resource/script/corpus/golden/data file is copied exactly and verified with SHA-256;
- The Java suite, Rust suite, and full golden/live differential all pass, every case is `MATCH`, and there are no mismatches, harness failures, or not-run cases;
- `RUST_OBLIGATION`: target-mechanism obligations for ownership/Drop, async cancellation, errors, serde, features, macros, unsafe, components, and adapters;
- `VALUE_ADD`: incremental tests driven by branches, mutants, properties, fuzzing, incidents, load, or security risks;
- Record component-replacement manifests, POCs, shared contracts, real hosts, and production states separately;
- Real-script, concurrency, load, fuzz, host, and rollback evidence;
- Check for concentrated definitions in `lib.rs`/`mod.rs`/`compat.rs`, wildcard imports, and empty implementations.
- Check the `.rs` 500/800-line tiers, Clippy's 100-line function signal, responsibility splits, and idiomatic Rust test organization.

## 8. Risks and Mitigations

| Risk | Impact | Trigger | Mitigation | Owner |
|---|---|---|---|---|
| <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |

## 9. Definition of Done

- [ ] The four documents and code are synchronized.
- [ ] The four documents use the same Java/Rust baselines and record the last audit date; every completion state has an evidence anchor at the current SHA.
- [ ] The complete inventory, semantic contracts, and component decisions were frozen before implementation.
- [ ] The source-module-to-crate mapping and workspace topology are recorded from project evidence, and actual member paths match.
- [ ] Every non-exempt object is genuinely implemented in B2 once, without per-object comparison, testing, or acceptance during that phase.
- [ ] V0 performs one unified static audit over the complete frozen denominator; V1–V4 execute applicable verification together.
- [ ] Every Java object, method, overload, and parameter has an explicit disposition.
- [ ] Java getters/setters are mapped to idiomatic Rust APIs; fields, scripts, or dynamic access that require compatibility are marked `ADAPTED` and have two-layer tests.
- [ ] Every `.rs` file has at most 800 physical lines; 501–800-line files and functions above Clippy's 100-line signal have a recorded cohesion review, and split files belong to the same object.
- [ ] Focused unit tests may live in `#[cfg(test)]`; integration, differential, host, load, and whole-project acceptance tests live under `tests/` or in a test package.
- [ ] Java object/method JavaDoc, every `@param`, `@return`, `@throws`, metadata tag, and key inline comment has a Rust counterpart and source anchor.
- [ ] `MISSING`, `MISPLACED`, `STUB`, `PARTIAL`, and `UNVERIFIED` are not counted as handled; blockers are metadata only.
- [ ] `DEPENDENCY_REUSED` and `PLATFORM_NA` have strict evidence; no vague exemption based on similar capabilities.
- [ ] High-value call chains have semantic migration and differential verification.
- [ ] Every third-party component has a contract, search terms and observation date, hard constraints, relative evaluation of comparable candidates, owning crate, evidence state, rejection rationales, alternatives, and exit strategy.
- [ ] Mirrored tests are not labeled as golden/live differential.
- [ ] Every Java test and concrete case is migrated 100% losslessly; every test asset is copied exactly with a matching SHA-256.
- [ ] The complete Java/Rust test suites and per-case differential pass with only `MATCH`, no harness failures or not-run cases.
- [ ] When a whole-project acceptance module is required, `<project>-test` is added to the workspace at the selected topology, has `publish = false`, and runs explicitly in CI; tests inside production crates and bindings cover only local responsibilities.
- [ ] Rust-specific obligations are audited; incremental tests identify the defects they catch and do not replace any source test.
- [ ] Real-script, concurrency, load, security, host, and rollback gates have evidence or explicit gaps.
- [ ] The final report separates structural, implementation, behavioral, integration, and production readiness.

<!-- historical-design-appendix-start -->
## Historical Design Appendix

<!-- Merge still-valid decision context from an old roadmap; historical milestones, old statistics, and old completion states must not override the current roadmap. -->
