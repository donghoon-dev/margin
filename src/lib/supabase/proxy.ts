import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { MARGIN_SCHEMA, supabaseEnv } from "./env";

const PUBLIC_PATHS = ["/sign-in", "/auth", "/privacy", "/changelog"];

export function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  const { url, key } = supabaseEnv();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const supabase = createServerClient<any, typeof MARGIN_SCHEMA>(url, key, {
    db: { schema: MARGIN_SCHEMA },
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(toSet, headers) {
        toSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        toSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers ?? {}).forEach(([k, v]) => response.headers.set(k, v));
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims?.sub);
  const { pathname, search } = request.nextUrl;

  if (!signedIn && !isPublicPath(pathname)) {
    const target = request.nextUrl.clone();
    target.pathname = "/sign-in";
    target.search = "";
    if (pathname !== "/" && pathname !== "/today") {
      target.searchParams.set("next", pathname + search);
    }
    return redirectWithCookies(target, response);
  }

  if (signedIn && pathname === "/sign-in") {
    const target = request.nextUrl.clone();
    target.pathname = "/today";
    target.search = "";
    return redirectWithCookies(target, response);
  }

  return response;
}

function redirectWithCookies(target: URL, from: NextResponse) {
  const res = NextResponse.redirect(target);
  from.cookies.getAll().forEach((c) => res.cookies.set(c));
  return res;
}
