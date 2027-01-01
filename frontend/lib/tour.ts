"use client";

import { driver, type DriveStep } from "driver.js";
import "driver.js/dist/driver.css";

const DONE_KEY = "covra:tour-done";

/** Below Tailwind's `lg` the sidebar lives in a drawer that DashboardShell opens on this event. */
export const SIDEBAR_EVENT = "covra:sidebar";

const isMobile = () => window.matchMedia("(max-width: 1023px)").matches;

/** The sidebar can be mounted twice (desktop and drawer), so highlight the one on screen. */
const visible = (name: string) => () =>
  [...document.querySelectorAll<HTMLElement>(`[data-tour="${name}"]`)].find((el) => el.offsetParent !== null) as HTMLElement;

type Step = DriveStep & { inSidebar?: boolean };

function buildSteps(mobile: boolean): Step[] {
  const side = mobile ? "bottom" : "right";
  return [
    {
      popover: {
        title: "Welcome to Covra",
        description:
          "Covra pays covered Blend lenders when a pool writes them down. No oracle, no vote, no committee. Here is a 30-second look around.",
      },
    },
    {
      inSidebar: true,
      element: visible("market-toggle"),
      popover: {
        title: "Live and Drill",
        description:
          "Live uses a real Blend testnet pool. Drill uses our own pool, where you can create a loss and see a payout from start to finish.",
        side,
      },
    },
    {
      inSidebar: true,
      element: visible("nav-simulate"),
      popover: {
        title: "See it in 15 seconds",
        description: "Open Simulate and choose Watch the demo. You don't need a wallet.",
        side,
      },
    },
    {
      inSidebar: true,
      element: visible("nav-deposit"),
      popover: {
        title: "Get covered or underwrite",
        description: "Deposit USDC with cover, or back other lenders and earn their premiums. You sign every step in your own wallet.",
        side,
      },
    },
    {
      inSidebar: true,
      element: visible("nav-activity"),
      popover: {
        title: "Check it on-chain",
        description: "Recent deposits, withdrawals, losses and claims appear here, each with a Stellar Expert link.",
        side,
      },
    },
    {
      element: visible("wallet-connect"),
      popover: {
        title: "Connect when you're ready",
        description: "Use a Stellar wallet set to Testnet. You can watch the demo first without one.",
        side: "bottom",
        align: "end",
      },
    },
    {
      popover: {
        title: "That's the tour",
        description: `To see it again, choose Take the tour in the ${mobile ? "menu" : "sidebar"}.`,
      },
    },
  ];
}

const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));

/** Wait until the step's target is on screen, for up to 2 seconds. */
async function targetReady(step: Step) {
  if (typeof step.element !== "function") return;
  const until = performance.now() + 2000;
  while (!step.element() && performance.now() < until) await nextFrame();
}

function startTour() {
  const mobile = isMobile();
  const steps = buildSteps(mobile);
  const setSidebar = (open: boolean) => window.dispatchEvent(new CustomEvent(SIDEBAR_EVENT, { detail: open }));

  // The drawer has to be on screen before the step that points into it is drawn.
  let latest = 0;
  const go = async (index: number) => {
    const request = ++latest;
    if (index < 0) return;
    if (index >= steps.length) return d.destroy();
    if (mobile) {
      setSidebar(!!steps[index].inSidebar);
      await targetReady(steps[index]);
      if (request !== latest) return;
    }
    if (index === 0 && !d.isActive()) d.drive();
    else if (d.isActive()) d.moveTo(index);
  };

  const d = driver({
    showProgress: true,
    allowClose: true,
    stagePadding: 6,
    stageRadius: 12,
    overlayOpacity: 0.55,
    popoverClass: "covra-tour",
    // Tapping a highlighted drawer link would close the drawer under the tour.
    disableActiveInteraction: mobile,
    nextBtnText: "Next",
    prevBtnText: "Back",
    doneBtnText: "Done",
    steps,
    onNextClick: () => void go((d.getActiveIndex() ?? 0) + 1),
    onPrevClick: () => void go((d.getActiveIndex() ?? 0) - 1),
    onDestroyed: () => { latest++; if (mobile) setSidebar(false); },
  });
  void go(0);
}

/** Run the tour. If `force` is true, run regardless of the "seen" flag. */
export function runTour(force = false) {
  if (typeof window === "undefined") return;
  if (!force && window.localStorage.getItem(DONE_KEY)) return;
  startTour();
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
