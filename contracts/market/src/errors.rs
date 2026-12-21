use soroban_sdk::contracterror;

#[contracterror]
#[derive(Copy, Clone, PartialEq, Eq)]
pub enum MarketError {
    AlreadyInitialized = 1,
    NotInitialized = 2,
    LossEventNotFound = 3,
}
