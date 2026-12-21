use soroban_sdk::contracterror;

#[contracterror]
#[derive(Copy, Clone, PartialEq, Eq)]
pub enum DemoPoolError {
    AlreadyInitialized = 1,
    NotInitialized = 2,
    AssetNotFound = 3,
    InsufficientBalance = 4,
    Unauthorized = 5,
}
