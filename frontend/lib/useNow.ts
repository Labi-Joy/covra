"use client";

import { useSyncExternalStore } from "react";

const TICK_MS = 30_000;
let current = Math.floor(Date.now() / 1000);
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | null = null;

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (timer === null) {
    timer = setInterval(() => {
      current = Math.floor(Date.now() / 1000);
      for (const l of listeners) l();
    }, TICK_MS);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && timer !== null) {
      clearInterval(timer);
      timer = null;
    }
  };
}

/** Unix seconds, refreshed every 30 seconds. Safe to read during render. */
export function useNow(): number {
  return useSyncExternalStore(subscribe, () => current, () => 0);
}
