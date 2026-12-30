"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  fetchMarketData,
  fetchUVaultState,
  fetchPVaultState,
  fetchUsdcBalance,
  fetchXlmBalance,
  fetchLenderPosition,
  MarketState,
  LossEvent,
  VaultState,
  LenderPosition,
} from "@/lib/chain";
import { getWalletAddress, connectWallet, signTx } from "@/lib/wallet";

export interface ChainData {
  bRate: bigint;
  marketState: MarketState;
  lossEvents: LossEvent[];
  uvault: VaultState;
  pvault: VaultState & { totalBTokens: bigint; nextLossIndex: number };
}

interface AppContextValue {
  data: ChainData | null;
  chainLoading: boolean;
  chainError: string | null;
  refresh: () => Promise<void>;
  walletAddress: string | null;
  usdcBalance: bigint;
  xlmBalance: number;
  walletDataLoading: boolean;
  claimable: bigint;
  lenderPosition: LenderPosition | null;
  connectError: string | null;
  handleConnect: () => Promise<void>;
  handleDisconnect: () => void;
  refreshWallet: (addr: string) => Promise<void>;
  sign: (xdr: string) => Promise<string>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<ChainData | null>(null);
  const [chainLoading, setChainLoading] = useState(true);
  const [chainError, setChainError] = useState<string | null>(null);
  const [walletAddress, setWalletAddress] = useState<string | null>(null);
  const [usdcBalance, setUsdcBalance] = useState<bigint>(0n);
  const [xlmBalance, setXlmBalance] = useState<number>(0);
  const [walletDataLoading, setWalletDataLoading] = useState(false);
  const [claimable, setClaimable] = useState<bigint>(0n);
  const [lenderPosition, setLenderPosition] = useState<LenderPosition | null>(null);
  const [connectError, setConnectError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const [marketData, uvault, pvault] = await Promise.all([
        fetchMarketData(),
        fetchUVaultState(),
        fetchPVaultState(),
      ]);
      setData({ ...marketData, uvault, pvault });
      setChainError(null);
    } catch (e) {
      setChainError(e instanceof Error ? e.message : "Chain fetch failed");
    } finally {
      setChainLoading(false);
    }
  }, []);

  const refreshWallet = useCallback(async (addr: string) => {
    setWalletDataLoading(true);
    try {
      const [bal, pos, xlm] = await Promise.all([
        fetchUsdcBalance(addr),
        fetchLenderPosition(addr),
        fetchXlmBalance(addr),
      ]);
      setUsdcBalance(bal);
      setLenderPosition(pos);
      setClaimable(pos?.claimable ?? 0n);
      setXlmBalance(xlm);
    } finally {
      setWalletDataLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    getWalletAddress().then((addr) => {
      if (addr) {
        setWalletAddress(addr);
        refreshWallet(addr);
      }
    });
  }, [refresh, refreshWallet]);

  async function handleConnect() {
    setConnectError(null);
    const addr = await connectWallet();
    if (addr) {
      setWalletAddress(addr);
      refreshWallet(addr);
    } else {
      setConnectError(
        "Connection failed or cancelled. Make sure your wallet is on Testnet."
      );
    }
  }

  function handleDisconnect() {
    setWalletAddress(null);
    setUsdcBalance(0n);
    setXlmBalance(0);
    setLenderPosition(null);
    setClaimable(0n);
  }

  const sign = useCallback((xdr: string) => signTx(xdr, "TESTNET"), []);

  return (
    <AppContext.Provider
      value={{
        data,
        chainLoading,
        chainError,
        refresh,
        walletAddress,
        usdcBalance,
        xlmBalance,
        walletDataLoading,
        claimable,
        lenderPosition,
        connectError,
        handleConnect,
        handleDisconnect,
        refreshWallet,
        sign,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used within AppProvider");
  return ctx;
}
