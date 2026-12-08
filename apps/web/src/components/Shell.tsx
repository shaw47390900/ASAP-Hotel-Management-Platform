import Link from "next/link";
import type { ReactNode } from "react";

export function Shell({ children }: { children: ReactNode }) {
  return (
    <main className="shell">
      <div className="topbar">
        <Link href="/" className="logo">
          ASAP <span>Asset Management</span>
        </Link>
      </div>
      {children}
    </main>
  );
}
