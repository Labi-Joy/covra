#![no_std]

// Demo Blend pool that implements the same interface as a real Blend v2 pool.
// Lenders can supply and withdraw. The admin can call simulate_default to drop
// b_rate, mirroring what Blend's default_liabilities does in production.
//
// Deploy this on Testnet and point the market/vault contracts at it to run the
// full demo flow. In a mainnet deployment, replace this address with a real pool.

use soroban_sdk::{
    contract, contractimpl, contracttype, panic_with_error, symbol_short,
    Address, Env, Map, Vec,
};

mod errors;
mod storage;

pub use errors::DemoPoolError;

const SCALAR_12: i128 = 1_000_000_000_000;

// ---------- Blend-compatible types ----------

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

// Blend request types: 2 = Supply, 3 = Withdraw.
#[contracttype]
#[derive(Clone)]
pub struct Request {
    pub request_type: u32,
    pub address: Address,
    pub amount: i128,
}

const SUPPLY: u32 = 2;
const WITHDRAW: u32 = 3;

#[contract]
pub struct DemoPool;

#[contractimpl]
impl DemoPool {
    // Set up the pool with a single asset and initial b_rate = 1e12.
    pub fn initialize(e: Env, admin: Address, asset: Address) {
        if storage::has_config(&e) {
            panic_with_error!(&e, DemoPoolError::AlreadyInitialized);
        }
        storage::set_admin(&e, &admin);
        storage::set_asset(&e, &asset);
        storage::set_b_rate(&e, SCALAR_12);
        storage::set_b_supply(&e, 0i128);
        storage::set_pool_assets(&e, 0i128);
    }

    // ---------- Blend-compatible interface ----------

    // Supply or withdraw. Only Supply (2) and Withdraw (3) are supported.
    // This contract tracks b_tokens and b_rate only; actual token custody stays with the
    // calling vault. No token transfers happen here, which avoids cross-contract auth complexity.
    pub fn submit(
        e: Env,
        from: Address,
        spender: Address,
        _to: Address,
        requests: Vec<Request>,
    ) -> Positions {
        spender.require_auth();

        let mut b_supply = storage::get_b_supply(&e);
        let mut pool_assets = storage::get_pool_assets(&e);
        let b_rate = storage::get_b_rate(&e);

        for req in requests.iter() {
            if req.request_type == SUPPLY {
                let b_tokens = req.amount * SCALAR_12 / b_rate;
                storage::add_b_tokens(&e, &from, b_tokens);
                b_supply += b_tokens;
                pool_assets += req.amount;
            } else if req.request_type == WITHDRAW {
                let b_tokens = req.amount * SCALAR_12 / b_rate;
                let held = storage::get_b_tokens(&e, &from);
                if b_tokens > held {
                    panic_with_error!(&e, DemoPoolError::InsufficientBalance);
                }
                storage::sub_b_tokens(&e, &from, b_tokens);
                b_supply -= b_tokens;
                pool_assets -= req.amount;
            }
        }

        storage::set_b_supply(&e, b_supply);
        storage::set_pool_assets(&e, pool_assets);

        e.events().publish(
            (symbol_short!("pool"), symbol_short!("submit")),
            (from.clone(), b_supply),
        );

        Positions {
            liabilities: Map::new(&e),
            collateral: Map::new(&e),
            supply: Map::new(&e),
        }
    }

    // Returns reserve data with the current b_rate.
    pub fn get_reserve(e: Env, asset: Address) -> Reserve {
        let stored_asset = storage::get_asset(&e);
        if asset != stored_asset {
            panic_with_error!(&e, DemoPoolError::AssetNotFound);
        }
        let b_rate = storage::get_b_rate(&e);
        let b_supply = storage::get_b_supply(&e);
        Reserve {
            asset,
            config: ReserveConfig {
                index: 0,
                decimals: 7,
                c_factor: 9_000_000,
                l_factor: 9_000_000,
                util: 7_000_000,
                max_util: 9_500_000,
                r_base: 5000,
                r_one: 300_000,
                r_two: 1_000_000,
                r_three: 10_000_000,
                reactivity: 20,
                supply_cap: i128::MAX,
                enabled: true,
            },
            data: ReserveData {
                d_rate: SCALAR_12,
                b_rate,
                ir_mod: 1_000_000,
                b_supply,
                d_supply: 0,
                backstop_credit: 0,
                last_time: e.ledger().timestamp(),
            },
            scalar: 1_0000000i128,
        }
    }

    pub fn get_config(e: Env) -> PoolConfig {
        PoolConfig {
            oracle: storage::get_admin(&e),
            min_collateral: 0,
            bstop_rate: 1_000_000,
            status: 0,
            max_positions: 10,
        }
    }

    // Returns empty positions - backstop has no liabilities in this demo.
    pub fn get_positions(e: Env, _address: Address) -> Positions {
        Positions {
            liabilities: Map::new(&e),
            collateral: Map::new(&e),
            supply: Map::new(&e),
        }
    }

    // No-op in the demo. The simulate_default function is used instead.
    pub fn bad_debt(e: Env, _user: Address) {
        e.events().publish(
            (symbol_short!("pool"), symbol_short!("baddebt")),
            (),
        );
    }

    // ---------- Demo-only functions ----------

    // Simulate what Blend's default_liabilities does: drop b_rate proportionally.
    // Admin only. rate_drop is in b_rate units (12 decimals).
    // Equivalent to: b_rate -= ceil(default_amount * 1e12 / b_supply)
    pub fn simulate_default(e: Env, rate_drop: i128) {
        storage::get_admin(&e).require_auth();
        let b_rate = storage::get_b_rate(&e);
        let new_rate = (b_rate - rate_drop).max(0);
        storage::set_b_rate(&e, new_rate);

        e.events().publish(
            (symbol_short!("pool"), symbol_short!("default")),
            (b_rate, new_rate, rate_drop),
        );
    }

    pub fn get_b_rate(e: Env) -> i128 {
        storage::get_b_rate(&e)
    }

    pub fn get_b_tokens(e: Env, account: Address) -> i128 {
        storage::get_b_tokens(&e, &account)
    }

    pub fn get_admin(e: Env) -> Address {
        storage::get_admin(&e)
    }

    pub fn get_asset(e: Env) -> Address {
        storage::get_asset(&e)
    }

    // Implements the backstop pool_data interface. Returns neutral values so
    // compute_warnings in the market sees no warning signals during normal operation.
    pub fn pool_data(_e: Env, _pool: Address) -> PoolBackstopData {
        PoolBackstopData {
            tokens: 0,
            shares: 0,
            q4w_pct: 0,
            blnd: 0,
            usdc: 0,
            token_spot_price: 0,
        }
    }
}
