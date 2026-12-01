"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export interface TodoItemInput {
  id: number;
  title: string;
  done: boolean;
}

interface Props {
  listId: number;
  listName: string;
  todos: TodoItemInput[];
}

export function TodoPanel({ listId, listName, todos }: Props) {
  const router = useRouter();
  // Seed from server props at mount; sync after every successful mutation +
  // router.refresh() so sidebar counts, totals, and the panel all match
  // SQLite without a manual hard-reload. Draft state is preserved.
  const [items, setItems] = useState<TodoItemInput[]>(todos);
  useEffect(() => {
    setItems(todos);
  }, [todos]);
  const [draft, setDraft] = useState("");

  const openCount = items.filter((t) => !t.done).length;
  const doneCount = items.length - openCount;
  // A pending flag keeps the Add button disabled while a POST is in flight so
  // we never double-add from rapid Enter presses.
  const [pending, setPending] = useState(false);
  const [justSavedTitle, setJustSavedTitle] = useState<string | null>(null);
  const canAdd = draft.trim().length > 0 && !pending;

  // Tiny inline "Saved ✓" feedback so users see the auto-save is happening.
  function flashSaved(title: string) {
    setJustSavedTitle(title);
    window.setTimeout(() => setJustSavedTitle(null), 1600);
  }

  // ---------------------------------------------------------------- adding
  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const title = draft.trim();
    if (!title || pending) return;

    setPending(true);
    try {
      const res = await fetch(`/api/lists/${listId}/todos`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setDraft(""); // draft clears; next keystroke/Enter starts the next todo
      flashSaved(title); // subtle "Saved ✓" in header while it syncs
      await router.refresh();
    } catch (err) {
      console.error(err);
    } finally {
      setPending(false);
    }
  }

  // ---------------------------------------------------------------- toggling
  async function handleToggle(id: number, title: string, done: boolean) {
    try {
      const res = await fetch(`/api/todos/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ done }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      router.refresh(); // sidebar open-count updates without manual reload
    } catch (err) {
      console.error(err);
    }
  }

  // ---------------------------------------------------------------- deleting
  async function handleDelete(id: number, title: string) {
    if (!window.confirm(`Delete "${title}"?`)) return;
    try {
      const res = await fetch(`/api/todos/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      router.refresh();
    } catch (err) {
      console.error(err);
    }
  }

  // ---------------------------------------------------------------- render
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col px-6 py-8">
      {/* header */}
      <header className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">{listName}</h1>
        <p className={cn(
          "mt-1 text-sm",
          openCount > 0 ? "text-muted-foreground" : "font-medium text-emerald-600",
        )}>
          {openCount > 0
            ? `${openCount === 1 ? "One item" : `${openCount} items`} open`
            : `All done${doneCount > 0 ? ` — ${doneCount} completed` : ""}. Add the next todo below.`}
        </p>
        {justSavedTitle && (
          <span
            aria-live="polite"
            className="ml-2 inline-flex items-center gap-1 text-xs font-medium text-emerald-700"
          >
            Saved ✓
          </span>)}
      </header>

      {/* todos list */}
      <ul aria-label={`Todos in ${listName}`} className="flex flex-col gap-2">
        {items.length === 0 && (
          <li>
            <div className="rounded-xl border border-dashed p-6 text-center text-sm leading-relaxed text-muted-foreground">
              Nothing here yet — add your first todo below.
            </div>
          </li>
        )}
        {items.map((t) => (
          <TodoRow
            key={t.id}
            item={t}
            onToggle={(done: boolean) => handleToggle(t.id, t.title, done)}
            onDelete={() => handleDelete(t.id, t.title)}
          />
        ))}
      </ul>

      {/* composer */}
      <form onSubmit={handleSubmit} className="mt-6 flex gap-2 pb-16" noValidate>
        <Input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="What's next?"
          aria-label={`Add a todo to ${listName}`}
          autoFocus
        />
        <Button type="submit" disabled={!canAdd}>
          {pending ? (
            <>
              <Loader2 className="-ml-0.5 size-4 animate-spin" /> Saving…
            </>
          ) : (
            <>
              <Plus className="-ml-0.5 size-4" /> Add
            </>
          )}
        </Button>
      </form>

      {items.length === 0 && (
        <p className="text-center text-xs leading-relaxed text-muted-foreground">
          Press Enter to add a todo, or use the button.
        </p>
      )}
    </div>
  );
}

interface RowProps {
  item: TodoItemInput;
  onToggle: (done: boolean) => void;
  onDelete: () => void;
}

function TodoRow({ item, onToggle, onDelete }: RowProps) {
  return (
    <li className={cn(
      "group flex items-center gap-3 rounded-xl border px-4 py-3 transition-colors hover:border-primary/25",
      item.done && "opacity-70",
    )}>
      {/* done checkbox */}
      <Checkbox
        checked={item.done}
        onCheckedChange={(v) => onToggle(Boolean(v))}
        aria-label={`Mark ${item.title} as done`}
      />

      {/* title */}
      <p className={cn(
        "min-w-0 flex-1 truncate text-base",
        item.done && "line-through",
      )}>
        {item.title}
      </p>

      {/* delete button */}
      <button
        type="button"
        aria-label={`Delete ${item.title}`}
        onClick={onDelete}
        className="shrink-0 opacity-70 transition hover:opacity-100 hover:text-destructive disabled:pointer-events-none"
      >
        <Trash2 size={18} />
      </button>
    </li>
  );
}
