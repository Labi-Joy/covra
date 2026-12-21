#![no_std]

#[cfg(test)]
mod tests;

use soroban_sdk::{
    contract, contractclient, contractimpl, contracttype, panic_with_error,
    symbol_short, Address, Env, Map, Vec,
};

mod errors;
mod storage;

pub use errors::MarketError;
pub use storage::{Config, LossEvent, State};

// ---------- Blend interface types ----------

#[contracttype]
#[derive(Clone)]
pub struct ReserveConfig {
    pub index: u32,
    pub decimals: u32,
    pub c_factor: u32,
    pub l_factor: u32,
    pub util: u32,
    pub max_util: u32,
    pub r_base: u32,
    pub r_one: u32,
    pub r_two: u32,
    pub r_three: u32,
    pub reactivity: u32,
    pub supply_cap: i128,
    pub enabled: bool,
}

#[contracttype]
#[derive(Clone)]
pub struct ReserveData {
    pub d_rate: i128,
    pub b_rate: i128,
    pub ir_mod: i128,
    pub b_supply: i128,
    pub d_supply: i128,
    pub backstop_credit: i128,
    pub last_time: u64,
}

#[contracttype]
#[derive(Clone)]
pub struct Reserve {
    pub asset: Address,
    pub config: ReserveConfig,
    pub data: ReserveData,
    pub scalar: i128,
}

#[contracttype]
#[derive(Clone)]
pub struct PoolConfig {
    pub oracle: Address,
    pub min_collateral: i128,
    pub bstop_rate: u32,
    pub status: u32,
    pub max_positions: u32,
}

#[contracttype]
#[derive(Clone)]
pub struct Positions {
    pub liabilities: Map<u32, i128>,
    pub collateral: Map<u32, i128>,
    pub supply: Map<u32, i128>,
}

#[contracttype]
#[derive(Clone)]
pub struct PoolBackstopData {
    pub tokens: i128,
    pub shares: i128,
    pub q4w_pct: i128,
    pub blnd: i128,
    pub usdc: i128,
    pub token_spot_price: i128,
}

// ---------- Blend clients ----------

#[contractclient(name = "BlendPoolClient")]
trait BlendPool {
    fn get_reserve(env: Env, asset: Address) -> Reserve;
    fn get_config(env: Env) -> PoolConfig;
    fn get_positions(env: Env, address: Address) -> Positions;
    fn bad_debt(env: Env, user: Address);
}

#[contractclient(name = "BackstopClient")]
trait Backstop {
    fn pool_data(env: Env, pool: Address) -> PoolBackstopData;
}

// ---------- Warning signal result ----------

#[contracttype]
#[derive(Clone)]
pub struct WarningSignals {
    pub pool_status_above_one: bool,
    pub backstop_q4w_high: bool,
    pub backstop_has_liabilities: bool,
    pub rate_below_checkpoint: bool,
}

// ---------- Market contract ----------

#[contract]
pub struct MarketContract;

#[contractimpl]
impl MarketContract {
    pub fn initialize(
        e: Env,
        pool: Address,
        asset: Address,
        backstop: Address,
        min_loss_bps: i128,
    ) {
        if storage::has_config(&e) {
            panic_with_error!(&e, MarketError::AlreadyInitialized);
        }

        let reserve = BlendPoolClient::new(&e, &pool).get_reserve(&asset);
        let initial_rate = reserve.data.b_rate;

        storage::set_config(
            &e,
            &Config {
                pool: pool.clone(),
                asset,
                backstop,
                min_loss_bps,
            },
        );

        storage::set_state(
            &e,
            &State {
                checkpoint_rate: initial_rate,
                checkpoint_time: e.ledger().timestamp(),
                loss_count: 0,
            },
        );

        e.events().publish(
            (symbol_short!("market"), symbol_short!("init")),
            (pool, initial_rate),
        );
    }

    // Read live b_rate and update the checkpoint, or record a loss event if rate dropped.
    // Every user action calls this first. Permissionless.
    pub fn poke(e: Env) {
        let config = storage::get_config(&e);
        let mut state = storage::get_state(&e);
        let current_rate = Self::read_b_rate(&e, &config);
        Self::process_rate(&e, &config, &mut state, current_rate);
        storage::set_state(&e, &state);
    }

