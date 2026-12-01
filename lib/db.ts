import { mkdirSync } from "node:fs";
import path from "node:path";

import { createClient, type Client, type Row } from "@libsql/client";

export interface ListSummary {
  id: number;
  name: string;
  openCount: number;
}

export interface TodoItem {
  id: number;
  listId: number;
  title: string;
  done: boolean;
  createdAt: string;
}

// In production (Vercel) the database lives on Turso; set TURSO_DATABASE_URL
// and TURSO_AUTH_TOKEN. Locally, without them, a SQLite file in ./data is used.
function makeClient(): Client {
  const url = process.env.TURSO_DATABASE_URL;
  if (url) {
    return createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN });
  }
  if (process.env.VERCEL) {
    throw new Error(
      "TURSO_DATABASE_URL is not set. Add it (and TURSO_AUTH_TOKEN) in the Vercel project's environment variables."
    );
  }
  mkdirSync(path.join(process.cwd(), "data"), { recursive: true });
  return createClient({ url: "file:data/todo.db" });
}

let client: Client | null = null;
let ready: Promise<Client> | null = null;

function getDb(): Promise<Client> {
  if (!ready) {
    ready = (async () => {
      client = makeClient();
      await client.batch(
        [
          `CREATE TABLE IF NOT EXISTS lists (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
          )`,
          `CREATE TABLE IF NOT EXISTS todos (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            list_id INTEGER NOT NULL REFERENCES lists(id) ON DELETE CASCADE,
            title TEXT NOT NULL,
            done INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
          )`,
          `CREATE INDEX IF NOT EXISTS idx_todos_list_id ON todos(list_id)`,
        ],
        "write"
      );
      return client;
    })().catch((err) => {
      ready = null; // allow a retry on the next request
      throw err;
    });
  }
  return ready;
}

class NotFoundError extends Error {}

function notFound(): never {
  throw new NotFoundError("not found");
}

export function isNotFound(err: unknown): boolean {
  return err instanceof NotFoundError;
}

// ---------------------------------------------------------------- lists

const LIST_WITH_OPEN_COUNT = `
  SELECT l.id AS id, l.name AS name,
         (SELECT COUNT(*) FROM todos t WHERE t.list_id = l.id AND t.done = 0) AS openCount
  FROM lists l
`;

export async function getLists(): Promise<ListSummary[]> {
  const db = await getDb();
  const { rows } = await db.execute(`${LIST_WITH_OPEN_COUNT} ORDER BY l.id DESC`);
  return rows.map((r) => ({
    id: Number(r.id),
    name: String(r.name),
    openCount: Number(r.openCount),
  }));
}

export async function getList(
  id: number
): Promise<(ListSummary & { createdAt: string }) | null> {
  const db = await getDb();
  const { rows } = await db.execute({
    sql: `${LIST_WITH_OPEN_COUNT} WHERE l.id = ?`,
    args: [id],
  });
  const row = rows[0];
  if (!row) return null;
  const created = await db.execute({
    sql: `SELECT created_at FROM lists WHERE id = ?`,
    args: [id],
  });
  return {
    id: Number(row.id),
    name: String(row.name),
    openCount: Number(row.openCount),
    createdAt: String(created.rows[0]?.created_at ?? ""),
  };
}

export async function createList(input: {
  name: string;
  firstTodo?: string | null;
}): Promise<number> {
  const name = input.name.trim();
  if (!name) throw new Error("list name is required");
  const firstTitle = (input.firstTodo ?? "").trim() || undefined;

  const db = await getDb();
  const tx = await db.transaction("write");
  try {
    const listResult = await tx.execute({
      sql: `INSERT INTO lists (name) VALUES (?)`,
      args: [name],
    });
    const id = Number(listResult.lastInsertRowid);
    if (firstTitle !== undefined) {
      await tx.execute({
        sql: `INSERT INTO todos (list_id, title) VALUES (?, ?)`,
        args: [id, firstTitle],
      });
    }
    await tx.commit();
    return id;
  } catch (err) {
    await tx.rollback();
    throw err;
  } finally {
    tx.close();
  }
}

export async function deleteList(id: number): Promise<void> {
  const db = await getDb();
  // Delete todos explicitly: foreign-key cascades aren't guaranteed to be
  // enabled on every remote connection.
  const [, result] = await db.batch(
    [
      { sql: `DELETE FROM todos WHERE list_id = ?`, args: [id] },
      { sql: `DELETE FROM lists WHERE id = ?`, args: [id] },
    ],
    "write"
  );
  if (result.rowsAffected === 0) notFound();
}

// ---------------------------------------------------------------- todos

const TODO_COLUMNS = `id, list_id, title, done, created_at`;

function mapTodo(row: Row): TodoItem {
  return {
    id: Number(row.id),
    listId: Number(row.list_id),
    title: String(row.title),
    done: Boolean(Number(row.done)),
    createdAt: String(row.created_at),
  };
}

async function getTodo(db: Client, id: number): Promise<TodoItem> {
  const { rows } = await db.execute({
    sql: `SELECT ${TODO_COLUMNS} FROM todos WHERE id = ?`,
    args: [id],
  });
  if (!rows[0]) notFound();
  return mapTodo(rows[0]);
}

export async function getTodos(listId: number): Promise<TodoItem[]> {
  const db = await getDb();
  const { rows } = await db.execute({
    sql: `SELECT ${TODO_COLUMNS} FROM todos WHERE list_id = ? ORDER BY id ASC`,
    args: [listId],
  });
  return rows.map(mapTodo);
}

export async function addTodo(listId: number, titleRaw: string): Promise<TodoItem> {
  const title = titleRaw.trim();
  if (!title) throw new Error("todo title is required");
  const db = await getDb();
  const list = await db.execute({
    sql: `SELECT id FROM lists WHERE id = ?`,
    args: [listId],
  });
  if (list.rows.length === 0) notFound();
  const insertResult = await db.execute({
    sql: `INSERT INTO todos (list_id, title) VALUES (?, ?)`,
    args: [listId, title],
  });
  return getTodo(db, Number(insertResult.lastInsertRowid));
}

export async function setTodoDone(id: number, done: boolean): Promise<TodoItem> {
  const db = await getDb();
  const updateResult = await db.execute({
    sql: `UPDATE todos SET done = ? WHERE id = ?`,
    args: [done ? 1 : 0, id],
  });
  if (updateResult.rowsAffected === 0) notFound();
  return getTodo(db, id);
}

export async function toggleTodo(id: number): Promise<TodoItem> {
  const db = await getDb();
  const current = await getTodo(db, id);
  return setTodoDone(id, !current.done);
}

export async function deleteTodo(id: number): Promise<void> {
  const db = await getDb();
  const result = await db.execute({
    sql: `DELETE FROM todos WHERE id = ?`,
    args: [id],
  });
  if (result.rowsAffected === 0) notFound();
}
