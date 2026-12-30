use covra_common::{mul_div_ceil, mul_div_floor, BPS, SCALAR_7, SECONDS_PER_YEAR};
use soroban_sdk::{contracttype, Env};

/// Annual premium rate (basis points) as a kinked function of utilization (7 decimals):
/// `f0` at zero, `fk` at the kink `uk`, `fmax` at full use, linear between.
#[contracttype]
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Curve {
    pub f0: i128,
    pub fk: i128,
    pub fmax: i128,
    pub uk: i128,
}

impl Curve {
    pub fn valid(&self) -> bool {
        self.f0 >= 0
            && self.fk >= self.f0
            && self.fmax >= self.fk
            && self.uk > 0
            && self.uk < SCALAR_7
    }

    pub fn rate(&self, e: &Env, u: i128) -> i128 {
        if u <= self.uk {
            self.f0 + mul_div_floor(e, self.fk - self.f0, u, self.uk)
        } else {
            self.fk + mul_div_floor(e, self.fmax - self.fk, u - self.uk, SCALAR_7 - self.uk)
        }
    }

    /// Area under the curve from 0 to `u`, in basis points times utilization units (7 decimals).
    pub fn area(&self, e: &Env, u: i128) -> i128 {
        let first = u.min(self.uk);
        let mut area =
            self.f0 * first + mul_div_floor(e, (self.fk - self.f0) * first, first, 2 * self.uk);
        if u > self.uk {
            let over = u - self.uk;
            area += self.fk * over
                + mul_div_floor(
                    e,
                    (self.fmax - self.fk) * over,
                    over,
                    2 * (SCALAR_7 - self.uk),
                );
        }
        area
    }
}

/// Premium for covering `amount` from `start` to `end` while utilization moves from `u0` to `u1`.
/// Uses the exact average rate over that interval so splitting an order never lowers its price.
/// Rounded up, in the protocol's favour.
pub fn price(
    e: &Env,
    curve: &Curve,
    amount: i128,
    u0: i128,
    u1: i128,
    start: u64,
    end: u64,
) -> i128 {
    if end <= start || amount <= 0 {
        return 0;
    }
    let duration = (end - start) as i128;
    let rate_times_span = if u1 > u0 {
        (curve.area(e, u1) - curve.area(e, u0), u1 - u0)
    } else {
        (curve.rate(e, u0), 1)
    };
    let yearly = mul_div_ceil(e, amount, rate_times_span.0, rate_times_span.1 * BPS);
    mul_div_ceil(e, yearly, duration, SECONDS_PER_YEAR)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn curve() -> Curve {
        Curve {
            f0: 100,
            fk: 300,
            fmax: 2_000,
            uk: 8_000_000,
        }
    }

    #[test]
    fn rate_follows_both_segments() {
        let e = Env::default();
        let c = curve();
        assert_eq!(c.rate(&e, 0), 100);
        assert_eq!(c.rate(&e, 4_000_000), 200);
        assert_eq!(c.rate(&e, 8_000_000), 300);
        assert_eq!(c.rate(&e, SCALAR_7), 2_000);
    }

    #[test]
    fn one_year_at_flat_utilization_costs_the_rate() {
        let e = Env::default();
        let c = curve();
        let premium = price(
            &e,
            &c,
            1_000 * SCALAR_7,
            4_000_000,
            4_000_000,
            0,
            SECONDS_PER_YEAR as u64,
        );
        assert_eq!(premium, 200_000_000);
    }

    #[test]
    fn splitting_an_order_never_costs_less() {
        let e = Env::default();
        let c = curve();
        let year = SECONDS_PER_YEAR as u64;
        let whole = price(&e, &c, 1_000 * SCALAR_7, 7_000_000, 9_000_000, 0, year);
        let half = price(&e, &c, 5_000_000_000, 7_000_000, 8_000_000, 0, year)
            + price(&e, &c, 5_000_000_000, 8_000_000, 9_000_000, 0, year);
        assert!(half >= whole);
        assert!(half - whole <= 2);
    }

    #[test]
    fn average_over_the_kink_uses_both_segments() {
        let e = Env::default();
        let c = curve();
        let year = SECONDS_PER_YEAR as u64;
        let premium = price(&e, &c, 1_000 * SCALAR_7, 6_000_000, SCALAR_7, 0, year);
        let expected_bps_x = (c.area(&e, SCALAR_7) - c.area(&e, 6_000_000)) * 1_000 * SCALAR_7
            / (4_000_000 * 10_000);
        assert_eq!(premium, expected_bps_x);
    }
}
