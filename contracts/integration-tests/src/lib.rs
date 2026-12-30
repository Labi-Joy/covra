use blend_contract_sdk::{
    pool,
    testutils::{default_reserve_config, BlendFixture},
};
use market::{Market, MarketClient, MarketParams};
use protected_vault::{Curve, Params as ProtectedParams, ProtectedVault, ProtectedVaultClient};
use sep_40_oracle::testutils::{Asset, MockPriceOracleClient, MockPriceOracleWASM};
use soroban_sdk::{
    testutils::{Address as _, BytesN as _, Ledger, LedgerInfo},
    token::{StellarAssetClient, TokenClient},
    vec, Address, BytesN, Env, String, Symbol,
};
use underwriting_vault::{
    Params as UnderwritingParams, UnderwritingVault, UnderwritingVaultClient,
};

pub const UNIT: i128 = 10_000_000;
pub const HOUR: u64 = 60 * 60;
pub const DAY: u64 = 24 * HOUR;
pub const SUPPLY_COLLATERAL: u32 = 2;
pub const BORROW: u32 = 4;
pub const FILL_USER_LIQUIDATION: u32 = 6;

pub struct World<'a> {
    pub env: Env,
    pub admin: Address,
    pub usdc: Address,
    pub xlm: Address,
    pub blend: BlendFixture<'a>,
    pub oracle: MockPriceOracleClient<'a>,
    pub pool: pool::Client<'a>,
    pub market: MarketClient<'a>,
    pub underwriting: UnderwritingVaultClient<'a>,
    pub protected: ProtectedVaultClient<'a>,
}

pub fn protected_params() -> ProtectedParams {
    ProtectedParams {
        coverage_bps: 9_000,
        waiting: 12 * 60 * 60,
        max_epochs_ahead: 8,
        max_util: 8_000_000,
        curve: Curve {
            f0: 100,
            fk: 300,
            fmax: 2_000,
            uk: 8_000_000,
        },
    }
}

impl Default for World<'_> {
    fn default() -> Self {
        Self::new()
    }
}

