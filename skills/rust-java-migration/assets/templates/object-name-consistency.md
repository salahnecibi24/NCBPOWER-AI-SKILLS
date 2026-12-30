# {{MODULE_NAME}} Java and Rust Object Name Consistency Check

> Check date: {{GENERATED_DATE}}
> Java baseline: `{{JAVA_BASELINE}}`
> Rust baseline: `{{RUST_BASELINE}}`
> Last audited against the Rust baseline: {{AUDITED_DATE}}
> Document status: `{{DOCUMENT_STATUS}}`
> Java module: `{{JAVA_ROOT}}`
> Java package root: `{{JAVA_PACKAGE_ROOT}}`
> Rust target: `{{RUST_ROOT}}`

<!-- current-migration-contract-start -->
## Current Migration Contract

- This document is one of the four current authorities and is responsible for checking names, files, and directory locations; generated template output is only `DRAFT` and must not be used to claim migration completion.
- The path algorithm is fixed: compute the package path relative to `{{JAVA_PACKAGE_ROOT}}`, retain the last `{{RETAIN_SEGMENTS}}` segments, and convert the filename to `snake_case`; a same-name file in the wrong directory is `MISPLACED`.
- Each Java class/interface/enum/record corresponds to one `.rs` file containing real logic; an inner class and its exclusive Builder may share the primary object's file.
- Only `IMPLEMENTED`, `DEPENDENCY_REUSED` with exact dependency evidence, and `PLATFORM_NA` with platform evidence count as handled; `MISSING`, `MISPLACED`, `STUB`, `PARTIAL`, and `UNVERIFIED` are all incomplete.
- Cargo compilation or passing tests, coverage, same-name types, re-exports, facades, similar ecosystem capabilities, and historical documents cannot override these object facts.
- If old document content must be retained, merge it into the historical design appendix at the end of this document; current generated facts come first, and historical states and statistics must not be written back into current conclusions.
<!-- current-migration-contract-end -->

> This document is the whole-batch final audit artifact for V0. Do not fill, compare, or
> accept it object by object during B2 implementation; after the complete Rust batch is frozen, generate it once from the same denominator and reconcile it with the other three documents.

## 1. Counting Scope

- Java: classes, interfaces, enums, records, annotations, and exceptions; exclude `package-info` and explicitly generated code.
- Rust: primary migrated-object files; exclude `lib.rs`, `mod.rs`, test support, facades, and generated code.
- Methods: count complete signatures; count each Java overload separately.
- Completion: only `IMPLEMENTED`, `DEPENDENCY_REUSED`, and `PLATFORM_NA` count as handled; the five incomplete states must not be counted.
- Evidence: every completion conclusion must point to a Java/Rust file or symbol at the current baseline, test/oracle, command, and applicable artifact.

## 2. Summary Statistics

| Dimension | Java | Rust | Exact match | Different shape | Missing | Rust addition |
|---|---:|---:|---:|---:|---:|---:|
| Objects/primary files | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
| Public methods/constructors | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
| Parameter sequences | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
| Examples/scripts | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
| Tests | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
| Test-asset SHA-256 | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |

## 3. Exact Object Name Matches

A PascalCase Java object should map to a snake_case Rust file and a PascalCase Rust type.

| Java fully qualified name | Rust file | Rust type | Method count Java/Rust | State | Evidence |
|---|---|---|---|---|---|
| <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | `MISSING` | <!-- TODO --> |

## 4. Present in Java, Missing in Rust

| Java object | Category | Java method count | Reason for absence | Priority | Plan |
|---|---|---|---:|---|---|---|
| <!-- TODO --> | not migrated/blocked/JVM-specific | <!-- TODO --> | <!-- TODO --> | P0/P1/P2 | <!-- TODO --> |

## 5. Present in Rust, No Java Counterpart

| Rust file/type | Category | Purpose | Enters the compatibility facade | Coverage treatment |
|---|---|---|---|---|
| <!-- TODO --> | facade/macro/test-support/adapter/extension | <!-- TODO --> | <!-- TODO --> | `RUST_EXTENSION` listed separately |

## 6. Merge, Split, and Rename Check

| Java object | Rust file/type | Treatment | One object per file | Risk | Fix/approval |
|---|---|---|---|---|---|
| <!-- TODO --> | <!-- TODO --> | merged/split/renamed | Yes/No | <!-- TODO --> | <!-- TODO --> |

## 7. Method Name and Overload Check

| Full Java signature | Expected idiomatic Rust API | Full Rust signature | Mapping form | Parameter count | Default/nullable/varargs | Result |
|---|---|---|---|---|---:|---|---|
| <!-- TODO --> | <!-- getter without get_; semantic setter/into/mut/bool/builder naming --> | <!-- TODO --> | `DIRECT` / `ADAPTED` | <!-- TODO --> | <!-- TODO --> | match/adapted match/missing |

