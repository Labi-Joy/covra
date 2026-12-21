use soroban_sdk::contracterror;

#[contracterror]
#[derive(Copy, Clone, PartialEq, Eq)]
pub enum PVaultError {
    AlreadyInitialized = 1,
    NotInitialized = 2,
    MarketRestricted = 3,
    InsufficientShares = 4,
    InvalidAmount = 5,
    NothingToClaim = 6,
    WrongLossIndex = 7,
    CoverNotActive = 8,
}
