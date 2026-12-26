import express from "express";
import { once } from "node:events";
import { existsSync } from "node:fs";
import config from "../../vercel.json" with { type: "json" };
import live, { makeBridge } from "../../api/bridge.js";
import { fixture } from "./edge-fixture.mjs";
export async function host(publicBackend = false) {
  const service = publicBackend ? null : await fixture();
  const proxy = service ? makeBridge(service.url, service.fetch) : live;
  const server = express();
  server.disable("x-powered-by");
  server.use((req, res, next) => {
    const url = new URL(req.url, "http://localhost");
    const rule = config.rewrites.find(
      (r) =>
        r.source === url.pathname ||
        (r.source === "/api/:__route*" && url.pathname.startsWith("/api/")),
    );
    if (!rule) return next();
    const dest = new URL(
      rule.destination.replace(":__route", encodeURIComponent(url.pathname.slice(5))),
      url,
    );
    for (const [key, value] of url.searchParams) dest.searchParams.append(key, value);
    req.url = dest.pathname + dest.search;
    return proxy(req, res);
  });
  server.use(express.static(existsSync("dist/client/index.html") ? "dist/client" : "dist"));
  const http = server.listen(0, "127.0.0.1");
  await once(http, "listening");
  return {
    url: "http://127.0.0.1:" + http.address().port,
    close: async () => {
      http.close();
      http.closeAllConnections();
      await service?.close();
    },
  };
}
