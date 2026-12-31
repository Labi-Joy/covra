#![no_std]

//! A Testnet drill pool for showing a Covra payout end to end. It answers the Blend v2 calls Covra
//! makes with Blend's own types, holds real tokens, and writes bad debt off with Blend's formula, but
//! its admin decides when bad debt exists. Covra's own tests prove the payout path on Blend's real
//! contracts; this pool exists only because a real default cannot be produced on Testnet.

use blend_contract_sdk::{backstop::PoolBackstopData, pool};
use covra_common::{mul_div_ceil, mul_div_floor, SCALAR_12, TTL_EXTEND_TO, TTL_THRESHOLD};
use soroban_sdk::{
    contract, contracterror, contractimpl, contracttype, panic_with_error, symbol_short, token,
    Address, Env, Map, Vec,
};

const SUPPLY_COLLATERAL: u32 = 2;
const WITHDRAW_COLLATERAL: u32 = 3;

/// Minimum `b_rate` the pool is allowed to fall to. Keeps supply/withdraw arithmetic (which divides
/// by `b_rate`) well-defined when a drill pushes losses right up to the pool's total value. In
/// production Blend this is impossible — a healthy market always keeps rate above zero — so this
/// floor only guards the testnet drill against the operator over-drilling and bricking the pool.
const MIN_B_RATE: i128 = 1_000_000_000;

#[contracterror]
#[derive(Copy, Clone, Debug, PartialEq, Eq, PartialOrd, Ord)]
#[repr(u32)]
pub enum DrillError {
    BadRequest = 1200,
    AssetNotFound = 1201,
    InsufficientBalance = 1202,
    AuctionNotFound = 1203,
}

#[contracttype]
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct State {
    pub b_rate: i128,
    pub b_supply: i128,
    pub bad_debt: i128,
    pub status: u32,
    pub backstop: PoolBackstopData,
}

#[contracttype]
enum Key {
    Admin,
    Asset,
    State,
    Collateral(Address),
}

#[contract]
pub struct DrillPool;

#[contractimpl]
impl DrillPool {
    pub fn __constructor(e: Env, admin: Address, asset: Address) {
        e.storage().instance().set(&Key::Admin, &admin);
        e.storage().instance().set(&Key::Asset, &asset);
        e.storage().instance().set(
            &Key::State,
            &State {
                b_rate: SCALAR_12,
                b_supply: 0,
                bad_debt: 0,
                status: 1,
                backstop: PoolBackstopData {
                    blnd: 10_000_000_000_000,
                    usdc: 1_000_000_000_000,
                    q4w_pct: 0,
                    shares: 0,
                    token_spot_price: 0,
                    tokens: 0,
                },
            },
        );
    }

    pub fn submit(
        e: Env,
        from: Address,
        spender: Address,
        to: Address,
        requests: Vec<pool::Request>,
    ) -> pool::Positions {
        from.require_auth();
        spender.require_auth();
        let asset = asset(&e);
        let mut s = state(&e);
        let mut held = collateral(&e, &from);
        let tokens = token::Client::new(&e, &asset);
        for request in requests.iter() {
            if request.address != asset {
                panic_with_error!(&e, DrillError::AssetNotFound);
            }
            match request.request_type {
                SUPPLY_COLLATERAL => {
                    let minted = mul_div_floor(&e, request.amount, SCALAR_12, s.b_rate);
                    tokens.transfer(&spender, &e.current_contract_address(), &request.amount);
                    held += minted;
                    s.b_supply += minted;
                }
                WITHDRAW_COLLATERAL => {
                    let mut burned = mul_div_ceil(&e, request.amount, SCALAR_12, s.b_rate);
                    let mut amount = request.amount;
                    if burned > held {
                        burned = held;
                        amount = mul_div_floor(&e, held, s.b_rate, SCALAR_12);
                    }
                    if burned <= 0 {
                        panic_with_error!(&e, DrillError::InsufficientBalance);
                    }
                    held -= burned;
                    s.b_supply -= burned;
                    tokens.transfer(&e.current_contract_address(), &to, &amount);
                }
                _ => panic_with_error!(&e, DrillError::BadRequest),
            }
        }
        set_collateral(&e, &from, held);
        save(&e, &s);
        positions(&e, held, 0)
    }

    pub fn get_reserve(e: Env, asset: Address) -> pool::Reserve {
        if asset != self::asset(&e) {
            panic_with_error!(&e, DrillError::AssetNotFound);
        }
        let s = state(&e);
        pool::Reserve {
            asset,
            scalar: 10_000_000,
            config: pool::ReserveConfig {
                index: 0,
                decimals: 7,
                c_factor: 0,
                l_factor: 0,
                util: 0,
                max_util: 0,
                r_base: 0,
                r_one: 0,
                r_two: 0,
                r_three: 0,
                reactivity: 0,
                supply_cap: i128::MAX,
                enabled: true,
            },
            data: pool::ReserveData {
                b_rate: s.b_rate,
                b_supply: s.b_supply,
                backstop_credit: 0,
                d_rate: SCALAR_12,
                d_supply: s.bad_debt,
                ir_mod: 10_000_000,
                last_time: e.ledger().timestamp(),
            },
        }
    }