## 8. Parameter Consistency Check

| Java method | Java parameter | Rust parameter | Order | Type semantics | Ownership/nullability | Result |
|---|---|---|---|---|---|---|
| <!-- TODO --> | `slotKey` | `slot_key` | Same | <!-- TODO --> | borrowed/owned/`Option` | <!-- TODO --> |

### JavaBean/Script Property Adaptation Check

| Java getter/setter | Rust API | Dynamic property access | Resolution/registration location | Mapping form | Behavior evidence | State |
|---|---|---|---|---|---|---|
| `getName()` / `setName(v)` | `name()` / `set_name(v)` | `user.name` / assignment | <!-- TODO --> | `ADAPTED` | Validation/side effects/errors/visibility | `MISSING` |

## 9. Business Logic Consistency Check

### Exact Match and Verified

| Java method/call chain | Rust method/call chain | Key branch/side effect | Evidence level and oracle |
|---|---|---|---|
| <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |

### Partially Matching or Unverified

| Java method/call chain | Current Rust behavior | Gap | State | Next evidence |
|---|---|---|---|---|
| <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | `PARTIAL` / `UNVERIFIED` | <!-- TODO --> |

### Not Implemented or Blocked

| Java method/call chain | Rust location | Reason/dependency | Exposed | Exit criteria |
|---|---|---|---|---|
| <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |

## 10. Structural Red-Line Check

| Check | Result | File/line | Disposition |
|---|---|---|---|
| `lib.rs` / `mod.rs` define many objects | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
| `compat.rs` concentrates real logic while object files only forward | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
| `todo!()` / `unimplemented!()` / empty implementation | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
| Wildcard imports in production code | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
| One Rust file maps to multiple Java objects | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
| `.rs` file is 501–800 lines without a completed cohesion review | <!-- TODO --> | <!-- TODO --> | Review cohesion and split by responsibility when needed |
| Any authored `.rs` file exceeds 800 physical lines | <!-- TODO --> | <!-- TODO --> | Split by responsibility; blocks completion |
| Function/method above Clippy's 100-line signal without review | <!-- TODO --> | <!-- TODO --> | Review by responsibility; avoid mechanical cuts |
| An oversized subordinate file introduces a second Java object | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
| Integration/differential/host/load/whole-project tests embedded in a production module | <!-- TODO --> | <!-- TODO --> | Move to `tests/` or a test package; focused unit tests may stay inline |
| Same-name Rust file is not in the expected directory calculated from the final two segments | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
| `DEPENDENCY_REUSED` lacks crate/version-or-commit/source symbol/local adapter integration test | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
| `PLATFORM_NA` lacks JVM/bytecode/class-loader or other non-migratable evidence | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
| Java object comments lack an English Rust counterpart | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
| Java constructor/method comments lack an English Rust counterpart | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
| Java generic/value `@param` lacks a `# Type Parameters`/`# Parameters` counterpart | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
| Java `@return`/`@throws`/metadata tags lack a Rust counterpart | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
| Key Java inline/block comments lack a Rust counterpart | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
| Rust comments contain only generic descriptions that do not preserve the original contract | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
| JavaBean accessors mechanically generate `get_*` (not a real lookup) | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
| `name_mut()` or public fields bypass Java invariants | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
| Wrapper types use `Deref`/`DerefMut` to emulate Java inheritance | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
| `ADAPTED` properties lack an explicit registry/member resolver or two-layer tests | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |

## 11. Conclusion

| Dimension | Numerator/denominator | Conclusion | Unverified boundary |
|---|---|---|---|
| Structural coverage | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
| Implementation coverage | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
| Behavioral coverage (mirrored/golden/live separate) | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
| Test coverage | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
| Integration coverage | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
| Production readiness | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |

### Four-Document Consistency

| Check | Result | Conflict location | Fix |
|---|---|---|---|
| The four documents use the same Java/Rust SHAs | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
| Object totals, exclusions, and denominators are the same | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
| Completion states do not conflict with technical/semantic gaps | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
| Every `IMPLEMENTED` has current implementation and semantic-test evidence | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
| Every `DEPENDENCY_REUSED` and `PLATFORM_NA` has exact evidence | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
| Every merge/split/rename has approval | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |

### Next Actions

1. <!-- TODO: P0 gaps -->
2. <!-- TODO: P1 differential and replay -->
3. <!-- TODO: concurrency, load, security, host, and rollback -->

<!-- historical-design-appendix-start -->
## Historical Design Appendix

<!-- Merge still-useful audit notes from an old name-consistency check. Old counts, old paths, and old completion rates must not override the current scan results. -->
