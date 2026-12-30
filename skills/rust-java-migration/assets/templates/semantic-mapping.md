# {{MODULE_NAME}} Java → Rust Functional Semantic Migration Mapping

> Generated: {{GENERATED_DATE}}
> Java baseline: `{{JAVA_BASELINE}}`
> Rust baseline: `{{RUST_BASELINE}}`
> Last audited against the Rust baseline: {{AUDITED_DATE}}
> Document status: `{{DOCUMENT_STATUS}}`
> Java module: `{{JAVA_ROOT}}`
> Java package root: `{{JAVA_PACKAGE_ROOT}}`
> Rust target: `{{RUST_ROOT}}`

<!-- current-migration-contract-start -->
## Current Migration Contract

- This document is the current authoritative semantic ledger; template generation is only `DRAFT`, and the existence of a table, compilation, or green tests must not be used to infer semantic migration completion.
- Java source and call chains define the Advice/Interceptor, lifecycle, side-effect, error, concurrency, and extension semantics that must be preserved; Rust dependencies define only implementation boundaries that can be reused exactly.
- Calculate paths by retaining the last `{{RETAIN_SEGMENTS}}` segments after `{{JAVA_PACKAGE_ROOT}}`; if directories or objects are not aligned, the migration remains incomplete even when local semantic tests pass.
- `DEPENDENCY_REUSED` must record the crate, version/commit, source symbol, local adapter, and integration test; "similar capability" or "exists in the ecosystem" is not reuse evidence.
- Only `IMPLEMENTED`, `DEPENDENCY_REUSED`, and `PLATFORM_NA` count as handled; historical descriptions may appear only in the appendix at the end and must not override current facts.
<!-- current-migration-contract-end -->

This document answers "does the functionality exist, how is it implemented in Rust, and is observable behavior equivalent". Every completion conclusion must link to a Java/Rust file or symbol, test/oracle, command, and applicable artifact.

> Execution rule: lock all semantic contracts once before implementation; B2 completes the whole batch of implementation and test code continuously,
> but does not run per-object verification; after implementation freeze, fill in the verification baseline and batch-upgrade states.

## 1. Core Capabilities and Call Chains

| Capability | Java entry point and call chain | Rust entry point and call chain | Semantic difference | State | Evidence |
|---|---|---|---|---|---|
| <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | `MISSING` | <!-- TODO --> |

## 2. Types, Ownership, and Nullability

| Java semantics | Rust mapping | Lifetime/ownership | `null`/default semantics | State | Test |
|---|---|---|---|---|---|
| <!-- TODO --> | <!-- TODO --> | owned/borrowed/`Arc`/`Cow` | `Option` / explicit default | `MISSING` | <!-- TODO --> |

## 3. Methods, Overloads, and Generics

| Java signature family | Rust API | Mapping form | Overload handling | Generic/trait bounds | Behavior difference | State |
|---|---|---|---|---|---|---|
| <!-- TODO --> | <!-- TODO --> | `DIRECT` / `ADAPTED` | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | `MISSING` |

### JavaBean and Dynamic Property Adaptation

| Java field/getter/setter | Idiomatic Rust API | Script/dynamic property | registry/member resolver | Mapping form | Two-layer verification | State |
|---|---|---|---|---|---|---|
| `getName()` / `setName(v)` | `name()` / `set_name(v)` | `user.name` / `user.name = v` | <!-- TODO --> | `ADAPTED` | Rust API + script compatibility | `MISSING` |

## 4. Error Model

| Java exception/error path | Rust error type | Root cause and context | Retry/rollback semantics | State | Differential test |
|---|---|---|---|---|---|
| <!-- TODO --> | `thiserror` / typed `Result` | <!-- TODO --> | <!-- TODO --> | `MISSING` | <!-- TODO --> |

## 5. Serialization and Data Formats

| Java/Jackson behavior | serde implementation | Fields/aliases/defaults/polymorphism | Wire-format compatibility | State | Golden fixture |
|---|---|---|---|---|---|
| <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | `MISSING` | <!-- TODO --> |

## 6. Collections, Ordering, and Numeric Values

| Java semantics | Rust container/numeric type | Order/duplicates/precision | Boundary difference | State | Test |
|---|---|---|---|---|---|
| <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | `MISSING` | <!-- TODO --> |

## 7. Concurrency, Async, and Lifecycle

| Java mechanism | Rust mechanism | Atomicity/backpressure/cancellation | Shutdown and resource cleanup | State | Concurrency evidence |
|---|---|---|---|---|---|
| <!-- TODO --> | `Mutex`/`RwLock`/`DashMap`/Tokio/Rayon | <!-- TODO --> | <!-- TODO --> | `MISSING` | <!-- TODO --> |

## 8. SPI, Reflection, and Dynamic Dispatch

