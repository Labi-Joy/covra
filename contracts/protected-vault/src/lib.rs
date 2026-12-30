#![no_std]

mod premium;

use blend_contract_sdk::pool;
use covra_common::{
    add, ceil_to_hour, epoch_end, epoch_of, mul_div_ceil, mul_div_floor, sub, LossEvent,
    MarketClient, UnderwritingClient, BPS, SCALAR_12, SCALAR_7, TTL_EXTEND_TO, TTL_THRESHOLD,
};
use soroban_sdk::{
    auth::{ContractContext, InvokerContractAuthEntry, SubContractInvocation},
    contract, contracterror, contractimpl, contracttype, panic_with_error, symbol_short, token,
    vec, Address, Env, IntoVal, Symbol, Vec,
};

pub use premium::Curve;

const SUPPLY_COLLATERAL: u32 = 2;
const WITHDRAW_COLLATERAL: u32 = 3;
const MAX_EVENTS_PER_CALL: u32 = 5;
const MAX_SETTLE_PER_CALL: u32 = 20;

#[contracterror]
#[derive(Copy, Clone, Debug, PartialEq, Eq, PartialOrd, Ord)]
#[repr(u32)]
pub enum ProtectedError {
    InvalidParams = 1,
    InvalidAmount = 2,
    MarketRestricted = 3,
    InvalidEpoch = 4,
    CoverTooShort = 5,
    RenewFirst = 6,
    ExpiryMismatch = 7,
    CapacityExceeded = 8,
    NoUnderwriting = 9,
    InsufficientBalance = 10,
    NothingToClaim = 11,
    LossesPending = 12,
    SettlementPending = 13,
    NothingSupplied = 14,
}

#[contracttype]
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Params {
    /// Share of each loss paid to protected lenders, in basis points; the lender keeps the rest.
    pub coverage_bps: i128,
    /// Delay before new cover becomes effective, in seconds.
    pub waiting: u64,
    pub max_epochs_ahead: u32,
    /// Cover value may not exceed underwriter assets times this ratio (7 decimals).
    pub max_util: i128,
    pub curve: Curve,
}

#[contracttype]
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Config {
    pub admin: Address,
    pub asset: Address,
    pub market: Address,
    pub pool: Address,
    pub underwriting: Address,
    pub reserve_index: u32,
    pub params: Params,
}

#[contracttype]
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Totals {
    pub vault_b: i128,
    pub events_processed: u32,
    pub payout_reserve: i128,
}

#[contracttype]
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Tranche {
    pub from: u64,
    pub epoch: u32,
    pub b: i128,
}

#[contracttype]
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Position {
    pub active_b: i128,
    pub pending_b: i128,
    pub pending_from: u64,
    pub expiry: u32,
    pub last_event: u32,
    pub claimable: i128,
}

#[contracttype]
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Payout {
    pub index: u32,
    pub timestamp: u64,
    pub epoch: u32,
    pub covered_b: i128,
    pub gross: i128,
    pub paid: i128,
    /// Paid per covered b-token, 12 decimals.
    pub per_b: i128,
    /// Cover counts for this loss only if its waiting period ended by this time.
    pub active_at: u64,
}

#[contracttype]
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Quote {
    pub premium: i128,
    pub cover_starts: u64,
    pub cover_ends: u64,
    pub utilization_after: i128,
}

#[contracttype]
enum Key {
    Config,
    Totals,
    Pending,
    Bucket(u32),
    Position(Address),
    Payout(u32),
}

#[contract]
pub struct ProtectedVault;

