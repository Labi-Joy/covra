"use client";

import { StellarWalletsKit } from "@creit.tech/stellar-wallets-kit/sdk";
import { defaultModules } from "@creit.tech/stellar-wallets-kit/modules/utils";
import { Networks } from "@creit.tech/stellar-wallets-kit/types";

let initialized = false;

function ensureInit() {
  if (!initialized && typeof window !== "undefined") {
    StellarWalletsKit.init({
      modules: defaultModules(),
      network: Networks.TESTNET,
    });
    initialized = true;
  }
}

export async function getWalletAddress(): Promise<string | null> {
  ensureInit();
  try {
    const { address } = await StellarWalletsKit.getAddress();
    return address ?? null;
  } catch {
    return null;
  }
}

export async function connectWallet(): Promise<string | null> {
  ensureInit();
  try {
    const { address } = await StellarWalletsKit.authModal();
    return address ?? null;
  } catch {
    return null;
  }
}

export async function signTx(xdr: string, _network: string): Promise<string> {
  ensureInit();
  const { address } = await StellarWalletsKit.getAddress();
  const { signedTxXdr } = await StellarWalletsKit.signTransaction(xdr, {
    networkPassphrase: Networks.TESTNET,
    address,
  });
  return signedTxXdr;
}
