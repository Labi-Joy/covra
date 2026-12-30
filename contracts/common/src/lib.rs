#![no_std]

use soroban_sdk::{contractclient, contracterror, contracttype, Env, Vec};

pub const SCALAR_7: i128 = 10_000_000;
pub const SCALAR_12: i128 = 1_000_000_000_000;
pub const BPS: i128 = 10_000;
pub const SECONDS_PER_YEAR: i128 = 31_536_000;
pub const EPOCH_SECONDS: u64 = 7 * 24 * 60 * 60;
pub const HOUR_SECONDS: u64 = 60 * 60;
pub const LEDGER_DAY: u32 = 17_280;
pub const TTL_THRESHOLD: u32 = 30 * LEDGER_DAY;
pub const TTL_EXTEND_TO: u32 = 120 * LEDGER_DAY;

#[contracterror]
#[derive(Copy, Clone, Debug, PartialEq, Eq, PartialOrd, Ord)]
#[repr(u32)]
pub enum MathError {
    Overflow = 900,
    DivideByZero = 901,
}

/// Weekly cover epochs counted from the Unix epoch; epoch `n` covers `[n*W, (n+1)*W)`.
pub fn epoch_of(timestamp: u64) -> u32 {
    (timestamp / EPOCH_SECONDS) as u32
}

pub fn epoch_end(epoch: u32) -> u64 {
    (epoch as u64 + 1) * EPOCH_SECONDS
}

pub fn ceil_to_hour(timestamp: u64) -> u64 {
    timestamp.div_ceil(HOUR_SECONDS) * HOUR_SECONDS
}

pub fn mul_div_floor(e: &Env, a: i128, b: i128, c: i128) -> i128 {
    if c == 0 {
        soroban_sdk::panic_with_error!(e, MathError::DivideByZero);
    }
    match a.checked_mul(b) {
        Some(product) => product.div_euclid(c),
        None => soroban_sdk::panic_with_error!(e, MathError::Overflow),
    }
}

pub fn mul_div_ceil(e: &Env, a: i128, b: i128, c: i128) -> i128 {
    if c == 0 {
        soroban_sdk::panic_with_error!(e, MathError::DivideByZero);
    }
    match a.checked_mul(b) {
        Some(product) => {
            let q = product.div_euclid(c);
            if product.rem_euclid(c) == 0 {
                q
            } else {
                q + 1
            }
        }
        None => soroban_sdk::panic_with_error!(e, MathError::Overflow),
    }
}

pub fn add(e: &Env, a: i128, b: i128) -> i128 {
    a.checked_add(b)
        .unwrap_or_else(|| soroban_sdk::panic_with_error!(e, MathError::Overflow))
}

pub fn sub(e: &Env, a: i128, b: i128) -> i128 {
    a.checked_sub(b)
        .unwrap_or_else(|| soroban_sdk::panic_with_error!(e, MathError::Overflow))
}

/// Blend's backstop threshold in 7 decimals, computed exactly as the pool does (`status.rs`).
pub fn backstop_threshold(blnd: i128, usdc: i128) -> i128 {
    let bal_blnd = blnd / SCALAR_7;
    let bal_usdc = usdc / SCALAR_7;
    let pc = bal_blnd
        .saturating_mul(bal_blnd)
        .saturating_mul(bal_blnd)
        .saturating_mul(bal_blnd)
        .saturating_mul(bal_usdc)
        .saturating_mul(SCALAR_7);
    pc / 10_000_000_000_000_000_000_000_000i128
}

#[contracttype]
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct LossEvent {
    pub index: u32,
    pub rate_before: i128,
    pub rate_after: i128,
    pub timestamp: u64,
    /// Last time the rate was seen at or above its checkpoint: the loss happened after this.
    pub healthy_at: u64,
}

#[contracttype]
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct WarningSignals {
    pub pool_status_above_one: bool,
    pub backstop_has_liabilities: bool,
    pub bad_debt_auction_live: bool,
    pub backstop_thin: bool,
    pub backstop_queue_high: bool,
    pub rate_below_checkpoint: bool,
}

impl WarningSignals {
    pub fn any(&self) -> bool {
        self.pool_status_above_one
            || self.backstop_has_liabilities
            || self.bad_debt_auction_live
            || self.backstop_thin
            || self.backstop_queue_high
            || self.rate_below_checkpoint
    }
}

#[contractclient(name = "MarketClient")]
pub trait MarketInterface {
    fn poke(env: Env) -> u32;
    fn is_restricted(env: Env) -> bool;
    fn loss_count(env: Env) -> u32;
    fn loss_event(env: Env, index: u32) -> LossEvent;
    fn b_rate(env: Env) -> i128;
    fn healthy_at(env: Env) -> u64;
}

#[contractclient(name = "UnderwritingClient")]
pub trait UnderwritingInterface {
    fn total_assets(env: Env) -> i128;
    fn add_premium(env: Env, amount: i128, release_until: u64);
    fn pay_loss(env: Env, amount: i128) -> i128;
}

#[contractclient(name = "ProtectedClient")]
pub trait ProtectedInterface {
    fn required_capital(env: Env) -> i128;
    fn events_processed(env: Env) -> u32;
}

pub fn page<
    T: soroban_sdk::TryFromVal<Env, soroban_sdk::Val>
        + soroban_sdk::IntoVal<Env, soroban_sdk::Val>
        + Clone,
>(
    e: &Env,
    count: u32,
    start: u32,
    limit: u32,
    max: u32,
    get: impl Fn(u32) -> T,
) -> Vec<T> {
    let mut out = Vec::new(e);
    let end = start.saturating_add(limit.min(max)).min(count);
    let mut i = start;
    while i < end {
        out.push_back(get(i));
        i += 1;
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn epochs_are_weekly_and_contiguous() {
        assert_eq!(epoch_of(0), 0);
        assert_eq!(epoch_of(EPOCH_SECONDS - 1), 0);
        assert_eq!(epoch_of(EPOCH_SECONDS), 1);
        assert_eq!(epoch_end(0), EPOCH_SECONDS);
    }

    #[test]
    fn hours_round_up() {
        assert_eq!(ceil_to_hour(0), 0);
        assert_eq!(ceil_to_hour(1), HOUR_SECONDS);
        assert_eq!(ceil_to_hour(HOUR_SECONDS), HOUR_SECONDS);
    }

    #[test]
    fn rounding_directions_are_exact() {
        let e = Env::default();
        assert_eq!(mul_div_floor(&e, 10, 1, 3), 3);
        assert_eq!(mul_div_ceil(&e, 10, 1, 3), 4);
        assert_eq!(mul_div_ceil(&e, 9, 1, 3), 3);
    }

    #[test]
    fn threshold_matches_blend_at_the_line() {
        let unit = SCALAR_7;
        assert_eq!(backstop_threshold(100_000 * unit, 100_000 * unit), SCALAR_7);
        assert_eq!(backstop_threshold(0, 100_000 * unit), 0);
    }
}
