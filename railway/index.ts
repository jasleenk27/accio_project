// Public API for the Twiggy Genie web app. The upstream is fixed and handles all
// identity, per-user validation, order approvals, rate limiting and D1 storage.
const site = "https://twiggy-genie.prabhjot-sin-5817.chatgpt.site";
const originHeaders = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
const failure = (status:number, error:string) => Response.json({error}, {status, headers: originHeaders});
Bun.serve({
  port: Number(Bun.env.PORT || 3000),
  idleTimeout: 120,
  maxRequestBodySize: 32768,
  async fetch(request:Request) {
    const url = new URL(request.url);
    const {pathname, search} = url;
    const method = request.method;
    if ((pathname === "/" || pathname === "/index.html") && (method === "GET" || method === "HEAD")) {
      // Keep the browser at the canonical site for sign-in, guest cookies and cart recovery.
      return Response.redirect(site + "/", 302);
    }
    const origin = request.headers.get("origin");
    if (origin && origin !== "https://" + Bun.env.RAILWAY_PUBLIC_DOMAIN && origin !== site) {
      return failure(403,"Unexpected origin.");
    }
    if (request.headers.get("sec-fetch-site") === "cross-site") return failure(403,"Unexpected origin.");
    if (pathname !== "/health" && pathname !== "/mcp" && !/^\/api\/[a-zA-Z0-9_/.-]+$/.test(pathname)) {
      return failure(404,"Unknown route.");
    }
    if (!["GET","HEAD","POST","PUT","PATCH","DELETE"].includes(method)) return failure(405,"Unsupported method.");
    const target = new URL(site);
    target.pathname = pathname === "/mcp" ? "/api/mcp" : pathname;
    target.search = search;
    const headers = new Headers();
    for (const key of ["authorization","content-type","accept","mcp-protocol-version","mcp-session-id","last-event-id","x-twiggy-session"]) {
      const value = request.headers.get(key);
      if (value) headers.set(key,value);
    }
    try {
      const body = request.body === null ? undefined : await request.arrayBuffer();
      if (body && body.byteLength > 32768) return failure(413,"Request too large.");
      const reply = await fetch(target, { method, headers, body, signal:request.signal, redirect:"manual" });
      if (reply.status >= 300 && reply.status < 400) return failure(502,"Unexpected upstream redirect.");
      if (method === "GET" && ["/health","/api/health"].includes(pathname) && reply.ok) {
        return Response.json({ ...await reply.json(), bearerMcpPath:"/mcp" }, {headers:originHeaders});
      }
      const outgoing = new Headers(originHeaders);
      for (const key of ["content-type","www-authenticate","mcp-session-id","mcp-protocol-version","retry-after","allow","x-accel-buffering"]) {
        const value = reply.headers.get(key);
        if (value) outgoing.set(key,value);
      }
      return new Response(reply.body, {status:reply.status, headers:outgoing});
    } catch {
      return failure(502, "The Twiggy API is temporarily unavailable.");
    }
  }
});
