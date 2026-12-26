// Vercel Node function. Only the server configuration selects the persistent backend.
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
const fallback = "https://twiggy-genie.prabhjot-sin-5817.chatgpt.site";
const requestKeys = [
  "accept",
  "content-type",
  "authorization",
  "x-twiggy-session",
  "x-twiggy-browser",
  "mcp-protocol-version",
  "mcp-session-id",
  "last-event-id",
];
const replyKeys = [
  "content-type",
  "www-authenticate",
  "allow",
  "retry-after",
  "mcp-protocol-version",
  "mcp-session-id",
  "x-accel-buffering",
];
export function makeBridge(origin = fallback, send = fetch) {
  const backend = new URL(origin);
  if (backend.protocol !== "https:" || backend.href !== backend.origin + "/")
    throw Error("Expected a plain HTTPS backend origin");
  return async function bridge(req, res) {
    res.setHeader("Cache-Control", "private, no-store, no-transform");
    res.setHeader("X-Content-Type-Options", "nosniff");
    const fail = (status, error) => {
      if (res.headersSent) return res.destroy();
      res.statusCode = status;
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ error }));
    };
    const abort = new AbortController();
    res.once("close", () => abort.abort());
    try {
      const method = req.method;
      if (!["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD"].includes(method))
        return fail(405, "Unsupported method.");
      const host = req.headers.host;
      const protocol = /^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host) ? "http" : "https";
      const site = protocol + "://" + host;
      if (!host || host === backend.host) return fail(502, "Check backend configuration.");
      if (
        (req.headers.origin && req.headers.origin !== site) ||
        ["same-site", "cross-site"].includes(req.headers["sec-fetch-site"])
      )
        return fail(403, "Unexpected origin.");
      const url = new URL(req.url, site);
      const route = ["/api/bridge", "/api/bridge.js"].includes(url.pathname)
        ? url.searchParams.get("__route") || req.query?.__route
        : url.pathname.replace(/^\/(?:api\/)?/, "");
      url.searchParams.delete("__route");
      if (typeof route !== "string" || !/^[-a-zA-Z0-9_]+(?:\/[-a-zA-Z0-9_]+)*$/.test(route))
        return fail(404, "Unknown API route.");
      const target = new URL("/api/" + route, backend);
      target.search = url.search;
      const headers = new Headers();
      for (const key of requestKeys) if (req.headers[key]) headers.set(key, req.headers[key]);
      if (req.headers.origin) headers.set("origin", backend.origin);
      // Forward only Twiggy session cookies. Never relay platform identity headers.
      if (route !== "mcp" && route !== "eval/token" && !headers.has("authorization")) {
        const cookies = (req.headers.cookie || "")
          .split(/;\s*/)
          .filter((v) => /^twiggy(?:_guest)?=[a-f0-9]{64}$/.test(v));
        if (cookies.length) headers.set("cookie", cookies.join("; "));
      }
      let body;
      if (method !== "GET" && method !== "HEAD") {
        if (Number(req.headers["content-length"]) > 32768) return fail(413, "Request too large.");
        const chunks = [];
        let bytes = 0;
        for await (const chunk of req) {
          const piece = Buffer.from(chunk);
          if ((bytes += piece.length) > 32768) return fail(413, "Request too large.");
          chunks.push(piece);
        }
        if (bytes) body = Buffer.concat(chunks);
        else if (req.body != null)
          body =
            Buffer.isBuffer(req.body) || typeof req.body === "string"
              ? req.body
              : JSON.stringify(req.body);
        if (body && Buffer.byteLength(body) > 32768) return fail(413, "Request too large.");
      }
      const upstream = await send(target, {
        method,
        headers,
        body,
        signal: abort.signal,
        redirect: "manual",
      });
      if (upstream.status >= 300 && upstream.status < 400)
        return fail(502, "Unexpected API redirect.");
      res.statusCode = upstream.status;
      for (const k of replyKeys)
        if (upstream.headers.has(k)) res.setHeader(k, upstream.headers.get(k));
      const cookies = [];
      for (const cookie of upstream.headers.getSetCookie()) {
        const match = /^(twiggy(?:_guest)?)=([a-f0-9]{64}|);/i.exec(cookie);
        if (!match) continue;
        const life = /;\s*max-age=(\d+)/i.exec(cookie)?.[1];
        cookies.push(
          match[1] +
            "=" +
            match[2] +
            "; Path=/; HttpOnly; Secure; SameSite=Strict" +
            (!match[2] ? "; Max-Age=0" : life ? "; Max-Age=" + life : ""),
        );
      }
      if (cookies.length) res.setHeader("Set-Cookie", cookies);
      if (!upstream.body || method === "HEAD") return res.end();
      if (route === "health" && upstream.ok) {
        const health = await upstream.json();
        res.setHeader("Content-Type", "application/json");
        return res.end(JSON.stringify({ ...health, bearerMcpPath: "/mcp" }));
      }
      await pipeline(Readable.fromWeb(upstream.body), res);
    } catch {
      if (!abort.signal.aborted)
        fail(502, "Twiggy backend unavailable. Check your cart before retrying.");
    }
  };
}
export default makeBridge(process.env.TWIGGY_BACKEND_ORIGIN || fallback);
