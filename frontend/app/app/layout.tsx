import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Covra — App",
  description: "Default protection for Blend lenders on Stellar",
};

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
