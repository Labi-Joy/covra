use soroban_sdk::{contracttype, panic_with_error, Address, Env};

use crate::MarketError;

const LEDGER_BUMP: u32 = 120 * 24 * 60 * 60 / 5; // ~120 days at 5s per ledger

#[contracttype]
#[derive(Clone)]
pub struct Config {
    pub pool: Address,
    pub asset: Address,
    pub backstop: Address,
    pub min_loss_bps: i128,
}

#[contracttype]
#[derive(Clone)]
pub struct State {
    pub checkpoint_rate: i128,
    pub checkpoint_time: u64,
    pub loss_count: u32,
}

#[contracttype]
#[derive(Clone)]
pub struct LossEvent {
    pub rate_before: i128,
    pub rate_after: i128,
    pub timestamp: u64,
    pub index: u32,
}

#[contracttype]
enum DataKey {
    Config,
    State,
    LossEvent(u32),
}

pub fn has_config(e: &Env) -> bool {
    e.storage().instance().has(&DataKey::Config)
}

pub fn get_config(e: &Env) -> Config {
    if !has_config(e) {
        panic_with_error!(e, MarketError::NotInitialized);
    }
    e.storage()
        .instance()
        .extend_ttl(LEDGER_BUMP, LEDGER_BUMP);
    e.storage().instance().get(&DataKey::Config).unwrap()
}

pub fn set_config(e: &Env, config: &Config) {
    e.storage()
        .instance()
        .extend_ttl(LEDGER_BUMP, LEDGER_BUMP);
    e.storage().instance().set(&DataKey::Config, config);
}

pub fn get_state(e: &Env) -> State {
    e.storage()
        .instance()
        .extend_ttl(LEDGER_BUMP, LEDGER_BUMP);
    e.storage().instance().get(&DataKey::State).unwrap()
}

pub fn set_state(e: &Env, state: &State) {
    e.storage()
        .instance()
        .extend_ttl(LEDGER_BUMP, LEDGER_BUMP);
    e.storage().instance().set(&DataKey::State, state);
}

pub fn get_loss_event(e: &Env, index: u32) -> LossEvent {
    let key = DataKey::LossEvent(index);
    if !e.storage().persistent().has(&key) {
        panic_with_error!(e, MarketError::LossEventNotFound);
    }
    e.storage()
        .persistent()
        .extend_ttl(&key, LEDGER_BUMP, LEDGER_BUMP);
    e.storage().persistent().get(&key).unwrap()
}

pub fn set_loss_event(e: &Env, index: u32, event: &LossEvent) {
    let key = DataKey::LossEvent(index);
    e.storage()
        .persistent()
        .extend_ttl(&key, LEDGER_BUMP, LEDGER_BUMP);
    e.storage().persistent().set(&key, event);
}