| Java dynamic boundary | Rust replacement | Registration/selection timing | Extensibility difference | State | Test |
|---|---|---|---|---|---|
| <!-- TODO --> | trait registry / `inventory` / factory | <!-- TODO --> | <!-- TODO --> | `MISSING` | <!-- TODO --> |

## 9. Annotations, Code Generation, and Macros

| Java annotation | Consumption timing | Rust approach | macro/runtime/adapter boundary | State | Compile test |
|---|---|---|---|---|---|
| <!-- TODO --> | compile/runtime/framework scan | derive/attribute/middleware/registry | <!-- TODO --> | `MISSING` | <!-- TODO --> |

## 10. Component Replacement and Third-Party Dependencies

| Java responsibility/component | Contract to preserve | Search terms/source/observation date | Rust shape/candidates | version/features/ownership | Hard gate | Fit/ecosystem health/confidence | Adoption state | Evidence/next gate |
|---|---|---|---|---|---|---|---|---|
| <!-- TODO --> | <!-- TODO --> | <!-- capability/protocol/constraint query; crates.io/docs.rs/source/RustSec --> | std/direct/wrapper/trait+adapters/SPI/macro/redesign/host/exempt | <!-- TODO --> | contract/license/MSRV/target/runtime/security/maintenance | <!-- per-dimension evidence and unknowns --> | `CANDIDATE` / `DEPENDENCY_DECLARED` / `SPIKE_VERIFIED` / `CONTRACT_VERIFIED` / `HOST_VERIFIED` / `PRODUCTION_READY` | <!-- TODO --> |

### Reused Dependency Objects

| Java object/exact responsibility | Crate | Version/commit | Upstream source symbol | Local adapter/call site | Integration test/oracle/command | Object state |
|---|---|---|---|---|---|---|
| <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | `DEPENDENCY_REUSED` |

## 11. Framework and Host Integration

| Java host | Rust adapter | Core isolation approach | Start/stop/observability/errors | State | E2E |
|---|---|---|---|---|---|
| Spring Boot / Quarkus / standalone | framework-neutral contract + approved thin adapter(s) | <!-- TODO --> | <!-- TODO --> | `MISSING` | <!-- TODO --> |

## 12. Examples, Scripts, and Documentation

| Java asset | Rust counterpart | Configuration/input | Expected output | State | Replay command |
|---|---|---|---|---|---|
| <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | `MISSING` | <!-- TODO --> |

## 13. Explicit Non-Migrations and Rust Additions

| Item | Category | Reason | Replacement/impact | Coverage treatment | Approval |
|---|---|---|---|---|---|
| <!-- TODO --> | `PLATFORM_NA` / `RUST_EXTENSION` | <!-- JVM/bytecode/class-loader evidence or Rust-extension reason --> | <!-- TODO --> | Listed as a separate exclusion | <!-- TODO --> |

## 14. Verification Baseline

Run only after the complete implementation batch is frozen, and fill in evidence at each level:

| Evidence level | Command/environment | Passed | Failed/skipped | Conclusion |
|---|---|---:|---|---|
| `V0_STATIC` static structure/no stubs | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
| `V1_RUST_LOCAL` Rust-local tests | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
| `V2_MIRRORED` Java mirrored contracts | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | Not equivalent to differential |
| `V3_GOLDEN_DIFF` Java golden differential | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
| `V4_LIVE_DIFF` Java/Rust live differential | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
| `V5_HOST` real host/dependencies | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
| `V6_NONFUNCTIONAL` concurrency/mutation/load/fuzz/security | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
| `V7_ROLLBACK` gray rollout/rollback | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |

### Three Test Ledgers

| Ledger | Scope | Completed/total | Key gaps | Evidence |
|---|---|---:|---|---|
| `SOURCE_PARITY` | Every Java test and concrete parameterized/dynamic case is implemented losslessly and has a differential `MATCH` | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
| `SOURCE_TEST_ASSET` | Every source test file/fixture/script/corpus/data file is copied exactly with a matching SHA-256 | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
| `FULL_DIFFERENTIAL` | The complete Java/Rust suites pass and every concrete case is `MATCH` | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
| `RUST_OBLIGATION` | Target-mechanism risks in ownership, async, errors, serialization, features, macros, unsafe, adapters, and components | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
| `VALUE_ADD` | Branch/mutant/property/fuzz/incident/load/security-driven tests that identify a defect they can catch | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |

> Claim Rust coverage above Java only when tools, scope, profile/features/target are broadly comparable; coverage is not evidence that replaces behavioral equivalence.

> Completion firewall: while the object ledger still contains `MISSING`, `MISPLACED`, `STUB`, `PARTIAL`, or `UNVERIFIED`, no test, coverage, or component evidence can promote the module to complete.

<!-- historical-design-appendix-start -->
## Historical Design Appendix

<!-- Merge still-valid design rationale from an old semantic document. Old states, old test counts, and old completion conclusions are historical background only. -->
