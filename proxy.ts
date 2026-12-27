import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_COOKIE, isSessionValid } from "@/lib/adminAuth";

/** Guards the clinic workspace and its data. Public booking routes are not listed here. */
export function proxy(request: NextRequest) {
  if (isSessionValid(request.cookies.get(ADMIN_COOKIE)?.value)) return NextResponse.next();

  const { pathname } = request.nextUrl;
  if (pathname === "/admin/login" || pathname === "/api/admin/session") return NextResponse.next();
  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Sign in to the clinic workspace first.", code: "UNAUTHORIZED" }, { status: 401 });
  }
  return NextResponse.redirect(new URL("/admin/login", request.url));
}

export const config = {
  matcher: [
    "/admin/:path*",
    "/api/admin/:path*",
    "/api/appointments/:path*",
    "/api/patients/:path*",
    "/api/doctors/:path*",
    "/api/packages/:path*",
    "/api/consents/:path*",
    "/api/export/:path*",
    "/api/workspace/:path*",
    "/api/photos/:path*",
  ],
};
