use crate::{AgentState, StateError};

/// Agent state store contract.
///
/// Corresponding Java: `com.example.state.AgentStateStore`.
#[allow(clippy::missing_errors_doc)]
pub trait AgentStateStore: Send + Sync {
    /// Loads or creates the state for the specified slot.
    ///
    /// Corresponding Java: `AgentStateStore#loadOrCreateAgentState(String slotKey)`.
    ///
    /// # Parameters
    /// - `slot_key`: State slot identifier; must not be empty.
    ///
    /// # Errors
    ///
    /// Returns an error when `slot_key` is empty or the store lock is unavailable.
    fn load_or_create_agent_state(&self, slot_key: &str) -> Result<AgentState, StateError>;

    /// Saves the specified state with an atomic replacement.
    ///
    /// Corresponding Java: `AgentStateStore#saveAgentState(AgentState state)`.
    ///
    /// # Parameters
    /// - `state`: The complete state to save.
    ///
    /// # Errors
    ///
    /// Returns an error when the store lock is unavailable.
    fn save_agent_state(&self, state: AgentState) -> Result<(), StateError>;
}
