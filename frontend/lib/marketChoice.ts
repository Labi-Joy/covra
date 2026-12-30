"use client";

import { useSyncExternalStore } from "react";
import { isDeployed, MarketKind } from "./contracts";

const KEY = "covra-market";
const EVENT = "covra-market-change";

function read(): MarketKind {
  const saved = window.localStorage.getItem(KEY);
  if (saved === "live" || saved === "drill") return saved;
  return isDeployed("live") ? "live" : "drill";
}

function subscribe(listener: () => void) {
  window.addEventListener(EVENT, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(EVENT, listener);
    window.removeEventListener("storage", listener);
  };
}

export function useMarketChoice(): MarketKind {
  return useSyncExternalStore(subscribe, read, () => "live");
}

export function chooseMarket(kind: MarketKind) {
  window.localStorage.setItem(KEY, kind);
  window.dispatchEvent(new Event(EVENT));
}
