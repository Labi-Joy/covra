"use client";

import { StellarWalletsKit } from "@creit.tech/stellar-wallets-kit/sdk";
import { defaultModules } from "@creit.tech/stellar-wallets-kit/modules/utils";
import { VarialModule } from "@creit.tech/stellar-wallets-kit/modules/varial";
import { Networks } from "@creit.tech/stellar-wallets-kit/types";

class PatchedVarialModule extends VarialModule {
  override async isAvailable(): Promise<boolean> {
    if (typeof window === "undefined") return false;
    if (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)) return false;
    const win = window as unknown as { stellar?: { platform?: string } };
    if (win.stellar?.platform === "mobile") return false;
    return true;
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

/**
 * Varia (and some other wallets) will throw "not currently connected" when the
 * site is not in the wallet's approved-sites list, even though our own state
 * says we are connected (because the kit cached the address from a previous
 * session). When that happens, re-open the auth modal so the user can approve
 * the site again, then retry the sign.
 */
function isReconnectError(msg: string): boolean {
  return /not\s+(currently\s+)?connected|not\s+authori[sz]ed|request\s+approval|permission/i.test(msg);
}

export async function signTx(xdr: string, _network: string): Promise<string> {
  ensureInit();
  const doSign = async () => {
    const { address } = await StellarWalletsKit.getAddress();
    const { signedTxXdr } = await StellarWalletsKit.signTransaction(xdr, {
      networkPassphrase: Networks.TESTNET,
      address,
    });
    return signedTxXdr;
  };
  try {
    return await doSign();
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (!isReconnectError(msg)) throw e;
    // Re-request approval from the wallet, then retry once.
    await StellarWalletsKit.authModal();
    return await doSign();
  }
}

/** Fully disconnect the wallet so the next connect goes through the modal. */
export async function disconnectWallet(): Promise<void> {
  ensureInit();
  try {
    await StellarWalletsKit.disconnect();
  } catch {
    /* kit already disconnected */
  }
}
