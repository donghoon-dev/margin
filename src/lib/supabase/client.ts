import { createBrowserClient } from "@supabase/ssr";
import { MARGIN_SCHEMA, supabaseEnv } from "./env";

/** Browser client: used to start the Google OAuth PKCE redirect. */
export function createClient() {
  const { url, key } = supabaseEnv();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return createBrowserClient<any, typeof MARGIN_SCHEMA>(url, key, {
    db: { schema: MARGIN_SCHEMA },
  });
}
