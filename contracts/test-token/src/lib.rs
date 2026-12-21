#![no_std]
use soroban_sdk::{
    contract, contractimpl, contracttype, symbol_short, Address, Env, String,
};

#[contracttype]
enum Key {
    Admin,
    Balance(Address),
    Allowance(Address, Address),
}

#[contract]
pub struct TestToken;

#[contractimpl]
impl TestToken {
    pub fn initialize(e: Env, admin: Address) {
        if e.storage().instance().has(&Key::Admin) {
            panic!("already initialized");
        }
        e.storage().instance().set(&Key::Admin, &admin);
    }

    pub fn mint(e: Env, to: Address, amount: i128) {
        let admin: Address = e.storage().instance().get(&Key::Admin).unwrap();
        admin.require_auth();
        let bal: i128 = e.storage().persistent().get(&Key::Balance(to.clone())).unwrap_or(0);
        e.storage().persistent().set(&Key::Balance(to), &(bal + amount));
    }

    pub fn transfer(e: Env, from: Address, to: Address, amount: i128) {
        from.require_auth();
        let from_bal: i128 = e.storage().persistent().get(&Key::Balance(from.clone())).unwrap_or(0);
        if from_bal < amount {
            panic!("insufficient balance");
        }
        let to_bal: i128 = e.storage().persistent().get(&Key::Balance(to.clone())).unwrap_or(0);
        e.storage().persistent().set(&Key::Balance(from.clone()), &(from_bal - amount));
        e.storage().persistent().set(&Key::Balance(to.clone()), &(to_bal + amount));
        e.events().publish((symbol_short!("transfer"), from, to), amount);
    }

    pub fn transfer_from(e: Env, spender: Address, from: Address, to: Address, amount: i128) {
        spender.require_auth();
        let allow_key = Key::Allowance(from.clone(), spender.clone());
        let allowance: i128 = e.storage().temporary().get(&allow_key).unwrap_or(0);
        if allowance < amount {
            panic!("insufficient allowance");
        }
        let from_bal: i128 = e.storage().persistent().get(&Key::Balance(from.clone())).unwrap_or(0);
        if from_bal < amount {
            panic!("insufficient balance");
        }
        let to_bal: i128 = e.storage().persistent().get(&Key::Balance(to.clone())).unwrap_or(0);
        e.storage().persistent().set(&Key::Balance(from.clone()), &(from_bal - amount));
        e.storage().persistent().set(&Key::Balance(to.clone()), &(to_bal + amount));
        e.storage().temporary().set(&allow_key, &(allowance - amount));
        e.events().publish((symbol_short!("transfer"), from, to), amount);
    }

    pub fn approve(e: Env, from: Address, spender: Address, amount: i128, _expiry_ledger: u32) {
        from.require_auth();
        let allow_key = Key::Allowance(from, spender);
        e.storage().temporary().set(&allow_key, &amount);
    }

    pub fn balance(e: Env, id: Address) -> i128 {
        e.storage().persistent().get(&Key::Balance(id)).unwrap_or(0)
    }

    pub fn allowance(e: Env, from: Address, spender: Address) -> i128 {
        e.storage().temporary().get(&Key::Allowance(from, spender)).unwrap_or(0)
    }

    pub fn decimals(_e: Env) -> u32 {
        7
    }

    pub fn name(_e: Env) -> String {
        String::from_str(&_e, "Test USDC")
    }

    pub fn symbol(_e: Env) -> String {
        String::from_str(&_e, "USDC")
    }
}
