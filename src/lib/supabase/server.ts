import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { MARGIN_SCHEMA, supabaseEnv } from "./env";

/** Per-request server client scoped strictly to PostgreSQL schema `margin` (ADR 0003). */
export async function createClient() {
  await connection();
  const cookieStore = await cookies();
  const { url, key } = supabaseEnv();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return createServerClient<any, typeof MARGIN_SCHEMA>(url, key, {
    db: { schema: MARGIN_SCHEMA },
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll(toSet) {
        try {
          toSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Server Component renders cannot mutate cookies; proxy refreshes them.
        }
      },
    },
  });
}
