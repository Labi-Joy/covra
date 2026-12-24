import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "blend-cover app",
  description: "Default protection for Blend lenders on Stellar",
};

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
