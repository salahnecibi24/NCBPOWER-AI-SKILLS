# {{MODULE_NAME}} Java → Rust Migration Test Ledger

> Java baseline: `{{JAVA_SHA}}`
> Rust baseline: `{{RUST_SHA}}`
> Last audited: `{{AUDITED_AT}}`
> Java test command: `{{JAVA_TEST_COMMAND}}`
> Rust test command: `{{RUST_TEST_COMMAND}}`

## 0. Object-State Completion Firewall

> Authoritative object ledger: `{{OBJECT_LEDGER}}`
> Read only current facts before `<!-- historical-design-appendix-start -->`.

| `MISSING` | `MISPLACED` | `STUB` | `PARTIAL` | `UNVERIFIED` | Blocks migration completion |
|---:|---:|---:|---:|---:|---|
| <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | Any non-zero value blocks |

Passing tests, coverage, a differential subset, or a host smoke test cannot override these object facts.

## 1. Scope and Coverage Accounting

| Item | Java | Rust | Comparable | Notes |
|---|---|---|---|---|
| Included modules/production files | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
| Exclusions/generated code | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
| Tools and metrics | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | line/branch/region |
| Profile/features/target | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
| Baseline coverage | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |

### Rust File-Structure Gate

| Check | Scan scope | Result | Violating file/line | Disposition |
|---|---|---|---|---|
| `.rs` files: ≤500 normal, 501–800 reviewed, >800 must be zero | production/tests/examples/benches/testkit | <!-- TODO --> | <!-- TODO --> | Split by contract or responsibility |
| Functions/methods above Clippy's 100-line signal reviewed | production/tests/testkit | <!-- TODO --> | <!-- TODO --> | Review by responsibility; avoid mechanical cuts |
| Test placement follows Rust conventions | `src` unit tests and `tests/` integration/differential/host tests | <!-- TODO --> | <!-- TODO --> | Adjust by test boundary |

## 2. `SOURCE_PARITY/TEST_CASE`: Lossless Source-Test Migration

One row per Java test method and per concrete parameterized, repeated, template, or dynamic case. The source test tree
defines the 100% denominator; `NOT_APPLICABLE`, `BLOCKED`, and `MISSING` all block completion.

| ID | Java test/concrete case | Source contract and production call chain | Rust test | Disposition | Contract/input/assertion/fixture/cleanup preserved | Java/Rust result | Evidence |
|---|---|---|---|---|---|---|---|
| <!-- TODO --> | <!-- path#method + case_id --> | <!-- TODO --> | <!-- file#test --> | `MISSING` | No/No/No/No/No | `NOT_RUN` | `V0_STATIC` |

Allowed dispositions: `MIRRORED`, `ADAPTED`, `SPLIT`, `MERGED_APPROVED`, `NOT_APPLICABLE`, `BLOCKED`, `MISSING`.

The first four dispositions are complete only when all five preservation flags are "yes", the target test exists, and the golden/live result is
`MATCH`; the last three always block completion.

## 3. `SOURCE_PARITY/TEST_ASSET`: Exact Source-Test Asset Copy

One row per fixture, resource, script, corpus, golden file, and test data file.
The original file must be retained; when the target language needs a transformation, save the derived file separately and do not overwrite the exact copy.

| Java source file | Rust exact copy | Mode | Java SHA-256 | Rust SHA-256 | Read by target test | State |
|---|---|---|---|---|---|---|
| <!-- TODO --> | <!-- TODO --> | `COPY_EXACT` | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | `MISSING` |

## 4. Whole-Project Migration Acceptance Module

Every repository/product-level migration completion conclusion must be owned by one `<project>-test` workspace package
that unifies full replay and differential results; multi-crate, language-binding/adapter, or source-system suites
are especially mandatory. Tests inside production crates are local evidence only.

> The final directory name and Cargo package name of `<project>-test` must match; the parent directory must cite the migration roadmap's workspace-topology decision. A small root-flat project normally uses `<project>-test/`; a large contained project may use `crates/<project>-test/` or a same-named directory under a real test family.

| Package/directory | Cargo manifest | Workspace member | publish | Tested components | Full command | Aggregate artifact | State |
|---|---|---|---|---|---|---|---|
| `{{MODULE_NAME}}-test` | <!-- TODO --> | Yes | `false` | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | `MISSING` |

