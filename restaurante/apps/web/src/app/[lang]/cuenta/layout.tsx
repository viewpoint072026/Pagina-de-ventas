import type { Metadata } from "next";
import { AccountShell } from "@/components/account/AccountShell";

/** Páginas personales: no se indexan. */
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  return <AccountShell>{children}</AccountShell>;
}
