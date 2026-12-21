use soroban_sdk::{contracttype, panic_with_error, Address, Env};

use crate::UVaultError;

const LEDGER_BUMP: u32 = 120 * 24 * 60 * 60 / 5;

#[contracttype]
#[derive(Clone)]
pub struct Config {
    pub asset: Address,
    pub market: Address,
}

#[contracttype]
#[derive(Clone)]
pub struct ShareState {
    pub total_shares: i128,
    pub total_assets: i128,
}

#[contracttype]
#[derive(Clone)]
pub struct PayoutRecord {
    pub amount: i128,
    pub loss_index: u32,
}

#[contracttype]
enum DataKey {
    Config,
    ShareState,
    Shares(Address),
    ProtectedVault,
}

pub fn has_config(e: &Env) -> bool {
    e.storage().instance().has(&DataKey::Config)
}

pub fn get_config(e: &Env) -> Config {
    if !has_config(e) {
        panic_with_error!(e, UVaultError::NotInitialized);
    }
    e.storage().instance().extend_ttl(LEDGER_BUMP, LEDGER_BUMP);
    e.storage().instance().get(&DataKey::Config).unwrap()
}

pub fn set_config(e: &Env, config: &Config) {
    e.storage().instance().set(&DataKey::Config, config);
    e.storage().instance().extend_ttl(LEDGER_BUMP, LEDGER_BUMP);
}

pub fn get_share_state(e: &Env) -> ShareState {
    e.storage().instance().extend_ttl(LEDGER_BUMP, LEDGER_BUMP);
    e.storage()
        .instance()
        .get(&DataKey::ShareState)
        .unwrap_or(ShareState {
            total_shares: 0,
            total_assets: 0,
        })
}

pub fn set_share_state(e: &Env, state: &ShareState) {
    e.storage().instance().set(&DataKey::ShareState, state);
    e.storage().instance().extend_ttl(LEDGER_BUMP, LEDGER_BUMP);
}

pub fn get_shares(e: &Env, account: &Address) -> i128 {
    let key = DataKey::Shares(account.clone());
    if !e.storage().persistent().has(&key) {
        return 0;
    }
    e.storage()
        .persistent()
        .extend_ttl(&key, LEDGER_BUMP, LEDGER_BUMP);
    e.storage().persistent().get(&key).unwrap_or(0)
}

pub fn add_shares(e: &Env, account: &Address, amount: i128) {
    let key = DataKey::Shares(account.clone());
    let current = get_shares(e, account);
    e.storage().persistent().set(&key, &(current + amount));
    e.storage()
        .persistent()
        .extend_ttl(&key, LEDGER_BUMP, LEDGER_BUMP);
}

pub fn sub_shares(e: &Env, account: &Address, amount: i128) {
    let key = DataKey::Shares(account.clone());
    let current = get_shares(e, account);
    e.storage().persistent().set(&key, &(current - amount));
    e.storage()
        .persistent()
        .extend_ttl(&key, LEDGER_BUMP, LEDGER_BUMP);
}

pub fn has_protected_vault(e: &Env) -> bool {
    e.storage().instance().has(&DataKey::ProtectedVault)
}

pub fn get_protected_vault(e: &Env) -> Address {
    e.storage().instance().extend_ttl(LEDGER_BUMP, LEDGER_BUMP);
    e.storage()
        .instance()
        .get(&DataKey::ProtectedVault)
        .unwrap()
}

pub fn set_protected_vault(e: &Env, pv: &Address) {
    e.storage().instance().set(&DataKey::ProtectedVault, pv);
    e.storage().instance().extend_ttl(LEDGER_BUMP, LEDGER_BUMP);
}
