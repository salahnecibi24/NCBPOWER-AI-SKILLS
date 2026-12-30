# Comment Migration Contract

Use this contract for the complete migration batch. Preserve documentation
semantics; translate into clear English Rust documentation rather than copying
JavaDoc syntax mechanically.

## Contents

- [Mandatory mappings](#mandatory-mappings)
- [Complete example](#complete-example)
- [Batch audit](#batch-audit)

## Mandatory mappings

| Java source | Required Rust target |
|---|---|
| class/interface/enum/record/annotation/exception JavaDoc | Rust-native `///` immediately before the primary Rust type; an optional source anchor may appear here |
| constructor/method JavaDoc | Rust-native `///` immediately before the associated function, method, or trait method; an optional source signature may appear here |
| `@param <T>` | `# Type Parameters` entry using only the Rust generic name and its real contract |
| `@param value` | `# Parameters` entry using only the mapped Rust parameter and its real contract |
| `@return` | `# Returns`; omit only when both APIs truly return no value |
| `@throws` | `# Errors`, naming each Rust error variant and its actual trigger |
| `@since`, `@deprecated`, `@see` | equivalent doc section/link and Rust attribute when applicable |
| semantic inline/block comment | English `//` comment beside the corresponding Rust branch or invariant |

Apply these rules:

- Write Rust documentation for users of the new Rust project. Do not expose old
  Java parameter names, exception types, or `Corresponding Java` labels below the type or
  method level.
- Keep detailed object, signature, overload, parameter-name, return, and
  exception mappings in the four migration documents, not in Rust `# Parameters`,
  `# Returns`, `# Errors`, field, variant, or inline comments.
- Preserve preconditions, defaults, nullability, units, ranges, ownership,
  ordering, side effects, thread safety, blocking/async behavior, lifecycle,
  security, and compatibility notes.
- Document every source `@param`; also document any new public Rust parameter and
  explain its Rust contract without migration-history prose.
- When several Java overloads map to one Rust API, merge their documentation
  without losing signature-specific defaults, errors, or side effects.
- When parameters become an options struct, transfer each `@param` contract to
  the corresponding documented field and record the mapping.
- Preserve meaningful documentation on private methods too. Public Rust items
  require useful Rust-native documentation even when the Java source lacks
  JavaDoc; record newly authored clarification in the migration documents.
- Do not preserve stale or false claims silently. Record the source statement,
  explain the approved semantic change, and update all four migration documents.
- Do not count comments, blank descriptions, translated names alone, or generic
  boilerplate as documentation parity.
- When a project denies Clippy `missing_errors_doc` but requires the localized
  `# Errors` heading, configure or narrowly allow that lint at the documented API;
  do not replace real error conditions with generic prose merely to satisfy it.

## Complete example

Java source:

```java
/**
 * Account debit service. Implementations must ensure that debit operations for
 * the same account are serialized and visible.
 *
 * @since 2.0
 */
public final class AccountService {
    /**
     * Deducts the specified amount from the account.
     *
     * @param accountId Account identifier; must not be empty
     * @param amount Debit amount; must be greater than zero, in yuan
     * @return Receipt containing the post-debit balance
     * @throws IllegalArgumentException When the amount is not positive
     * @throws AccountNotFoundException When the account does not exist
     * @deprecated Use withdraw to obtain idempotency-key support
     * @see AccountLedger
     */
    @Deprecated(since = "2.1", forRemoval = false)
    public Receipt debit(String accountId, BigDecimal amount) {
        // Validate the amount first so invalid requests do not trigger a storage query.
        // ...
    }
}
```

Rust target:

```rust
/// Account debit service.
///
/// Implementations must ensure that debit operations for the same account are
/// serialized and visible.
///
/// Corresponding Java: `com.example.account.AccountService`.
/// Source file: `account/src/main/java/com/example/account/AccountService.java`.
///
/// # Since
/// Available since 2.0.
pub struct AccountService {
    repository: AccountRepository,
}

impl AccountService {
    /// Deducts the specified amount from the account.
    ///
    /// Corresponding Java:
    /// `AccountService#debit(String, BigDecimal)`.
    ///
    /// # Parameters
    /// - `account_id`: Account identifier; must not be empty.
    /// - `amount`: Debit amount; must be greater than zero, in yuan.
    ///
    /// # Returns
    /// A receipt containing the post-debit balance.
    ///
    /// # Errors
    /// - [`AccountError::InvalidAmount`]: `amount` is less than or equal to zero.
    /// - [`AccountError::NotFound`]: The account identified by `account_id` does not exist.
    ///
    /// # Deprecated
    /// Since 2.1, use `withdraw` to obtain idempotency-key support.
    ///
    /// # See Also
    /// [`AccountLedger`].
    #[deprecated(since = "2.1.0", note = "use withdraw to obtain idempotency-key support")]
    pub fn debit(
        &self,
        account_id: &str,
        amount: Decimal,
    ) -> Result<Receipt, AccountError> {
        // Validate the amount first so invalid requests do not trigger a storage query.
        ensure_positive(amount)?;
        self.repository.debit(account_id, amount)
    }
}
```

## Batch audit

Before implementation, inventory documented objects, methods/constructors,
generic parameters, value parameters, return tags, throws tags, metadata tags,
and semantic inline comments in the migration documents. After the complete
implementation freezes, audit that inventory once against Rust-native
documentation and run:

```bash
python3 "$SKILL_DIR/scripts/audit_migration_layout.py" \
  --rust-root . \
  --require-source-comments \
  --fail-on-warning
cargo doc --workspace --all-features --no-deps
```

The script and `cargo doc` catch only structural/public-documentation failures.
The frozen comment inventory remains the authority for semantic completeness.
