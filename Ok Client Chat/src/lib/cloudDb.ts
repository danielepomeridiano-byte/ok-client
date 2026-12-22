import { getCloudflareContext } from "@opennextjs/cloudflare";

export interface D1Result<T = Record<string, unknown>> {
  results?: T[];
  meta?: { changes?: number };
}

export interface D1Statement {
  bind(...values: unknown[]): D1Statement;
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  run(): Promise<unknown>;
}

export interface D1DatabaseLike {
  prepare(query: string): D1Statement;
  batch(statements: D1Statement[]): Promise<unknown>;
}

interface TestRuntimeOverride {
  db?: D1DatabaseLike;
  env?: Record<string, string | undefined>;
}

function getTestOverride(): TestRuntimeOverride | undefined {
  return (globalThis as Record<string, unknown>).__okclient_test_runtime as
    | TestRuntimeOverride
    | undefined;
}

export function setTestRuntimeOverride(override?: TestRuntimeOverride): void {
  const g = globalThis as Record<string, unknown>;
  if (!override) {
    delete g.__okclient_test_runtime;
  } else {
    g.__okclient_test_runtime = override;
  }
}

export async function getRuntimeEnvVar(name: string): Promise<string | undefined> {
  const override = getTestOverride();
  if (override?.env && name in override.env) {
    return override.env[name];
  }
  try {
    const { env } = await getCloudflareContext({ async: true });
    const val = (env as Record<string, unknown>)[name];
    if (typeof val === "string" && val.length > 0) return val;
  } catch {
    // Fallback to process.env outside Workers runtime
  }
  const procVal = typeof process !== "undefined" ? process.env?.[name] : undefined;
  return procVal && procVal.length > 0 ? procVal : undefined;
}

export async function getDb(): Promise<D1DatabaseLike> {
  const override = getTestOverride();
  if (override?.db) return override.db;
  const { env } = await getCloudflareContext({ async: true });
  const db = (env as Record<string, unknown>).DB as D1DatabaseLike | undefined;
  if (!db) throw new Error("Database online non configurato (binding DB mancante).");
  return db;
}

export async function listRecords<T>(collection: string): Promise<T[]> {
  const db = await getDb();
  const { results } = await db
    .prepare("SELECT data FROM records WHERE collection = ? ORDER BY sort_key ASC, updated_at ASC")
    .bind(collection)
    .all<{ data: string }>();
  return (results ?? []).map((row) => JSON.parse(row.data) as T);
}

export async function listRecordsWithIds<T>(
  collection: string
): Promise<Array<{ id: string; data: T }>> {
  const db = await getDb();
  const { results } = await db
    .prepare("SELECT id, data FROM records WHERE collection = ? ORDER BY sort_key ASC, updated_at ASC")
    .bind(collection)
    .all<{ id: string; data: string }>();
  return (results ?? []).map((row) => ({
    id: row.id,
    data: JSON.parse(row.data) as T,
  }));
}

export async function replaceRecords<T>(
  collection: string,
  rows: T[],
  idOf: (row: T, index: number) => string,
  sortOf?: (row: T) => string
): Promise<void> {
  const db = await getDb();
  const statements: D1Statement[] = [
    db.prepare("DELETE FROM records WHERE collection = ?").bind(collection),
  ];
  rows.forEach((row, index) => {
    statements.push(
      db
        .prepare(
          "INSERT INTO records (collection, id, owner, sort_key, data, updated_at) VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)"
        )
        .bind(
          collection,
          idOf(row, index),
          null,
          sortOf?.(row) ?? String(index).padStart(12, "0"),
          JSON.stringify(row)
        )
    );
  });
  await db.batch(statements);
}

export async function putRecord(
  collection: string,
  id: string,
  data: unknown,
  sortKey?: string,
  owner?: string | null
): Promise<void> {
  const db = await getDb();
  await db
    .prepare(
      "INSERT INTO records (collection, id, owner, sort_key, data, updated_at) VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP) ON CONFLICT(collection, id) DO UPDATE SET owner = COALESCE(excluded.owner, records.owner), sort_key = excluded.sort_key, data = excluded.data, updated_at = CURRENT_TIMESTAMP"
    )
    .bind(collection, id, owner ?? null, sortKey ?? id, JSON.stringify(data))
    .run();
}

export async function getRecord<T>(collection: string, id: string): Promise<T | null> {
  const db = await getDb();
  const row = await db
    .prepare("SELECT data FROM records WHERE collection = ? AND id = ?")
    .bind(collection, id)
    .first<{ data: string }>();
  return row ? (JSON.parse(row.data) as T) : null;
}

