/**
 * Development only. Neon Auth's cookies are named `__Secure-…`, which Safari
 * refuses over plain http. That would make sign-in impossible on localhost in
 * Safari and from an iPhone on the same Wi-Fi. While running `next dev` we
 * store them under a plain name and translate on the way in and out.
 * Production never goes through this.
 */
export const DEV = process.env.NODE_ENV === "development";

export function incoming(headers: Headers) {
  const out = new Headers(headers);
  if (!DEV) return out;
  const cookie = out.get("cookie");
  if (cookie) out.set("cookie", cookie.replace(/(^|;\s*)dev-neon-auth/g, "$1__Secure-neon-auth"));
  // Neon Auth trusts localhost but not a LAN address.
  if (out.has("origin")) out.set("origin", "http://localhost:3002");
  return out;
}

export function outgoing<R extends Response>(res: R): R {
  if (!DEV) return res;
  const cookies = res.headers.getSetCookie();
  if (!cookies.length) return res;
  res.headers.delete("set-cookie");
  for (const c of cookies)
    res.headers.append("set-cookie", c.replace(/^__Secure-neon-auth/, "dev-neon-auth")
      .replace(/;\s*(Secure|Partitioned)/gi, "").replace(/SameSite=None/i, "SameSite=Lax"));
  return res;
}
