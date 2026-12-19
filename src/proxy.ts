import { NextResponse, type NextRequest } from "next/server";
import {
  getAuthConfig,
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from "@/lib/auth";

function isPageNavigation(request: NextRequest): boolean {
  if (request.method !== "GET") return false;
  if (request.headers.has("next-action")) return false;
  return true;
}

export function proxy(request: NextRequest) {
  const configResult = getAuthConfig();
  if (configResult.status !== "ok") {
    return new NextResponse("Servicio no disponible", {
      status: 503,
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  }

  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = verifySessionToken(token, configResult.config);
  if (session) {
    return NextResponse.next();
  }

  if (isPageNavigation(request)) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  return NextResponse.json(
    { error: "Sesión no válida o caducada" },
    { status: 401 },
  );
}

export const config = {
  matcher: [
    "/((?!login(?:/|$)|_next/static|_next/image|favicon\\.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|map|txt|woff|woff2)$).*)",
  ],
};
