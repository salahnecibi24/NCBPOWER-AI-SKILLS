use std::collections::HashMap;
use std::sync::RwLock;

use crate::{AgentState, AgentStateStore, StateError};

/// Thread-safe in-memory state store.
///
/// Uses `RwLock<HashMap<...>>` to make the compound "load or create" operation atomic.
///
/// Corresponding Java: `com.example.state.InMemoryAgentStateStore`.
#[derive(Debug, Default)]
pub struct InMemoryAgentStateStore {
    states: RwLock<HashMap<String, AgentState>>,
}

impl InMemoryAgentStateStore {
    /// Creates an empty state store.
    ///
    /// Corresponding Java: `InMemoryAgentStateStore()`.
    #[must_use]
    pub fn new() -> Self {
        Self::default()
    }
}

impl AgentStateStore for InMemoryAgentStateStore {
    fn load_or_create_agent_state(&self, slot_key: &str) -> Result<AgentState, StateError> {
        if slot_key.trim().is_empty() {
            return Err(StateError::EmptySlotKey);
        }

        // Perform the lookup and insertion in the same write-lock critical section
        // to keep the compound operation atomic.
        let mut states = self.states.write().map_err(|_| StateError::LockPoisoned)?;
        let state = states
            .entry(slot_key.to_owned())
            .or_insert_with(|| AgentState::new(slot_key));
        Ok(state.clone())
    }

    fn save_agent_state(&self, state: AgentState) -> Result<(), StateError> {
        let mut states = self.states.write().map_err(|_| StateError::LockPoisoned)?;
        states.insert(state.slot_key().to_owned(), state);
        Ok(())
    }
}