impl<'a> World<'a> {
    /// A real Blend v2 deployment (pool, backstop, emitter, comet, factory from Blend's published
    /// testnet builds), a pool with USDC and XLM reserves priced by a SEP-40 oracle, and Covra on top.
    pub fn new() -> World<'a> {
        Self::with(MarketParams {
            min_loss: 100_000_000,
            min_backstop_threshold: 5_000_000,
            max_backstop_queue: 3_000_000,
        })
    }

    pub fn with(market_params: MarketParams) -> World<'a> {
        let env = Env::default();
        env.mock_all_auths();
        env.ledger().set(LedgerInfo {
            timestamp: 1_767_225_600,
            protocol_version: 22,
            sequence_number: 100,
            network_id: [0; 32],
            base_reserve: 10,
            min_temp_entry_ttl: 10,
            min_persistent_entry_ttl: 3_000_000,
            max_entry_ttl: 3_110_400,
        });
        let admin = Address::generate(&env);
        let blnd = env
            .register_stellar_asset_contract_v2(admin.clone())
            .address();
        let usdc = env
            .register_stellar_asset_contract_v2(admin.clone())
            .address();
        let xlm = env
            .register_stellar_asset_contract_v2(admin.clone())
            .address();
        let blend = BlendFixture::deploy(&env, &admin, &blnd, &usdc);

        let oracle_id = env.register(MockPriceOracleWASM, ());
        let oracle = MockPriceOracleClient::new(&env, &oracle_id);
        oracle.set_data(
            &admin,
            &Asset::Other(Symbol::new(&env, "USD")),
            &vec![
                &env,
                Asset::Stellar(usdc.clone()),
                Asset::Stellar(xlm.clone()),
            ],
            &7,
            &300,
        );
        oracle.set_price_stable(&vec![&env, 10_000_000, 1_000_000]);

        let pool_id = blend.pool_factory.deploy(
            &admin,
            &String::from_str(&env, "covra"),
            &BytesN::<32>::random(&env),
            &oracle_id,
            &1_000_000,
            &4,
            &10_000_000,
        );
        let pool = pool::Client::new(&env, &pool_id);
        pool.queue_set_reserve(&usdc, &default_reserve_config());
        pool.set_reserve(&usdc);
        pool.queue_set_reserve(&xlm, &default_reserve_config());
        pool.set_reserve(&xlm);
        blend.backstop.deposit(&admin, &pool_id, &500_000_000_000);
        pool.set_status(&3);
        pool.update_status();

        let market_id = env.register(
            Market,
            (
                pool_id.clone(),
                usdc.clone(),
                blend.backstop.address.clone(),
                market_params,
            ),
        );
        let underwriting_id = env.register(
            UnderwritingVault,
            (
                admin.clone(),
                usdc.clone(),
                market_id.clone(),
                UnderwritingParams {
                    cooldown: 7 * DAY,
                    window: 2 * DAY,
                },
            ),
        );
        let protected_id = env.register(
            ProtectedVault,
            (
                admin.clone(),
                usdc.clone(),
                market_id.clone(),
                pool_id.clone(),
                underwriting_id.clone(),
                protected_params(),
            ),
        );
        let underwriting = UnderwritingVaultClient::new(&env, &underwriting_id);
        underwriting.set_protected_vault(&protected_id);

        World {
            market: MarketClient::new(&env, &market_id),
            protected: ProtectedVaultClient::new(&env, &protected_id),
            underwriting,
            env,
            admin,
            usdc,
            xlm,
            blend,
            oracle,
            pool,
        }
    }

    pub fn user(&self, usdc: i128) -> Address {
        let user = Address::generate(&self.env);
        if usdc > 0 {
            StellarAssetClient::new(&self.env, &self.usdc).mint(&user, &usdc);
        }
        user
    }

    pub fn usdc_balance(&self, who: &Address) -> i128 {
        TokenClient::new(&self.env, &self.usdc).balance(who)
    }

    /// Moves time forward and keeps every contract instance alive, as a keeper or any user would on
    /// the real network (contracts there are extended on use or by the operator).
    pub fn jump(&self, seconds: u64) {
        self.env.ledger().with_mut(|l| {
            l.timestamp += seconds;
            l.sequence_number += (seconds / 5) as u32;
        });
        let live = [
            &self.usdc,
            &self.xlm,
            &self.pool.address,
            &self.oracle.address,
            &self.blend.backstop.address,
            &self.blend.emitter.address,
            &self.blend.backstop_token.address,
            &self.blend.pool_factory.address,
            &self.market.address,
            &self.underwriting.address,
            &self.protected.address,
        ];
        for contract in live {
            self.env
                .deployer()
                .extend_ttl(contract.clone(), 2_000_000, 3_000_000);
        }
    }

    pub fn now(&self) -> u64 {
        self.env.ledger().timestamp()
    }

    pub fn epoch(&self) -> u32 {
        covra_common::epoch_of(self.now())
    }

    pub fn b_rate(&self) -> i128 {
        self.pool.get_reserve(&self.usdc).data.b_rate
    }

    /// A plain Blend lender outside Covra, so a write-off is shared by more than the vault.
    pub fn direct_supply(&self, amount: i128) -> Address {
        let lender = self.user(amount);
        self.pool.submit(
            &lender,
            &lender,
            &lender,
            &vec![
                &self.env,
                pool::Request {
                    address: self.usdc.clone(),
                    amount,
                    request_type: SUPPLY_COLLATERAL,
                },
            ],
        );
        lender
    }

    /// Borrows `usdc` against XLM collateral, crashes XLM, and fills the liquidation after 400 blocks so
    /// the liquidator takes all collateral for nothing and the debt becomes the backstop's bad debt.
    pub fn create_bad_debt(&self, usdc: i128) -> Address {
        let borrower = Address::generate(&self.env);
        let collateral = usdc * 10 * 2;
        StellarAssetClient::new(&self.env, &self.xlm).mint(&borrower, &collateral);
        self.pool.submit(
            &borrower,
            &borrower,
            &borrower,
            &vec![
                &self.env,
                pool::Request {
                    address: self.xlm.clone(),
                    amount: collateral,
                    request_type: SUPPLY_COLLATERAL,
                },
                pool::Request {
                    address: self.usdc.clone(),
                    amount: usdc,
                    request_type: BORROW,
                },
            ],
        );
        self.oracle
            .set_price_stable(&vec![&self.env, 10_000_000, 1_000]);
        self.pool.new_auction(
            &0,
            &borrower,
            &vec![&self.env, self.usdc.clone()],
            &vec![&self.env, self.xlm.clone()],
            &100,
        );
        self.jump(401 * 5);
        let liquidator = Address::generate(&self.env);
        self.pool.submit(
            &liquidator,
            &liquidator,
            &liquidator,
            &vec![
                &self.env,
                pool::Request {
                    address: borrower.clone(),
                    amount: 100,
                    request_type: FILL_USER_LIQUIDATION,
                },
            ],
        );
        borrower
    }

    /// The backstop depositor queues and, after Blend's 17-day lock, withdraws everything, leaving the
    /// backstop under 5% of its threshold. Blend refuses backstop withdrawals while bad debt exists
    /// (`BadDebtExists`), so a thin backstop must come before the bad debt it later fails to cover.
    pub fn drain_backstop(&self) {
        let shares = self
            .blend
            .backstop
            .user_balance(&self.pool.address, &self.admin)
            .shares;
        self.blend
            .backstop
            .queue_withdrawal(&self.admin, &self.pool.address, &shares);
        self.jump(18 * DAY);
        self.blend
            .backstop
            .withdraw(&self.admin, &self.pool.address, &shares);
    }
}

/// Market settings that never flag a thin backstop or a withdrawal queue, so a scenario can buy cover
/// after the backstop thins and isolate another rule (only for tests of those rules).
pub fn permissive() -> MarketParams {
    MarketParams {
        min_loss: 100_000_000,
        min_backstop_threshold: 0,
        max_backstop_queue: 10_000_001,
    }
}
