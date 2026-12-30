use integration_tests::{permissive, World, DAY, HOUR, UNIT};

fn underwrite(w: &World, amount: i128) -> soroban_sdk::Address {
    let underwriter = w.user(amount);
    w.underwriting.deposit(&underwriter, &amount);
    underwriter
}

#[test]
fn a_default_inside_someone_elses_call_is_paid_once_a_keeper_saw_cover_begin() {
    let w = World::new();
    underwrite(&w, 10_000 * UNIT);
    let lender = w.user(7_000 * UNIT);
    w.protected
        .deposit(&lender, &(6_000 * UNIT), &(w.epoch() + 6));
    w.jump(13 * HOUR);
    w.market.poke();
    w.direct_supply(4_000 * UNIT);
    w.drain_backstop();
    w.create_bad_debt(5_000 * UNIT);

    w.pool.bad_debt(&w.blend.backstop.address);
    assert_eq!(w.market.loss_count(), 0);
    w.protected.process_losses();
    assert_eq!(w.market.loss_count(), 1);
    let payout = w.protected.payout(&0).unwrap();
    assert!(payout.paid > 0);
    assert!(w.protected.claim(&lender) > 0);
}

#[test]
fn cover_still_in_its_waiting_period_is_not_paid() {
    let w = World::with(permissive());
    underwrite(&w, 20_000 * UNIT);
    let settled = w.user(7_000 * UNIT);
    let through = w.epoch() + 6;
    w.protected.deposit(&settled, &(6_000 * UNIT), &through);
    w.direct_supply(4_000 * UNIT);
    w.drain_backstop();

    let newcomer = w.user(2_000 * UNIT);
    let newcomer_b = w.protected.deposit(&newcomer, &(1_000 * UNIT), &through);
    w.create_bad_debt(5_000 * UNIT);
    assert!(w.market.trigger());
    w.protected.process_losses();

    let payout = w.protected.payout(&0).unwrap();
    let settled_b = w.protected.position(&settled).active_b;
    assert_eq!(
        payout.covered_b, settled_b,
        "only cover past its waiting period counts"
    );
    assert!(w.protected.try_claim(&newcomer).is_err());
    assert!(w.protected.claim(&settled) > 0);
    assert_eq!(
        w.protected.position(&newcomer).active_b + w.protected.position(&newcomer).pending_b,
        newcomer_b
    );
}

#[test]
fn expired_cover_is_not_paid_but_the_lender_can_still_withdraw() {
    let w = World::new();
    underwrite(&w, 10_000 * UNIT);
    let lender = w.user(7_000 * UNIT);
    let minted = w.protected.deposit(&lender, &(6_000 * UNIT), &w.epoch());
    w.direct_supply(4_000 * UNIT);
    w.drain_backstop();
    w.create_bad_debt(5_000 * UNIT);
    assert!(w.market.trigger());
    w.protected.process_losses();
    assert_eq!(w.protected.payout(&0).unwrap().paid, 0);
    assert!(w.protected.try_claim(&lender).is_err());

    assert!(w.market.is_restricted());
    let rate = w.b_rate();
    let before = w.usdc_balance(&lender);
    let amount = w.protected.withdraw(&lender, &(minted / 10));
    assert_eq!(amount, minted / 10 * rate / 1_000_000_000_000);
    assert_eq!(
        w.usdc_balance(&lender) - before,
        amount,
        "exits work while cover is restricted"
    );
}

#[test]
fn covered_lenders_share_a_payout_in_proportion_to_the_cover_they_held() {
    let w = World::new();
    underwrite(&w, 10_000 * UNIT);
    let through = w.epoch() + 6;
    let a = w.user(5_000 * UNIT);
    let b = w.user(5_000 * UNIT);
    let a_b = w.protected.deposit(&a, &(4_000 * UNIT), &through);
    let b_b = w.protected.deposit(&b, &(2_000 * UNIT), &through);
    w.direct_supply(4_000 * UNIT);
    w.drain_backstop();
    w.create_bad_debt(5_000 * UNIT);
    assert!(w.market.trigger());
    w.protected.process_losses();

    let payout = w.protected.payout(&0).unwrap();
    assert_eq!(payout.covered_b, a_b + b_b);
    assert_eq!(
        payout.paid, payout.gross,
        "capital at 80% utilization covers a 90% share of any single loss"
    );
    let got_a = w.protected.claim(&a);
    let got_b = w.protected.claim(&b);
    assert!(got_a + got_b <= payout.paid && payout.paid - (got_a + got_b) <= 2);
    assert!((got_a * b_b - got_b * a_b).abs() <= a_b.max(b_b));
}

