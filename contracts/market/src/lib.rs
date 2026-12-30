#![no_std]

use blend_contract_sdk::{backstop, pool};
use covra_common::{backstop_threshold, LossEvent, WarningSignals, TTL_EXTEND_TO, TTL_THRESHOLD};
use soroban_sdk::{
    contract, contracterror, contractimpl, contracttype, panic_with_error, symbol_short, Address,
    Env, Vec,
};

const BAD_DEBT_AUCTION: u32 = 1;
const MAX_PAGE: u32 = 20;

#[contracterror]
#[derive(Copy, Clone, Debug, PartialEq, Eq, PartialOrd, Ord)]
#[repr(u32)]
pub enum MarketError {
    InvalidParams = 1,
    LossEventNotFound = 2,
}

#[contracttype]
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct MarketParams {
    /// Smallest fall in `b_rate` (12 decimals) recorded as a loss; filters accrual rounding.
    pub min_loss: i128,
    /// Backstop threshold (7 decimals, 1.0 = Blend's activation line) under which cover is restricted.
    pub min_backstop_threshold: i128,
    /// Queued-withdrawal share of the backstop (7 decimals) at or above which cover is restricted.
    pub max_backstop_queue: i128,
}

#[contracttype]
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Config {
    pub pool: Address,
    pub asset: Address,
    pub backstop: Address,
    pub params: MarketParams,
}

#[contracttype]
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Checkpoint {
    pub rate: i128,
    pub timestamp: u64,
    pub loss_count: u32,
}

#[contracttype]
enum Key {
    Config,
    Checkpoint,
    Loss(u32),
}

#[contract]
pub struct Market;

#[contractimpl]
impl Market {
    pub fn __constructor(
        e: Env,
        pool: Address,
        asset: Address,
        backstop: Address,
        params: MarketParams,
    ) {
        if params.min_loss <= 0
            || params.min_backstop_threshold < 0
            || params.max_backstop_queue <= 0
        {
            panic_with_error!(&e, MarketError::InvalidParams);
        }
        let rate = pool::Client::new(&e, &pool).get_reserve(&asset).data.b_rate;
        e.storage().instance().set(
            &Key::Config,
            &Config {
                pool: pool.clone(),
                asset,
                backstop,
                params,
            },
        );
        e.storage().instance().set(
            &Key::Checkpoint,
            &Checkpoint {
                rate,
                timestamp: e.ledger().timestamp(),
                loss_count: 0,
            },
        );
        e.events().publish(
            (symbol_short!("market"), symbol_short!("init")),
            (pool, rate),
        );
    }

    /// Reads Blend's `b_rate`; raises the checkpoint, or records a loss when the rate fell. Permissionless.
    pub fn poke(e: Env) -> u32 {
        let config = config(&e);
        let mut checkpoint = checkpoint(&e);
        let rate = read_rate(&e, &config);
        observe(&e, &config, &mut checkpoint, rate);
        store(&e, &checkpoint);
        checkpoint.loss_count
    }

    /// Reads the rate, asks Blend to default the backstop's bad debt, and reads it again. Never reverts
    /// when there is nothing to default. Returns true when a loss was recorded. Permissionless.
    pub fn trigger(e: Env) -> bool {
        let config = config(&e);
        let mut checkpoint = checkpoint(&e);
        let count = checkpoint.loss_count;
        let before = read_rate(&e, &config);
        observe(&e, &config, &mut checkpoint, before);
        let _ = pool::Client::new(&e, &config.pool).try_bad_debt(&config.backstop);
        let after = read_rate(&e, &config);
        observe(&e, &config, &mut checkpoint, after);
        store(&e, &checkpoint);
        checkpoint.loss_count > count
    }

    pub fn is_restricted(e: Env) -> bool {
        let config = config(&e);
        warnings(&e, &config, &checkpoint(&e)).any()
    }

    pub fn warning_signals(e: Env) -> WarningSignals {
        let config = config(&e);
        warnings(&e, &config, &checkpoint(&e))
    }

    pub fn b_rate(e: Env) -> i128 {
        read_rate(&e, &config(&e))
    }