export async function deleteRecord(collection: string, id: string): Promise<void> {
  const db = await getDb();
  await db
    .prepare("DELETE FROM records WHERE collection = ? AND id = ?")
    .bind(collection, id)
    .run();
}

export interface BatchPutItem {
  collection: string;
  id: string;
  data: unknown;
  sortKey?: string;
  owner?: string | null;
}

const D1_BATCH_CHUNK_SIZE = 80;

export function buildPutStatement(
  db: D1DatabaseLike,
  item: BatchPutItem
): D1Statement {
  return db
    .prepare(
      "INSERT INTO records (collection, id, owner, sort_key, data, updated_at) VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP) ON CONFLICT(collection, id) DO UPDATE SET owner = COALESCE(excluded.owner, records.owner), sort_key = excluded.sort_key, data = excluded.data, updated_at = CURRENT_TIMESTAMP"
    )
    .bind(
      item.collection,
      item.id,
      item.owner ?? null,
      item.sortKey ?? item.id,
      JSON.stringify(item.data)
    );
}

export function buildDeleteStatement(
  db: D1DatabaseLike,
  collection: string,
  id: string
): D1Statement {
  return db
    .prepare("DELETE FROM records WHERE collection = ? AND id = ?")
    .bind(collection, id);
}

export async function runBatchStatements(
  db: D1DatabaseLike,
  statements: D1Statement[]
): Promise<void> {
  if (statements.length === 0) return;
  if (statements.length === 1) {
    await statements[0].run();
    return;
  }
  for (let i = 0; i < statements.length; i += D1_BATCH_CHUNK_SIZE) {
    await db.batch(statements.slice(i, i + D1_BATCH_CHUNK_SIZE));
  }
}

export async function batchPutRecords(items: BatchPutItem[]): Promise<void> {
  if (items.length === 0) return;
  const db = await getDb();
  const statements = items.map((item) => buildPutStatement(db, item));
  await runBatchStatements(db, statements);
}

export async function batchDeleteRecords(
  items: Array<{ collection: string; id: string }>
): Promise<void> {
  if (items.length === 0) return;
  const db = await getDb();
  const statements = items.map((item) =>
    buildDeleteStatement(db, item.collection, item.id)
  );
  await runBatchStatements(db, statements);
}

export interface CollectionAggregateRow {
  collection: string;
  cnt: number;
  max_upd: string | null;
  total_len: number;
}

export async function getCollectionsSummary(
  collections: string[]
): Promise<CollectionAggregateRow[]> {
  if (collections.length === 0) return [];
  const db = await getDb();
  const placeholders = collections.map(() => "?").join(", ");
  const { results } = await db
    .prepare(
      `SELECT collection, COUNT(*) AS cnt, MAX(updated_at) AS max_upd, COALESCE(SUM(LENGTH(data)), 0) AS total_len FROM records WHERE collection IN (${placeholders}) GROUP BY collection ORDER BY collection ASC`
    )
    .bind(...collections)
    .all<CollectionAggregateRow>();
  return results ?? [];
}

export interface UniqueKeyClaimResult {
  ok: boolean;
  ownerId?: string;
}

/**
 * Atomic uniqueness reservation backed by SQLite PRIMARY KEY(collection, id).
 * Uses INSERT OR IGNORE + read-back verification so concurrent races on the same
 * normalized email/username/phone can only succeed for a single accountId.
 */
export async function claimUniqueKey(
  collection: string,
  key: string,
  accountId: string,
  meta?: Record<string, unknown>
): Promise<UniqueKeyClaimResult> {
  const db = await getDb();
  const payload = JSON.stringify({
    accountId,
    key,
    ...(meta ?? {}),
    updatedAt: new Date().toISOString(),
  });
  await db
    .prepare(
      "INSERT OR IGNORE INTO records (collection, id, owner, sort_key, data, updated_at) VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)"
    )
    .bind(collection, key, accountId, key, payload)
    .run();
  const current = await getRecord<{ accountId?: string }>(collection, key);
  if (current?.accountId === accountId) {
    return { ok: true, ownerId: accountId };
  }
  return { ok: false, ownerId: current?.accountId };
}

export async function deleteUniqueKeyIfOwned(
  collection: string,
  key: string,
  accountId: string
): Promise<void> {
  if (!key) return;
  const current = await getRecord<{ accountId?: string }>(collection, key);
  if (current?.accountId === accountId) {
    await deleteRecord(collection, key);
  }
}