    // Read rate, attempt to trigger bad_debt on backstop (forcing the default if conditions
    // are met inside Blend), then read rate again. Because Blend does not re-accrue within
    // one ledger timestamp the difference is exact. Permissionless.
    pub fn trigger(e: Env) -> bool {
        let config = storage::get_config(&e);
        let mut state = storage::get_state(&e);

        let rate_before = Self::read_b_rate(&e, &config);

        // This is a no-op if the backstop has no bad debt to default.
        BlendPoolClient::new(&e, &config.pool).bad_debt(&config.backstop);

        let rate_after = Self::read_b_rate(&e, &config);
        Self::process_rate(&e, &config, &mut state, rate_after);

        storage::set_state(&e, &state);
        rate_after < rate_before
    }

    pub fn get_config(e: Env) -> Config {
        storage::get_config(&e)
    }

    pub fn get_state(e: Env) -> State {
        storage::get_state(&e)
    }

    pub fn get_loss_event(e: Env, index: u32) -> LossEvent {
        storage::get_loss_event(&e, index)
    }

    pub fn get_all_loss_events(e: Env) -> Vec<LossEvent> {
        let state = storage::get_state(&e);
        let mut events = Vec::new(&e);
        for i in 0..state.loss_count {
            events.push_back(storage::get_loss_event(&e, i));
        }
        events
    }

    // Returns live b_rate from Blend, accrued to current ledger.
    pub fn get_b_rate(e: Env) -> i128 {
        let config = storage::get_config(&e);
        Self::read_b_rate(&e, &config)
    }

    pub fn warning_signals(e: Env) -> WarningSignals {
        let config = storage::get_config(&e);
        let state = storage::get_state(&e);
        Self::compute_warnings(&e, &config, &state)
    }

    pub fn is_restricted(e: Env) -> bool {
        let config = storage::get_config(&e);
        let state = storage::get_state(&e);
        let s = Self::compute_warnings(&e, &config, &state);
        s.pool_status_above_one
            || s.backstop_q4w_high
            || s.backstop_has_liabilities
            || s.rate_below_checkpoint
    }

    // ---------- internal ----------

    fn read_b_rate(e: &Env, config: &Config) -> i128 {
        BlendPoolClient::new(e, &config.pool)
            .get_reserve(&config.asset)
            .data
            .b_rate
    }

    fn process_rate(e: &Env, config: &Config, state: &mut State, current_rate: i128) {
        // 1 bps at 12 decimals = 1e8 units. min_loss_bps filters rounding noise.
        let min_drop = config.min_loss_bps * 100_000_000i128;

        if current_rate >= state.checkpoint_rate {
            state.checkpoint_rate = current_rate;
            state.checkpoint_time = e.ledger().timestamp();
        } else {
            let drop = state.checkpoint_rate - current_rate;
            if drop >= min_drop {
                let evt = LossEvent {
                    rate_before: state.checkpoint_rate,
                    rate_after: current_rate,
                    timestamp: e.ledger().timestamp(),
                    index: state.loss_count,
                };
                storage::set_loss_event(e, state.loss_count, &evt);
                state.loss_count += 1;

                // Consume the drop: same fall cannot be counted twice.
                state.checkpoint_rate = current_rate;
                state.checkpoint_time = e.ledger().timestamp();

                e.events().publish(
                    (symbol_short!("market"), symbol_short!("loss")),
                    (evt.rate_before, evt.rate_after, evt.index),
                );
            }
        }
    }

    fn compute_warnings(e: &Env, config: &Config, state: &State) -> WarningSignals {
        let pool_client = BlendPoolClient::new(e, &config.pool);

        let pool_cfg = pool_client.get_config();
        let pool_status_above_one = pool_cfg.status > 1;

        let backstop_data = BackstopClient::new(e, &config.backstop)
            .pool_data(&config.pool);
        // q4w_pct is in 7 decimals; 3_000_000 = 30%.
        let backstop_q4w_high = backstop_data.q4w_pct >= 3_000_000i128;

        let backstop_positions = pool_client.get_positions(&config.backstop);
        let backstop_has_liabilities = !backstop_positions.liabilities.is_empty();

        let current_rate = pool_client.get_reserve(&config.asset).data.b_rate;
        let rate_below_checkpoint = current_rate < state.checkpoint_rate;

        WarningSignals {
            pool_status_above_one,
            backstop_q4w_high,
            backstop_has_liabilities,
            rate_below_checkpoint,
        }
    }
}
