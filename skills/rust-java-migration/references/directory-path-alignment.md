# Exact Directory-Path Alignment Rules and Practical Patterns

This document summarizes general rules, common error patterns, and verification
methods for exact directory-structure and file-path alignment in Java→Rust
migrations. It is distilled from a real EasyExcel migration project (323 Java
classes).

## 1. Naming Conversion Rules

| Rule | Java | Rust | Example |
|------|------|------|------|
| **File name** | PascalCase | snake_case | `XlsListSheetListener.java` → `xls_list_sheet_listener.rs` |
| **Type name** | PascalCase | **PascalCase unchanged** | `XlsListSheetListener` → `XlsListSheetListener` |
| **Method name** | camelCase | snake_case | `loadOrCreate` → `load_or_create` |
| **Constant name** | UPPER_SNAKE | UPPER_SNAKE | unchanged |
| **Package name** | all-lowercase, dot-separated | all-lowercase directory | `com.alibaba.excel.analysis.v03` → `analysis/v03/` |

### camelCase → snake_case conversion pitfalls

The conversion is not simply "insert an underscore before each capital letter".
Consecutive capital letters must be handled:

```
DefaultConverterLoader → default_converter_loader (correct)
HttpClientUtil → http_client_util (correct)
URLImageConverter → url_image_converter (correct, not u_r_l_image_converter)
```

Generic conversion function (Python):

```python
def to_snake(name):
    s = re.sub(r'([A-Z]+)([A-Z][a-z])', r'\1_\2', name)
    s = re.sub(r'([a-z\d])([A-Z])', r'\1_\2', s)
    return s.lower()
```

## 2. Directory Mapping Rules

```
Java package path                  → Rust directory path
com.alibaba.excel                   → easyexcel/src/ (crate root)
com.alibaba.excel.analysis          → analysis/
com.alibaba.excel.analysis.v03      → analysis/v03/
com.alibaba.excel.write.metadata    → write/metadata/
com.alibaba.excel.read.metadata     → read/metadata/
```

**Rule**: remove the Java package-name prefix (`com.alibaba.excel.`), and join the
remaining parts with `/` to obtain the Rust directory path.

### Same-named subpackages under different parents

Java can contain **same-named subpackages under different parents**; Rust must
preserve the same hierarchy:

- `read/metadata/` ≠ `write/metadata/` ≠ `metadata/` (three different packages in different locations)
- `read/metadata/holder/` ≠ `write/metadata/holder/` (each under its own parent)

**Rule**: `metadata` under `read` and under `write` are different Java packages,
and Rust must preserve the corresponding hierarchy; do not merge them into one
`metadata/` directory.

## 3. File-Level 1:1 Correspondence Rules

```
Java file                              → Rust file (exact path)
EasyExcel.java                         → easyexcel/src/easy_excel.rs
ExcelReader.java                       → easyexcel/src/excel_reader.rs
analysis/v03/XlsSaxAnalyser.java       → analysis/v03/xls_sax_analyser.rs
write/metadata/holder/WriteHolder.java → write/metadata/holder/write_holder.rs
```

### Exclusions (Rust-only; no Java counterpart)

The following files are Rust-only and do not participate in Java correspondence:

- `mod.rs` (module declaration file in each directory)
- `lib.rs` (crate root)
- `tests.rs` / `missing_tests.rs` (test files)
- Rust-only implementation files (for example, the `template/` module)

### `package-info.java` exclusion

Java's `package-info.java` file is a package-level documentation declaration and
does not correspond to any Rust object file; exclude it during comparison.

## 4. Seven Common Error Patterns During Migration

### Error 1: Path flattening

```
❌ metadata/data/CellExtra.java → metadata/cell_extra.rs (removed the data/ subdirectory)
✅ metadata/data/CellExtra.java → metadata/data/cell_extra.rs (preserved the hierarchy)
```

**Cause**: Rust developers tend to flatten directory structures, but Java
subpackages carry meaning. `metadata.data` is an independent package in Java that
contains all data-model types.

**Prevention**: Check the Java file's full package path during comparison, not
just its filename.

### Error 2: Cross-package placement

```
❌ context/AnalysisContext.java → event/analysis_context.rs (placed in the wrong package)
✅ context/AnalysisContext.java → context/analysis_context.rs (Rust directory matches the Java package)
```

**Cause**: Developers group by feature instead of by Java package structure.
`AnalysisContext` is logically "event analysis", but its Java source declares it
under the `context` package.

**Prevention**: Always follow the Java source's `package` declaration, not
feature-based grouping, when deciding directories.

### Error 3: Double nesting

```
❌ write/write/excel_builder.rs (Rust-only nesting)
✅ write/excel_builder.rs (matches the Java package structure)
```

**Cause**: Leftover intermediate state from refactoring. Rust's module system
automatically associates a file with a same-named directory (`write.rs` plus the
`write/` directory), which can cause unexpected nesting.

**Prevention**: After migration, check for double nesting of the form `<dir>/<dir>/`.

### Error 4: Filename deviates from the Java class name

```
❌ converters/Converter.java → converters/converter_trait.rs (added a _trait suffix)
✅ converters/Converter.java → converters/converter.rs (exactly matches the Java class name)
```

**Cause**: The Rust community often uses a `_trait` suffix to mark traits, but
Java 1:1 correspondence requires a filename that exactly matches the Java class
name's snake_case conversion.

