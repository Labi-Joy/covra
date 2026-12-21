#![no_std]

use soroban_sdk::{
    contract, contractclient, contractimpl, contracttype, panic_with_error,
    symbol_short, token, Address, Env, Vec,
};

mod errors;
mod storage;

pub use errors::PVaultError;
pub use storage::{Config, ClaimRecord, LenderPosition, ShareState};

// Market client
#[contractclient(name = "MarketClient")]
trait Market {
    fn poke(env: Env);
    fn is_restricted(env: Env) -> bool;
    fn get_state(env: Env) -> market_types::State;
    fn get_loss_event(env: Env, index: u32) -> market_types::LossEvent;
    fn get_b_rate(env: Env) -> i128;
}

// Underwriting vault client
#[contractclient(name = "UVaultClient")]
trait UVault {
    fn apply_loss(env: Env, payout: i128);
    fn free_capital(env: Env) -> i128;
}

pub mod market_types {
    use soroban_sdk::contracttype;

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

// Blend pool client - for supply and withdraw via submit.
#[contractclient(name = "BlendPoolClient")]
trait BlendPool {
    fn submit(env: Env, from: Address, spender: Address, to: Address, requests: Vec<BlendRequest>) -> BlendPositions;
}

#[contracttype]
#[derive(Clone)]
pub struct BlendRequest {
    pub request_type: u32,
    pub address: Address,
    pub amount: i128,
}

#[contracttype]
#[derive(Clone)]
pub struct BlendPositions {
    pub liabilities: soroban_sdk::Map<u32, i128>,
    pub collateral: soroban_sdk::Map<u32, i128>,
    pub supply: soroban_sdk::Map<u32, i128>,
}

// Supply = request type 2, Withdraw = request type 3 in Blend v2.
const BLEND_SUPPLY: u32 = 2;
const BLEND_WITHDRAW: u32 = 3;

const SCALAR_12: i128 = 1_000_000_000_000;
const VIRTUAL_SHARES: i128 = 1;
const VIRTUAL_ASSETS: i128 = 1;
// 90% coverage ratio in bps.
const COVERAGE_BPS: i128 = 9_000;
// Annual premium rate: 3% per year in bps.
const ANNUAL_PREMIUM_BPS: i128 = 300;
const SECONDS_PER_YEAR: i128 = 31_536_000;
const BPS_SCALAR: i128 = 10_000;
// Fixed cover expiry: 7 days from deposit.
const COVER_DURATION_SECS: u64 = 7 * 24 * 60 * 60;
// Waiting period before cover is active: 12 hours.
const WAITING_PERIOD_SECS: u64 = 12 * 60 * 60;

#[contract]
pub struct ProtectedVault;

#[contractimpl]
impl ProtectedVault {
    pub fn initialize(e: Env, asset: Address, market: Address, blend_pool: Address, uvault: Address) {
        if storage::has_config(&e) {
            panic_with_error!(&e, PVaultError::AlreadyInitialized);
        }
        storage::set_config(
            &e,
            &Config {
                asset,
                market,
                blend_pool,
                uvault,
            },
        );
        storage::set_share_state(
            &e,
            &ShareState {
                total_b_tokens: 0,
                total_shares: 0,
                next_loss_index: 0,
            },
        );
    }

