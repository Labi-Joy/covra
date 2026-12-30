#![no_std]

use covra_common::{TTL_EXTEND_TO, TTL_THRESHOLD};
use soroban_sdk::{
    contract, contracterror, contractimpl, contracttype, panic_with_error, Address, Env, Vec,
};

const MAX_PAGE: u32 = 20;

#[contracttype]
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct MarketEntry {
    pub pool: Address,
    pub asset: Address,
    pub market: Address,
    pub protected_vault: Address,
    pub underwriting_vault: Address,
    /// True for a Testnet drill pool rather than a real Blend pool.
    pub drill: bool,
}

#[contracterror]
#[derive(Copy, Clone, Debug, PartialEq, Eq, PartialOrd, Ord)]
#[repr(u32)]
pub enum RegistryError {
    NotFound = 1,
    NotInitialized = 2,
}

#[contracttype]
enum Key {
    Admin,
    Count,
    Market(u32),
}

#[contract]
pub struct Registry;

#[contractimpl]
impl Registry {
    pub fn __constructor(e: Env, admin: Address) {
        e.storage().instance().set(&Key::Admin, &admin);
        e.storage().instance().set(&Key::Count, &0u32);
    }

    pub fn register_market(e: Env, entry: MarketEntry) -> u32 {
        admin(&e).require_auth();
        let index = count(&e);
        let key = Key::Market(index);
        e.storage().persistent().set(&key, &entry);
        e.storage()
            .persistent()
            .extend_ttl(&key, TTL_THRESHOLD, TTL_EXTEND_TO);
        e.storage().instance().set(&Key::Count, &(index + 1));
        index
    }

    pub fn market(e: Env, index: u32) -> MarketEntry {
        let key = Key::Market(index);
        match e.storage().persistent().get::<_, MarketEntry>(&key) {
            Some(entry) => {
                e.storage()
                    .persistent()
                    .extend_ttl(&key, TTL_THRESHOLD, TTL_EXTEND_TO);
                entry
            }
            None => panic_with_error!(&e, RegistryError::NotFound),
        }
    }

    pub fn markets(e: Env, start: u32, limit: u32) -> Vec<MarketEntry> {
        covra_common::page(&e, count(&e), start, limit, MAX_PAGE, |i| {
            Self::market(e.clone(), i)
        })
    }

    pub fn market_count(e: Env) -> u32 {
        count(&e)
    }

    pub fn admin(e: Env) -> Address {
        admin(&e)
    }
}

fn admin(e: &Env) -> Address {
    e.storage()
        .instance()
        .extend_ttl(TTL_THRESHOLD, TTL_EXTEND_TO);
    e.storage()
        .instance()
        .get(&Key::Admin)
        .unwrap_or_else(|| panic_with_error!(e, RegistryError::NotInitialized))
}

fn count(e: &Env) -> u32 {
    e.storage().instance().get(&Key::Count).unwrap_or(0)
}
