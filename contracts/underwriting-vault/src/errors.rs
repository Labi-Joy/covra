use soroban_sdk::contracterror;

#[contracterror]
#[derive(Copy, Clone, PartialEq, Eq)]
pub enum UVaultError {
    AlreadyInitialized = 1,
    NotInitialized = 2,
    MarketRestricted = 3,
    InsufficientShares = 4,
    InvalidAmount = 5,
    Unauthorized = 6,
}
