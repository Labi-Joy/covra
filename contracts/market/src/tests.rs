use soroban_sdk::{
    testutils::{Address as _, Ledger as _},
    Address, Env, Map, Vec,
};

use crate::{
    MarketContract, MarketContractClient,
    PoolConfig, Positions, PoolBackstopData, Reserve, ReserveConfig, ReserveData,
};

// ---------- mock contracts ----------

// Mock Blend pool: returns whatever b_rate we set, records bad_debt calls.
mod mock_pool {
    use soroban_sdk::{
        contract, contractimpl, contracttype, symbol_short, Address, Env, Map, Vec,
        testutils::Address as _,
    };

    use crate::{PoolConfig, Positions, Reserve, ReserveConfig, ReserveData};

    #[contracttype]
    pub enum PoolKey {
        BRate,
        BadDebtCalled,
        Status,
        // Rate to switch to when bad_debt fires (simulates default_liabilities).
        TriggerRate,
    }

    #[contract]
    pub struct MockPool;

    #[contractimpl]
    impl MockPool {
        pub fn set_b_rate(e: Env, rate: i128) {
            e.storage().instance().set(&PoolKey::BRate, &rate);
        }

        pub fn set_status(e: Env, status: u32) {
            e.storage().instance().set(&PoolKey::Status, &status);
        }

        // Set a rate that bad_debt will switch to, simulating default_liabilities.
        pub fn set_trigger_rate(e: Env, rate: i128) {
            e.storage().instance().set(&PoolKey::TriggerRate, &rate);
        }

        pub fn bad_debt_called(e: Env) -> bool {
            e.storage()
                .instance()
                .get(&PoolKey::BadDebtCalled)
                .unwrap_or(false)
        }

        pub fn get_reserve(e: Env, asset: Address) -> Reserve {
            let b_rate: i128 = e
                .storage()
                .instance()
                .get(&PoolKey::BRate)
                .unwrap_or(1_000_000_000_000i128);
            Reserve {
                asset,
                config: ReserveConfig {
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
                    supply_cap: 0,
                    enabled: true,
                },
                data: ReserveData {
                    d_rate: 1_000_000_000_000i128,
                    b_rate,
                    ir_mod: 0,
                    b_supply: 1_000_000_0000000i128,
                    d_supply: 0,
                    backstop_credit: 0,
                    last_time: e.ledger().timestamp(),
                },
                scalar: 1_0000000i128,
            }
        }

        pub fn get_config(e: Env) -> PoolConfig {
            let status: u32 = e
                .storage()
                .instance()
                .get(&PoolKey::Status)
                .unwrap_or(0);
            PoolConfig {
                oracle: e.current_contract_address(),
                min_collateral: 0,
                bstop_rate: 0,
                status,
                max_positions: 10,
            }
        }

        pub fn get_positions(e: Env, _address: Address) -> Positions {
            Positions {
                liabilities: Map::new(&e),
                collateral: Map::new(&e),
                supply: Map::new(&e),
            }
        }

        pub fn bad_debt(e: Env, _user: Address) {
            e.storage().instance().set(&PoolKey::BadDebtCalled, &true);
            // If a trigger rate was set, switch b_rate to simulate default_liabilities.
            if let Some(trigger_rate) = e.storage().instance().get::<PoolKey, i128>(&PoolKey::TriggerRate) {
                e.storage().instance().set(&PoolKey::BRate, &trigger_rate);
            }
        }
    }
}

mod mock_backstop {
    use soroban_sdk::{contract, contractimpl, contracttype, Address, Env};

    use crate::PoolBackstopData;

    #[contracttype]
    pub enum BackstopKey {
        Q4wPct,
    }

    #[contract]
    pub struct MockBackstop;

    #[contractimpl]
    impl MockBackstop {
        pub fn set_q4w_pct(e: Env, pct: i128) {
            e.storage().instance().set(&BackstopKey::Q4wPct, &pct);
        }

        pub fn pool_data(e: Env, _pool: Address) -> PoolBackstopData {
            let q4w_pct: i128 = e
                .storage()
                .instance()
                .get(&BackstopKey::Q4wPct)
                .unwrap_or(0);
            PoolBackstopData {
                tokens: 1_000_000_0000000i128,
                shares: 1_000_000_0000000i128,
                q4w_pct,
                blnd: 500_000_0000000i128,
                usdc: 500_000_0000000i128,
                token_spot_price: 1_0000000i128,
            }
        }
    }
}

