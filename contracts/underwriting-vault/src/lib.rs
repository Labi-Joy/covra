#![no_std]

use covra_common::{
    add, epoch_of, mul_div_floor, sub, MarketClient, ProtectedClient, TTL_EXTEND_TO, TTL_THRESHOLD,
};
use soroban_sdk::{
    contract, contracterror, contractimpl, contracttype, panic_with_error, symbol_short, token,
    Address, Env,
};

/// Virtual shares and assets against the first-deposit inflation attack (OpenZeppelin ERC-4626 offset).
const VIRTUAL_SHARES: i128 = 1_000;
const VIRTUAL_ASSETS: i128 = 1;
/// Assets that always stay so share maths never divides by zero (Aave Umbrella `MIN_ASSETS_REMAINING`).
const MIN_ASSETS: i128 = 1_000_000;
const STREAM_SCALE: i128 = 1_000_000_000;

#[contracterror]
#[derive(Copy, Clone, Debug, PartialEq, Eq, PartialOrd, Ord)]
#[repr(u32)]
pub enum UnderwritingError {
    InvalidParams = 1,
    InvalidAmount = 2,
    MarketRestricted = 3,
    InsufficientShares = 4,
    NoRequest = 5,
    CoolingDown = 6,
    WindowClosed = 7,
    CapitalLocked = 8,
    ProtectedVaultAlreadySet = 9,
    ProtectedVaultNotSet = 10,
    LossesPending = 11,
}

#[contracttype]
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Params {
    pub cooldown: u64,
    pub window: u64,
}

#[contracttype]
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Config {
    pub admin: Address,
    pub asset: Address,
    pub market: Address,
    pub params: Params,
}

#[contracttype]
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Vault {
    /// Assets that back cover: deposits plus released premium minus losses paid. Never read from balances.
    pub total_assets: i128,
    pub total_shares: i128,
    /// Premium still being released, and the release rate in assets per second times `STREAM_SCALE`.
    pub unreleased: i128,
    pub stream_rate: i128,
    pub stream_carry: i128,
    pub last_accrual: u64,
}

#[contracttype]
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Request {
    pub shares: i128,
    pub unlocks_at: u64,
    pub expires_at: u64,
}

#[contracttype]
enum Key {
    Config,
    Vault,
    Protected,
    Shares(Address),
    Request(Address),
    StreamEnd(u32),
}

#[contract]
pub struct UnderwritingVault;

#[contractimpl]
impl UnderwritingVault {
    pub fn __constructor(e: Env, admin: Address, asset: Address, market: Address, params: Params) {
        if params.cooldown == 0 || params.window == 0 {
            panic_with_error!(&e, UnderwritingError::InvalidParams);
        }
        e.storage().instance().set(
            &Key::Config,
            &Config {
                admin,
                asset,
                market,
                params,
            },
        );
        e.storage().instance().set(
            &Key::Vault,
            &Vault {
                total_assets: 0,
                total_shares: 0,
                unreleased: 0,
                stream_rate: 0,
                stream_carry: 0,
                last_accrual: e.ledger().timestamp(),
            },
        );
    }

    /// Links the protected vault once. Admin only, so the link cannot be front-run at deployment.
    pub fn set_protected_vault(e: Env, protected: Address) {
        let config = config(&e);
        config.admin.require_auth();
        if e.storage().instance().has(&Key::Protected) {
            panic_with_error!(&e, UnderwritingError::ProtectedVaultAlreadySet);
        }
        e.storage().instance().set(&Key::Protected, &protected);
    }

    pub fn deposit(e: Env, from: Address, amount: i128) -> i128 {
        from.require_auth();
        if amount <= 0 {
            panic_with_error!(&e, UnderwritingError::InvalidAmount);
        }
        let config = config(&e);
        settled(&e, &config);
        let mut vault = accrued(&e);
        let shares = mul_div_floor(
            &e,
            amount,
            add(&e, vault.total_shares, VIRTUAL_SHARES),
            add(&e, vault.total_assets, VIRTUAL_ASSETS),
        );
        if shares <= 0 {
            panic_with_error!(&e, UnderwritingError::InvalidAmount);
        }
        token::Client::new(&e, &config.asset).transfer(
            &from,
            &e.current_contract_address(),
            &amount,
        );
        vault.total_assets = add(&e, vault.total_assets, amount);
        vault.total_shares = add(&e, vault.total_shares, shares);
        save(&e, &vault);
        set_shares(&e, &from, add(&e, shares_of(&e, &from), shares));
        e.events().publish(
            (symbol_short!("uvault"), symbol_short!("deposit"), from),
            (amount, shares),
        );
        shares
    }

