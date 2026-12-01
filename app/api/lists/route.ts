import { NextResponse } from "next/server";

import { createList, isNotFound } from "@/lib/db";

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const data = (body ?? {}) as { name?: unknown; firstTodo?: unknown };
  if (typeof data.name !== "string") {
    return NextResponse.json(
      { error: "name must be a string" },
      { status: 400 }
    );
  }

  try {
    const id = await createList({
      name: data.name,
      firstTodo:
        typeof data.firstTodo === "string" ? data.firstTodo : undefined,
    });
    return NextResponse.json({ id }, { status: 201 });
  } catch (err) {
    if (isNotFound(err)) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    // Empty name / any other validation failure.
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
