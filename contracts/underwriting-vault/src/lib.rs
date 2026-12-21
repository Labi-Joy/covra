#![no_std]

use soroban_sdk::{
    contract, contractclient, contractimpl, contracttype, panic_with_error,
    symbol_short, token, Address, Env,
};

mod errors;
mod storage;

pub use errors::UVaultError;
pub use storage::{Config, PayoutRecord, ShareState};

// Market client - calls is_restricted and records loss events.
#[contractclient(name = "MarketClient")]
trait Market {
    fn is_restricted(env: Env) -> bool;
    fn get_state(env: Env) -> market_types::State;
    fn get_loss_event(env: Env, index: u32) -> market_types::LossEvent;
}

pub mod market_types {
    use soroban_sdk::{contracttype, Address};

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
}

// 1 virtual share and 1 virtual asset prevent first-deposit inflation attacks.
const VIRTUAL_SHARES: i128 = 1;
const VIRTUAL_ASSETS: i128 = 1;

const SCALAR_12: i128 = 1_000_000_000_000;

#[contract]
pub struct UnderwritingVault;

#[contractimpl]
impl UnderwritingVault {
    pub fn initialize(e: Env, asset: Address, market: Address) {
        if storage::has_config(&e) {
            panic_with_error!(&e, UVaultError::AlreadyInitialized);
        }
        storage::set_config(&e, &Config { asset, market });
        storage::set_share_state(
            &e,
            &ShareState {
                total_shares: 0,
                total_assets: 0,
            },
        );
    }

    // Deposit asset tokens, receive shares. Blocked while market is restricted.
    pub fn deposit(e: Env, from: Address, amount: i128) -> i128 {
        from.require_auth();
        if amount <= 0 {
            panic_with_error!(&e, UVaultError::InvalidAmount);
        }

        let config = storage::get_config(&e);
        if MarketClient::new(&e, &config.market).is_restricted() {
            panic_with_error!(&e, UVaultError::MarketRestricted);
        }

        let mut state = storage::get_share_state(&e);

        let shares = Self::assets_to_shares(amount, &state);

        token::Client::new(&e, &config.asset).transfer(&from, &e.current_contract_address(), &amount);

        state.total_assets += amount;
        state.total_shares += shares;
        storage::set_share_state(&e, &state);
        storage::add_shares(&e, &from, shares);

        e.events().publish(
            (symbol_short!("uvault"), symbol_short!("deposit")),
            (from, amount, shares),
        );

        shares
    }

    // Withdraw asset tokens by burning shares. Blocked while market is restricted.
    pub fn withdraw(e: Env, to: Address, shares: i128) -> i128 {
        to.require_auth();
        if shares <= 0 {
            panic_with_error!(&e, UVaultError::InvalidAmount);
        }

        let config = storage::get_config(&e);
        if MarketClient::new(&e, &config.market).is_restricted() {
            panic_with_error!(&e, UVaultError::MarketRestricted);
        }

        let mut state = storage::get_share_state(&e);
        let holder_shares = storage::get_shares(&e, &to);
        if shares > holder_shares {
            panic_with_error!(&e, UVaultError::InsufficientShares);
        }

        // Round down in favour of the vault (protects remaining depositors).
        let assets = Self::shares_to_assets(shares, &state);
        if assets <= 0 {
            panic_with_error!(&e, UVaultError::InvalidAmount);
        }

        storage::sub_shares(&e, &to, shares);
        state.total_shares -= shares;
        state.total_assets -= assets;
        storage::set_share_state(&e, &state);

        token::Client::new(&e, &config.asset).transfer(&e.current_contract_address(), &to, &assets);

        e.events().publish(
            (symbol_short!("uvault"), symbol_short!("withdraw")),
            (to, assets, shares),
        );

        assets
    }

    // Called by the protected vault when a loss event is processed. Deducts the payout
    // amount from underwriter assets. Only the paired protected vault may call this.
    pub fn apply_loss(e: Env, payout: i128) {
        let config = storage::get_config(&e);
        // Only the market's paired vault can call this; we store that address in config.
        // For the MVP the protected vault address is stored as `protected_vault` in config.
        let pv = storage::get_protected_vault(&e);
        pv.require_auth();

        if payout <= 0 {
            return;
        }

        let mut state = storage::get_share_state(&e);
        // Floor: always keep at least 1 unit so share math never divides by zero.
        let deduct = payout.min(state.total_assets - 1);
        state.total_assets -= deduct;
        storage::set_share_state(&e, &state);

        e.events().publish(
            (symbol_short!("uvault"), symbol_short!("loss")),
            deduct,
        );
    }

    // The protected vault calls this once after initialize to register itself.
    pub fn set_protected_vault(e: Env, pv: Address) {
        // One-time set; panic if already set.
        if storage::has_protected_vault(&e) {
            panic_with_error!(&e, UVaultError::AlreadyInitialized);
        }
        storage::set_protected_vault(&e, &pv);
    }

    pub fn get_config(e: Env) -> Config {
        storage::get_config(&e)
    }

    pub fn get_share_state(e: Env) -> ShareState {
        storage::get_share_state(&e)
    }

    pub fn get_shares(e: Env, account: Address) -> i128 {
        storage::get_shares(&e, &account)
    }

    pub fn share_price(e: Env) -> i128 {
        let state = storage::get_share_state(&e);
        // Returns assets per share with SCALAR_12 precision.
        let total_assets = state.total_assets + VIRTUAL_ASSETS;
        let total_shares = state.total_shares + VIRTUAL_SHARES;
        total_assets * SCALAR_12 / total_shares
    }

    pub fn free_capital(e: Env) -> i128 {
        storage::get_share_state(&e).total_assets
    }

    // ---------- internal ----------

    fn assets_to_shares(assets: i128, state: &ShareState) -> i128 {
        // Round down: depositors get fewer shares on the boundary (protects vault).
        let total_assets = state.total_assets + VIRTUAL_ASSETS;
        let total_shares = state.total_shares + VIRTUAL_SHARES;
        assets * total_shares / total_assets
    }

    fn shares_to_assets(shares: i128, state: &ShareState) -> i128 {
        // Round down: withdrawers get less on the boundary (protects vault).
        let total_assets = state.total_assets + VIRTUAL_ASSETS;
        let total_shares = state.total_shares + VIRTUAL_SHARES;
        shares * total_assets / total_shares
    }
}
