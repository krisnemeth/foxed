import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth-server";
import { incoming, outgoing } from "@/lib/dev-cookies";

const guard = auth.middleware({ loginUrl: "/auth/sign-in", publicRoutes: ["/", "/lab"] });

export default async function proxy(request: NextRequest) {
  const headers = incoming(request.headers);
  // API routes answer 401 themselves; a redirect to a login page would confuse fetch().
  if (request.nextUrl.pathname.startsWith("/api/")) return NextResponse.next({ request: { headers } });
  return outgoing(await guard(new NextRequest(request.url, { headers, method: request.method })));
}

export const config = {
  matcher: ["/((?!_next/|icon|apple-icon|manifest.webmanifest|favicon.ico|samples/|iphone.webp|emblems.svg|pdfjs/|ocr/|stipple/).*)"],
};