    /// Last time the rate was seen at or above the checkpoint. Any loss not yet recorded happened later.
    pub fn healthy_at(e: Env) -> u64 {
        checkpoint(&e).timestamp
    }

    pub fn loss_count(e: Env) -> u32 {
        checkpoint(&e).loss_count
    }

    pub fn loss_event(e: Env, index: u32) -> LossEvent {
        let key = Key::Loss(index);
        match e.storage().persistent().get::<_, LossEvent>(&key) {
            Some(event) => {
                e.storage()
                    .persistent()
                    .extend_ttl(&key, TTL_THRESHOLD, TTL_EXTEND_TO);
                event
            }
            None => panic_with_error!(&e, MarketError::LossEventNotFound),
        }
    }

    pub fn loss_events(e: Env, start: u32, limit: u32) -> Vec<LossEvent> {
        let count = checkpoint(&e).loss_count;
        covra_common::page(&e, count, start, limit, MAX_PAGE, |i| {
            Self::loss_event(e.clone(), i)
        })
    }

    pub fn checkpoint(e: Env) -> Checkpoint {
        checkpoint(&e)
    }

    pub fn config(e: Env) -> Config {
        config(&e)
    }
}

fn config(e: &Env) -> Config {
    e.storage()
        .instance()
        .extend_ttl(TTL_THRESHOLD, TTL_EXTEND_TO);
    e.storage()
        .instance()
        .get(&Key::Config)
        .unwrap_or_else(|| panic_with_error!(e, MarketError::InvalidParams))
}

fn checkpoint(e: &Env) -> Checkpoint {
    e.storage()
        .instance()
        .get(&Key::Checkpoint)
        .unwrap_or_else(|| panic_with_error!(e, MarketError::InvalidParams))
}

fn store(e: &Env, checkpoint: &Checkpoint) {
    e.storage().instance().set(&Key::Checkpoint, checkpoint);
}

fn read_rate(e: &Env, config: &Config) -> i128 {
    pool::Client::new(e, &config.pool)
        .get_reserve(&config.asset)
        .data
        .b_rate
}

fn observe(e: &Env, config: &Config, checkpoint: &mut Checkpoint, rate: i128) {
    let now = e.ledger().timestamp();
    if rate >= checkpoint.rate {
        checkpoint.rate = rate;
        checkpoint.timestamp = now;
        return;
    }
    if checkpoint.rate - rate < config.params.min_loss {
        return;
    }
    let event = LossEvent {
        index: checkpoint.loss_count,
        rate_before: checkpoint.rate,
        rate_after: rate,
        timestamp: now,
        healthy_at: checkpoint.timestamp,
    };
    let key = Key::Loss(event.index);
    e.storage().persistent().set(&key, &event);
    e.storage()
        .persistent()
        .extend_ttl(&key, TTL_THRESHOLD, TTL_EXTEND_TO);
    checkpoint.loss_count += 1;
    checkpoint.rate = rate;
    checkpoint.timestamp = now;
    e.events().publish(
        (symbol_short!("market"), symbol_short!("loss"), event.index),
        (event.rate_before, event.rate_after),
    );
}

fn warnings(e: &Env, config: &Config, checkpoint: &Checkpoint) -> WarningSignals {
    let pool = pool::Client::new(e, &config.pool);
    let status = pool.get_config().status;
    let liabilities = pool.get_positions(&config.backstop).liabilities;
    let auction = pool.try_get_auction(&BAD_DEBT_AUCTION, &config.backstop);
    let data = backstop::Client::new(e, &config.backstop).pool_data(&config.pool);
    let rate = read_rate(e, config);
    WarningSignals {
        pool_status_above_one: status > 1,
        backstop_has_liabilities: !liabilities.is_empty(),
        bad_debt_auction_live: matches!(auction, Ok(Ok(_))),
        backstop_thin: backstop_threshold(data.blnd, data.usdc)
            < config.params.min_backstop_threshold,
        backstop_queue_high: data.q4w_pct >= config.params.max_backstop_queue,
        rate_below_checkpoint: rate < checkpoint.rate,
    }
}
