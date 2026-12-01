import type { Metadata } from "next";
import "./globals.css";

import { Sidebar, type SidebarList } from "@/components/sidebar";
import { getLists } from "@/lib/db";

// The sidebar reads from the database, so never prerender at build time.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Todo",
  description: "Simple todo lists backed by SQLite.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const lists: SidebarList[] = (await getLists()).map((l) => ({ id: l.id, name: l.name, openCount: l.openCount }));
  return (
    <html lang="en">
      <body className="min-h-dvh bg-background text-foreground antialiased">
        <div className="flex min-h-dvh">
          <Sidebar lists={lists} />
          <main className="flex-1 overflow-x-hidden">{children}</main>
        </div>
      </body>
    </html>
  );
}