#[contractimpl]
impl ProtectedVault {
    pub fn __constructor(
        e: Env,
        admin: Address,
        asset: Address,
        market: Address,
        pool: Address,
        underwriting: Address,
        params: Params,
    ) {
        if params.coverage_bps <= 0
            || params.coverage_bps > BPS
            || params.max_epochs_ahead == 0
            || params.max_util <= 0
            || params.max_util > SCALAR_7
            || !params.curve.valid()
        {
            panic_with_error!(&e, ProtectedError::InvalidParams);
        }
        let reserve_index = pool::Client::new(&e, &pool)
            .get_reserve(&asset)
            .config
            .index;
        e.storage().instance().set(
            &Key::Config,
            &Config {
                admin,
                asset,
                market,
                pool,
                underwriting,
                reserve_index,
                params,
            },
        );
        e.storage().instance().set(
            &Key::Totals,
            &Totals {
                vault_b: 0,
                events_processed: 0,
                payout_reserve: 0,
            },
        );
        e.storage()
            .instance()
            .set(&Key::Pending, &Vec::<Tranche>::new(&e));
    }

    /// Applies recorded losses in order, paying each from the underwriting vault. Permissionless.
    pub fn process_losses(e: Env) -> u32 {
        let config = config(&e);
        let count = MarketClient::new(&e, &config.market).poke();
        process(&e, &config, count);
        totals(&e).events_processed
    }

    /// Supplies `amount` to Blend for `from` with cover through `through_epoch`. The premium is pulled
    /// on top of `amount`. Returns the Blend b-tokens credited.
    pub fn deposit(e: Env, from: Address, amount: i128, through_epoch: u32) -> i128 {
        from.require_auth();
        if amount <= 0 {
            panic_with_error!(&e, ProtectedError::InvalidAmount);
        }
        let config = config(&e);
        sync(&e, &config);
        refuse_if_restricted(&e, &config);
        let now = e.ledger().timestamp();
        let mut position = settled(&e, &config, &from);
        if held(&position) > 0 {
            if position.expiry < epoch_of(now) {
                panic_with_error!(&e, ProtectedError::RenewFirst);
            }
            if position.expiry != through_epoch {
                panic_with_error!(&e, ProtectedError::ExpiryMismatch);
            }
        }
        let quote = quote_new(&e, &config, amount, through_epoch);
        let asset = token::Client::new(&e, &config.asset);
        let me = e.current_contract_address();
        asset.transfer(&from, &me, &add(&e, amount, quote.premium));
        pay_premium(&e, &config, &me, quote.premium, quote.cover_ends);

        let minted = supply(&e, &config, amount);
        if position.pending_b > 0 {
            move_tranche(
                &e,
                position.pending_from,
                position.expiry,
                quote.cover_starts,
                through_epoch,
                position.pending_b,
            );
        }
        add_tranche(&e, quote.cover_starts, through_epoch, minted);
        position.pending_b = add(&e, position.pending_b, minted);
        position.pending_from = quote.cover_starts;
        position.expiry = through_epoch;
        save_position(&e, &from, &position);
        let mut t = totals(&e);
        t.vault_b = add(&e, t.vault_b, minted);
        save_totals(&e, &t);
        e.events().publish(
            (symbol_short!("pvault"), symbol_short!("deposit"), from),
            (
                amount,
                minted,
                quote.premium,
                quote.cover_starts,
                quote.cover_ends,
            ),
        );
        minted
    }

