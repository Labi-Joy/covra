use drill_pool::{DrillPool, DrillPoolClient};
use integration_tests::{protected_params, DAY, UNIT};
use market::{Market, MarketClient, MarketParams};
use protected_vault::{ProtectedVault, ProtectedVaultClient};
use soroban_sdk::{
    testutils::{Address as _, Ledger},
    token::{StellarAssetClient, TokenClient},
    Address, Env,
};
use underwriting_vault::{Params, UnderwritingVault, UnderwritingVaultClient};

#[test]
fn the_drill_pool_runs_the_same_covra_flow_a_blend_pool_does() {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().with_mut(|l| {
        l.timestamp = 1_767_225_600;
        l.min_persistent_entry_ttl = 3_000_000;
        l.max_entry_ttl = 3_110_400;
    });
    let admin = Address::generate(&env);
    let usdc = env
        .register_stellar_asset_contract_v2(admin.clone())
        .address();
    let mint = |to: &Address, amount: i128| StellarAssetClient::new(&env, &usdc).mint(to, &amount);
    let pool_id = env.register(DrillPool, (admin.clone(), usdc.clone()));
    let pool = DrillPoolClient::new(&env, &pool_id);
    let market_id = env.register(
        Market,
        (
            pool_id.clone(),
            usdc.clone(),
            pool_id.clone(),
            MarketParams {
                min_loss: 100_000_000,
                min_backstop_threshold: 5_000_000,
                max_backstop_queue: 3_000_000,
            },
        ),
    );
    let uv_id = env.register(
        UnderwritingVault,
        (
            admin.clone(),
            usdc.clone(),
            market_id.clone(),
            Params {
                cooldown: 7 * DAY,
                window: 2 * DAY,
            },
        ),
    );
    let pv_id = env.register(
        ProtectedVault,
        (
            admin.clone(),
            usdc.clone(),
            market_id.clone(),
            pool_id.clone(),
            uv_id.clone(),
            protected_params(),
        ),
    );
    let market = MarketClient::new(&env, &market_id);
    let uv = UnderwritingVaultClient::new(&env, &uv_id);
    let pv = ProtectedVaultClient::new(&env, &pv_id);
    uv.set_protected_vault(&pv_id);

    let underwriter = Address::generate(&env);
    mint(&underwriter, 10_000 * UNIT);
    uv.deposit(&underwriter, &(10_000 * UNIT));
    let lender = Address::generate(&env);
    mint(&lender, 2_000 * UNIT);
    let epoch = covra_common::epoch_of(env.ledger().timestamp());
    let premium = pv.quote(&(1_000 * UNIT), &(epoch + 2)).premium;
    let minted = pv.deposit(&lender, &(1_000 * UNIT), &(epoch + 2));
    env.ledger().with_mut(|l| l.timestamp += DAY);

    assert!(!market.trigger(), "nothing to write off");
    pool.drill_bad_debt(&(500 * UNIT));
    assert!(market.is_restricted(), "the backstop holds bad debt");
    assert!(market.trigger());
    pv.process_losses();
    let paid = pv.payout(&0).unwrap().paid;
    assert_eq!(
        paid,
        minted * (1_000_000_000_000 - pool.state().b_rate) / 1_000_000_000_000 * 9 / 10
    );
    let claimed = pv.claim(&lender);
    assert!(paid - claimed <= 1);
    let back = pv.withdraw(&lender, &minted);
    assert_eq!(back, 500 * UNIT);
    assert_eq!(
        TokenClient::new(&env, &usdc).balance(&lender),
        2_000 * UNIT - 1_000 * UNIT - premium + back + claimed,
        "the lender keeps the unimpaired half plus 90% of the written-off half, less the premium"
    );
    assert_eq!(claimed, 450 * UNIT);
}

#[test]
fn drill_cannot_push_b_rate_below_the_floor() {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().with_mut(|l| {
        l.timestamp = 1_767_225_600;
        l.min_persistent_entry_ttl = 3_000_000;
        l.max_entry_ttl = 3_110_400;
    });
    let admin = Address::generate(&env);
    let usdc = env
        .register_stellar_asset_contract_v2(admin.clone())
        .address();
    let mint = |to: &Address, amount: i128| StellarAssetClient::new(&env, &usdc).mint(to, &amount);
    let pool_id = env.register(DrillPool, (admin.clone(), usdc.clone()));
    let pool = DrillPoolClient::new(&env, &pool_id);
    let market_id = env.register(
        Market,
        (
            pool_id.clone(),
            usdc.clone(),
            pool_id.clone(),
            MarketParams {
                min_loss: 100_000_000,
                min_backstop_threshold: 5_000_000,
                max_backstop_queue: 3_000_000,
            },
        ),
    );
    let uv_id = env.register(
        UnderwritingVault,
        (
            admin.clone(),
            usdc.clone(),
            market_id.clone(),
            Params {
                cooldown: 7 * DAY,
                window: 2 * DAY,
            },
        ),
    );
    let pv_id = env.register(
        ProtectedVault,
        (
            admin.clone(),
            usdc.clone(),
            market_id.clone(),
            pool_id.clone(),
            uv_id.clone(),
            protected_params(),
        ),
    );
    let uv = UnderwritingVaultClient::new(&env, &uv_id);
    let pv = ProtectedVaultClient::new(&env, &pv_id);
    uv.set_protected_vault(&pv_id);

    let underwriter = Address::generate(&env);
    mint(&underwriter, 10_000 * UNIT);
    uv.deposit(&underwriter, &(10_000 * UNIT));
    let lender = Address::generate(&env);
    mint(&lender, 2_000 * UNIT);
    let epoch = covra_common::epoch_of(env.ledger().timestamp());
    pv.deposit(&lender, &(1_000 * UNIT), &(epoch + 2));
    env.ledger().with_mut(|l| l.timestamp += DAY);

    // Drilling the entire 1,000 USDC would have zeroed b_rate on the old contract.
    // The floor must reject it up front.
    assert!(
        pool.try_drill_bad_debt(&(1_000 * UNIT)).is_err(),
        "drill must reject amount that would cross the b_rate floor"
    );

    // A safe drill still works.
    pool.drill_bad_debt(&(500 * UNIT));
    pool.bad_debt(&pool_id);
    assert!(
        pool.state().b_rate >= 1_000_000_000,
        "b_rate must stay above the floor after bad_debt applies"
    );

    // Even after a drill that would push past the floor on the old contract, a fresh depositor
    // can still enter. On the old contract this reverted with Error(Contract, #901).
    env.ledger().with_mut(|l| l.timestamp += DAY);
    let fresh = Address::generate(&env);
    mint(&fresh, 100 * UNIT);
    pv.deposit(&fresh, &(10 * UNIT), &(epoch + 2));
}
