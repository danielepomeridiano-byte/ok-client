import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import {
  MOCK_TABLE_COOKIE_PREFIX,
  MOCK_USER_COOKIE,
  createMockSupabaseClient,
  parseMockRowsCookie,
  parseMockUserCookie,
  type MockDbAdapter,
} from "./mock";

export async function createClient() {
  const cookieStore = await cookies();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    const serverDbAdapter: MockDbAdapter = {
      getRows: (table: string) =>
        parseMockRowsCookie(cookieStore.get(`${MOCK_TABLE_COOKIE_PREFIX}${table}`)?.value),
      setRows: (table: string, rows: Record<string, unknown>[]) => {
        try {
          cookieStore.set(
            `${MOCK_TABLE_COOKIE_PREFIX}${table}`,
            encodeURIComponent(JSON.stringify(rows.slice(0, 25))),
            { path: "/", maxAge: 604800 }
          );
        } catch {
          // Ignora in Server Component quando i cookie non possono essere modificati
        }
      },
    };

    return createMockSupabaseClient(
      async () => parseMockUserCookie(cookieStore.get(MOCK_USER_COOKIE)?.value),
      async () => {
        try {
          cookieStore.delete(MOCK_USER_COOKIE);
        } catch {
          // Ignora in Server Component quando i cookie non possono essere modificati
        }
      },
      serverDbAdapter
    ) as unknown as ReturnType<typeof createServerClient<any>>;
  }

  return createServerClient(
    url,
    key,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // Ignora in Server Component quando i cookie non possono essere modificati
          }
        },
      },
    }
  );
}