    // Deposit asset tokens. The vault supplies them to Blend and mints shares to the lender.
    // Cover runs for COVER_DURATION_SECS from deposit time, with a WAITING_PERIOD_SECS delay.
    // Premium is paid up front from the deposited amount.
    pub fn deposit(e: Env, from: Address, amount: i128) -> i128 {
        from.require_auth();
        if amount <= 0 {
            panic_with_error!(&e, PVaultError::InvalidAmount);
        }

        let config = storage::get_config(&e);

        // Poke market first so the checkpoint is current.
        MarketClient::new(&e, &config.market).poke();

        if MarketClient::new(&e, &config.market).is_restricted() {
            panic_with_error!(&e, PVaultError::MarketRestricted);
        }

        // Calculate premium owed for the cover period.
        let premium = Self::calc_premium(amount, COVER_DURATION_SECS as i128);
        let supply_amount = amount - premium;
        if supply_amount <= 0 {
            panic_with_error!(&e, PVaultError::InvalidAmount);
        }

        // Pull full amount from lender.
        token::Client::new(&e, &config.asset).transfer(
            &from,
            &e.current_contract_address(),
            &amount,
        );

        // Transfer premium to underwriting vault.
        token::Client::new(&e, &config.asset).transfer(
            &e.current_contract_address(),
            &config.uvault,
            &premium,
        );

        // Supply the remaining to Blend. Vault is from, spender, and to.
        let b_tokens_before = storage::get_share_state(&e).total_b_tokens;
        let requests = Vec::from_array(
            &e,
            [BlendRequest {
                request_type: BLEND_SUPPLY,
                address: config.asset.clone(),
                amount: supply_amount,
            }],
        );
        BlendPoolClient::new(&e, &config.blend_pool).submit(
            &e.current_contract_address(),
            &e.current_contract_address(),
            &e.current_contract_address(),
            &requests,
        );

        // Measure b_tokens received as the increase in market b_rate-adjusted balance.
        // For the MVP we infer b_tokens from the market's b_rate and the supplied amount.
        let b_rate = MarketClient::new(&e, &config.market).get_b_rate();
        let b_tokens_received = supply_amount * SCALAR_12 / b_rate;

        let mut state = storage::get_share_state(&e);
        let shares = Self::b_tokens_to_shares(b_tokens_received, &state);

        state.total_b_tokens += b_tokens_received;
        state.total_shares += shares;
        storage::set_share_state(&e, &state);

        let now = e.ledger().timestamp();
        storage::set_lender_position(
            &e,
            &from,
            &LenderPosition {
                shares,
                cover_start: now + WAITING_PERIOD_SECS,
                cover_expiry: now + COVER_DURATION_SECS,
                last_loss_index_claimed: state.next_loss_index,
                premium_paid: premium,
                claimable: 0,
            },
        );

        e.events().publish(
            (symbol_short!("pvault"), symbol_short!("deposit")),
            (from, amount, shares, premium),
        );

        shares
    }

    // Withdraw shares. Redeems b_tokens from Blend and returns underlying to the lender.
    // Cover expiry is not checked on withdraw - lender can exit any time.
    pub fn withdraw(e: Env, to: Address, shares: i128) -> i128 {
        to.require_auth();
        if shares <= 0 {
            panic_with_error!(&e, PVaultError::InvalidAmount);
        }

        let config = storage::get_config(&e);
        MarketClient::new(&e, &config.market).poke();

        // Claim any pending payouts first so they aren't lost.
        Self::_process_pending_claims(&e, &config, &to);

        let mut pos = storage::get_lender_position(&e, &to);
        if shares > pos.shares {
            panic_with_error!(&e, PVaultError::InsufficientShares);
        }

        let mut state = storage::get_share_state(&e);
        let b_tokens = Self::shares_to_b_tokens(shares, &state);
        let b_rate = MarketClient::new(&e, &config.market).get_b_rate();
        let underlying = b_tokens * b_rate / SCALAR_12;

        // Notify the pool to burn b_tokens (no actual token movement in demo pool).
        let requests = Vec::from_array(
            &e,
            [BlendRequest {
                request_type: BLEND_WITHDRAW,
                address: config.asset.clone(),
                amount: underlying,
            }],
        );
        BlendPoolClient::new(&e, &config.blend_pool).submit(
            &e.current_contract_address(),
            &e.current_contract_address(),
            &e.current_contract_address(),
            &requests,
        );

        // Tokens are held by this vault; send directly to the lender.
        token::Client::new(&e, &config.asset).transfer(
            &e.current_contract_address(),
            &to,
            &underlying,
        );

        pos.shares -= shares;
        state.total_b_tokens -= b_tokens;
        state.total_shares -= shares;
        storage::set_share_state(&e, &state);
        storage::set_lender_position(&e, &to, &pos);

        e.events().publish(
            (symbol_short!("pvault"), symbol_short!("withdraw")),
            (to, underlying, shares),
        );

        underlying
    }

    // Process any unprocessed loss events and update the lender's claimable balance,
    // then transfer their claimable amount to them.
    pub fn claim_payout(e: Env, to: Address) -> i128 {
        to.require_auth();
        let config = storage::get_config(&e);
        MarketClient::new(&e, &config.market).poke();

        Self::_process_pending_claims(&e, &config, &to);

        let mut pos = storage::get_lender_position(&e, &to);
        let payout = pos.claimable;
        if payout <= 0 {
            panic_with_error!(&e, PVaultError::NothingToClaim);
        }

        pos.claimable = 0;
        storage::set_lender_position(&e, &to, &pos);

        token::Client::new(&e, &config.asset).transfer(
            &e.current_contract_address(),
            &to,
            &payout,
        );

        e.events().publish(
            (symbol_short!("pvault"), symbol_short!("claim")),
            (to, payout),
        );

        payout
    }

