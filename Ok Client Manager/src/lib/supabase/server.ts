import { cookies } from "next/headers";
import { createMockSupabaseClient, type MockDbAdapter } from "./mock";
import { deleteSession, executeDataQuery, reviewData, submitReview, userFromSession } from "@/lib/onlineBackend";
export async function createClient() {
  const cookieStore = await cookies();
  const token = cookieStore.get("okclient_session")?.value;
  const user = await userFromSession(token);
  const adapter: MockDbAdapter = {
    execute: (table, spec) => executeDataQuery(table, spec, user),
    rpc: async (name, args) => name === "get_client_review_data" ? reviewData(String(args.p_public_token ?? ""), args.p_post_id ? String(args.p_post_id) : null) : submitReview(String(args.p_public_token ?? ""), String(args.p_post_id ?? ""), String(args.p_status ?? ""), args.p_feedback as string | null),
  };
  return createMockSupabaseClient(async () => user, async () => deleteSession(token), adapter) as any;
}