#[test]
fn two_defaults_are_two_losses_and_neither_is_paid_twice() {
    let w = World::with(permissive());
    underwrite(&w, 20_000 * UNIT);
    let lender = w.user(9_000 * UNIT);
    w.protected
        .deposit(&lender, &(8_000 * UNIT), &(w.epoch() + 8));
    w.direct_supply(4_000 * UNIT);
    w.drain_backstop();

    w.create_bad_debt(3_000 * UNIT);
    assert!(w.market.trigger());
    assert!(!w.market.trigger(), "the same fall is consumed once");
    w.protected.process_losses();
    let first = w.protected.claim(&lender);

    w.oracle
        .set_price_stable(&soroban_sdk::vec![&w.env, 10_000_000, 1_000_000]);
    w.create_bad_debt(1_000 * UNIT);
    assert!(w.market.trigger());
    w.protected.process_losses();
    assert_eq!(w.market.loss_count(), 2);
    let second = w.protected.claim(&lender);
    assert!(first > 0 && second > 0);
    assert_eq!(w.protected.totals().events_processed, 2);
    assert!(w.protected.try_claim(&lender).is_err());
}

#[test]
fn underwriters_wait_out_the_cooldown_and_cannot_leave_while_cover_needs_their_capital() {
    let w = World::new();
    let underwriter = underwrite(&w, 10_000 * UNIT);
    let shares = w.underwriting.shares(&underwriter);
    let lender = w.user(9_000 * UNIT);
    w.protected
        .deposit(&lender, &(7_000 * UNIT), &(w.epoch() + 8));

    w.underwriting.request_withdraw(&underwriter, &shares);
    assert!(
        w.underwriting.try_withdraw(&underwriter).is_err(),
        "cooldown"
    );
    w.jump(7 * DAY + 60);
    assert!(
        w.underwriting.try_withdraw(&underwriter).is_err(),
        "capital backs live cover"
    );

    w.underwriting
        .request_withdraw(&underwriter, &(shares / 10));
    w.jump(7 * DAY + 60);
    let got = w.underwriting.withdraw(&underwriter);
    assert!(got > 900 * UNIT);
    w.underwriting
        .request_withdraw(&underwriter, &(shares / 10));
    w.jump(10 * DAY);
    assert!(
        w.underwriting.try_withdraw(&underwriter).is_err(),
        "the window closed"
    );
}

#[test]
fn premium_reaches_underwriters_gradually_until_the_cover_ends() {
    let w = World::new();
    underwrite(&w, 10_000 * UNIT);
    let lender = w.user(9_000 * UNIT);
    let through = w.epoch() + 4;
    let quote = w.protected.quote(&(5_000 * UNIT), &through);
    w.protected.deposit(&lender, &(5_000 * UNIT), &through);
    let start = w.underwriting.total_assets();
    assert!(
        start < 10_000 * UNIT + quote.premium,
        "premium is not credited all at once"
    );
    w.jump(2 * 7 * DAY);
    let middle = w.underwriting.total_assets();
    assert!(middle > start);
    w.jump(4 * 7 * DAY);
    assert_eq!(w.underwriting.total_assets(), 10_000 * UNIT + quote.premium);
}

