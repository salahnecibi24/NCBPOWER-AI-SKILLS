use std::error::Error;
use std::fmt;

/// State store error.
///
/// Corresponding Java: `com.example.state.StateException`.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum StateError {
    /// The state slot identifier is empty.
    EmptySlotKey,
    /// The concurrency lock was poisoned and the stored state is no longer trustworthy.
    LockPoisoned,
}

impl fmt::Display for StateError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::EmptySlotKey => formatter.write_str("slot_key must not be empty"),
            Self::LockPoisoned => formatter.write_str("state store lock is poisoned"),
        }
    }
}

impl Error for StateError {}