    /// Extends or renews cover to `through_epoch`. Live cover extends without a gap; expired cover
    /// restarts with the waiting period. Returns the premium paid.
    pub fn extend_cover(e: Env, owner: Address, through_epoch: u32) -> i128 {
        owner.require_auth();
        let config = config(&e);
        sync(&e, &config);
        refuse_if_restricted(&e, &config);
        let now = e.ledger().timestamp();
        let current = epoch_of(now);
        let mut position = settled(&e, &config, &owner);
        let b = held(&position);
        if b <= 0 {
            panic_with_error!(&e, ProtectedError::NothingSupplied);
        }
        check_epoch(&e, &config, current, through_epoch);
        let value = value_of(&e, &config, b);
        let live = position.expiry >= current;
        if live && through_epoch <= position.expiry {
            panic_with_error!(&e, ProtectedError::InvalidEpoch);
        }
        let assets = underwriter_assets(&e, &config);
        let covered = covered_value(&e, &config);
        let premium = if live {
            let start = epoch_end(position.expiry);
            let u = utilization(&e, covered, assets);
            premium::price(
                &e,
                &config.params.curve,
                value,
                u,
                u,
                start,
                epoch_end(through_epoch),
            )
        } else {
            let after = add(&e, covered, value);
            let u1 = check_capacity(&e, &config, after, assets);
            let starts = ceil_to_hour(now + config.params.waiting);
            if epoch_end(through_epoch) <= starts {
                panic_with_error!(&e, ProtectedError::CoverTooShort);
            }
            premium::price(
                &e,
                &config.params.curve,
                value,
                utilization(&e, covered, assets),
                u1,
                starts,
                epoch_end(through_epoch),
            )
        };
        token::Client::new(&e, &config.asset).transfer(&owner, &config.underwriting, &premium);
        UnderwritingClient::new(&e, &config.underwriting)
            .add_premium(&premium, &epoch_end(through_epoch));

        if live {
            move_bucket(&e, position.expiry, through_epoch, position.active_b);
            if position.pending_b > 0 {
                move_tranche(
                    &e,
                    position.pending_from,
                    position.expiry,
                    position.pending_from,
                    through_epoch,
                    position.pending_b,
                );
            }
        } else {
            let starts = ceil_to_hour(now + config.params.waiting);
            move_bucket_out(&e, position.expiry, position.active_b);
            if position.pending_b > 0 {
                remove_tranche(
                    &e,
                    position.pending_from,
                    position.expiry,
                    position.pending_b,
                );
            }
            add_tranche(&e, starts, through_epoch, b);
            position.active_b = 0;
            position.pending_b = b;
            position.pending_from = starts;
        }
        position.expiry = through_epoch;
        save_position(&e, &owner, &position);
        e.events().publish(
            (symbol_short!("pvault"), symbol_short!("extend"), owner),
            (through_epoch, premium),
        );
        premium
    }

    /// Withdraws `b_tokens` of the owner's Blend position; the underlying goes straight to the owner.
    /// Never blocked by warning signals.
    pub fn withdraw(e: Env, owner: Address, b_tokens: i128) -> i128 {
        owner.require_auth();
        let config = config(&e);
        sync(&e, &config);
        let mut position = settled(&e, &config, &owner);
        if b_tokens <= 0 || b_tokens > held(&position) {
            panic_with_error!(&e, ProtectedError::InsufficientBalance);
        }
        let pool = pool::Client::new(&e, &config.pool);
        let rate = pool.get_reserve(&config.asset).data.b_rate;
        let amount = mul_div_floor(&e, b_tokens, rate, SCALAR_12);
        if amount <= 0 {
            panic_with_error!(&e, ProtectedError::InvalidAmount);
        }
        let me = e.current_contract_address();
        let before = collateral_b(&e, &config, &pool, &me);
        let after = pool
            .submit(
                &me,
                &me,
                &owner,
                &vec![
                    &e,
                    pool::Request {
                        address: config.asset.clone(),
                        amount,
                        request_type: WITHDRAW_COLLATERAL,
                    },
                ],
            )
            .collateral
            .get(config.reserve_index)
            .unwrap_or(0);
        let burned = sub(&e, before, after);
        let from_pending = burned.min(position.pending_b);
        let from_active = sub(&e, burned, from_pending);
        if from_pending > 0 {
            remove_tranche(&e, position.pending_from, position.expiry, from_pending);
            position.pending_b = sub(&e, position.pending_b, from_pending);
        }
        if from_active > 0 {
            move_bucket_out(&e, position.expiry, from_active);
            position.active_b = sub(&e, position.active_b, from_active);
        }
        save_position(&e, &owner, &position);
        let mut t = totals(&e);
        t.vault_b = sub(&e, t.vault_b, burned);
        save_totals(&e, &t);
        e.events().publish(
            (symbol_short!("pvault"), symbol_short!("withdraw"), owner),
            (amount, burned),
        );
        amount
    }

