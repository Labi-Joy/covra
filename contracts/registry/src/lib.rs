#![no_std]

use soroban_sdk::{contract, contractimpl, contracttype, panic_with_error, Address, Env, Vec};

mod storage;

#[contracttype]
#[derive(Clone)]
pub struct MarketEntry {
    pub pool: Address,
    pub asset: Address,
    pub market: Address,
    pub protected_vault: Address,
    pub underwriting_vault: Address,
}

#[contracterror]
#[derive(Copy, Clone, PartialEq, Eq)]
pub enum RegistryError {
    AlreadyInitialized = 1,
    NotInitialized = 2,
    Unauthorized = 3,
}

use soroban_sdk::contracterror;

#[contract]
pub struct Registry;

#[contractimpl]
impl Registry {
    pub fn initialize(e: Env, admin: Address) {
        if storage::has_admin(&e) {
            panic_with_error!(&e, RegistryError::AlreadyInitialized);
        }
        storage::set_admin(&e, &admin);
        storage::set_market_count(&e, 0);
    }

    pub fn register_market(e: Env, entry: MarketEntry) {
        let admin = storage::get_admin(&e);
        admin.require_auth();
        let count = storage::get_market_count(&e);
        storage::set_market_entry(&e, count, &entry);
        storage::set_market_count(&e, count + 1);
    }

    pub fn get_market(e: Env, index: u32) -> MarketEntry {
        storage::get_market_entry(&e, index)
    }

    pub fn get_all_markets(e: Env) -> Vec<MarketEntry> {
        let count = storage::get_market_count(&e);
        let mut markets = Vec::new(&e);
        for i in 0..count {
            markets.push_back(storage::get_market_entry(&e, i));
        }
        markets
    }

    pub fn get_admin(e: Env) -> Address {
        storage::get_admin(&e)
    }

    pub fn market_count(e: Env) -> u32 {
        storage::get_market_count(&e)
    }
}