    /// Starts the cooldown. Requested shares stay fully exposed to losses until they are withdrawn.
    pub fn request_withdraw(e: Env, owner: Address, shares: i128) -> Request {
        owner.require_auth();
        let config = config(&e);
        ready(&e, &config);
        if shares <= 0 || shares > shares_of(&e, &owner) {
            panic_with_error!(&e, UnderwritingError::InsufficientShares);
        }
        let now = e.ledger().timestamp();
        let request = Request {
            shares,
            unlocks_at: now + config.params.cooldown,
            expires_at: now + config.params.cooldown + config.params.window,
        };
        let key = Key::Request(owner.clone());
        e.storage().persistent().set(&key, &request);
        e.storage()
            .persistent()
            .extend_ttl(&key, TTL_THRESHOLD, TTL_EXTEND_TO);
        e.events().publish(
            (symbol_short!("uvault"), symbol_short!("request"), owner),
            request.clone(),
        );
        request
    }

    pub fn cancel_request(e: Env, owner: Address) {
        owner.require_auth();
        e.storage().persistent().remove(&Key::Request(owner));
    }

    pub fn withdraw(e: Env, owner: Address) -> i128 {
        owner.require_auth();
        let config = config(&e);
        ready(&e, &config);
        let key = Key::Request(owner.clone());
        let request: Request = e
            .storage()
            .persistent()
            .get(&key)
            .unwrap_or_else(|| panic_with_error!(&e, UnderwritingError::NoRequest));
        let now = e.ledger().timestamp();
        if now < request.unlocks_at {
            panic_with_error!(&e, UnderwritingError::CoolingDown);
        }
        if now >= request.expires_at {
            panic_with_error!(&e, UnderwritingError::WindowClosed);
        }
        let held = shares_of(&e, &owner);
        if request.shares > held {
            panic_with_error!(&e, UnderwritingError::InsufficientShares);
        }
        let mut vault = accrued(&e);
        let assets = mul_div_floor(
            &e,
            request.shares,
            add(&e, vault.total_assets, VIRTUAL_ASSETS),
            add(&e, vault.total_shares, VIRTUAL_SHARES),
        );
        let remaining = sub(&e, vault.total_assets, assets);
        let required = ProtectedClient::new(&e, &protected(&e)).required_capital();
        if remaining < required || remaining < MIN_ASSETS && vault.total_shares > request.shares {
            panic_with_error!(&e, UnderwritingError::CapitalLocked);
        }
        vault.total_assets = remaining;
        vault.total_shares = sub(&e, vault.total_shares, request.shares);
        save(&e, &vault);
        set_shares(&e, &owner, sub(&e, held, request.shares));
        e.storage().persistent().remove(&key);
        token::Client::new(&e, &config.asset).transfer(
            &e.current_contract_address(),
            &owner,
            &assets,
        );
        e.events().publish(
            (symbol_short!("uvault"), symbol_short!("withdraw"), owner),
            (assets, request.shares),
        );
        assets
    }

    /// Called by the protected vault after it has sent `amount` of premium here; released linearly
    /// until `release_until` so a deposit just before a purchase cannot capture it.
    pub fn add_premium(e: Env, amount: i128, release_until: u64) {
        protected(&e).require_auth();
        if amount <= 0 {
            return;
        }
        let mut vault = accrued(&e);
        let now = e.ledger().timestamp();
        if release_until <= now {
            vault.total_assets = add(&e, vault.total_assets, amount);
        } else {
            let duration = (release_until - now) as i128;
            let rate = mul_div_floor(&e, amount, STREAM_SCALE, duration);
            let streamed = mul_div_floor(&e, rate, duration, STREAM_SCALE);
            vault.total_assets = add(&e, vault.total_assets, sub(&e, amount, streamed));
            vault.unreleased = add(&e, vault.unreleased, streamed);
            vault.stream_rate = add(&e, vault.stream_rate, rate);
            let key = Key::StreamEnd(epoch_of(release_until - 1));
            let ending: i128 = e.storage().persistent().get(&key).unwrap_or(0);
            e.storage().persistent().set(&key, &add(&e, ending, rate));
            e.storage()
                .persistent()
                .extend_ttl(&key, TTL_THRESHOLD, TTL_EXTEND_TO);
        }
        save(&e, &vault);
        e.events().publish(
            (symbol_short!("uvault"), symbol_short!("premium")),
            (amount, release_until),
        );
    }

    /// Pays a loss to the protected vault in tokens, capped so `MIN_ASSETS` always remains.
    pub fn pay_loss(e: Env, amount: i128) -> i128 {
        let protected = protected(&e);
        protected.require_auth();
        if amount <= 0 {
            return 0;
        }
        let config = config(&e);
        let mut vault = accrued(&e);
        let available = sub(&e, vault.total_assets, MIN_ASSETS).max(0);
        let paid = amount.min(available);
        if paid > 0 {
            vault.total_assets = sub(&e, vault.total_assets, paid);
            save(&e, &vault);
            token::Client::new(&e, &config.asset).transfer(
                &e.current_contract_address(),
                &protected,
                &paid,
            );
        }
        e.events().publish(
            (symbol_short!("uvault"), symbol_short!("loss")),
            (amount, paid),
        );
        paid
    }

