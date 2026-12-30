use integration_tests::{permissive, World, HOUR, UNIT};

#[test]
fn a_write_off_seen_late_does_not_pay_cover_that_was_still_waiting_when_it_happened() {
    let w = World::with(permissive());
    let underwriter = w.user(10_000 * UNIT);
    w.underwriting.deposit(&underwriter, &(10_000 * UNIT));
    w.direct_supply(4_000 * UNIT);
    w.drain_backstop();

    let lender = w.user(7_000 * UNIT);
    w.protected
        .deposit(&lender, &(6_000 * UNIT), &(w.epoch() + 4));
    let cover_starts = w.protected.position(&lender).pending_from;

    w.create_bad_debt(5_000 * UNIT);
    w.pool.bad_debt(&w.blend.backstop.address);
    let written_off_at = w.now();
    assert!(written_off_at < cover_starts);

    w.jump(13 * HOUR);
    assert!(w.now() > cover_starts);
    w.protected.process_losses();

    assert_eq!(w.market.loss_count(), 1);
    let payout = w.protected.payout(&0).unwrap();
    assert_eq!(payout.covered_b, 0);
    assert_eq!(payout.paid, 0);
    assert!(w.protected.try_claim(&lender).is_err());
    assert!(w.underwriting.total_assets() >= 10_000 * UNIT);
}

#[test]
fn a_write_off_split_into_pieces_under_the_threshold_is_still_recorded_whole() {
    let w = World::with(permissive());
    let underwriter = w.user(10_000 * UNIT);
    w.underwriting.deposit(&underwriter, &(10_000 * UNIT));
    let lender = w.user(7_000 * UNIT);
    w.protected
        .deposit(&lender, &(6_000 * UNIT), &(w.epoch() + 6));
    w.direct_supply(400_000 * UNIT);
    w.drain_backstop();
    w.market.poke();
    let healthy_rate = w.market.checkpoint().rate;

    for _ in 0..2 {
        w.oracle
            .set_price_stable(&soroban_sdk::vec![&w.env, 10_000_000, 1_000_000]);
        w.create_bad_debt(25 * UNIT);
        w.pool.bad_debt(&w.blend.backstop.address);
        let drop = healthy_rate - w.b_rate();
        if drop < permissive().min_loss {
            assert_eq!(w.market.poke(), 0);
            assert_eq!(w.market.checkpoint().rate, healthy_rate);
            assert!(w.market.is_restricted());
        }
    }

    assert_eq!(w.market.poke(), 1);
    let event = w.market.loss_event(&0);
    assert_eq!(event.rate_before, healthy_rate);
    assert_eq!(event.rate_after, w.b_rate());
    w.protected.process_losses();
    let paid = w.protected.payout(&0).unwrap().paid;
    assert!(paid > 0);
    let claimed = w.protected.claim(&lender);
    assert!(claimed <= paid && paid - claimed <= 1);
}
