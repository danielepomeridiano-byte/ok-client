import { createBrowserClient } from "@supabase/ssr";
import {
  MOCK_TABLE_COOKIE_PREFIX,
  MOCK_USER_COOKIE,
  createMockSupabaseClient,
  parseMockRowsCookie,
  parseMockUserCookie,
  type MockDbAdapter,
} from "./mock";

function readBrowserCookie(name: string): string | undefined {
  if (typeof document === "undefined") return undefined;
  const match = document.cookie
    .split("; ")
    .find((row) => row.startsWith(`${name}=`));
  return match ? match.split("=").slice(1).join("=") : undefined;
}

function getBrowserMockUser() {
  return Promise.resolve(parseMockUserCookie(readBrowserCookie(MOCK_USER_COOKIE)));
}

const browserDbAdapter: MockDbAdapter = {
  getRows: (table: string) => {
    if (typeof window === "undefined") return [];
    try {
      const raw = localStorage.getItem(`okclient_mock_db_${table}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return parseMockRowsCookie(readBrowserCookie(`${MOCK_TABLE_COOKIE_PREFIX}${table}`));
  },
  setRows: (table: string, rows: Record<string, unknown>[]) => {
    if (typeof window === "undefined") return;
    try {
      localStorage.setItem(`okclient_mock_db_${table}`, JSON.stringify(rows));
    } catch {
      // ignore
    }
    if (table === "clients" || table === "posts" || table === "profiles") {
      try {
        document.cookie = `${MOCK_TABLE_COOKIE_PREFIX}${table}=${encodeURIComponent(
          JSON.stringify(rows.slice(0, 25))
        )}; path=/; max-age=604800`;
      } catch {
        // ignore
      }
    }
  },
};

export function createClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    return createMockSupabaseClient(
      getBrowserMockUser,
      async () => {
        if (typeof document !== "undefined") {
          document.cookie = `${MOCK_USER_COOKIE}=; path=/; max-age=0`;
        }
      },
      browserDbAdapter
    ) as unknown as ReturnType<typeof createBrowserClient<any>>;
  }

  return createBrowserClient(url, key);
}
