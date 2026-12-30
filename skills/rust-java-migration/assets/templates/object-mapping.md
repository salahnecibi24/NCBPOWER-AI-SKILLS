# {{MODULE_NAME}} Java → Rust Object Mapping (Acceptance Checklist)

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

- This document is the single current authoritative ledger of object completion state; generated template output is `DRAFT` and must not be treated as completion evidence.
- The expected path retains the last `{{RETAIN_SEGMENTS}}` package directories from `{{JAVA_PACKAGE_ROOT}}` and converts names to `snake_case`; record both the expected path and the current path.
- Spring/Java source determines objects, directories, files, and public semantic boundaries; a Rust dependency determines only which logic can be reused exactly and cannot cancel the source-object ledger.
- Only `IMPLEMENTED`, `DEPENDENCY_REUSED`, and `PLATFORM_NA` count as handled; `MISSING`, `MISPLACED`, `STUB`, `PARTIAL`, and `UNVERIFIED` all block completion.
- Merge effective design notes from a historical detailed edition into the historical appendix at the end of this document; the current-fact region must first be regenerated from source and the worktree, and historical states must not override it.
<!-- current-migration-contract-end -->

This document answers "which Rust file each Java object lands in, what methods it has, and what level the current evidence reaches". Semantic consistency is recorded in the semantic mapping document.

> Execution rule: B0 registers the complete object and signature denominator once before implementation; B2 performs only the whole-batch implementation, without per-object comparison, testing, or acceptance; V0 audits after all implementations are frozen and batch-updates states and evidence.

## 1. Target Project Structure

```text
{{MODULE_NAME}}/
├── Cargo.toml
└── src/
    ├── lib.rs                 # module declarations, documentation, and re-exports only
    ├── <object>.rs            # one Java object maps to one primary file
    └── <penultimate_package>/<last_package>/
        ├── mod.rs             # module declarations and re-exports only
        └── <object>.rs
```

<!-- TODO: replace the sketch above with the real target tree. -->

## 2. State Legend

| State | Meaning | Counts as structure | Counts as implementation | Counts as behavior verification |
|---|---|---:|---:|---:|
| `MISSING` | The expected file does not exist | No | No | No |
| `MISPLACED` | A same-name/corresponding file exists but is not at the deterministic expected path | No | No | No |
| `STUB` | Only shape, empty logic, placeholder fields, `todo!()`, or `unimplemented!()` | Yes | No | No |
| `PARTIAL` | Only some branches, lifecycle, side effects, or error semantics exist | Yes | No | No |
| `UNVERIFIED` | Implementation appears complete but lacks English source comments or semantic test evidence | Yes | No | No |
| `IMPLEMENTED` | Expected path, real logic, English source comments, and semantic tests are all complete | Yes | Yes | Yes |
| `DEPENDENCY_REUSED` | The exact upstream symbol is implemented with version/commit, adapter, and local integration-test evidence | Local object-file copy not required | Yes | Yes |
| `PLATFORM_NA` | Evidence proves the capability is JVM/bytecode/class-loader or otherwise platform-only | Listed separately | Yes | Not applicable |
| `RUST_EXTENSION` | Rust-only capability | Listed separately | Outside the Java denominator | Outside the Java denominator |

## 3. Summary Statistics

| Category | Java objects | Rust primary files | Implemented | Behavior verified | Excluded/blocked |
|---|---:|---:|---:|---:|---:|
| Classes | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
| Interfaces | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
| Enums | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
| Records | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
| Annotations | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
| Exceptions | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |

## 4. Object Mapping

One row per Java object. Merge an inner class only when it is genuinely owned exclusively by the primary object, and state the reason.

| Java fully qualified name | Type | Java file/symbol | Expected Rust path | Current Rust path/symbol | Rust type | Java/Rust public method count | Source comments | State | Implementation and test evidence | Notes |
|---|---|---|---|---|---|---|---:|---|---|---|---|
| <!-- TODO --> | class/interface/enum/record/annotation/exception | <!-- TODO --> | <!-- final two segments + snake_case --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | Complete/partial/missing | `MISSING` | <!-- command/test/artifact at the current SHA --> | <!-- TODO --> |

## 5. Methods and Overloads

One row per Java signature; do not register only method names.