#[test]
fn cover_cannot_exceed_the_capacity_underwriters_provide() {
    let w = World::new();
    underwrite(&w, 1_000 * UNIT);
    let lender = w.user(5_000 * UNIT);
    let result = w
        .protected
        .try_deposit(&lender, &(900 * UNIT), &(w.epoch() + 2));
    assert!(
        result.is_err(),
        "800 is the most 1,000 of capital may back at 80% utilization"
    );
    assert!(w
        .protected
        .try_deposit(&lender, &(700 * UNIT), &(w.epoch() + 2))
        .is_ok());
}

#[test]
fn the_protected_vault_link_is_set_once_and_only_by_the_admin() {
    let w = World::new();
    let attacker = w.user(0);
    assert!(
        w.underwriting.try_set_protected_vault(&attacker).is_err(),
        "already linked"
    );
    w.env.set_auths(&[]);
    assert!(
        w.underwriting.try_set_protected_vault(&attacker).is_err(),
        "no admin signature"
    );
}

#[test]
fn nobody_can_take_a_loss_payment_or_add_premium_except_the_protected_vault() {
    let w = World::new();
    underwrite(&w, 10_000 * UNIT);
    w.env.set_auths(&[]);
    assert!(w.underwriting.try_pay_loss(&(1_000 * UNIT)).is_err());
    assert!(w
        .underwriting
        .try_add_premium(&(1_000 * UNIT), &(w.now() + DAY))
        .is_err());
}

#[test]
fn a_second_deposit_adds_to_the_position_instead_of_replacing_it() {
    let w = World::new();
    underwrite(&w, 10_000 * UNIT);
    let lender = w.user(5_000 * UNIT);
    let through = w.epoch() + 3;
    let first = w.protected.deposit(&lender, &(1_000 * UNIT), &through);
    w.jump(DAY);
    let second = w.protected.deposit(&lender, &(1_000 * UNIT), &through);
    let position = w.protected.position(&lender);
    assert_eq!(position.active_b + position.pending_b, first + second);
    assert!(
        w.protected
            .try_deposit(&lender, &(100 * UNIT), &(through + 1))
            .is_err(),
        "one expiry per position"
    );
}

#[test]
fn live_cover_extends_without_a_gap_and_expired_cover_restarts_its_waiting_period() {
    let w = World::new();
    underwrite(&w, 10_000 * UNIT);
    let lender = w.user(5_000 * UNIT);
    let through = w.epoch() + 1;
    w.protected.deposit(&lender, &(1_000 * UNIT), &through);
    w.jump(DAY);
    let premium = w.protected.extend_cover(&lender, &(through + 2));
    assert!(premium > 0);
    let position = w.protected.position(&lender);
    assert_eq!(position.expiry, through + 2);
    assert!(position.active_b > 0, "extension keeps active cover active");

    w.jump(5 * 7 * 24 * 60 * 60);
    assert!(
        w.protected
            .try_deposit(&lender, &(100 * UNIT), &(w.epoch() + 1))
            .is_err(),
        "renew expired cover first"
    );
    w.protected.extend_cover(&lender, &(w.epoch() + 2));
    let renewed = w.protected.position(&lender);
    assert_eq!(renewed.active_b, 0);
    assert!(renewed.pending_b > 0, "renewed cover waits again");
}

#[test]
fn underwriters_cannot_move_while_a_recorded_loss_is_unpaid() {
    let w = World::with(permissive());
    let underwriter = underwrite(&w, 10_000 * UNIT);
    let lender = w.user(7_000 * UNIT);
    w.protected
        .deposit(&lender, &(6_000 * UNIT), &(w.epoch() + 6));
    w.direct_supply(4_000 * UNIT);
    w.drain_backstop();
    w.create_bad_debt(5_000 * UNIT);
    w.pool.bad_debt(&w.blend.backstop.address);
    let newcomer = w.user(1_000 * UNIT);
    assert!(
        w.underwriting
            .try_deposit(&newcomer, &(1_000 * UNIT))
            .is_err(),
        "a recorded loss must be paid first"
    );
    assert!(w
        .underwriting
        .try_request_withdraw(&underwriter, &1)
        .is_err());
    w.protected.process_losses();
    assert!(w
        .underwriting
        .try_deposit(&newcomer, &(1_000 * UNIT))
        .is_ok());
}
