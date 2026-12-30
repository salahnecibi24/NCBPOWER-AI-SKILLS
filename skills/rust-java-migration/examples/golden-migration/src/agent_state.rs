/// Agent state value object.
///
/// Maintains the slot identifier and version semantics.
///
/// Corresponding Java: `com.example.state.AgentState`.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct AgentState {
    slot_key: String,
    version: u64,
}

impl AgentState {
    /// Creates a state with an initial version of zero.
    ///
    /// Corresponding Java: `AgentState(String slotKey)`.
    ///
    /// # Parameters
    /// - `slot_key`: State slot identifier; must not be empty.
    #[must_use]
    pub fn new(slot_key: impl Into<String>) -> Self {
        Self {
            slot_key: slot_key.into(),
            version: 0,
        }
    }

    /// Returns the slot identifier.
    ///
    /// Corresponding Java: `AgentState#getSlotKey()`.
    #[must_use]
    pub fn slot_key(&self) -> &str {
        &self.slot_key
    }

    /// Returns the current version.
    ///
    /// Corresponding Java: `AgentState#getVersion()`.
    #[must_use]
    pub const fn version(&self) -> u64 {
        self.version
    }

    /// Returns a new state with the version incremented.
    ///
    /// Corresponding Java: `AgentState#nextVersion()`.
    #[must_use]
    pub fn next_version(&self) -> Self {
        Self {
            slot_key: self.slot_key.clone(),
            version: self.version.saturating_add(1),
        }
    }
}
