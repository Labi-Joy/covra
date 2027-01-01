"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  fetchMarketData,
  fetchUnderwritingState,
  fetchProtectedState,
  fetchUsdcBalance,
  fetchXlmBalance,
  fetchLenderPosition,
  fetchUnderwriterPosition,
  MarketState,
  LossEvent,
  Warnings,
  UnderwritingState,
  ProtectedState,
  LenderPosition,
  UnderwriterPosition,
} from "@/lib/chain";
import { isDeployed, MarketKind } from "@/lib/contracts";
import { getWalletAddress, connectWallet, signTx, disconnectWallet } from "@/lib/wallet";
import { chooseMarket, useMarketChoice } from "@/lib/marketChoice";

export interface ChainData {
  bRate: bigint;
  marketState: MarketState;
  lossEvents: LossEvent[];
  warnings: Warnings;
  uvault: UnderwritingState;
  pvault: ProtectedState;
}

interface AppContextValue {
  market: MarketKind;
  setMarket: (kind: MarketKind) => void;
  deployed: boolean;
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
  underwriterPosition: UnderwriterPosition | null;
  connectError: string | null;
  handleConnect: () => Promise<void>;
  handleDisconnect: () => void;
  refreshWallet: (addr: string) => Promise<void>;
  sign: (xdr: string) => Promise<string>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const market = useMarketChoice();
  const [data, setData] = useState<ChainData | null>(null);
  const [chainLoading, setChainLoading] = useState(true);
  const [chainError, setChainError] = useState<string | null>(null);
  const [walletAddress, setWalletAddress] = useState<string | null>(null);
  const [usdcBalance, setUsdcBalance] = useState<bigint>(0n);
  const [xlmBalance, setXlmBalance] = useState<number>(0);
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const [lenderPosition, setLenderPosition] = useState<LenderPosition | null>(null);
  const [underwriterPosition, setUnderwriterPosition] = useState<UnderwriterPosition | null>(null);
  const [connectError, setConnectError] = useState<string | null>(null);

  const setMarket = useCallback((kind: MarketKind) => {
    setChainLoading(true);
    chooseMarket(kind);
  }, []);

  const deployed = isDeployed(market);

  const refresh = useCallback(async () => {
    if (!deployed) return;
    try {
      const [marketData, uvault, pvault] = await Promise.all([
        fetchMarketData(market),
        fetchUnderwritingState(market),
        fetchProtectedState(market),
      ]);
      setData({ ...marketData, uvault, pvault });
      setChainError(null);
    } catch (e) {
      setChainError(e instanceof Error ? e.message : "The market could not be read from Stellar Testnet.");
    } finally {
      setChainLoading(false);
    }
  }, [market, deployed]);

  const refreshWallet = useCallback(
    async (addr: string) => {
      try {
        const [bal, xlm] = await Promise.all([fetchUsdcBalance(addr), fetchXlmBalance(addr)]);
        setUsdcBalance(bal);
        setXlmBalance(xlm);
        if (deployed) {
          const [lender, underwriter] = await Promise.all([
            fetchLenderPosition(market, addr),
            fetchUnderwriterPosition(market, addr),
          ]);
          setLenderPosition(lender);
          setUnderwriterPosition(underwriter);
        } else {
          setLenderPosition(null);
          setUnderwriterPosition(null);
        }
      } finally {
        setLoadedFor(`${market}:${addr}`);
      }
    },
    [market, deployed]
  );

  useEffect(() => {
    refresh();
    const id = setInterval(refresh, 15_000);
    return () => clearInterval(id);
  }, [refresh]);

  useEffect(() => {
    getWalletAddress().then((addr) => {
      if (addr) setWalletAddress(addr);
    });
  }, []);

  // Auto-run the driver.js tour once on the user's first visit to any app page.
  // Slight delay so the first paint is complete and the highlighted elements
  // are in the DOM before driver tries to anchor to them.
  useEffect(() => {
    const t = setTimeout(() => {
      import("@/lib/tour").then(({ runTour }) => runTour(false));
    }, 900);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (walletAddress) refreshWallet(walletAddress);
  }, [walletAddress, refreshWallet]);

  const handleConnect = useCallback(async () => {
    setConnectError(null);
    const addr = await connectWallet();
    if (addr) setWalletAddress(addr);
    else setConnectError("No wallet connected. Open your wallet, switch it to Testnet and try again.");
  }, []);

  const handleDisconnect = useCallback(() => {
    setWalletAddress(null);
    setUsdcBalance(0n);
    setXlmBalance(0);
    setLenderPosition(null);
    setUnderwriterPosition(null);
    // Also clear the wallet kit's cached selection so the next Connect click
    // forces a fresh auth-approval round-trip with the wallet extension.
    disconnectWallet().catch(() => {});
  }, []);

  const sign = useCallback((xdr: string) => signTx(xdr, "TESTNET"), []);

  return (
    <AppContext.Provider
      value={{
        market,
        setMarket,
        deployed,
        data: deployed ? data : null,
        chainLoading: deployed && chainLoading,
        chainError: deployed
          ? chainError
          : "This market is not deployed yet. Run scripts/deploy.sh, which writes the addresses the app reads.",
        refresh,
        walletAddress,
        usdcBalance,
        xlmBalance,
        walletDataLoading: walletAddress !== null && loadedFor !== `${market}:${walletAddress}`,
        claimable: lenderPosition?.claimable ?? 0n,
        lenderPosition,
        underwriterPosition,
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
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
