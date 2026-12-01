import { mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync, type StatementSync } from "node:sqlite";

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

const dataDir = path.join(process.cwd(), "data");
mkdirSync(dataDir, { recursive: true });

let db: DatabaseSync | null = null;

function getDb(): DatabaseSync {
  if (!db) {
    db = new DatabaseSync(path.join(dataDir, "todo.db"));
    db.exec("PRAGMA journal_mode = WAL");
    db.exec("PRAGMA foreign_keys = ON");
    db.exec(`
      CREATE TABLE IF NOT EXISTS lists (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
      );
      CREATE TABLE IF NOT EXISTS todos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        list_id INTEGER NOT NULL REFERENCES lists(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        done INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
      );
      CREATE INDEX IF NOT EXISTS idx_todos_list_id ON todos(list_id);
    `);
  }
  return db;
}

function prepare(sql: string): StatementSync {
  return getDb().prepare(sql);
}

function tx<T>(fn: () => T): T {
  const d = getDb();
  d.exec("BEGIN");
  try {
    const result = fn();
    d.exec("COMMIT");
    return result;
  } catch (err) {
    d.exec("ROLLBACK");
    throw err;
  }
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

export function getLists(): ListSummary[] {
  const rows = prepare(`${LIST_WITH_OPEN_COUNT} ORDER BY l.id DESC`).all();
  return rows as unknown as ListSummary[];
}

export function getList(id: number): (ListSummary & { createdAt: string }) | null {
  const row = prepare(
    `SELECT id, name, created_at AS createdAt FROM lists WHERE id = ?`
  ).get(id);
  return (row ?? null) as (ListSummary & { createdAt: string }) | null;
}

export function createList(input: {
  name: string;
  firstTodo?: string | null;
}): number {
  const name = input.name.trim();
  if (!name) throw new Error("list name is required");
  const firstTitle = (input.firstTodo ?? "").trim() || undefined;

  return tx(() => {
    const insertList = prepare(`INSERT INTO lists (name) VALUES (?)`);
    const listResult = insertList.run(name);
    const id = Number(listResult.lastInsertRowid);
    if (firstTitle !== undefined) {
      prepare(`INSERT INTO todos (list_id, title) VALUES (?, ?)`).run(
        id,
        firstTitle
      );
    }
    return id;
  });
}

export function deleteList(id: number): void {
  tx(() => {
    const result = prepare(`DELETE FROM lists WHERE id = ?`).run(id);
    if (result.changes === 0) notFound();
  });
}

// ---------------------------------------------------------------- todos

function mapTodo(row: Record<string, unknown>): TodoItem {
  return {
    id: Number(row.id),
    listId: Number(row.list_id),
    title: String(row.title),
    done: Boolean(row.done),
    createdAt: String(row.created_at),
  };
}

export function getTodos(listId: number): TodoItem[] {
  const rows = prepare(
    `SELECT id, list_id, title, done, created_at FROM todos WHERE list_id = ? ORDER BY id ASC`
  ).all(listId);
  return (rows as Record<string, unknown>[]).map(mapTodo);
}

export function addTodo(listId: number, titleRaw: string): TodoItem {
  const title = titleRaw.trim();
  if (!title) throw new Error("todo title is required");
  const result = prepare(`SELECT id FROM lists WHERE id = ?`).get(listId);
  if (result === undefined) notFound();
  const insertResult = prepare(
    `INSERT INTO todos (list_id, title) VALUES (?, ?)`
  ).run(listId, title);
  const row = prepare(
    `SELECT id, list_id, title, done, created_at FROM todos WHERE id = ?`
  ).get(Number(insertResult.lastInsertRowid));
  if (row === undefined) notFound();
  return mapTodo(row as Record<string, unknown>);
}

export function setTodoDone(id: number, done: boolean): TodoItem {
  const flag = done ? 1 : 0;
  const updateResult = prepare(`UPDATE todos SET done = ? WHERE id = ?`).run(
    flag,
    id
  );
  if (updateResult.changes === 0) notFound();
  const row = prepare(
    `SELECT id, list_id, title, done, created_at FROM todos WHERE id = ?`
  ).get(id);
  if (row === undefined) notFound();
  return mapTodo(row as Record<string, unknown>);
}

export function toggleTodo(id: number): TodoItem {
  const current = prepare(`SELECT done FROM todos WHERE id = ?`).get(id);
  if (current === undefined) notFound();
  return setTodoDone(id, !Boolean(current.done));
}

export function deleteTodo(id: number): void {
  const result = prepare(`DELETE FROM todos WHERE id = ?`).run(id);
  if (result.changes === 0) notFound();
}
