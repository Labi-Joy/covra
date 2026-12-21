use soroban_sdk::{contracttype, Address, Env};

use crate::MarketEntry;

const LEDGER_BUMP: u32 = 120 * 24 * 60 * 60 / 5;

#[contracttype]
enum DataKey {
    Admin,
    MarketCount,
    Market(u32),
}

pub fn has_admin(e: &Env) -> bool {
    e.storage().instance().has(&DataKey::Admin)
}

pub fn get_admin(e: &Env) -> Address {
    e.storage().instance().extend_ttl(LEDGER_BUMP, LEDGER_BUMP);
    e.storage().instance().get(&DataKey::Admin).unwrap()
}

pub fn set_admin(e: &Env, admin: &Address) {
    e.storage().instance().extend_ttl(LEDGER_BUMP, LEDGER_BUMP);
    e.storage().instance().set(&DataKey::Admin, admin);
}

pub fn get_market_count(e: &Env) -> u32 {
    e.storage().instance().extend_ttl(LEDGER_BUMP, LEDGER_BUMP);
    e.storage()
        .instance()
        .get(&DataKey::MarketCount)
        .unwrap_or(0)
}

pub fn set_market_count(e: &Env, count: u32) {
    e.storage().instance().extend_ttl(LEDGER_BUMP, LEDGER_BUMP);
    e.storage().instance().set(&DataKey::MarketCount, &count);
}

pub fn get_market_entry(e: &Env, index: u32) -> MarketEntry {
    let key = DataKey::Market(index);
    e.storage()
        .persistent()
        .extend_ttl(&key, LEDGER_BUMP, LEDGER_BUMP);
    e.storage().persistent().get(&key).unwrap()
}

pub fn set_market_entry(e: &Env, index: u32, entry: &MarketEntry) {
    let key = DataKey::Market(index);
    e.storage().persistent().set(&key, entry);
    e.storage()
        .persistent()
        .extend_ttl(&key, LEDGER_BUMP, LEDGER_BUMP);
}
