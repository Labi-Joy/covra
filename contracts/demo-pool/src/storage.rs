use soroban_sdk::{contracttype, Address, Env};

const LEDGER_BUMP: u32 = 120 * 24 * 60 * 60 / 5;

#[contracttype]
enum DataKey {
    Admin,
    Asset,
    BRate,
    BSupply,
    PoolAssets,
    BTokens(Address),
}

pub fn has_config(e: &Env) -> bool {
    e.storage().instance().has(&DataKey::Admin)
}

pub fn get_admin(e: &Env) -> Address {
    e.storage().instance().extend_ttl(LEDGER_BUMP, LEDGER_BUMP);
    e.storage().instance().get(&DataKey::Admin).unwrap()
}

pub fn set_admin(e: &Env, admin: &Address) {
    e.storage().instance().set(&DataKey::Admin, admin);
    e.storage().instance().extend_ttl(LEDGER_BUMP, LEDGER_BUMP);
}

pub fn get_asset(e: &Env) -> Address {
    e.storage().instance().extend_ttl(LEDGER_BUMP, LEDGER_BUMP);
    e.storage().instance().get(&DataKey::Asset).unwrap()
}

pub fn set_asset(e: &Env, asset: &Address) {
    e.storage().instance().set(&DataKey::Asset, asset);
    e.storage().instance().extend_ttl(LEDGER_BUMP, LEDGER_BUMP);
}

pub fn get_b_rate(e: &Env) -> i128 {
    e.storage().instance().extend_ttl(LEDGER_BUMP, LEDGER_BUMP);
    e.storage()
        .instance()
        .get(&DataKey::BRate)
        .unwrap_or(1_000_000_000_000i128)
}

pub fn set_b_rate(e: &Env, rate: i128) {
    e.storage().instance().set(&DataKey::BRate, &rate);
    e.storage().instance().extend_ttl(LEDGER_BUMP, LEDGER_BUMP);
}

pub fn get_b_supply(e: &Env) -> i128 {
    e.storage().instance().extend_ttl(LEDGER_BUMP, LEDGER_BUMP);
    e.storage().instance().get(&DataKey::BSupply).unwrap_or(0)
}

pub fn set_b_supply(e: &Env, supply: i128) {
    e.storage().instance().set(&DataKey::BSupply, &supply);
    e.storage().instance().extend_ttl(LEDGER_BUMP, LEDGER_BUMP);
}

pub fn get_pool_assets(e: &Env) -> i128 {
    e.storage()
        .instance()
        .get(&DataKey::PoolAssets)
        .unwrap_or(0)
}

pub fn set_pool_assets(e: &Env, assets: i128) {
    e.storage().instance().set(&DataKey::PoolAssets, &assets);
    e.storage().instance().extend_ttl(LEDGER_BUMP, LEDGER_BUMP);
}

pub fn get_b_tokens(e: &Env, account: &Address) -> i128 {
    let key = DataKey::BTokens(account.clone());
    if !e.storage().persistent().has(&key) {
        return 0;
    }
    e.storage()
        .persistent()
        .extend_ttl(&key, LEDGER_BUMP, LEDGER_BUMP);
    e.storage().persistent().get(&key).unwrap_or(0)
}

pub fn add_b_tokens(e: &Env, account: &Address, amount: i128) {
    let key = DataKey::BTokens(account.clone());
    let current = get_b_tokens(e, account);
    e.storage().persistent().set(&key, &(current + amount));
    e.storage()
        .persistent()
        .extend_ttl(&key, LEDGER_BUMP, LEDGER_BUMP);
}

pub fn sub_b_tokens(e: &Env, account: &Address, amount: i128) {
    let key = DataKey::BTokens(account.clone());
    let current = get_b_tokens(e, account);
    e.storage().persistent().set(&key, &(current - amount));
    e.storage()
        .persistent()
        .extend_ttl(&key, LEDGER_BUMP, LEDGER_BUMP);
}
