import type { Metadata } from "next";
import { AppProvider } from "@/lib/appContext";
import { DashboardShell } from "@/components/app/DashboardShell";

export const metadata: Metadata = {
  title: "Covra · App",
  description: "Default protection for Blend lenders on Stellar",
};

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppProvider>
      <DashboardShell>{children}</DashboardShell>
    </AppProvider>
  );
}
