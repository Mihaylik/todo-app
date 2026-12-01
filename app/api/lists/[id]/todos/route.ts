import { NextResponse } from "next/server";

import { addTodo, isNotFound } from "@/lib/db";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(req: Request, ctx: RouteContext) {
  const { id } = await ctx.params;
  const listId = Number(id);
  if (!Number.isInteger(listId)) return NextResponse.json(
    { error: "Invalid list id" },
    { status: 400 }
  );

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const data = (body ?? {}) as { title?: unknown };
  if (typeof data.title !== "string") {
    return NextResponse.json(
      { error: "title must be a string" },
      { status: 400 }
    );
  }

  try {
    const todo = await addTodo(listId, data.title);
    return NextResponse.json(todo, { status: 201 });
  } catch (err) {
    if (isNotFound(err)) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
