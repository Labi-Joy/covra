use integration_tests::{World, DAY, UNIT};

#[test]
fn a_real_blend_pool_is_active_and_covra_reads_it() {
    let w = World::new();
    assert_eq!(w.pool.get_config().status, 1);
    assert!(!w.market.is_restricted());
    assert!(!w.market.trigger());
    assert_eq!(w.market.loss_count(), 0);
}

#[test]
fn deposit_supplies_to_blend_and_credits_the_exact_b_tokens() {
    let w = World::new();
    let underwriter = w.user(10_000 * UNIT);
    w.underwriting.deposit(&underwriter, &(10_000 * UNIT));
    let lender = w.user(2_000 * UNIT);
    let through = w.epoch() + 4;
    let quote = w.protected.quote(&(1_000 * UNIT), &through);
    let minted = w.protected.deposit(&lender, &(1_000 * UNIT), &through);

    let blend_b = w
        .pool
        .get_positions(&w.protected.address)
        .collateral
        .get(0)
        .unwrap();
    assert_eq!(minted, blend_b);
    assert_eq!(
        w.usdc_balance(&lender),
        2_000 * UNIT - 1_000 * UNIT - quote.premium
    );
    let position = w.protected.position(&lender);
    assert_eq!(position.pending_b, minted);
    assert_eq!(position.expiry, through);
    assert!(quote.premium > 0);
}

#[test]
fn a_real_blend_default_pays_covered_lenders_through_trigger() {
    let w = World::new();
    let underwriter = w.user(10_000 * UNIT);
    w.underwriting.deposit(&underwriter, &(10_000 * UNIT));
    let lender = w.user(7_000 * UNIT);
    let through = w.epoch() + 6;
    let minted = w.protected.deposit(&lender, &(6_000 * UNIT), &through);
    w.direct_supply(4_000 * UNIT);
    w.jump(DAY);

    w.drain_backstop();
    assert!(
        w.market.warning_signals().backstop_thin,
        "a backstop under the set threshold restricts cover"
    );
    w.create_bad_debt(5_000 * UNIT);
    let signals = w.market.warning_signals();
    assert!(
        signals.backstop_has_liabilities,
        "the borrower's debt moved to the backstop"
    );

    let late = w.user(2_000 * UNIT);
    assert!(w
        .protected
        .try_deposit(&late, &(1_000 * UNIT), &through)
        .is_err());

    let before = w.b_rate();
    assert!(
        w.market.trigger(),
        "trigger defaults the backstop's bad debt inside Blend"
    );
    let after = w.b_rate();
    assert!(after < before);
    let event = w.market.loss_event(&0);
    assert_eq!(event.rate_after, after);
    assert!(event.rate_before >= before - 1 && event.rate_before <= before);

    w.protected.process_losses();
    let payout = w.protected.payout(&0).unwrap();
    assert_eq!(payout.covered_b, minted);
    let expected_gross =
        minted * (event.rate_before - event.rate_after) / 1_000_000_000_000 * 9_000 / 10_000;
    assert!((payout.gross - expected_gross).abs() <= 1);
    assert_eq!(payout.paid, payout.gross);
    assert_eq!(w.usdc_balance(&w.protected.address), payout.paid);

    let claimed = w.protected.claim(&lender);
    assert!(
        payout.paid - claimed <= 1,
        "the only lender gets the whole payout, less rounding dust"
    );
    assert!(w.protected.try_claim(&lender).is_err());

    let underwriter_value = w.underwriting.assets_of(&underwriter);
    assert!(
        underwriter_value < 10_000 * UNIT,
        "underwriters bear the loss"
    );
}

#[test]
fn the_vault_authorizes_blends_token_pull_itself_with_only_the_lenders_signature() {
    use soroban_sdk::{
        testutils::{MockAuth, MockAuthInvoke},
        IntoVal,
    };
    let w = World::new();
    let underwriter = w.user(10_000 * UNIT);
    w.underwriting.deposit(&underwriter, &(10_000 * UNIT));
    let lender = w.user(2_000 * UNIT);
    let through = w.epoch() + 3;
    let amount = 500 * UNIT;
    let quote = w.protected.quote(&amount, &through);
    let total = amount + quote.premium;
    w.env.mock_auths(&[MockAuth {
        address: &lender,
        invoke: &MockAuthInvoke {
            contract: &w.protected.address,
            fn_name: "deposit",
            args: (lender.clone(), amount, through).into_val(&w.env),
            sub_invokes: &[MockAuthInvoke {
                contract: &w.usdc,
                fn_name: "transfer",
                args: (lender.clone(), w.protected.address.clone(), total).into_val(&w.env),
                sub_invokes: &[],
            }],
        },
    }]);
    let minted = w.protected.deposit(&lender, &amount, &through);
    assert!(minted > 0);
    assert_eq!(w.usdc_balance(&lender), 2_000 * UNIT - total);
}
