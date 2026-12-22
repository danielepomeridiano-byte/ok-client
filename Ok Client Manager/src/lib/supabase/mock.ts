export const MOCK_USER_COOKIE = "okclient_mock_user";
export const MOCK_TABLE_COOKIE_PREFIX = "okclient_mock_";
export interface MockUser {
  id: string;
  email: string;
  username?: string;
  role?: "manager" | "client";
  phone?: string;
  phoneVerified?: boolean;
  hasPassword?: boolean;
  accountBlocked?: boolean;
  user_metadata: {
    full_name: string;
    username?: string;
    role?: "manager" | "client";
    preferred_language: string;
    phone?: string;
    phone_verified?: boolean;
    avatar_url?: string;
  };
}
export interface QuerySpec { operation: "select"|"insert"|"update"|"upsert"|"delete"; payload?: unknown; eqFilters: Array<[string, unknown]>; neqFilters: Array<[string, unknown]>; inFilters: Array<[string, unknown[]]>; orderCol: string|null; orderAsc: boolean; limitCount: number|null; }
export interface MockDbAdapter { execute: (table: string, spec: QuerySpec) => Promise<Record<string, unknown>[]>; rpc?: (name: string, args: Record<string, unknown>) => Promise<unknown>; upload?: (path: string, file: File) => Promise<{ publicUrl: string }>; }
export function parseMockUserCookie(raw: string | undefined): MockUser | null { try { const p = raw ? JSON.parse(decodeURIComponent(raw)) : null; return p?.id && p?.email ? p : null; } catch { return null; } }
export function parseMockRowsCookie(raw: string | undefined): Record<string, unknown>[] { try { const p = raw ? JSON.parse(decodeURIComponent(raw)) : []; return Array.isArray(p) ? p : []; } catch { return []; } }
function createQueryBuilder(table: string, db?: MockDbAdapter) {
  const spec: QuerySpec = { operation: "select", eqFilters: [], neqFilters: [], inFilters: [], orderCol: null, orderAsc: true, limitCount: null };
  let promise: Promise<Record<string, unknown>[]> | null = null;
  const run = () => { promise ??= db ? db.execute(table, spec) : Promise.resolve([]); return promise; };
  const builder: Record<string, unknown> = {
    select: () => builder,
    insert: (data: unknown) => { spec.operation = "insert"; spec.payload = data; return builder; },
    update: (data: unknown) => { spec.operation = "update"; spec.payload = data; return builder; },
    upsert: (data: unknown) => { spec.operation = "upsert"; spec.payload = data; return builder; },
    delete: () => { spec.operation = "delete"; return builder; },
    eq: (c: string, v: unknown) => { spec.eqFilters.push([c, v]); return builder; },
    neq: (c: string, v: unknown) => { spec.neqFilters.push([c, v]); return builder; },
    in: (c: string, v: unknown[]) => { spec.inFilters.push([c, v]); return builder; },
    order: (c: string, o?: { ascending?: boolean }) => { spec.orderCol = c; spec.orderAsc = o?.ascending ?? true; return builder; },
    limit: (n: number) => { spec.limitCount = n; return builder; },
    range: () => builder,
    single: async () => { try { const rows = await run(); return { data: rows[0] ?? null, error: rows[0] ? null : { message: "Non trovato" } }; } catch (e) { return { data: null, error: { message: e instanceof Error ? e.message : "Errore" } }; } },
    maybeSingle: async () => { try { const rows = await run(); return { data: rows[0] ?? null, error: null }; } catch (e) { return { data: null, error: { message: e instanceof Error ? e.message : "Errore" } }; } },
    then: (resolve: (v: { data: Record<string, unknown>[]; error: null | { message: string } }) => void, reject?: (e: unknown) => void) => run().then((rows) => resolve({ data: rows, error: null }), (e) => resolve({ data: [], error: { message: e instanceof Error ? e.message : "Errore" } })).catch(reject),
  };
  return builder;
}
export function createMockSupabaseClient(getUser: () => Promise<MockUser | null>, onSignOut?: () => Promise<void>, db?: MockDbAdapter) {
  return {
    auth: {
      getUser: async () => ({ data: { user: await getUser() }, error: null }),
      getSession: async () => { const user = await getUser(); return { data: { session: user ? { user } : null }, error: null }; },
      signOut: async () => { if (onSignOut) await onSignOut(); return { error: null }; },
      signInWithPassword: async () => ({ data: { user: await getUser() }, error: null }),
      signUp: async () => ({ data: { user: await getUser() }, error: null }),
    },
    from: (table: string) => createQueryBuilder(table, db),
    rpc: async (name: string, args: Record<string, unknown>) => { try { return { data: db?.rpc ? await db.rpc(name, args) : null, error: null }; } catch (e) { return { data: null, error: { message: e instanceof Error ? e.message : "Errore" } }; } },
    storage: { from: () => ({
      upload: async (path: string, file: File) => { try { const r = db?.upload ? await db.upload(path, file) : { publicUrl: "" }; (globalThis as Record<string, unknown>)[`__okclient_upload_${path}`] = r.publicUrl; return { data: { path }, error: null }; } catch (e) { return { data: null, error: { message: e instanceof Error ? e.message : "Upload fallito" } }; } },
      getPublicUrl: (path: string) => ({ data: { publicUrl: String((globalThis as Record<string, unknown>)[`__okclient_upload_${path}`] ?? "") } }),
    }) },
  };
}