| Test location | Local responsibility | Whole-project responsibility it must not replace |
|---|---|---|
| Production-crate internal tests | Algorithms, parser/AST, types, local APIs | Complete source suite, cross-crate workflows, and per-case differential |
| Binding/adapter internal tests | Conversion, FFI/ABI, packaging, and host interface | Complete engine and host workflow |
| `<project>-test` | Source-test assets, end-to-end, golden/live differential, aggregate report | Must not host production logic |

FreeMarker example: `freemarker` + `freemarker-pyo3` + `freemarker-test`; the last
must set `publish = false` and be run explicitly in CI with `cargo test -p freemarker-test`.

## 5. `RUST_OBLIGATION`: Rust-Specific Obligations

| ID | Rust mechanism/component | Risk to protect | Test and assertion | Layer | State | Evidence |
|---|---|---|---|---|---|---|
| <!-- TODO --> | ownership/async/error/serde/feature/macro/unsafe/adapter | <!-- TODO --> | <!-- TODO --> | unit/integration/host/model | planned | <!-- TODO --> |

## 6. `VALUE_ADD`: Incremental Value Tests

| ID | Source | Risk/catchable defect | New test | Difference from existing tests | State | Evidence |
|---|---|---|---|---|---|---|
| <!-- TODO --> | coverage/mutant/fuzz/incident/protocol/load/security | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | planned | <!-- TODO --> |

## 7. Complete Dual-Implementation Differential and Normalization

| Case schema/exporter | Java raw output | Rust raw output | Normalizer version/rules | Result | artifact |
|---|---|---|---|---|---|
| <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |

The final gate must cover the complete source test denominator: the Java suite, Rust suite, and differential are all
`PASS`, with `mismatched = 0`, `harness_failures = 0`, and `not_run = 0`.

## 8. Test-Value Audit

| Rust test | Trace | Observable | Mutation-sensitive | Production path | Deterministic | Distinct | Disposition |
|---|---|---|---|---|---|---|---|
| <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | `KEEP` / `IMPROVE` / `MERGE` / `REMOVE_PROPOSED` |

## 9. Acceptance Results

| Gate | Command/environment | Pass/fail/skip | Evidence level | artifact | Unverified boundary |
|---|---|---|---|---|---|
| Source disposition | <!-- TODO --> | <!-- TODO --> | `V0_STATIC`–`V4_LIVE_DIFF` | <!-- TODO --> | <!-- TODO --> |
| Source-asset exact copy | <!-- TODO --> | <!-- TODO --> | SHA-256 | <!-- TODO --> | <!-- TODO --> |
| Whole-project test module | <!-- TODO --> | <!-- TODO --> | `V3_GOLDEN_DIFF`–`V7_ROLLBACK` | <!-- TODO --> | <!-- TODO --> |
| Rust obligations | <!-- TODO --> | <!-- TODO --> | `V1_RUST_LOCAL`–`V6_NONFUNCTIONAL` | <!-- TODO --> | <!-- TODO --> |
| Coverage/mutation/fuzz/load | <!-- TODO --> | <!-- TODO --> | `V6_NONFUNCTIONAL` | <!-- TODO --> | <!-- TODO --> |
| Real host/rollback | <!-- TODO --> | <!-- TODO --> | `V5_HOST` / `V7_ROLLBACK` | <!-- TODO --> | <!-- TODO --> |

## 10. Conclusion

- Source-test lossless implementation rate: <!-- TODO, must be 100%, do not substitute the Rust test count -->
- Source-test asset exact-copy rate: <!-- TODO, must be 100% with matching SHA-256 -->
- Complete differential: <!-- TODO, MATCH/total; mismatch/harness failure/not-run must be 0 -->
- Whole-project acceptance module: <!-- TODO, package/manifest/publish=false/tested components/command/artifact -->
- High-risk source-contract evidence: <!-- TODO -->
- Rust-specific obligation completion rate: <!-- TODO -->
- Are Java/Rust coverage figures comparable on the same basis: <!-- TODO -->
- Why Rust coverage exceeds Java: <!-- TODO, list new risks/contracts -->
- Blockers, stubs, flaky tests, skipped tests, and unverified targets: <!-- TODO -->
- Ignored/not-run tests, warnings, and lints: <!-- TODO -->
- `.rs` 500/800-line tiers, Clippy 100-line function signal, and test organization: <!-- TODO -->
- Conclusion: <!-- TODO; when the strict object blocker count is non-zero, write "migration incomplete" -->
