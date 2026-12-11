import { NextResponse, type NextRequest } from "next/server"
import { SESSION_COOKIE, verifySessionToken } from "@/lib/session-token"

/**
 * Optimistic gate: send anyone without a valid session to the PIN screen.
 * Every data read and server action checks the session again on its own.
 */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl
  const authed = await verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value)

  if (pathname === "/login") {
    return authed ? NextResponse.redirect(new URL("/", request.url)) : NextResponse.next()
  }
  if (!authed) {
    const url = new URL("/login", request.url)
    if (pathname !== "/") url.searchParams.set("next", pathname + search)
    return NextResponse.redirect(url)
  }
  return NextResponse.next()
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|icon|apple-icon|.*\.(?:png|svg|ico|webp)$).*)"],
}
