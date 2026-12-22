import { createMockSupabaseClient, type MockDbAdapter } from "./mock";
import { executeDataQuery } from "@/lib/onlineBackend";
export function createAdminClient() {
  const adapter: MockDbAdapter = { execute: (table, spec) => executeDataQuery(table, spec, null, true) };
  return createMockSupabaseClient(async () => null, undefined, adapter) as any;
}
