"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { ListTodo, Plus, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface SidebarList {
  id: number;
  name: string;
  openCount: number;
}

interface SidebarProps {
  lists: SidebarList[];
}

export function Sidebar({ lists }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [deletingId, setDeletingId] = useState<number | null>(null);

  async function handleDelete(id: number, name: string) {
    if (pathname === `/lists/${id}` && !window.confirm(`Really delete list "${name}"?`)) return;
    if (!window.confirm(`Delete list "${name}" and all of its items?`)) return;
    setDeletingId(id);
    try {
      const res = await fetch(`/api/lists/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      if (pathname === `/lists/${id}` || pathname === "/") {
        router.replace("/");
      } else {
        router.refresh();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <aside className="flex w-64 shrink-0 flex-col border-r bg-muted/30">
      <div className="px-4 pt-5 pb-2">
        <Link href="/" className="mb-4 flex items-center gap-2 px-1 text-[15px] font-semibold tracking-tight">
          <ListTodo className="size-4" />
          Todo
        </Link>
        <Button asChild variant="outline" className={cn("w-full justify-start", pathname === "/new" && "bg-accent")}>
          <Link href="/new">
            <Plus className="size-4 -ml-0.5" />
            New list
          </Link>
        </Button>
      </div>

      <nav aria-label="Lists" className="flex-1 overflow-y-auto px-3 pb-4 pt-2">
        <p className="px-3 pb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
          Lists
        </p>
        {lists.length === 0 ? (
          <p className="px-3 py-1 text-sm leading-relaxed text-muted-foreground">
            No lists yet. Create your first one above.
          </p>
        ) : (
          <ul className="space-y-0.5">
            {lists.map((list) => {
              const active = pathname === `/lists/${list.id}`;
              return (
                <li key={list.id} className="group relative">
                  <Link
                    href={`/lists/${list.id}`}
                    className={cn(
                      "flex w-full items-center gap-2 rounded-md px-3 py-2 pr-9 text-sm transition-colors",
                      active
                        ? "bg-accent font-medium text-accent-foreground"
                        : "text-foreground/80 hover:bg-accent/60 hover:text-foreground",
                    )}
                  >
                    <span className="min-w-0 flex-1 truncate">{list.name}</span>
                    {list.openCount > 0 && (
                      <span className={cn(
                        "rounded-full bg-muted px-2 py-0.5 text-xs tabular-nums text-muted-foreground transition-opacity",
                        active ? "" : "group-hover:opacity-0",
                      )}>
                        {list.openCount}
                      </span>
                    )}
                  </Link>
                  <button
                    type="button"
                    aria-label={`Delete list ${list.name}`}
                    title="Delete list"
                    disabled={deletingId === list.id}
                    onClick={() => handleDelete(list.id, list.name)}
                    className="absolute right-1 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-muted-foreground opacity-0 transition hover:bg-destructive/10 hover:text-destructive focus-visible:opacity-100 group-hover:opacity-100 disabled:pointer-events-none"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </nav>
    </aside>
  );
}