// ---------- helpers ----------

struct TestEnv {
    env: Env,
    market: MarketContractClient<'static>,
    pool: Address,
    backstop: Address,
    asset: Address,
}

fn setup() -> TestEnv {
    let env = Env::default();
    env.mock_all_auths();

    let pool = env.register(mock_pool::MockPool, ());
    let backstop = env.register(mock_backstop::MockBackstop, ());
    let asset = Address::generate(&env);

    // Set initial b_rate = 1.0 (1e12).
    mock_pool::MockPoolClient::new(&env, &pool).set_b_rate(&1_000_000_000_000i128);

    let market = MarketContractClient::new(&env, &env.register(MarketContract, ()));
    market.initialize(&pool, &asset, &backstop, &10i128); // 10 bps min loss

    TestEnv {
        env,
        market,
        pool,
        backstop,
        asset,
    }
}

fn set_b_rate(t: &TestEnv, rate: i128) {
    mock_pool::MockPoolClient::new(&t.env, &t.pool).set_b_rate(&rate);
}

fn advance_time(t: &TestEnv, secs: u64) {
    t.env.ledger().with_mut(|l| {
        l.timestamp += secs;
    });
}

// ---------- market tests ----------

#[test]
fn test_initialize() {
    let t = setup();
    let state = t.market.get_state();
    // Initial checkpoint = 1e12 (Blend's starting b_rate).
    assert_eq!(state.checkpoint_rate, 1_000_000_000_000i128);
    assert_eq!(state.loss_count, 0);
}

#[test]
fn test_poke_advances_checkpoint_on_rate_increase() {
    let t = setup();
    // Rate rises: checkpoint should follow.
    set_b_rate(&t, 1_001_000_000_000i128);
    t.market.poke();
    let state = t.market.get_state();
    assert_eq!(state.checkpoint_rate, 1_001_000_000_000i128);
    assert_eq!(state.loss_count, 0);
}

#[test]
fn test_poke_ignores_rounding_noise() {
    let t = setup();
    // Drop of 5 bps = 5 * 1e8 = 500_000_000 units at 12 decimals.
    // min_loss_bps=10, so 10 bps = 1_000_000_000 is the threshold.
    // A drop of 5 bps is below threshold and must not record a loss.
    let noise_drop = 5 * 100_000_000i128; // 5 bps
    set_b_rate(&t, 1_000_000_000_000i128 - noise_drop);
    t.market.poke();
    let state = t.market.get_state();
    assert_eq!(state.loss_count, 0);
    // Checkpoint should NOT advance on a sub-threshold drop.
    assert_eq!(state.checkpoint_rate, 1_000_000_000_000i128);
}

#[test]
fn test_poke_records_loss_above_threshold() {
    let t = setup();
    // Drop of 50 bps = 50 * 1e8 = 5_000_000_000 units. Well above 10 bps threshold.
    let drop = 50 * 100_000_000i128;
    let new_rate = 1_000_000_000_000i128 - drop;
    set_b_rate(&t, new_rate);
    t.market.poke();

    let state = t.market.get_state();
    assert_eq!(state.loss_count, 1);
    assert_eq!(state.checkpoint_rate, new_rate);

    let evt = t.market.get_loss_event(&0u32);
    assert_eq!(evt.rate_before, 1_000_000_000_000i128);
    assert_eq!(evt.rate_after, new_rate);
}

#[test]
fn test_consume_once_same_drop_not_counted_twice() {
    let t = setup();
    let drop = 50 * 100_000_000i128;
    let new_rate = 1_000_000_000_000i128 - drop;
    set_b_rate(&t, new_rate);

    t.market.poke();
    assert_eq!(t.market.get_state().loss_count, 1);

    // Poke again at the same rate - checkpoint is now at new_rate so no further drop.
    t.market.poke();
    assert_eq!(t.market.get_state().loss_count, 1);
}

#[test]
fn test_two_sequential_drops_recorded_separately() {
    let t = setup();
    let drop = 50 * 100_000_000i128;

    let rate1 = 1_000_000_000_000i128 - drop;
    set_b_rate(&t, rate1);
    t.market.poke();
    assert_eq!(t.market.get_state().loss_count, 1);

    let rate2 = rate1 - drop;
    set_b_rate(&t, rate2);
    t.market.poke();
    assert_eq!(t.market.get_state().loss_count, 2);

    let evt0 = t.market.get_loss_event(&0u32);
    let evt1 = t.market.get_loss_event(&1u32);
    assert_eq!(evt0.rate_before, 1_000_000_000_000i128);
    assert_eq!(evt0.rate_after, rate1);
    assert_eq!(evt1.rate_before, rate1);
    assert_eq!(evt1.rate_after, rate2);
}