**Prevention**: Only convert PascalCase → snake_case for filenames; add no
Rust-specific suffix.

### Error 5: Wrong holder/ directory location

```
❌ read/holder/ (placed at the top level under read/)
✅ read/metadata/holder/ (Java declares it under the read.metadata.holder package)
```

**Cause**: Developers simplify paths by Rust convention and overlook the full
Java package hierarchy. `read.metadata.holder` is a three-level package that
corresponds to the three-level directory `read/metadata/holder/`.

**Prevention**: Preserve every level of the Java package hierarchy, even when the
path looks "too deep".

### Error 6: Missing mod.rs declarations

After moving files, the parent directory's `mod.rs` was not updated, causing
`E0583: file not found for module`.

**Fix rule**: For every file moved into a new directory, add it to that
directory's `mod.rs`:

```rust
pub mod xxx;
pub use xxx::*;
```

**Prevention**: Immediately check the `mod.rs` of every affected directory after
a batch move.

### Error 7: Broken backward-compatible re-exports

When `core/mod.rs` acts as a thin re-export layer, it can still reference moved
submodules:

```rust
// Wrong: converter_trait was renamed to converter, and its path changed
❌ pub use crate::core::converter_trait::Converter;

// Correct: point to the new location
✅ pub use crate::converters::converter::Converter;
```

**Prevention**: Keep a thin `core/mod.rs` re-export layer, but ensure every
`pub use` points to the correct new path. Use the `::` prefix to avoid ambiguity
with external crate names (for example, `::bigdecimal`).

## 5. General Migration Steps

### Step 1: Move files with git mv

```bash
# Java's analysis/v03/handlers/ corresponds to Rust's analysis/v03/handlers/
git mv old/path/file.rs new/path/file.rs
```

Move files without changing code content, only paths.

### Step 2: Create or update mod.rs

Each new directory needs a `mod.rs`:

```rust
//! Corresponding Java: `com.alibaba.excel.xxx`

pub mod sub_module_a;
pub mod sub_module_b;

pub use sub_module_a::*;
pub use sub_module_b::*;
```

### Step 3: Rewrite import paths in bulk

```bash
# Batch-replace crate::old_path → crate::new_path
find easyexcel/src -name "*.rs" -exec perl -pi -e \
  's/crate::core::old_sub::/crate::new_module::/g' {} +
```

### Step 4: Update lib.rs / core/mod.rs re-exports

```rust
// lib.rs
pub mod analysis;
pub mod annotation;
pub mod cache;
// ...

// core/mod.rs (thin re-export layer)
pub use crate::metadata::*;
pub use crate::converters::*;
pub use crate::enums::*;
```

### Step 5: Compilation verification

```bash
cargo check -p <crate> --all-features
```

### Step 6: Full test verification

```bash
cargo test --workspace --all-features
```

## 6. Verification Script (Reusable)

The following Python script applies to any Java→Rust migration project; change
only the two parameters `java_root` and `rust_root`:

```python
import os, re

def to_snake(name):
    s = re.sub(r'([A-Z]+)([A-Z][a-z])', r'\1_\2', name)
    s = re.sub(r'([a-z\d])([A-Z])', r'\1_\2', s)
    return s.lower()

java_root = "/path/to/java/com/alibaba/excel"
rust_root = "easyexcel/src"

# Recursively collect relative paths of Java files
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

# Collect Rust files (excluding mod.rs/tests.rs/lib.rs)
rust_files = set()
for dirpath, dirs, files in os.walk(rust_root):
    for f in sorted(files):
        if f.endswith(".rs") and f not in ("mod.rs", "tests.rs", "missing_tests.rs", "lib.rs"):
            rel = os.path.relpath(os.path.join(dirpath, f), rust_root)
            rust_files.add(rel)

# Exact path matching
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

## 7. External-Crate Ambiguity for bigdecimal/url and Similar Names

When `core/mod.rs` does `pub use bigdecimal::BigDecimal`, `bigdecimal` becomes a
public module path and conflicts with the external `bigdecimal` crate (E0659).

**Fix**: Explicitly reference external crates with the `::` prefix:

```rust
// In core/mod.rs
pub use ::bigdecimal::BigDecimal;  // instead of pub use bigdecimal::BigDecimal
pub use ::num_bigint::BigInt;
pub use ::url::Url;
```

**Also**: Use the `::` prefix for re-exports in `lib.rs` as well to avoid a second
ambiguity:

```rust
// In lib.rs
pub use ::bigdecimal::BigDecimal;
pub use ::num_bigint::BigInt;
pub use ::url::Url;
```

## 8. proc-macro Crates Cannot Be Merged

Rust requires proc-macro crates (`#[proc_macro_derive]`, etc.) to be independent
crates; they cannot be merged with a normal library crate. During migration:

- Keep `easyexcel-macro` as an independent proc-macro crate
- Reference it from the main crate through `dependencies`
- Use `proc_macro_crate::crate_name` to detect the consuming crate name during macro expansion

## 9. Fixtures Belong Outside src/

Test data files (`.b64`, `.gz`, `.json` fixtures) should not live in production
source directories. Place them under `<project>-test/tests/fixtures/` and
reference them through relative paths with `include_str!`. After moving them, just
update the `include_str!` paths; runtime behavior does not need to change.
