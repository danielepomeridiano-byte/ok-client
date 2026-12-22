import { createMockSupabaseClient, type MockDbAdapter, type QuerySpec } from "./mock";
import { clearManagerAvatarCache } from "@/lib/avatarCache";
async function postData(body: unknown) {
  const res = await fetch("/api/data", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.error) throw new Error(json.error?.message ?? "Errore dati online");
  return json.data;
}
const adapter: MockDbAdapter = {
  execute: (table: string, spec: QuerySpec) => postData({ table, spec }),
  rpc: (name, args) => postData({ rpc: name, args }),
  upload: async (_path, file) => {
    const form = new FormData(); form.append("files", file);
    const res = await fetch("/api/messaging/upload", { method: "POST", body: form });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.attachments?.[0]?.url) throw new Error(json.error ?? "Upload fallito");
    return { publicUrl: json.attachments[0].url };
  },
};
export function createClient() {
  return createMockSupabaseClient(
    async () => { const res = await fetch("/api/auth/me"); const json = await res.json().catch(() => ({})); return json.user ?? null; },
    async () => { clearManagerAvatarCache(); await fetch("/api/auth/logout", { method: "POST" }); },
    adapter
  ) as any;
}
