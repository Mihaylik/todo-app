import { notFound } from "next/navigation";

import { TodoPanel, type TodoItemInput } from "@/components/todo-panel";
import { getList, getTodos } from "@/lib/db";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function ListPage({ params }: PageProps) {
  const { id } = await params;
  const listId = Number(id);
  if (!Number.isInteger(listId)) notFound();

  const list = await getList(listId);
  if (list === null) notFound();

  const todos: TodoItemInput[] = (await getTodos(listId)).map((t) => ({
    id: t.id,
    title: t.title,
    done: t.done,
  }));

  return (
    <TodoPanel listId={listId} listName={list.name} todos={todos} />
  );
}
