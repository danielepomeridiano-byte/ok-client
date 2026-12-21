export const MOCK_USER_COOKIE = "okclient_mock_user";
export const MOCK_TABLE_COOKIE_PREFIX = "okclient_mock_";

export interface MockUser {
  id: string;
  email: string;
  user_metadata: {
    full_name: string;
    preferred_language: string;
    phone?: string;
    avatar_url?: string;
  };
}

export interface MockDbAdapter {
  getRows: (table: string) => Record<string, unknown>[];
  setRows: (table: string, rows: Record<string, unknown>[]) => void;
}

export function parseMockUserCookie(raw: string | undefined): MockUser | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(decodeURIComponent(raw));
    if (parsed && typeof parsed.id === "string" && typeof parsed.email === "string") {
      return parsed as MockUser;
    }
    return null;
  } catch {
    return null;
  }
}

export function parseMockRowsCookie(raw: string | undefined): Record<string, unknown>[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(decodeURIComponent(raw));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function createMockQueryBuilder(table: string, db?: MockDbAdapter) {
  let operation: "select" | "insert" | "update" | "upsert" | "delete" = "select";
  let payloadData: unknown = null;
  let mutatedRows: Record<string, unknown>[] | null = null;
  const eqFilters: Array<[string, unknown]> = [];
  const neqFilters: Array<[string, unknown]> = [];
  const inFilters: Array<[string, unknown[]]> = [];
  let orderCol: string | null = null;
  let orderAsc = true;
  let limitCount: number | null = null;

  function matchesFilters(row: Record<string, unknown>): boolean {
    for (const [k, v] of eqFilters) {
      if (row[k] !== v) return false;
    }
    for (const [k, v] of neqFilters) {
      if (row[k] === v) return false;
    }
    for (const [k, arr] of inFilters) {
      if (!arr.includes(row[k])) return false;
    }
    return true;
  }

  function applyMutationIfNeeded(): Record<string, unknown>[] {
    if (mutatedRows !== null) return mutatedRows;

    const existing = db ? [...db.getRows(table)] : [];

    if (operation === "insert") {
      const items = Array.isArray(payloadData) ? payloadData : [payloadData];
      const inserted = items.map((item, idx) => {
        const record = (item && typeof item === "object" ? { ...item } : {}) as Record<string, unknown>;
        if (!record.id) {
          record.id = `${table.slice(0, 3)}-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`;
        }
        if (!record.created_at) {
          record.created_at = new Date().toISOString();
        }
        if (table === "clients" && !record.public_token) {
          record.public_token = `tok-${Math.random().toString(36).slice(2, 10)}`;
        }
        return record;
      });
      if (db) {
        db.setRows(table, [...inserted, ...existing]);
      }
      mutatedRows = inserted;
      return inserted;
    }

    if (operation === "upsert") {
      const items = Array.isArray(payloadData) ? payloadData : [payloadData];
      const next = [...existing];
      const affected: Record<string, unknown>[] = [];
      for (const item of items) {
        const record = (item && typeof item === "object" ? { ...item } : {}) as Record<string, unknown>;
        const idx = next.findIndex((r) => record.id && r.id === record.id);
        if (idx >= 0) {
          next[idx] = { ...next[idx], ...record };
          affected.push(next[idx]);
        } else {
          if (!record.id) {
            record.id = `${table.slice(0, 3)}-${Date.now()}`;
          }
          next.unshift(record);
          affected.push(record);
        }
      }
      if (db) db.setRows(table, next);
      mutatedRows = affected;
      return affected;
    }

    if (operation === "update") {
      const patch = (payloadData && typeof payloadData === "object" ? payloadData : {}) as Record<string, unknown>;
      const affected: Record<string, unknown>[] = [];
      const next = existing.map((row) => {
        if (matchesFilters(row)) {
          const updated = { ...row, ...patch };
          affected.push(updated);
          return updated;
        }
        return row;
      });
      if (db) db.setRows(table, next);
      mutatedRows = affected;
      return affected;
    }

    if (operation === "delete") {
      const deleted = existing.filter((row) => matchesFilters(row));
      const next = existing.filter((row) => !matchesFilters(row));
      if (db) db.setRows(table, next);
      mutatedRows = deleted;
      return deleted;
    }

    // select
    let rows = existing.filter(matchesFilters);
    if (table === "clients" && db) {
      const posts = db.getRows("posts");
      rows = rows.map((client) => ({
        ...client,
        posts: posts.filter((p) => p.client_id === client.id),
      }));
    }
    if (orderCol) {
      const col = orderCol;
      rows.sort((a, b) => {
        const av = String(a[col] ?? "");
        const bv = String(b[col] ?? "");
        return orderAsc ? av.localeCompare(bv) : bv.localeCompare(av);
      });
    }
    if (limitCount !== null) {
      rows = rows.slice(0, limitCount);
    }
    return rows;
  }

  const builder: Record<string, unknown> = {
    select: () => {
      if (operation === "select") {
        // already selecting
      }
      return builder;
    },
    insert: (data: unknown) => {
      operation = "insert";
      payloadData = data;
      return builder;
    },
    update: (data: unknown) => {
      operation = "update";
      payloadData = data;
      return builder;
    },
    upsert: (data: unknown) => {
      operation = "upsert";
      payloadData = data;
      return builder;
    },
    delete: () => {
      operation = "delete";
      return builder;
    },
    eq: (col: string, val: unknown) => {
      eqFilters.push([col, val]);
      return builder;
    },
    neq: (col: string, val: unknown) => {
      neqFilters.push([col, val]);
      return builder;
    },
    in: (col: string, vals: unknown[]) => {
      inFilters.push([col, vals]);
      return builder;
    },
    order: (col: string, opts?: { ascending?: boolean }) => {
      orderCol = col;
      orderAsc = opts?.ascending ?? true;
      return builder;
    },
    limit: (count: number) => {
      limitCount = count;
      return builder;
    },
    range: () => builder,
    single: () => {
      const rows = applyMutationIfNeeded();
      return Promise.resolve({ data: rows[0] ?? null, error: null });
    },
    maybeSingle: () => {
      const rows = applyMutationIfNeeded();
      return Promise.resolve({ data: rows[0] ?? null, error: null });
    },
    then: (resolve: (val: { data: Record<string, unknown>[]; error: null }) => void) => {
      const rows = applyMutationIfNeeded();
      return Promise.resolve({ data: rows, error: null }).then(resolve);
    },
  };

  return builder;
}

export function createMockSupabaseClient(
  getUser: () => Promise<MockUser | null>,
  onSignOut?: () => Promise<void>,
  db?: MockDbAdapter
) {
  return {
    auth: {
      getUser: async () => {
        const user = await getUser();
        return { data: { user }, error: null };
      },
      getSession: async () => {
        const user = await getUser();
        return { data: { session: user ? { user } : null }, error: null };
      },
      signOut: async () => {
        if (onSignOut) await onSignOut();
        return { error: null };
      },
    },
    from: (table: string) => createMockQueryBuilder(table, db),
  };
}
