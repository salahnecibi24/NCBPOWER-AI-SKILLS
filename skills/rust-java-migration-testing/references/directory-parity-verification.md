# Directory Path Alignment Verification and Post-Migration Checks

This document is the test and verification companion to
`rust-java-migration/references/directory-path-alignment.md`. It describes how,
after migration, to verify exact 1:1 directory-path correspondence, 100% semantic
functionality coverage, and detection of common regressions.

## 1. Exact Path Check Script (First Step After Migration)

After migration, verify exact 1:1 correspondence between Rust file paths and Java
package paths. This is a precondition for `MISPLACED` → `IMPLEMENTED`.

### Check script

```python
import os, re

def to_snake(name):
    s = re.sub(r'([A-Z]+)([A-Z][a-z])', r'\1_\2', name)
    s = re.sub(r'([a-z\d])([A-Z])', r'\1_\2', s)
    return s.lower()

java_root = "/path/to/java/com/example/module"
rust_root = "src"

java_files = {}
for dirpath, dirs, files in os.walk(java_root):
    for f in sorted(files):
        if f.endswith(".java") and f != "package-info.java":
            rel = os.path.relpath(os.path.join(dirpath, f), java_root)
            java_name = f.replace(".java", "")
            snake = to_snake(java_name)
            java_dir = os.path.dirname(rel)
            expected = f"{java_dir}/{snake}.rs" if java_dir else f"{snake}.rs"
            java_files[expected] = rel

rust_files = set()
for dirpath, dirs, files in os.walk(rust_root):
    for f in sorted(files):
        if f.endswith(".rs") and f not in ("mod.rs", "tests.rs", "missing_tests.rs", "lib.rs"):
            rel = os.path.relpath(os.path.join(dirpath, f), rust_root)
            rust_files.add(rel)

matched = sum(1 for ep in java_files if ep in rust_files)
wrong = []
for ep, jp in java_files.items():
    if ep not in rust_files:
        fn = os.path.basename(ep)
        found = [rf for rf in rust_files if os.path.basename(rf) == fn]
        actual = found[0] if found else "MISSING"
        wrong.append((jp, ep, actual))

print(f"Exact matches: {matched}/{len(java_files)}")
print(f"Mismatches: {len(wrong)}")
for jp, ep, actual in wrong:
    print(f"  {jp} → expected {ep}, actual {actual}")
```

### Verification criteria

- **323/323 = 100% exact matches** = paths fully aligned
- **Filename matches but path differs** = `MISPLACED`; requires correction
- **Completely absent** = `MISSING`; requires creation

### Use in tests

Integrate this script into the xtask migration audit tests so CI automatically
detects path drift:

```rust
// xtask/tests/spawn_binary.rs
#[test]
fn xtask_migration_audit_strict_accepts_flag_alias() {
    // Read file-map.csv and check that each row's rust_file exists on disk.
    // Any absence fails the test.
}
```

## 2. Six Classes of Compilation Errors After Directory Moves

Common compilation-error patterns after moving files, with detection and repair
methods:

### Type 1: E0583 file not found for module (50+ errors)

**Cause**: The file moved to a new directory, but the parent `mod.rs` still
references the old path.

**Detection**:
```bash
cargo check -p <crate> --all-features 2>&1 | grep "E0583"
```

**Fix**: Create `mod.rs` in every new directory and declare all submodules.

### Type 2: E0761 file for module found at both

**Cause**: Both `xxx.rs` and `xxx/mod.rs` exist in the same directory.

**Detection**:
```bash
cargo check -p <crate> --all-features 2>&1 | grep "E0761"
```

**Fix**: Delete the conflicting file and keep `mod.rs`.

### Type 3: E0405 cannot find trait

**Cause**: After a file rename (for example, `converter_trait.rs` → `converter.rs`),
the glob re-export chain is broken.

**Detection**:
```bash
cargo check -p <crate> --all-features 2>&1 | grep "E0405"
```

**Fix**: Update `pub use` declarations in `mod.rs`.

### Type 4: E0425 cannot find type

**Cause**: The type moved to a new directory, but the re-export path in
`core/mod.rs` was not updated.

**Detection**:
```bash
cargo check -p <crate> --all-features 2>&1 | grep "E0425"
```

**Fix**: Add `pub use crate::new_path::TypeName;` in `core/mod.rs`.

### Type 5: E0659 ambiguous

**Cause**: `pub use bigdecimal::BigDecimal` in `mod.rs` makes `bigdecimal` a
module path, causing ambiguity with the external crate.

**Detection**:
```bash
cargo check -p <crate> --all-features 2>&1 | grep "E0659"
```

**Fix**: Use the `::` prefix: `pub use ::bigdecimal::BigDecimal;`

