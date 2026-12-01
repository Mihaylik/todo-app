import { NextResponse } from "next/server";

import { deleteTodo, isNotFound, setTodoDone } from "@/lib/db";

interface RouteContext {
  params: Promise<{ id: string }>;
}

function parseId(raw: string): number | null {
  const n = Number(raw);
  return Number.isInteger(n) ? n : null;
}

export async function PATCH(req: Request, ctx: RouteContext) {
  const { id } = await ctx.params;
  const todoId = parseId(id);
  if (todoId === null) {
    return NextResponse.json({ error: "Invalid todo id" }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const data = (body ?? {}) as { done?: unknown };
  if (typeof data.done !== "boolean") {
    return NextResponse.json(
      { error: "done must be a boolean" },
      { status: 400 }
    );
  }

  try {
    const todo = await setTodoDone(todoId, data.done);
    return NextResponse.json(todo);
  } catch (err) {
    if (isNotFound(err)) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    throw err;
  }
}

export async function DELETE(_req: Request, ctx: RouteContext) {
  const { id } = await ctx.params;
  const todoId = parseId(id);
  if (todoId === null) {
    return NextResponse.json({ error: "Invalid todo id" }, { status: 400 });
  }

  try {
    await deleteTodo(todoId);
    return new Response(null, { status: 204 });
  } catch (err) {
    if (isNotFound(err)) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    throw err;
  }
}
