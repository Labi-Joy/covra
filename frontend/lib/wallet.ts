"use client";

import {
  isConnected,
  getAddress,
  signTransaction,
} from "@stellar/freighter-api";

export async function getWalletAddress(): Promise<string | null> {
  try {
    const connected = await isConnected();
    if (!connected.isConnected) return null;
    const result = await getAddress();
    return result.address ?? null;
  } catch {
    return null;
  }
}

export async function connectWallet(): Promise<string | null> {
  try {
    const result = await getAddress();
    return result.address ?? null;
  } catch {
    return null;
  }
}

export async function signTx(xdr: string, _network: string): Promise<string> {
  const result = await signTransaction(xdr, {
    networkPassphrase: "Test SDF Network ; September 2015",
  });
  if ("error" in result) throw new Error(result.error as string);
  return (result as { signedTxXdr: string }).signedTxXdr;
}
