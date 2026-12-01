import { NextResponse } from "next/server";

import { deleteList, isNotFound } from "@/lib/db";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function DELETE(_req: Request, ctx: RouteContext) {
  const { id } = await ctx.params;
  const listId = Number(id);
  if (!Number.isInteger(listId)) return NextResponse.json(
    { error: "Invalid list id" },
    { status: 400 }
  );

  try {
    await deleteList(listId);
    return new Response(null, { status: 204 });
  } catch (err) {
    if (isNotFound(err)) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    throw err;
  }
}
