import { commerceRoute, restReply, chatInput } from "./contract.mjs";
import { groupCommand } from "./groups.mjs";
import { watchOrder, eventHeaders } from "./events.mjs";
import { limiter } from "./limits.mjs";
import { annotations } from "./core.mjs";
import { accountRoutes } from "./auth.mjs";
import { existsSync } from "node:fs";
import { modelPath, localModel } from "./model.mjs";
import { createAgent } from "./agent.mjs";
import express from "express";
import { fileURLToPath, pathToFileURL } from "node:url";
import { z } from "zod";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { commerce, Problem, tools } from "./commerce.mjs";
import { cities, dishes, restaurants } from "./catalog.mjs";
import { respond } from "./genie.mjs";

function safeMessage(e) {
  if (e instanceof Problem) return e.message;
  if (e instanceof z.ZodError)
    return e.issues
      .map((i) => i.path.join(".") + " " + i.message)
      .join(", ")
      .slice(0, 280);
  console.error("Request failed", e.name);
  return "Request failed. Try again.";
}
function serverFor(shop, token) {
  const server = new McpServer({ name: "twiggy-commerce", version: "1.0.0" });
  for (const [name, def] of Object.entries(tools)) {
    server.registerTool(
      name,
      {
        description: def.description,
        inputSchema: def.schema,
        outputSchema: def.outputSchema,
        annotations: annotations(name),
      },
      async (args) => {
        try {
          const data = shop.execute(token, name, args);
          return {
            content: [{ type: "text", text: JSON.stringify(data) }],
            structuredContent: data,
          };
        } catch (e) {
          return { isError: true, content: [{ type: "text", text: safeMessage(e) }] };
        }
      },
    );
  }
  return server;
}
export async function connectMcp(url, token) {
  const client = new Client({ name: "twiggy-genie", version: "1.0.0" });
  const http = new StreamableHTTPClientTransport(new URL("/mcp", url), {
    requestInit: { headers: { authorization: "Bearer " + token } },
  });
  await client.connect(http);
  return client;
}
const staticPath = fileURLToPath(
  new URL(
    existsSync(new URL("../dist/client/index.html", import.meta.url))
      ? "../dist/client"
      : "../dist",
    import.meta.url,
  ),
);
export async function start({
  port = Number(process.env.PORT || 3000),
  host = process.env.HOST || "127.0.0.1",
  db = process.env.TWIGGY_DB || "twiggy.sqlite",
  dev = false,
  env = process.env,
  clock = Date.now,
  modelFetch,
} = {}) {
  const agent = createAgent(env, modelFetch, existsSync(modelPath) ? localModel : undefined);
  const shop = commerce(db, { clock });
  const app = express();
  if (env.TRUST_PROXY_HOPS)
    app.set("trust proxy", z.coerce.number().int().min(1).max(5).parse(env.TRUST_PROXY_HOPS));
  app.disable("x-powered-by");
  app.use((req, res, next) => {
    res.set({
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      "Permissions-Policy": "microphone=(self), camera=(), geolocation=()",
    });
    next();
  });
  app.use(express.json({ limit: "32kb" }));
  app.get(["/health", "/api/health"], (_, res) =>
    res.json({
      ok: true,
      cities: cities.length,
      restaurants: restaurants.size,
      dishes: dishes.size,
    }),
  );
  const authProvider = accountRoutes(app, shop, env, view);
  function view(token) {
    return {
      ...shop.state(token),
      authProvider,
      agent: agent.label,
      googleClientId: env.GOOGLE_CLIENT_ID || undefined,
    };
  }
  const toolLimit = limiter(600, 60000);
  app.use(["/mcp", "/api/mcp", "/api/chat", "/api/action"], (req, res, next) => {
    toolLimit(shop.session(req.token));
    next();
  });
  const groupLimit = limiter(60, 60000);
  app.post("/api/restaurant", async (req, res) => {
    groupLimit(shop.session(req.token));
    if (req.get("authorization") || !req.get("x-twiggy-session"))
      throw new Problem("Use your browser account.", 403);
    res.json(await shop.restaurant(req.token, req.body));
  });
  app.post("/api/group", async (req, res) => {
    groupLimit(req.ip);
    res.json(shop.group(req.token, await groupCommand(req.body)));
  });
  const eventLimit = limiter(60, 60000);
  app.get("/api/orders/:id/events", (req, res) => {
    eventLimit(shop.session(req.token));
    const read = () => shop.execute(req.token, "track_order", { order_id: req.params.id });
    const first = read();
    res.set(eventHeaders);
    res.flushHeaders();
    const stop = watchOrder(
      first,
      read,
      (data) => res.write(data),
      () => res.end(),
    );
    res.once("close", stop);
  });
  app.get("/api/state", (req, res) => res.json(view(req.token)));
  app.use("/api", (req, res, next) => {
    const url = new URL("https://twiggy.invalid" + req.originalUrl);
    const route = commerceRoute(req.method, url, req.body);
    if (!route) return next();
    const result = shop.execute(req.token, ...route);
    return res.json(
      restReply(url, route[0], result, () => view(req.token), shop.session(req.token)),
    );
  });
  app.post(["/mcp", "/api/mcp"], async (req, res) => {
    const server = serverFor(shop, req.token);
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });
    res.once("close", () => {
      void server.close();
    });
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  });
  app.all(["/mcp", "/api/mcp"], (_, res) => res.set("Allow", "POST").sendStatus(405));

  // The web agent is an HTTP MCP client too. Its destination is the local listener,
  // independent of the caller's Host header. Stream each completed call as it happens.
  let base;
  app.post(["/api/chat", "/api/action"], async (req, res) => {
    const chat = req.path === "/api/chat";
    const body = chat
      ? chatInput.parse(req.body)
      : z
          .strictObject({
            name: z.enum(Object.keys(tools)),
            args: z.record(z.string(), z.unknown()).default({}),
          })
          .parse(req.body);
    const stop = new AbortController();
    res.once("close", () => {
      if (!res.writableEnded) stop.abort();
    });
    const turn = chat
      ? agent.begin({
          id: shop.session(req.token),
          memory: shop.recall(req.token),
          text: body.text,
          emit,
          ip: req.ip,
          signal: stop.signal,
        })
      : null;
    const client = await connectMcp(base, req.token);
    let revision;
    // A user may edit their profile in another tab while a model is running.
    // Drop stale suggestions and never replace newer restrictions with an older plan.
    function checkRevision() {
      if (
        chat &&
        revision !== undefined &&
        shop.execute(req.token, "get_profile").version !== revision
      )
        throw new Problem("Your cart or preferences changed. Please ask again.", 409);
    }
    function saveFilters(filters) {
      checkRevision();
      shop.execute(req.token, "set_filters", { filters });
      revision = shop.execute(req.token, "get_profile").version;
    }
    const trace = [];
    const stream = req.get("accept") === "application/x-ndjson";
    if (stream) {
      res
        .type("application/x-ndjson")
        .set({ "X-Accel-Buffering": "no", "Cache-Control": "no-store, no-transform" });
      res.flushHeaders();
    }
    function emit(event) {
      if (stream && !res.destroyed && !res.writableEnded) res.write(JSON.stringify(event) + "\n");
    }
    async function call(name, args = {}) {
      if (stop.signal.aborted) throw new Problem("Request cancelled.", 409);
      checkRevision();
      const started = performance.now();
      const response = await client.callTool({ name, arguments: args });
      const data = response.structuredContent;
      if (chat && name === "get_profile") revision = data?.version;
      if (
        chat &&
        ["add_to_cart", "update_cart", "remove_from_cart", "place_order", "cancel_order"].includes(
          name,
        )
      )
        revision = undefined;
      const event = {
        name,
        duration_ms: Math.round(performance.now() - started),
        ok: !response.isError,
        detail: response.isError
          ? "Blocked"
          : data?.restaurants
            ? data.restaurants.length + " kitchens"
            : data?.dishes
              ? data.dishes.length + " dishes"
              : data?.items
                ? data.items.length + " items"
                : data?.profile?.city || data?.order?.status || "Done",
      };
      trace.push(event);
      emit({ tool: event });
      if (response.isError) throw new Problem(response.content[0].text, 409);
      return data;
    }
    try {
      let result = chat
        ? await respond(body.text, call, saveFilters, turn)
        : await call(body.name, body.args);
      checkRevision();
      if (turn && stream) {
        result = await turn.stream(result);
        checkRevision();
      }
      const state = view(req.token);
      if (turn) {
        result = turn.finish(result, state.version);
        shop.remember(req.token, turn.memory, state.version);
      }
      const packet = { result, trace, state };
      if (stream) {
        emit(packet);
        res.end();
      } else res.json(packet);
    } catch (e) {
      const packet = {
        error: safeMessage(e),
        trace,
        state: shop.valid(req.token) ? view(req.token) : null,
      };
      if (stream) {
        emit(packet);
        res.end();
      } else res.status(e.status || 400).json(packet);
    } finally {
      await client.close();
    }
  });
  app.use(["/api", "/mcp"], (_, res) => res.status(404).json({ error: "Unknown route" }));
  let vite;
  if (dev) {
    const { createServer } = await import("vite");
    vite = await createServer({
      server: {
        middlewareMode: true,
        hmr: false,
        fs: {
          deny: [
            ".env",
            ".env.*",
            "*.{crt,pem}",
            "**/.git/**",
            "**/*.sqlite*",
            "**/results/**",
            "**/models/**",
            "**/*.gguf",
            "**/*.log",
          ],
        },
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else app.use(express.static(staticPath));
  app.use((e, req, res, next) => {
    if (res.headersSent) return next(e);
    res.status(e instanceof z.ZodError ? 400 : e.status || 500).json({ error: safeMessage(e) });
  });
  const http = await new Promise((ok, fail) => {
    const h = app.listen(port, host, () => ok(h));
    h.on("error", fail);
  });
  base = "http://" + (host === "0.0.0.0" ? "127.0.0.1" : host) + ":" + http.address().port;
  return {
    url: base,
    close: async () => {
      await vite?.close();
      await new Promise((resolve) => http.close(resolve));
      await agent.close();
      shop.close();
    },
  };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.getBuiltinModule("node:fs").existsSync(".env")) process.loadEnvFile();
  const app = await start({ dev: process.argv.includes("--dev") });
  console.log("Twiggy Genie · " + app.url);
  for (const signal of ["SIGTERM", "SIGINT"])
    process.once(signal, async () => {
      await app.close();
      process.exit(0);
    });
}