    pub fn get_config(e: Env) -> pool::PoolConfig {
        pool::PoolConfig {
            bstop_rate: 0,
            max_positions: 4,
            min_collateral: 0,
            oracle: admin(&e),
            status: state(&e).status,
        }
    }

    /// The drill pool is its own backstop: the backstop's position holds the bad debt.
    pub fn get_positions(e: Env, address: Address) -> pool::Positions {
        if address == e.current_contract_address() {
            return positions(&e, 0, state(&e).bad_debt);
        }
        positions(&e, collateral(&e, &address), 0)
    }

    pub fn get_auction(e: Env, _auction_type: u32, _user: Address) -> pool::AuctionData {
        panic_with_error!(&e, DrillError::AuctionNotFound)
    }

    /// Writes the backstop's bad debt off against suppliers exactly as Blend's `default_liabilities`
    /// does: `b_rate -= ceil(debt * 1e12 / b_supply)`. Reverts when there is nothing to write off.
    pub fn bad_debt(e: Env, user: Address) {
        let mut s = state(&e);
        if user != e.current_contract_address() || s.bad_debt == 0 || s.b_supply == 0 {
            panic_with_error!(&e, DrillError::BadRequest);
        }
        let fall = mul_div_ceil(&e, s.bad_debt, SCALAR_12, s.b_supply);
        let before = s.b_rate;
        s.b_rate = (s.b_rate - fall).max(MIN_B_RATE);
        let debt = s.bad_debt;
        s.bad_debt = 0;
        save(&e, &s);
        e.events().publish(
            (symbol_short!("defaulted"), self::asset(&e)),
            (debt, before, s.b_rate),
        );
    }

    pub fn pool_data(e: Env, _pool: Address) -> PoolBackstopData {
        state(&e).backstop
    }

    /// Drill only: moves `amount` of supplied funds out as unrecoverable bad debt held by the backstop.
    pub fn drill_bad_debt(e: Env, amount: i128) {
        admin(&e).require_auth();
        let mut s = state(&e);
        // Drillable is the share of supplied value that can be written off while keeping b_rate above
        // MIN_B_RATE. Anything beyond that would strand supply/withdraw arithmetic for every user.
        let drillable_rate = (s.b_rate - MIN_B_RATE).max(0);
        let max_amount = mul_div_floor(&e, s.b_supply, drillable_rate, SCALAR_12);
        if amount <= 0 || amount > max_amount {
            panic_with_error!(&e, DrillError::BadRequest);
        }
        s.bad_debt += amount;
        save(&e, &s);
        token::Client::new(&e, &asset(&e)).transfer(
            &e.current_contract_address(),
            &admin(&e),
            &amount,
        );
        e.events()
            .publish((symbol_short!("drill"), symbol_short!("baddebt")), amount);
    }

    /// Drill only: sets the backstop's size and queue so warning signals can be shown.
    pub fn drill_backstop(e: Env, blnd: i128, usdc: i128, q4w_pct: i128) {
        admin(&e).require_auth();
        let mut s = state(&e);
        s.backstop.blnd = blnd;
        s.backstop.usdc = usdc;
        s.backstop.q4w_pct = q4w_pct;
        save(&e, &s);
    }

    pub fn state(e: Env) -> State {
        state(&e)
    }
}

fn admin(e: &Env) -> Address {
    e.storage()
        .instance()
        .get(&Key::Admin)
        .unwrap_or_else(|| panic_with_error!(e, DrillError::BadRequest))
}

fn asset(e: &Env) -> Address {
    e.storage()
        .instance()
        .get(&Key::Asset)
        .unwrap_or_else(|| panic_with_error!(e, DrillError::BadRequest))
}

fn state(e: &Env) -> State {
    e.storage()
        .instance()
        .extend_ttl(TTL_THRESHOLD, TTL_EXTEND_TO);
    e.storage()
        .instance()
        .get(&Key::State)
        .unwrap_or_else(|| panic_with_error!(e, DrillError::BadRequest))
}

fn save(e: &Env, s: &State) {
    e.storage().instance().set(&Key::State, s);
}

fn collateral(e: &Env, who: &Address) -> i128 {
    e.storage()
        .persistent()
        .get(&Key::Collateral(who.clone()))
        .unwrap_or(0)
}

fn set_collateral(e: &Env, who: &Address, b: i128) {
    let key = Key::Collateral(who.clone());
    e.storage().persistent().set(&key, &b);
    e.storage()
        .persistent()
        .extend_ttl(&key, TTL_THRESHOLD, TTL_EXTEND_TO);
}

fn positions(e: &Env, collateral: i128, liabilities: i128) -> pool::Positions {
    let mut c = Map::new(e);
    let mut l = Map::new(e);
    if collateral > 0 {
        c.set(0, collateral);
    }
    if liabilities > 0 {
        l.set(0, liabilities);
    }
    pool::Positions {
        collateral: c,
        liabilities: l,
        supply: Map::new(e),
    }
}