### Type 6: Broken test fixture paths

**Cause**: After fixtures move, the relative paths of `include_str!` become invalid.

**Detection**:
```bash
cargo test -p <crate> --all-features 2>&1 | grep "couldn't read"
```

**Fix**: Update the relative `include_str!` paths, or build an absolute path with
`env!("CARGO_MANIFEST_DIR")`.

## 3. Semantic Functionality Coverage Verification

### Golden tests (Java semantic comparison)

Golden tests are the strongest evidence for Java→Rust semantic equivalence:

1. **Java golden exporter**: run the Java project to generate expected output (JSON/XLSX/CSV)
2. **Rust implementation**: run the same inputs to generate actual output
3. **Per-case comparison**: every case's output must be `MATCH`

```rust
#[test]
fn golden_simple_data_xlsx_write() {
    // Read the expected JSON generated by Java.
    let expected = include_str!(
        "../../../easyexcel-test/tests/golden/simple_data_xlsx_write.expected.json"
    );
    // Run the Rust implementation.
    let actual = run_rust_write(...);
    // Compare every field.
    assert_eq!(normalize(actual), normalize(expected));
}
```

### Coverage verification (cargo-llvm-cov)

```bash
# Run in the CI environment
cargo llvm-cov --workspace --all-features
```

**Gate rules**:
- 95% fail-under as regression protection (not 100%, because mathematically unreachable residuals exist)
- Verify each residual line as unreachable (test-code `?` error edges, defensive branches, derive attributes)

### xtask Migration Audit

The `xtask` test verifies that every Rust path in `file-map.csv` exists on disk:

```bash
cargo test -p xtask --test spawn_binary xtask_migration_audit_strict_accepts_flag_alias
```

**Gate rule**: Any `missing rust file` fails the test.

## 4. Regression Test Checklist

After migration, verify the following checks in order:

| # | Check | Command | Pass criterion |
|---|---|---|---|
| 1 | Compile check | `cargo check --workspace --all-features --all-targets` | 0 error |
| 2 | Format check | `cargo fmt --all -- --check` | 0 diff |
| 3 | Clippy check | `cargo clippy --workspace --all-features --all-targets -- -D warnings` | 0 warning |
| 4 | Full test run | `cargo test --workspace --all-features` | 0 failed |
| 5 | Golden tests | `cargo test -p <project>-test --test java_golden_tests` | 88/88 passed |
| 6 | Path check | Python check script | 323/323 = 100% |
| 8 | Coverage | `cargo llvm-cov --workspace --all-features` | ≥ 95% |

## 5. file-map.csv Synchronization Verification

After every file move, `docs/migration/file-map.csv` must be updated.
The xtask test verifies that every `rust_file` path in the CSV exists on disk.

### Update script

```python
import csv, os, re

def to_snake(name):
    s = re.sub(r'([A-Z]+)([A-Z][a-z])', r'\1_\2', name)
    s = re.sub(r'([a-z\d])([A-Z])', r'\1_\2', s)
    return s.lower()

# Build the Java → expected Rust path mapping
java_to_expected = {}
for dirpath, dirs, files in os.walk(java_root):
    for f in files:
        if f.endswith(".java") and f != "package-info.java":
            rel = os.path.relpath(os.path.join(dirpath, f), java_root)
            snake = to_snake(f.replace(".java", ""))
            java_dir = os.path.dirname(rel)
            expected = f"easyexcel/src/{java_dir}/{snake}.rs" if java_dir else f"easyexcel/src/{snake}.rs"
            java_col = f"easyexcel-core/src/main/java/com/alibaba/excel/{rel}"
            java_to_expected[java_col] = expected

# Update file-map.csv
with open('docs/migration/file-map.csv', 'r') as f:
    rows = list(csv.reader(f))
rust_col = rows[0].index('rust_file')
for row in rows[1:]:
    if row[0] in java_to_expected:
        row[rust_col] = java_to_expected[row[0]]
```

## 6. Fixture Path Migration Verification

After fixtures move, `include_str!` relative paths must be correct:

```bash
# Detect broken include_str! paths
cargo test -p <crate> --all-features 2>&1 | grep "couldn't read"
```

**Fix rules**:
- Compute the relative path from the source file to the fixtures directory
- Deeply nested files may need multiple `../../../` levels
- Or build an absolute path with `env!("CARGO_MANIFEST_DIR")`

## 7. Performance Regression Verification

Directory migration should not introduce performance regressions:

```bash
# Million-row benchmark
cargo run --release -p <crate> --example million_rows -- 1000000 /tmp/bench.xlsx
```

**Verification criterion**: write/read times are on the same order of magnitude
as before migration (within ±10%).
