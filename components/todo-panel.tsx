"use client";

import { useState } from "react";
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

const PENDING_ID = -1; // client-side placeholder for a todo being added

export function TodoPanel({ listId, listName, todos }: Props) {
  const [items, setItems] = useState<TodoItemInput[]>(todos);
  const [draft, setDraft] = useState("");
  const [busyIds, setBusyIds] = useState<Set<number>>(new Set());

  const openCount = items.filter((t) => !t.done).length;
  const doneCount = items.length - openCount;
  const pending = items.some((t) => t.id === PENDING_ID);
  const canAdd = draft.trim().length > 0 && !pending;

  // ---------------------------------------------------------------- adding
  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const title = draft.trim();
    if (!title || pending) return;

    setItems((prev) => [...prev, { id: PENDING_ID, title, done: false }]);
    try {
      const res = await fetch(`/api/lists/${listId}/todos`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const created = (await res.json()) as TodoItemInput;

      setItems((prev) => prev.map((t) => (t.id === PENDING_ID ? created : t)));
      setDraft("");
    } catch (err) {
      console.error(err);
      setItems((prev) => prev.filter((t) => t.id !== PENDING_ID));
    }
  }

  // ---------------------------------------------------------------- toggling
  async function handleToggle(item: TodoItemInput, done: boolean) {
    if (!Number.isInteger(item.id)) return; // pending — nothing to toggle yet
    try {
      const res = await fetch(`/api/todos/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ done }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setItems((prev) => prev.map((t) => (t.id === item.id ? { ...t, done } : t)));
    } catch (err) {
      console.error(err);
    }
  }

  // ---------------------------------------------------------------- deleting
  async function handleDelete(item: TodoItemInput) {
    if (!window.confirm(`Delete "${item.title}"?`)) return;
    const id = item.id === PENDING_ID ? PENDING_ID : item.id;
    setBusyIds((prev) => new Set(prev).add(id));
    try {
      if (id !== PENDING_ID) {
        const res = await fetch(`/api/todos/${id}`, { method: "DELETE" });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
      }
      setItems((prev) => prev.filter((t) => t.id !== id));
    } catch (err) {
      console.error(err);
    } finally {
      setBusyIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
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
            busy={busyIds.has(t.id)}
            onToggle={(done) => handleToggle(t, done)}
            onDelete={() => handleDelete(t)}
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
              <Loader2 className="-ml-0.5 size-4 animate-spin" /> Adding…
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
  busy: boolean;
  onToggle: (done: boolean) => void;
  onDelete: () => void;
}

function TodoRow({ item, busy, onToggle, onDelete }: RowProps) {
  return (
    <li className={cn(
      "group flex items-center gap-3 rounded-xl border px-4 py-3 transition-colors hover:border-primary/25",
      item.done && "opacity-70",
    )}>
      {/* done checkbox */}
      <Checkbox
        checked={item.done}
        onCheckedChange={(v) => onToggle(Boolean(v))}
        disabled={busy || Boolean(item.id === PENDING_ID)}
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
        disabled={busy}
        onClick={onDelete}
        className="shrink-0 opacity-70 transition hover:opacity-100 hover:text-destructive disabled:pointer-events-none"
      >
        {busy ? <Loader2 size={18} className="animate-spin" /> : <Trash2 size={18} />}
      </button>
    </li>
  );
}
