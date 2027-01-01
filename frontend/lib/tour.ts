"use client";

import { driver, type DriveStep } from "driver.js";
import "driver.js/dist/driver.css";

const DONE_KEY = "covra:tour-done";

// CSS selectors for the elements the tour highlights. All exist on the standard
// dashboard shell so the tour can run from any page that mounts the shell.
export const TOUR_STEPS: DriveStep[] = [
  {
    popover: {
      title: "Welcome to Covra",
      description:
        "Covra pays Blend lenders if a pool's b_rate drops. No oracle, no vote, no committee. Let's show you around in 30 seconds.",
      side: "bottom",
      align: "center",
    },
  },
  {
    element: '[data-tour="market-toggle"]',
    popover: {
      title: "Live vs Drill",
      description:
        "Covra runs on two markets. Live is a real Blend Testnet pool. Drill is our own pool with an admin that can manufacture defaults, so you can see a payout end-to-end.",
      side: "right",
    },
  },
  {
    element: '[data-tour="nav-simulate"]',
    popover: {
      title: "See it in 15 seconds",
      description:
        "The Simulate page is the fastest way to see Covra work. Click Watch the demo there and a scripted flow runs right in front of you — no wallet needed.",
      side: "right",
    },
  },
  {
    element: '[data-tour="nav-deposit"]',
    popover: {
      title: "Where you actually deposit",
      description:
        "Connect a Stellar wallet, fund it from the Blend faucet, then pick Get covered (lender) or Earn as underwriter. You sign each step yourself.",
      side: "right",
    },
  },
  {
    element: '[data-tour="nav-activity"]',
    popover: {
      title: "Watch it on-chain",
      description:
        "Every deposit, withdrawal, loss event, and claim appears here with a Stellar Expert link. Legacy events from previous drill deploys are shown dimmed.",
      side: "right",
    },
  },
  {
    element: '[data-tour="wallet-connect"]',
    popover: {
      title: "Connect when you're ready",
      description:
        "Use Varia (browser extension) on testnet. You can also just watch the demo first — no wallet needed.",
      side: "bottom",
    },
  },
  {
    popover: {
      title: "That's the whole tour",
      description:
        "Pro tip: you can replay this any time from the Take the tour button in the sidebar. Happy exploring.",
    },
  },
];

function buildDriver() {
  return driver({
    showProgress: true,
    allowClose: true,
    stagePadding: 6,
    stageRadius: 12,
    overlayOpacity: 0.55,
    nextBtnText: "Next",
    prevBtnText: "Back",
    doneBtnText: "Done",
    steps: TOUR_STEPS,
  });
}

/** Run the tour. If `force` is true, run regardless of the "seen" flag. */
export function runTour(force = false) {
  if (typeof window === "undefined") return;
  if (!force && window.localStorage.getItem(DONE_KEY)) return;
  const d = buildDriver();
  d.drive();
  window.localStorage.setItem(DONE_KEY, "1");
}

/** Has the user seen the tour before? */
export function tourSeen(): boolean {
  if (typeof window === "undefined") return true;
  return !!window.localStorage.getItem(DONE_KEY);
}

/** Force-clear the tour-seen flag (e.g. for a 'show again next visit' button). */
export function resetTour() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(DONE_KEY);
}
