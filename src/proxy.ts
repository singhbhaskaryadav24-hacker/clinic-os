import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const SUPER_ADMIN_ALIASES = new Set([
  "superadmin",
  "super_admin",
  "master",
  "master-admin",
  "master-controller",
  "mastercontrol",
  "master-control",
]);

function buildRedirect(request: NextRequest, pathname: string) {
  const url = request.nextUrl.clone();
  url.pathname = pathname;
  return NextResponse.redirect(url, 307);
}

/**
 * Normalizes trailing slashes, uppercase route segments, and common alternate
 * clinic/admin paths so browser navigation never hits a raw 404.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname === "/") {
    return NextResponse.next();
  }

  const normalized = pathname.replace(/\/+$/, "") || "/";
  const lower = normalized.toLowerCase();
  const segments = lower.split("/").filter(Boolean);

  if (segments.length === 0) {
    return NextResponse.next();
  }

  const [first, second, third] = segments;

  // Map super-admin aliases (e.g. /superadmin, /master, /super-admin/anything)
  if (SUPER_ADMIN_ALIASES.has(first) || (first === "super-admin" && segments.length > 1)) {
    return buildRedirect(request, "/super-admin");
  }

  // Map /admin/* variants (e.g. /admin/super-admin, /admin/sharma-clinic, /admin/sharma-clinic/admin)
  if (first === "admin" && segments.length >= 2) {
    if (SUPER_ADMIN_ALIASES.has(second) || second === "super-admin") {
      return buildRedirect(request, "/super-admin");
    }
    if (second === "staff") {
      return buildRedirect(request, "/dr-kanaujia/staff");
    }
    if (third === "staff") {
      return buildRedirect(request, `/${second}/staff`);
    }
    return buildRedirect(request, `/${second}/admin`);
  }

  // Map /clinic/<slug>/... shortcuts
  if (first === "clinic" && segments.length >= 2) {
    if (third === "admin" || third === "doctor" || third === "panel") {
      return buildRedirect(request, `/${second}/admin`);
    }
    if (third === "staff") {
      return buildRedirect(request, `/${second}/staff`);
    }
    return buildRedirect(request, `/${second}`);
  }

  // Map /<slug>/doctor or /<slug>/panel or nested /<slug>/admin/* or /<slug>/staff/*
  if (segments.length >= 2 && first !== "admin" && first !== "super-admin") {
    if (second === "doctor" || second === "panel") {
      return buildRedirect(request, `/${first}/admin`);
    }
    if (second === "admin" && segments.length > 2) {
      return buildRedirect(request, `/${first}/admin`);
    }
    if (second === "staff" && segments.length > 2) {
      return buildRedirect(request, `/${first}/staff`);
    }
  }

  // Redirect uppercase path segments cleanly to canonical lowercase
  if (normalized !== lower) {
    return buildRedirect(request, lower);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|_next/data|favicon\\.ico|.*\\.[a-zA-Z0-9]+$).*)",
  ],
};
