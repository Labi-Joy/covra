use soroban_sdk::{contracttype, panic_with_error, Address, Env};

use crate::PVaultError;

const LEDGER_BUMP: u32 = 120 * 24 * 60 * 60 / 5;

#[contracttype]
#[derive(Clone)]
pub struct Config {
    pub asset: Address,
    pub market: Address,
    pub blend_pool: Address,
    pub uvault: Address,
}

#[contracttype]
#[derive(Clone)]
pub struct ShareState {
    pub total_b_tokens: i128,
    pub total_shares: i128,
    pub next_loss_index: u32,
}

#[contracttype]
#[derive(Clone)]
pub struct LenderPosition {
    pub shares: i128,
    pub cover_start: u64,
    pub cover_expiry: u64,
    pub last_loss_index_claimed: u32,
    pub premium_paid: i128,
    pub claimable: i128,
}

#[contracttype]
#[derive(Clone)]
pub struct ClaimRecord {
    pub loss_index: u32,
    pub amount: i128,
}

#[contracttype]
enum DataKey {
    Config,
    ShareState,
    LenderPosition(Address),
    LossPayoutPerBToken(u32),
}

pub fn has_config(e: &Env) -> bool {
    e.storage().instance().has(&DataKey::Config)
}

pub fn get_config(e: &Env) -> Config {
    if !has_config(e) {
        panic_with_error!(e, PVaultError::NotInitialized);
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
            total_b_tokens: 0,
            total_shares: 0,
            next_loss_index: 0,
        })
}

pub fn set_share_state(e: &Env, state: &ShareState) {
    e.storage().instance().set(&DataKey::ShareState, state);
    e.storage().instance().extend_ttl(LEDGER_BUMP, LEDGER_BUMP);
}

pub fn get_lender_position(e: &Env, account: &Address) -> LenderPosition {
    let key = DataKey::LenderPosition(account.clone());
    if !e.storage().persistent().has(&key) {
        return LenderPosition {
            shares: 0,
            cover_start: 0,
            cover_expiry: 0,
            last_loss_index_claimed: 0,
            premium_paid: 0,
            claimable: 0,
        };
    }
    e.storage()
        .persistent()
        .extend_ttl(&key, LEDGER_BUMP, LEDGER_BUMP);
    e.storage().persistent().get(&key).unwrap()
}

pub fn set_lender_position(e: &Env, account: &Address, pos: &LenderPosition) {
    let key = DataKey::LenderPosition(account.clone());
    e.storage().persistent().set(&key, pos);
    e.storage()
        .persistent()
        .extend_ttl(&key, LEDGER_BUMP, LEDGER_BUMP);
}

pub fn get_loss_payout_per_b_token(e: &Env, loss_index: u32) -> i128 {
    let key = DataKey::LossPayoutPerBToken(loss_index);
    if !e.storage().persistent().has(&key) {
        return 0;
    }
    e.storage()
        .persistent()
        .extend_ttl(&key, LEDGER_BUMP, LEDGER_BUMP);
    e.storage().persistent().get(&key).unwrap_or(0)
}

pub fn set_loss_payout_per_b_token(e: &Env, loss_index: u32, payout_per_b_token_e12: i128) {
    let key = DataKey::LossPayoutPerBToken(loss_index);
    e.storage().persistent().set(&key, &payout_per_b_token_e12);
    e.storage()
        .persistent()
        .extend_ttl(&key, LEDGER_BUMP, LEDGER_BUMP);
}