#[test]
fn test_trigger_calls_bad_debt_and_records_drop() {
    let t = setup();
    let pool_client = mock_pool::MockPoolClient::new(&t.env, &t.pool);

    // Simulate: bad_debt fires default_liabilities which drops b_rate.
    // Initial b_rate = 1e12. Set trigger_rate so bad_debt switches to it mid-call.
    let drop = 100 * 100_000_000i128;
    let post_default_rate = 1_000_000_000_000i128 - drop;
    pool_client.set_trigger_rate(&post_default_rate);

    let triggered = t.market.trigger();
    assert!(triggered);
    assert!(pool_client.bad_debt_called());
    assert_eq!(t.market.get_state().loss_count, 1);

    let evt = t.market.get_loss_event(&0u32);
    assert_eq!(evt.rate_before, 1_000_000_000_000i128);
    assert_eq!(evt.rate_after, post_default_rate);
}

#[test]
fn test_trigger_no_drop_returns_false() {
    let t = setup();
    // Rate stays at 1e12, bad_debt is a no-op.
    let triggered = t.market.trigger();
    assert!(!triggered);
    assert_eq!(t.market.get_state().loss_count, 0);
}

#[test]
fn test_warning_signal_pool_status_above_one() {
    let t = setup();
    mock_pool::MockPoolClient::new(&t.env, &t.pool).set_status(&3u32);
    let signals = t.market.warning_signals();
    assert!(signals.pool_status_above_one);
    assert!(t.market.is_restricted());
}

#[test]
fn test_warning_signal_q4w_high() {
    let t = setup();
    // 35% queued = 3_500_000 in 7-decimal representation.
    mock_backstop::MockBackstopClient::new(&t.env, &t.backstop).set_q4w_pct(&3_500_000i128);
    let signals = t.market.warning_signals();
    assert!(signals.backstop_q4w_high);
    assert!(t.market.is_restricted());
}

#[test]
fn test_warning_signal_rate_below_checkpoint() {
    let t = setup();
    let drop = 50 * 100_000_000i128;
    // Set rate below checkpoint but don't poke (so checkpoint hasn't moved).
    set_b_rate(&t, 1_000_000_000_000i128 - drop);
    let signals = t.market.warning_signals();
    assert!(signals.rate_below_checkpoint);
    assert!(t.market.is_restricted());
}

#[test]
fn test_no_warnings_on_healthy_pool() {
    let t = setup();
    let signals = t.market.warning_signals();
    assert!(!signals.pool_status_above_one);
    assert!(!signals.backstop_q4w_high);
    assert!(!signals.backstop_has_liabilities);
    assert!(!signals.rate_below_checkpoint);
    assert!(!t.market.is_restricted());
}

// O-2: Rounding noise threshold.
// At 10 bps min_loss_bps, drops up to 9 bps are silently ignored.
// A drop of exactly 10 bps triggers a loss event.
#[test]
fn test_minimum_loss_threshold_boundary() {
    let t = setup();

    // 9 bps drop: ignored.
    set_b_rate(&t, 1_000_000_000_000i128 - 9 * 100_000_000i128);
    t.market.poke();
    assert_eq!(t.market.get_state().loss_count, 0);

    // Reset to 1e12.
    set_b_rate(&t, 1_000_000_000_000i128);
    t.market.poke();

    // Exactly 10 bps drop: recorded.
    set_b_rate(&t, 1_000_000_000_000i128 - 10 * 100_000_000i128);
    t.market.poke();
    assert_eq!(t.market.get_state().loss_count, 1);
}

#[test]
fn test_checkpoint_advances_after_recovery() {
    let t = setup();
    // Drop below threshold (noise), then rate recovers above old checkpoint.
    set_b_rate(&t, 1_000_000_000_000i128 - 5 * 100_000_000i128);
    t.market.poke();
    assert_eq!(t.market.get_state().loss_count, 0);

    // Rate recovers to above original checkpoint.
    set_b_rate(&t, 1_002_000_000_000i128);
    t.market.poke();
    assert_eq!(t.market.get_state().checkpoint_rate, 1_002_000_000_000i128);
    assert_eq!(t.market.get_state().loss_count, 0);
}