    // Process a loss event: compute gross payout for all current b_tokens, deduct from
    // underwriting vault, and credit lenders proportionally via cumulative payout-per-b-token.
    // Anyone can call this for any loss event index not yet processed.
    pub fn process_loss_event(e: Env, loss_index: u32) {
        let config = storage::get_config(&e);
        let mut state = storage::get_share_state(&e);

        if loss_index != state.next_loss_index {
            panic_with_error!(&e, PVaultError::WrongLossIndex);
        }

        let market = MarketClient::new(&e, &config.market);
        let evt = market.get_loss_event(&loss_index);

        let rate_drop = evt.rate_before - evt.rate_after;
        // Gross loss per b_token in underlying units = rate_drop / SCALAR_12.
        // Total gross payout = total_b_tokens * rate_drop / SCALAR_12 * COVERAGE_BPS / BPS_SCALAR.
        let gross_payout = state.total_b_tokens * rate_drop / SCALAR_12 * COVERAGE_BPS / BPS_SCALAR;

        // Cap payout at underwriting vault's free capital minus 1 (the floor).
        let free = UVaultClient::new(&e, &config.uvault).free_capital();
        let actual_payout = gross_payout.min(free - 1).max(0);

        if actual_payout > 0 {
            // Deduct from underwriting vault.
            UVaultClient::new(&e, &config.uvault).apply_loss(&actual_payout);

            // Record payout-per-b-token for this event so each lender can claim their share.
            // payout_per_b_token_e12 = actual_payout * SCALAR_12 / total_b_tokens
            let payout_per_b_token_e12 = if state.total_b_tokens > 0 {
                actual_payout * SCALAR_12 / state.total_b_tokens
            } else {
                0
            };

            storage::set_loss_payout_per_b_token(&e, loss_index, payout_per_b_token_e12);
        }

        state.next_loss_index += 1;
        storage::set_share_state(&e, &state);

        e.events().publish(
            (symbol_short!("pvault"), symbol_short!("lossevt")),
            (loss_index, actual_payout),
        );
    }

    pub fn get_config(e: Env) -> Config {
        storage::get_config(&e)
    }

    pub fn get_share_state(e: Env) -> ShareState {
        storage::get_share_state(&e)
    }

    pub fn get_lender_position(e: Env, account: Address) -> LenderPosition {
        storage::get_lender_position(&e, &account)
    }

    pub fn get_claimable(e: Env, account: Address) -> i128 {
        let config = storage::get_config(&e);
        let state = storage::get_share_state(&e);
        let pos = storage::get_lender_position(&e, &account);

        let mut pending = pos.claimable;
        for i in pos.last_loss_index_claimed..state.next_loss_index {
            let payout_per_b_token_e12 = storage::get_loss_payout_per_b_token(&e, i);
            let lender_b_tokens = Self::shares_to_b_tokens(pos.shares, &state);
            pending += lender_b_tokens * payout_per_b_token_e12 / SCALAR_12;
        }
        pending
    }

    // ---------- internal ----------

    fn _process_pending_claims(e: &Env, config: &Config, account: &Address) {
        let state = storage::get_share_state(e);
        let mut pos = storage::get_lender_position(e, account);

        for i in pos.last_loss_index_claimed..state.next_loss_index {
            let payout_per_b_token_e12 = storage::get_loss_payout_per_b_token(e, i);
            if payout_per_b_token_e12 > 0 {
                let lender_b_tokens = Self::shares_to_b_tokens(pos.shares, &state);
                pos.claimable += lender_b_tokens * payout_per_b_token_e12 / SCALAR_12;
            }
        }
        pos.last_loss_index_claimed = state.next_loss_index;
        storage::set_lender_position(e, account, &pos);
    }

    fn calc_premium(amount: i128, duration_secs: i128) -> i128 {
        amount * ANNUAL_PREMIUM_BPS * duration_secs / (BPS_SCALAR * SECONDS_PER_YEAR)
    }

    fn b_tokens_to_shares(b_tokens: i128, state: &ShareState) -> i128 {
        let total_b = state.total_b_tokens + VIRTUAL_ASSETS;
        let total_s = state.total_shares + VIRTUAL_SHARES;
        b_tokens * total_s / total_b
    }

    fn shares_to_b_tokens(shares: i128, state: &ShareState) -> i128 {
        let total_b = state.total_b_tokens + VIRTUAL_ASSETS;
        let total_s = state.total_shares + VIRTUAL_SHARES;
        shares * total_b / total_s
    }
}