    /// Pays the owner's settled share of every processed loss.
    pub fn claim(e: Env, owner: Address) -> i128 {
        owner.require_auth();
        let config = config(&e);
        sync(&e, &config);
        let mut position = settled(&e, &config, &owner);
        let amount = position.claimable;
        if amount <= 0 {
            panic_with_error!(&e, ProtectedError::NothingToClaim);
        }
        position.claimable = 0;
        save_position(&e, &owner, &position);
        let mut t = totals(&e);
        t.payout_reserve = sub(&e, t.payout_reserve, amount);
        save_totals(&e, &t);
        token::Client::new(&e, &config.asset).transfer(
            &e.current_contract_address(),
            &owner,
            &amount,
        );
        e.events().publish(
            (symbol_short!("pvault"), symbol_short!("claim"), owner),
            amount,
        );
        amount
    }

    pub fn quote(e: Env, amount: i128, through_epoch: u32) -> Quote {
        quote_new(&e, &config(&e), amount, through_epoch)
    }

    /// The owner's position with every processed loss applied, without writing.
    pub fn position(e: Env, owner: Address) -> Position {
        let config = config(&e);
        let totals = totals(&e);
        let limit = activation_limit(&e, &config);
        let mut position = load_position(&e, &owner);
        settle(&e, &mut position, &totals, limit, false);
        position
    }

    pub fn covered_value(e: Env) -> i128 {
        covered_value(&e, &config(&e))
    }

    /// Underwriter assets that must stay to keep cover within the maximum utilization.
    pub fn required_capital(e: Env) -> i128 {
        let config = config(&e);
        mul_div_ceil(
            &e,
            covered_value(&e, &config),
            SCALAR_7,
            config.params.max_util,
        )
    }

    pub fn events_processed(e: Env) -> u32 {
        totals(&e).events_processed
    }

    pub fn totals(e: Env) -> Totals {
        totals(&e)
    }

