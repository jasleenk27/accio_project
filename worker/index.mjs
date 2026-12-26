import { googleIdentity, googleWebClient } from "../server/google.mjs";
import { restaurantAction } from "../server/restaurant.mjs";
import {
  commerceRoute,
  restReply,
  chatInput,
  evaluationProfile,
  evaluationReply,
  evaluationTTL,
} from "../server/contract.mjs";
import { z } from "zod";
import { cities, dishes, restaurants } from "../server/catalog.mjs";
import { tools, Problem } from "../server/core.mjs";
import { createAgent } from "../server/agent.mjs";
import { respond } from "../server/genie.mjs";
import { groupCommand } from "../server/groups.mjs";
import { watchOrder, eventHeaders } from "../server/events.mjs";
import { limiter } from "../server/limits.mjs";
import { workspace } from "./store.mjs";
import { mcp, requester } from "./mcp.mjs";

const browserCookie = (value, seconds) =>
  "twiggy_guest=" + value + "; Path=/; HttpOnly; SameSite=Strict; Secure; Max-Age=" + seconds;
const common = { "cache-control": "no-store, no-transform", "x-content-type-options": "nosniff" };
const json = (data, status = 200, headers = {}) =>
  Response.json(data, { status, headers: { ...common, ...headers } });
const toolLimit = limiter(600, 60000);
const eventLimit = limiter(60, 60000);
const limited = limiter(120, 60000);
const clients = new WeakMap();
function getAgent(env) {
  if (!clients.has(env))
    clients.set(
      env,
      createAgent({
        AI_PROVIDER: env.GEMINI_API_KEY ? "gemini" : "compact",
        GEMINI_API_KEY: env.GEMINI_API_KEY,
        GEMINI_MODEL: env.GEMINI_MODEL,
      }),
    );
  return clients.get(env);
}
function failure(e) {
  if (e instanceof Problem) return { error: e.message, status: e.status };
  if (e instanceof z.ZodError)
    return { error: "Invalid " + (e.issues[0]?.path.join(".") || "input") + ".", status: 400 };
  return {
    error: "Could not finish the request. Check your cart before trying again.",
    status: 503,
  };
}
async function parseBody(r) {
  if (!r.body) return {};
  // The production gateway can present even a zero-byte POST as a stream.
  // Only require a JSON media type once the first non-empty chunk arrives.
  const isJSON =
    r.headers.get("content-type")?.split(";")[0].trim().toLowerCase() === "application/json";
  const reader = r.body.getReader(),
    decoder = new TextDecoder();
  let content = "",
    bytes = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (!value.byteLength) continue;
      if (!isJSON) {
        await reader.cancel();
        throw new Problem("Expected JSON.", 415);
      }
      if ((bytes += value.byteLength) > 32768) {
        await reader.cancel();
        throw new Problem("Request too large.", 413);
      }
      content += decoder.decode(value, { stream: true });
    }
    content += decoder.decode();
    return content ? JSON.parse(content) : {};
  } catch (e) {
    if (e instanceof Problem) throw e;
    throw new Problem("Invalid JSON.");
  }
}
function chatResponse(request, env, body, session, chat) {
  const agent = getAgent(env),
    controller = new AbortController();
  const signal = AbortSignal.any([request.signal, controller.signal]);
  const stream = request.headers.get("accept")?.includes("application/x-ndjson");
  const input = chat
    ? chatInput.parse(body)
    : z
        .strictObject({
          name: z.enum(Object.keys(tools)),
          args: z.record(z.string(), z.unknown()).default({}),
        })
        .parse(body);
  const prior = session.view(agent.label);
  async function run(emit) {
    const { call, trace } = requester(session, emit, signal);
    try {
      const turn = chat
        ? agent.begin({
            id: session.sessionId,
            text: input.text,
            emit,
            ip: request.headers.get("cf-connecting-ip") || session.sessionId,
            signal,
            memory: session.data.lastOffer ?? null,
          })
        : null;
      let result = chat
        ? await respond(
            input.text,
            call,
            (filters) => session.execute("set_filters", { filters }),
            turn,
          )
        : await call(input.name, input.args);
      if (turn && stream) result = await turn.stream(result);
      signal.throwIfAborted();
      if (turn) result = turn.finish(result, session.data.version);
      await session.save(turn?.memory);
      return { packet: { result, trace, state: session.view(agent.label) }, status: 200 };
    } catch (e) {
      const { error, status } = failure(e);
      return { packet: { error, trace, state: prior }, status };
    }
  }
  if (!stream) return run(() => {}).then(({ packet, status }) => json(packet, status));
  const encoder = new TextEncoder();
  return new Response(
    new ReadableStream({
      async start(writer) {
        const emit = (event) => {
          if (!signal.aborted) writer.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
        };
        try {
          const { packet } = await run(emit);
          emit(packet);
        } finally {
          if (!controller.signal.aborted) writer.close();
        }
      },
      cancel() {
        controller.abort();
      },
    }),
    {
      headers: {
        ...common,
        "Content-Type": "application/x-ndjson; charset=utf-8",
        "X-Accel-Buffering": "no",
      },
    },
  );
}
async function handle(request, env) {
  const url = new URL(request.url),
    path = url.pathname,
    method = request.method;
  const trusted = env.TRUST_PLATFORM_IDENTITY === "1",
    managed = trusted && env.MANAGED_MCP === "1" && path === "/mcp",
    external = path === "/mcp" || path === "/api/mcp";
  if (method === "GET" && (path === "/health" || path === "/api/health"))
    return json({
      ok: true,
      cities: cities.length,
      restaurants: restaurants.size,
      dishes: dishes.size,
      bearerMcpPath: trusted && env.MANAGED_MCP === "1" ? "/api/mcp" : "/mcp",
      agent: getAgent(env).label,
    });
  if ((path === "/" || path === "/index.html") && typeof __TWIGGY_HTML__ !== "undefined")
    return new Response(__TWIGGY_HTML__, {
      headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-cache" },
    });
  if (!external && !path.startsWith("/api/"))
    return env.ASSETS ? env.ASSETS.fetch(request) : new Response("Unknown asset", { status: 404 });
  const origin = request.headers.get("origin");
  if ((origin && origin !== url.origin) || request.headers.get("sec-fetch-site") === "cross-site")
    throw new Problem("Unexpected origin.", 403);
  if (external && method !== "POST")
    return new Response(null, { status: 405, headers: { allow: "POST" } });
  const body = ["GET", "HEAD"].includes(method) ? {} : await parseBody(request);
  if (external) {
    // The gateway may inspect tool schemas before a visitor has signed in.
    const schemaProbe =
      managed &&
      !request.headers.has("authorization") &&
      !request.headers.has("oai-authenticated-user-id") &&
      ["initialize", "server/discover", "tools/list", "notifications/initialized", "ping"].includes(
        body?.method,
      );
    const session = schemaProbe ? null : await workspace(request, env.DB, { external, managed });
    if (session) toolLimit(session.sessionId);
    return mcp(request, body, session);
  }
  const key = method + " " + path;
  if (key === "POST /api/eval/token") {
    limited(request.headers.get("cf-connecting-ip") || "guest");
    // A fresh request cannot inherit browser, account or authorization headers.
    const isolated = await workspace(new Request(url), env.DB, {
      create: true,
      lifetime: evaluationTTL,
      profile: evaluationProfile(body),
    });
    return json(evaluationReply(isolated.guestToken, isolated.sessionId, isolated.data.profile));
  }
  const create = key === "POST /api/session";
  if (create) limited(request.headers.get("cf-connecting-ip") || "guest");
  const googleClientId = googleWebClient(env.GOOGLE_CLIENT_ID);
  const session = await workspace(request, env.DB, {
    create,
    googleClientId,
    profile: body?.profile,
  });
  if (key === "POST /api/auth/google" || key === "POST /api/auth/logout") {
    limited(request.headers.get("cf-connecting-ip") || "guest");
    if (
      request.headers.has("authorization") ||
      request.headers.get("x-twiggy-browser") !== "1" ||
      !request.headers.get("x-twiggy-session") ||
      origin !== url.origin
    )
      throw new Problem("Use your Twiggy browser session.", 403);
    if (key === "POST /api/auth/logout") {
      await session.signOut();
      return json({ ok: true }, 200, { "set-cookie": browserCookie("", 0) });
    }
    if (!googleClientId)
      throw new Problem("Google sign-in is unavailable. You can still order as a guest.", 503);
    if (session.actor) throw new Problem("Sign out before changing accounts.", 409);
    const { credential } = z.strictObject({ credential: z.string().min(1).max(8192) }).parse(body);
    const identity = await googleIdentity(credential, googleClientId, session.sessionId);
    const token = await session.signIn(identity);
    return json({ ok: true }, 200, { "set-cookie": browserCookie(token, identity.ttl / 1000) });
  }
  const state = () => session.view(getAgent(env).label);
  if (create) {
    const t = session.guestToken;
    return json(
      { ...state(), ...(t && !request.headers.has("x-twiggy-browser") ? { token: t } : {}) },
      201,
      t
        ? {
            "set-cookie": browserCookie(t, 2592000),
          }
        : {},
    );
  }
  if (key === "POST /api/restaurant") {
    eventLimit(session.sessionId);
    if (!session.actor || !request.headers.has("x-twiggy-session"))
      throw new Problem("Sign in to access restaurant tools.", 403);
    return json(
      await restaurantAction(env.DB, session.actor, body, {
        edge: true,
        ownerEmail: session.actor.authoritative ? env.TWIGGY_OWNER_EMAIL : undefined,
      }),
    );
  }
  if (key === "POST /api/group") {
    eventLimit(session.sessionId);
    return json(await session.group(await groupCommand(body)));
  }
  const events = path.match(/^\/api\/orders\/([^/]+)\/events$/);
  if (method === "GET" && events) {
    eventLimit(session.sessionId);
    const args = { order_id: events[1] };
    const first = session.execute("track_order", args);
    const read = async () => (await workspace(request, env.DB)).execute("track_order", args);
    let stop;
    const encoder = new TextEncoder();
    return new Response(
      new ReadableStream({
        start(controller) {
          stop = watchOrder(
            first,
            read,
            (data) => controller.enqueue(encoder.encode(data)),
            () => controller.close(),
          );
          request.signal.addEventListener("abort", stop, { once: true });
        },
        cancel() {
          stop?.();
        },
      }),
      { headers: eventHeaders },
    );
  }
  if (key === "GET /api/state") return json(state());
  if (key === "POST /api/auth/mcp-token") return json(await session.issue(), 201);
  if (key === "DELETE /api/auth/mcp-token") {
    await session.revoke();
    return json({ ok: true });
  }
  if (key === "POST /api/chat" || key === "POST /api/action")
    return chatResponse(request, env, body, session, path === "/api/chat");
  const route = commerceRoute(method, url, body);
  if (!route) throw new Problem("Unknown route.", 404);
  const result = session.execute(...route);
  await session.save();
  return json(restReply(url, route[0], result, state, session.sessionId));
}
export default {
  async fetch(request, env) {
    try {
      return await handle(request, env);
    } catch (e) {
      const { error, status } = failure(e);
      return json(
        { error },
        status,
        status === 401 ? { "www-authenticate": 'Bearer realm="Twiggy"' } : {},
      );
    }
  },
};
