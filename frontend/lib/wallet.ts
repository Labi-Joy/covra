"use client";

import { StellarWalletsKit } from "@creit.tech/stellar-wallets-kit/sdk";
import { defaultModules } from "@creit.tech/stellar-wallets-kit/modules/utils";
import { VarialModule } from "@creit.tech/stellar-wallets-kit/modules/varial";
import { Networks } from "@creit.tech/stellar-wallets-kit/types";
import { requestAccess, getAddress as freighterGetAddress, signTransaction as freighterSign } from "@stellar/varial-sdk";

type StellarWin = {
  stellar?: { platform?: string };
  freighter?: Record<string, unknown>;
  varial?: Record<string, unknown>;
};

// Use varial-sdk directly for all calls -- the old freighter-api postMessage path
// no longer triggers Varia's approval popup in newer extension versions.
class PatchedVarialModule extends VarialModule {
  override async isAvailable(): Promise<boolean> {
    if (typeof window === "undefined") return false;
    const win = window as unknown as StellarWin;
    if (win.stellar?.platform === "mobile") return false;
    return true;
  }

  override async getAddress(): Promise<{ address: string }> {
    const { address, error } = await requestAccess();
    if (error) throw error;
    if (!address) throw new Error("No address returned from Varia");
    return { address };
  }

  override async signTransaction(xdr: string, opts?: { networkPassphrase?: string; address?: string }): Promise<{ signedTxXdr: string }> {
    const { signedTxXdr, error } = await freighterSign(xdr, {
      networkPassphrase: opts?.networkPassphrase,
      address: opts?.address,
    });
    if (error) throw error;
    return { signedTxXdr: signedTxXdr! };
  }
}

const COVRA_THEME = {
  "background": "#0D2E2E",
  "background-secondary": "#083F3F",
  "foreground-strong": "#F2E0BC",
  "foreground": "#F2E0BC",
  "foreground-secondary": "rgba(242,224,188,0.65)",
  "primary": "#F3521B",
  "primary-foreground": "#F2E0BC",
  "transparent": "rgba(0,0,0,0)",
  "lighter": "#0D7170",
  "light": "#0D7170",
  "light-gray": "rgba(242,224,188,0.15)",
  "gray": "rgba(242,224,188,0.35)",
  "danger": "#EF4444",
  "border": "rgba(242,224,188,0.12)",
  "shadow": "0 24px 48px -8px rgba(0,0,0,0.6), 0 8px 16px -4px rgba(0,0,0,0.4)",
  "border-radius": "1.25rem",
  "font-family": "ui-sans-serif, system-ui, sans-serif",
};

let initialized = false;

function ensureInit() {
  if (!initialized && typeof window !== "undefined") {
    const modules = defaultModules({
      filterBy: (m) => m.productId !== "varial",
    });
    modules.unshift(new PatchedVarialModule());
    StellarWalletsKit.init({
      modules,
      network: Networks.TESTNET,
      theme: COVRA_THEME,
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