    pub fn total_assets(e: Env) -> i128 {
        projected(&e).total_assets
    }

    pub fn vault(e: Env) -> Vault {
        projected(&e)
    }

    pub fn shares(e: Env, owner: Address) -> i128 {
        shares_of(&e, &owner)
    }

    pub fn assets_of(e: Env, owner: Address) -> i128 {
        let vault = projected(&e);
        mul_div_floor(
            &e,
            shares_of(&e, &owner),
            add(&e, vault.total_assets, VIRTUAL_ASSETS),
            add(&e, vault.total_shares, VIRTUAL_SHARES),
        )
    }

    pub fn request(e: Env, owner: Address) -> Option<Request> {
        e.storage().persistent().get(&Key::Request(owner))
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
        .unwrap_or_else(|| panic_with_error!(e, UnderwritingError::InvalidParams))
}

fn protected(e: &Env) -> Address {
    e.storage()
        .instance()
        .get(&Key::Protected)
        .unwrap_or_else(|| panic_with_error!(e, UnderwritingError::ProtectedVaultNotSet))
}

/// Pokes the market and refuses while a recorded loss is not yet paid, so nobody enters or leaves
/// around a loss that has happened.
fn settled(e: &Env, config: &Config) -> MarketClient<'static> {
    let market = MarketClient::new(e, &config.market);
    let count = market.poke();
    if ProtectedClient::new(e, &protected(e)).events_processed() < count {
        panic_with_error!(e, UnderwritingError::LossesPending);
    }
    market
}

/// As `settled`, and also refuses while any warning signal is on, so capital cannot leave ahead of a loss.
fn ready(e: &Env, config: &Config) {
    if settled(e, config).is_restricted() {
        panic_with_error!(e, UnderwritingError::MarketRestricted);
    }
}

fn load(e: &Env) -> Vault {
    e.storage()
        .instance()
        .get(&Key::Vault)
        .unwrap_or_else(|| panic_with_error!(e, UnderwritingError::InvalidParams))
}

fn save(e: &Env, vault: &Vault) {
    e.storage().instance().set(&Key::Vault, vault);
}

fn accrued(e: &Env) -> Vault {
    let vault = release(e, load(e), true);
    save(e, &vault);
    vault
}

fn projected(e: &Env) -> Vault {
    release(e, load(e), false)
}

/// Releases streamed premium up to now, stopping each stream at the end of the epoch it covers.
fn release(e: &Env, mut vault: Vault, write: bool) -> Vault {
    let now = e.ledger().timestamp();
    while vault.last_accrual < now && vault.stream_rate > 0 {
        let epoch = epoch_of(vault.last_accrual);
        let boundary = covra_common::epoch_end(epoch);
        let until = boundary.min(now);
        let elapsed = (until - vault.last_accrual) as i128;
        let numerator = add(e, mul_or(e, vault.stream_rate, elapsed), vault.stream_carry);
        let released = numerator / STREAM_SCALE;
        vault.stream_carry = numerator % STREAM_SCALE;
        let released = released.min(vault.unreleased);
        vault.unreleased = sub(e, vault.unreleased, released);
        vault.total_assets = add(e, vault.total_assets, released);
        vault.last_accrual = until;
        if until == boundary {
            let key = Key::StreamEnd(epoch);
            let ending: i128 = e.storage().persistent().get(&key).unwrap_or(0);
            vault.stream_rate = sub(e, vault.stream_rate, ending).max(0);
            if vault.stream_rate == 0 {
                vault.total_assets = add(e, vault.total_assets, vault.unreleased);
                vault.unreleased = 0;
                vault.stream_carry = 0;
            }
            if write && ending != 0 {
                e.storage().persistent().remove(&key);
            }
        }
    }
    vault.last_accrual = now;
    vault
}

fn mul_or(e: &Env, a: i128, b: i128) -> i128 {
    a.checked_mul(b)
        .unwrap_or_else(|| panic_with_error!(e, covra_common::MathError::Overflow))
}

fn shares_of(e: &Env, owner: &Address) -> i128 {
    let key = Key::Shares(owner.clone());
    let shares: Option<i128> = e.storage().persistent().get(&key);
    if shares.is_some() {
        e.storage()
            .persistent()
            .extend_ttl(&key, TTL_THRESHOLD, TTL_EXTEND_TO);
    }
    shares.unwrap_or(0)
}

fn set_shares(e: &Env, owner: &Address, shares: i128) {
    let key = Key::Shares(owner.clone());
    if shares == 0 {
        e.storage().persistent().remove(&key);
    } else {
        e.storage().persistent().set(&key, &shares);
        e.storage()
            .persistent()
            .extend_ttl(&key, TTL_THRESHOLD, TTL_EXTEND_TO);
    }
}
