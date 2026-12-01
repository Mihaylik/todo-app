"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function CreateListForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [firstTodo, setFirstTodo] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!name.trim() || pending) return;
    setPending(true);
    setError(null);
    try {
      const res = await fetch("/api/lists", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, firstTodo }),
      });
      if (res.status === 400) {
        setError("List name is required.");
        return;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as { id: number };
      router.push(`/lists/${data.id}`);
    } catch (err) {
      console.error(err);
      setError("Couldn't create the list. Please try again.");
      setPending(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-lg px-6 py-12">
      <form onSubmit={handleSubmit} noValidate>
        <h1 className="text-xl font-semibold tracking-tight">New list</h1>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
          Name your list, then add the first item you want to get done.
        </p>

        <div className="mt-6 space-y-4">
          <div className="space-y-2">
            <label htmlFor="list-name" className="text-sm font-medium leading-none">
              List name
            </label>
            <Input
              id="list-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Groceries, Project X…"
              autoFocus
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="first-todo" className="text-sm font-medium leading-none">
              First todo <span className="font-normal text-muted-foreground">(optional)</span>
            </label>
            <Input
              id="first-todo"
              value={firstTodo}
              onChange={(e) => setFirstTodo(e.target.value)}
              placeholder="What should this list start with?"
            />
          </div>

          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}

          <Button type="submit" disabled={!name.trim() || pending} className="w-full">
            {pending ? "Creating…" : (
              <>
                <Plus /> New list
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