    pub fn payout(e: Env, index: u32) -> Option<Payout> {
        e.storage().persistent().get(&Key::Payout(index))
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
        .unwrap_or_else(|| panic_with_error!(e, ProtectedError::InvalidParams))
}

fn totals(e: &Env) -> Totals {
    e.storage()
        .instance()
        .get(&Key::Totals)
        .unwrap_or_else(|| panic_with_error!(e, ProtectedError::InvalidParams))
}

fn save_totals(e: &Env, t: &Totals) {
    e.storage().instance().set(&Key::Totals, t);
}

fn held(position: &Position) -> i128 {
    position.active_b + position.pending_b
}

fn refuse_if_restricted(e: &Env, config: &Config) {
    if MarketClient::new(e, &config.market).is_restricted() {
        panic_with_error!(e, ProtectedError::MarketRestricted);
    }
}

/// Pokes the market and applies every recorded loss before any position changes; refuses if more
/// losses wait than one call can apply, so no balance moves between a loss and its payout.
fn sync(e: &Env, config: &Config) {
    let count = MarketClient::new(e, &config.market).poke();
    process(e, config, count);
    if totals(e).events_processed < count {
        panic_with_error!(e, ProtectedError::LossesPending);
    }
    activate(e, activation_limit(e, config));
}

/// Waiting cover activates only up to the last time the rate was seen healthy, so cover that was still
/// waiting when an unrecorded loss happened can never count for it.
fn activation_limit(e: &Env, config: &Config) -> u64 {
    MarketClient::new(e, &config.market)
        .healthy_at()
        .min(e.ledger().timestamp())
}

fn process(e: &Env, config: &Config, count: u32) {
    let mut t = totals(e);
    let mut done = 0;
    while t.events_processed < count && done < MAX_EVENTS_PER_CALL {
        let event = MarketClient::new(e, &config.market).loss_event(&t.events_processed);
        let payout = apply_loss(e, config, &event);
        t.payout_reserve = add(e, t.payout_reserve, payout.paid);
        t.events_processed += 1;
        done += 1;
        save_totals(e, &t);
    }
}

fn apply_loss(e: &Env, config: &Config, event: &LossEvent) -> Payout {
    activate(e, event.healthy_at);
    let epoch = epoch_of(event.timestamp);
    let covered_b = covered_b_at(e, config, epoch);
    let drop = event.rate_before - event.rate_after;
    let gross = if covered_b > 0 && drop > 0 {
        mul_div_floor(
            e,
            mul_div_floor(e, covered_b, drop, SCALAR_12),
            config.params.coverage_bps,
            BPS,
        )
    } else {
        0
    };
    let paid = if gross > 0 {
        UnderwritingClient::new(e, &config.underwriting).pay_loss(&gross)
    } else {
        0
    };
    let per_b = if covered_b > 0 {
        mul_div_floor(e, paid, SCALAR_12, covered_b)
    } else {
        0
    };
    let payout = Payout {
        index: event.index,
        timestamp: event.timestamp,
        epoch,
        covered_b,
        gross,
        paid,
        per_b,
        active_at: event.healthy_at,
    };
    let key = Key::Payout(event.index);
    e.storage().persistent().set(&key, &payout);
    e.storage()
        .persistent()
        .extend_ttl(&key, TTL_THRESHOLD, TTL_EXTEND_TO);
    e.events().publish(
        (
            symbol_short!("pvault"),
            symbol_short!("payout"),
            event.index,
        ),
        (covered_b, gross, paid),
    );
    payout
}

fn load_position(e: &Env, owner: &Address) -> Position {
    let key = Key::Position(owner.clone());
    match e.storage().persistent().get::<_, Position>(&key) {
        Some(position) => {
            e.storage()
                .persistent()
                .extend_ttl(&key, TTL_THRESHOLD, TTL_EXTEND_TO);
            position
        }
        None => Position {
            active_b: 0,
            pending_b: 0,
            pending_from: 0,
            expiry: 0,
            last_event: totals(e).events_processed,
            claimable: 0,
        },
    }
}

fn save_position(e: &Env, owner: &Address, position: &Position) {
    let key = Key::Position(owner.clone());
    e.storage().persistent().set(&key, position);
    e.storage()
        .persistent()
        .extend_ttl(&key, TTL_THRESHOLD, TTL_EXTEND_TO);
}

/// Loads a position and applies every processed loss to it; refuses if too many remain for one call.
fn settled(e: &Env, config: &Config, owner: &Address) -> Position {
    let t = totals(e);
    let limit = activation_limit(e, config);
    let mut position = load_position(e, owner);
    if !settle(e, &mut position, &t, limit, true) {
        save_position(e, owner, &position);
        panic_with_error!(e, ProtectedError::SettlementPending);
    }
    position
}

/// Credits the position's share of each processed loss using the cover it held at that loss.
/// Returns false when more losses remain than one call settles.
fn settle(e: &Env, position: &mut Position, t: &Totals, limit: u64, bounded: bool) -> bool {
    let mut steps = 0;
    while position.last_event < t.events_processed {
        if bounded && steps == MAX_SETTLE_PER_CALL {
            return false;
        }
        let payout: Payout = e
            .storage()
            .persistent()
            .get(&Key::Payout(position.last_event))
            .unwrap_or_else(|| panic_with_error!(e, ProtectedError::SettlementPending));
        if position.pending_b > 0 && position.pending_from <= payout.active_at {
            position.active_b += position.pending_b;
            position.pending_b = 0;
        }
        if position.expiry >= payout.epoch && position.active_b > 0 && payout.per_b > 0 {
            position.claimable = add(
                e,
                position.claimable,
                mul_div_floor(e, position.active_b, payout.per_b, SCALAR_12),
            );
        }
        position.last_event += 1;
        steps += 1;
    }
    if position.pending_b > 0 && position.pending_from <= limit {
        position.active_b += position.pending_b;
        position.pending_b = 0;
    }
    true
}

fn pending(e: &Env) -> Vec<Tranche> {
    e.storage()
        .instance()
        .get(&Key::Pending)
        .unwrap_or(Vec::new(e))
}

fn bucket(e: &Env, epoch: u32) -> i128 {
    e.storage()
        .persistent()
        .get(&Key::Bucket(epoch))
        .unwrap_or(0)
}

fn set_bucket(e: &Env, epoch: u32, b: i128) {
    let key = Key::Bucket(epoch);
    if b == 0 {
        e.storage().persistent().remove(&key);
    } else {
        e.storage().persistent().set(&key, &b);
        e.storage()
            .persistent()
            .extend_ttl(&key, TTL_THRESHOLD, TTL_EXTEND_TO);
    }
}

/// Moves tranches whose waiting period ended by `up_to` into their expiry buckets.
fn activate(e: &Env, up_to: u64) {
    let tranches = pending(e);
    let mut keep = Vec::new(e);
    let mut changed = false;
    for tranche in tranches.iter() {
        if tranche.from <= up_to {
            set_bucket(
                e,
                tranche.epoch,
                add(e, bucket(e, tranche.epoch), tranche.b),
            );
            changed = true;
        } else {
            keep.push_back(tranche);
        }
    }
    if changed {
        e.storage().instance().set(&Key::Pending, &keep);
    }
}

fn add_tranche(e: &Env, from: u64, epoch: u32, b: i128) {
    let mut tranches = pending(e);
    for (i, tranche) in tranches.iter().enumerate() {
        if tranche.from == from && tranche.epoch == epoch {
            tranches.set(
                i as u32,
                Tranche {
                    from,
                    epoch,
                    b: add(e, tranche.b, b),
                },
            );
            e.storage().instance().set(&Key::Pending, &tranches);
            return;
        }
    }
    tranches.push_back(Tranche { from, epoch, b });
    e.storage().instance().set(&Key::Pending, &tranches);
}

/// Takes `b` out of the matching tranche, or out of the bucket if that tranche already activated.
fn remove_tranche(e: &Env, from: u64, epoch: u32, b: i128) {
    let mut tranches = pending(e);
    for (i, tranche) in tranches.iter().enumerate() {
        if tranche.from == from && tranche.epoch == epoch {
            let left = sub(e, tranche.b, b);
            if left == 0 {
                tranches.remove(i as u32);
            } else {
                tranches.set(
                    i as u32,
                    Tranche {
                        from,
                        epoch,
                        b: left,
                    },
                );
            }
            e.storage().instance().set(&Key::Pending, &tranches);
            return;
        }
    }
    move_bucket_out(e, epoch, b);
}

fn move_tranche(e: &Env, from: u64, epoch: u32, new_from: u64, new_epoch: u32, b: i128) {
    remove_tranche(e, from, epoch, b);
    add_tranche(e, new_from, new_epoch, b);
}

fn move_bucket(e: &Env, from_epoch: u32, to_epoch: u32, b: i128) {
    if b == 0 {
        return;
    }
    move_bucket_out(e, from_epoch, b);
    set_bucket(e, to_epoch, add(e, bucket(e, to_epoch), b));
}

fn move_bucket_out(e: &Env, epoch: u32, b: i128) {
    if b == 0 {
        return;
    }
    set_bucket(e, epoch, sub(e, bucket(e, epoch), b).max(0));
}

/// Active covered b-tokens for a loss in `epoch`: every bucket whose expiry is that epoch or later.
fn covered_b_at(e: &Env, config: &Config, epoch: u32) -> i128 {
    let mut total = 0;
    let last = epoch.saturating_add(config.params.max_epochs_ahead + 1);
    let mut i = epoch;
    while i <= last {
        total = add(e, total, bucket(e, i));
        i += 1;
    }
    total
}

/// Value of all live cover, active or waiting, in the underlying asset.
fn covered_value(e: &Env, config: &Config) -> i128 {
    let current = epoch_of(e.ledger().timestamp());
    let mut b = covered_b_at(e, config, current);
    for tranche in pending(e).iter() {
        if tranche.epoch >= current {
            b = add(e, b, tranche.b);
        }
    }
    value_of(e, config, b)
}

fn value_of(e: &Env, config: &Config, b: i128) -> i128 {
    let rate = MarketClient::new(e, &config.market).b_rate();
    mul_div_floor(e, b, rate, SCALAR_12)
}

fn underwriter_assets(e: &Env, config: &Config) -> i128 {
    UnderwritingClient::new(e, &config.underwriting).total_assets()
}

fn utilization(e: &Env, covered: i128, assets: i128) -> i128 {
    if assets <= 0 {
        return SCALAR_7;
    }
    mul_div_ceil(e, covered, SCALAR_7, assets).min(SCALAR_7)
}

fn check_capacity(e: &Env, config: &Config, covered_after: i128, assets: i128) -> i128 {
    if assets <= 0 {
        panic_with_error!(e, ProtectedError::NoUnderwriting);
    }
    let u1 = mul_div_ceil(e, covered_after, SCALAR_7, assets);
    if u1 > config.params.max_util {
        panic_with_error!(e, ProtectedError::CapacityExceeded);
    }
    u1
}

fn check_epoch(e: &Env, config: &Config, current: u32, through_epoch: u32) {
    if through_epoch < current || through_epoch > current + config.params.max_epochs_ahead {
        panic_with_error!(e, ProtectedError::InvalidEpoch);
    }
}

fn quote_new(e: &Env, config: &Config, amount: i128, through_epoch: u32) -> Quote {
    if amount <= 0 {
        panic_with_error!(e, ProtectedError::InvalidAmount);
    }
    let now = e.ledger().timestamp();
    check_epoch(e, config, epoch_of(now), through_epoch);
    let starts = ceil_to_hour(now + config.params.waiting);
    let ends = epoch_end(through_epoch);
    if ends <= starts {
        panic_with_error!(e, ProtectedError::CoverTooShort);
    }
    let assets = underwriter_assets(e, config);
    let covered = covered_value(e, config);
    let u1 = check_capacity(e, config, add(e, covered, amount), assets);
    let u0 = utilization(e, covered, assets);
    let premium = premium::price(e, &config.params.curve, amount, u0, u1, starts, ends);
    Quote {
        premium,
        cover_starts: starts,
        cover_ends: ends,
        utilization_after: u1,
    }
}

fn pay_premium(e: &Env, config: &Config, me: &Address, premium: i128, until: u64) {
    if premium <= 0 {
        return;
    }
    token::Client::new(e, &config.asset).transfer(me, &config.underwriting, &premium);
    UnderwritingClient::new(e, &config.underwriting).add_premium(&premium, &until);
}

fn collateral_b(e: &Env, config: &Config, pool: &pool::Client, me: &Address) -> i128 {
    let _ = e;
    pool.get_positions(me)
        .collateral
        .get(config.reserve_index)
        .unwrap_or(0)
}

/// Supplies `amount` to Blend as collateral and returns the b-tokens Blend minted, measured from the
/// vault's own position before and after.
fn supply(e: &Env, config: &Config, amount: i128) -> i128 {
    let pool = pool::Client::new(e, &config.pool);
    let me = e.current_contract_address();
    let before = collateral_b(e, config, &pool, &me);
    e.authorize_as_current_contract(vec![
        e,
        InvokerContractAuthEntry::Contract(SubContractInvocation {
            context: ContractContext {
                contract: config.asset.clone(),
                fn_name: Symbol::new(e, "transfer"),
                args: (me.clone(), config.pool.clone(), amount).into_val(e),
            },
            sub_invocations: vec![e],
        }),
    ]);
    let after = pool
        .submit(
            &me,
            &me,
            &me,
            &vec![
                e,
                pool::Request {
                    address: config.asset.clone(),
                    amount,
                    request_type: SUPPLY_COLLATERAL,
                },
            ],
        )
        .collateral
        .get(config.reserve_index)
        .unwrap_or(0);
    let minted = sub(e, after, before);
    if minted <= 0 {
        panic_with_error!(e, ProtectedError::InvalidAmount);
    }
    minted
}
