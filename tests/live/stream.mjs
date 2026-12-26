import { start } from "../../server/index.mjs";
import assert from "node:assert/strict";
import { geminiText } from "../../server/stream.mjs";

const encoder = new TextEncoder();
function sse(parts, fail = false) {
  const data = parts
    .map(
      (text, i) =>
        "data: " +
        JSON.stringify({
          candidates: [
            {
              content: { parts: [{ text }, { text: "INTERNAL", thought: true }] },
              ...(i === parts.length - 1 && !fail ? { finishReason: "STOP" } : {}),
            },
          ],
        }) +
        "\r\n\r\n",
    )
    .join("");
  return new Response(
    new ReadableStream({
      start(c) {
        for (const byte of encoder.encode(": hello\r\n\r\n" + data))
          c.enqueue(new Uint8Array([byte]));
        c.close();
      },
    }),
    { headers: { "Content-Type": "text/event-stream" } },
  );
}
const events = [];
for await (const text of geminiText(
  () => sse(["Chilli ", "₹200", " 🌶️"]),
  {},
  [],
  AbortSignal.timeout(5000),
))
  events.push(text);
assert.deepEqual(events, ["Chilli ", "₹200", " 🌶️"]);
await assert.rejects(async () => {
  for await (const part of geminiText(
    () => sse(["incomplete"], true),
    {},
    [],
    AbortSignal.timeout(5000),
  ))
    assert(part);
}, /Interrupted/);

async function check(mode, unsafe = false) {
  const server = await start({
    port: 0,
    db: ":memory:",
    env: { AUTH_PROVIDER: "local", AI_PROVIDER: mode, GEMINI_API_KEY: "fake" },
    modelFetch: async (url, { body }) => {
      const { contents } = JSON.parse(body);
      const input = JSON.parse(contents[0].parts[0].text);
      if (url.includes(":streamGenerateContent?alt=sse")) {
        const first = input[0];
        return sse([
          first.slice(0, 4),
          unsafe ? "UNVERIFIED ORDER PLACED" : first.slice(4, 12),
          first.slice(12),
        ]);
      }
      const plan = {
        tool: "search_dishes",
        query: "",
        cuisine: "",
        sort: "match",
        diet: "",
        avoid: [],
        uncertainRestriction: false,
        quantity: 0,
        maxTotal: 0,
        maxMinutes: 0,
      };
      return Response.json({
        candidates: [
          {
            finishReason: "STOP",
            content: {
              parts: [{ text: JSON.stringify(input.menu ? { id: input.menu[0].id } : plan) }],
            },
          },
        ],
      });
    },
  });
  try {
    const { token } = await (await fetch(server.url + "/api/session", { method: "POST" })).json();
    const r = await fetch(server.url + "/api/chat", {
      method: "POST",
      headers: {
        authorization: "Bearer " + token,
        accept: "application/x-ndjson",
        "content-type": "application/json",
      },
      body: JSON.stringify({ text: "Spicy vegetarian under ₹300 within 30 minutes, no peanuts" }),
    });
    assert.equal(r.status, 200);
    const reader = r.body.pipeThrough(new TextDecoderStream()).getReader();
    let received = "",
      parts = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      received += value;
      parts++;
    }
    assert(!received.includes("UNVERIFIED") && !received.includes("INTERNAL"));
    const packets = received
        .trim()
        .split("\n")
        .map((m) => JSON.parse(m)),
      end = packets.at(-1);
    const deltas = packets.filter((p) => p.delta);
    console.log(
      mode,
      parts,
      "network chunks",
      deltas.length,
      "text deltas",
      end.result?.engine,
      end.error || "",
    );
    assert.equal(end.result.fallback, unsafe);
    assert.equal(end.state.cart.count, 0);
    assert.equal(end.state.orders.length, 0);
    assert.equal(packets.filter((e) => e.result).length, 1);
    assert.equal(
      packets.reduce((s, p) => p.replace ?? s + (p.delta || ""), ""),
      end.result.message,
    );
    if (!unsafe) {
      assert(deltas.length >= 3);
      assert(end.result.message.includes(end.result.items[0].name));
      assert(end.result.message.includes("₹" + end.result.items[0].price));
      assert(parts > 1);
    }
  } finally {
    await server.close();
  }
}
await check("compact");
await check("gemini");
await check("gemini", true);
if (process.argv.includes("--local")) await check("local");