| Java object | Full Java signature | Parameter names/order/default/nullability | Full Rust signature | Mapping form | Overload naming strategy | JavaDoc mapping | Return/error mapping | State | Evidence |
|---|---|---|---|---|---|---|---|---|---|
| <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | `DIRECT` / `ADAPTED` | canonical / `_with_*` / trait / options | object/method/type parameter/parameter/return/exception/metadata/inline comments | <!-- TODO --> | `MISSING` | <!-- TODO --> |

## 6. Merges, Splits, and Renames

> `ADAPTED` is an API/compatibility mapping form, not a completion state; a factual state and verification evidence must accompany it.

| Java object/signature | Rust treatment | Type | Reason | Compatibility impact | Approval/evidence |
|---|---|---|---|---|---|
| <!-- TODO --> | <!-- TODO --> | merge/split/rename/replace | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |

### File Responsibility and Size Review

| Java object | Primary Rust file | Physical lines | Tier | Cohesion review/split decision | Subordinate implementation files | Introduces a second object | Evidence |
|---|---|---|---:|---|---|---|---|
| <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | NORMAL ≤500 / REVIEW 501–800 / BLOCKED >800 | validation/conversion/lifecycle/... | <!-- TODO --> | No | <!-- TODO --> |

## 7. Java-Specific and Rust Extensions

### Java-Specific

| Java object | Reason | Rust replacement | Impact | State |
|---|---|---|---|---|
| <!-- TODO --> | JVM/bytecode/class-loader evidence | <!-- TODO --> | <!-- TODO --> | `PLATFORM_NA` |

### Exact Dependency Reuse

| Java object/responsibility | Crate | Version/commit | Upstream source symbol | Local adapter/call site | Integration test and command | State |
|---|---|---|---|---|---|---|
| <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | `DEPENDENCY_REUSED` |

### Rust Extensions

| Rust file/type | Purpose | Affects the compatibility facade | Test | State |
|---|---|---|---|---|
| <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | `RUST_EXTENSION` |

## 8. Structural Acceptance

- [ ] The Java object count can be recomputed from a pinned SHA.
- [ ] The Rust primary-file count can be recomputed after excluding `lib.rs`, `mod.rs`, and generated code.
- [ ] Every object has exactly one primary Rust file.
- [ ] All authored production, test, example, bench, and test-support `.rs` files have at most 800 physical lines; 501–800-line files have a recorded cohesion review.
- [ ] Oversized or weakly cohesive objects are split by responsibility; subordinate files implement only the same Java object and introduce no second migrated object.
- [ ] Functions/methods above Clippy's 100-line signal have been reviewed, and cohesive algorithms were not split mechanically by line count.
- [ ] Focused private-behavior unit tests may live in `#[cfg(test)]`; integration, differential, host, load, and whole-project acceptance tests live under `tests/` or in a test package.
- [ ] Every Java object's expected path is calculated with `retain_segments={{RETAIN_SEGMENTS}}`; misplaced files are marked `MISPLACED`.
- [ ] Every overload and parameter has a mapping.
- [ ] Every existing Java object and method comment has a corresponding English Rust document.
- [ ] Every `@param` (including generic parameters), `@return`, `@throws`, `@since`, `@deprecated`, and relevant `@see` has an explicit disposition.
- [ ] Key Java inline/block comments are migrated beside the corresponding Rust branch or invariant.
- [ ] The complete object and signature denominator was frozen before implementation.
- [ ] States and evidence are batch-updated in the unified audit after the whole-batch implementation is frozen, not promoted object by object.
- [ ] Merges, splits, renames, exclusions, and extensions are listed separately.
- [ ] The coverage denominator does not mix in BOMs, aggregators, facades, test support, or Rust extensions.
- [ ] Every `IMPLEMENTED` row has a file/symbol and replayable semantic-test evidence at the current Rust SHA.
- [ ] Every `DEPENDENCY_REUSED` row has an exact crate, version/commit, upstream symbol, local call site, and integration test.
- [ ] Every `PLATFORM_NA` row has platform-specific evidence; "the ecosystem has it" or "semantically similar" is not a substitute.
- [ ] The module remains incomplete while any `MISSING`, `MISPLACED`, `STUB`, `PARTIAL`, or `UNVERIFIED` exists.
- [ ] This table's states have been cross-checked against the roadmap, semantic table, and name consistency check.

<!-- historical-design-appendix-start -->
## Historical Design Appendix

<!-- Merge still-valid design rationale and risk notes from an old "historical-detail edition" here. Old counts, old states, and old completion rates are historical records only and must not override the current facts above. -->
