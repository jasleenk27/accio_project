// Local identity fixture. Only the published Google keys endpoint is stubbed.
// The Worker still validates every signature, claim and per-session nonce.
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import assert from "node:assert/strict";
export async function googleFixture(app) {
  const { publicKey, privateKey } = await generateKeyPair("RS256");
  const key = await exportJWK(publicKey);
  const client = "123-worker-test.apps.googleusercontent.com";
  app.env.GOOGLE_CLIENT_ID = client;
  const network = globalThis.fetch;
  globalThis.fetch = async (url, ...args) =>
    String(url) === "https://www.googleapis.com/oauth2/v3/certs"
      ? Response.json({ keys: [{ ...key, kid: "test-key" }] })
      : network(url, ...args);
  const browser = { "x-twiggy-browser": "1", origin: app.url, "content-type": "application/json" };
  const post = (path, headers, body = {}) =>
    app.fetch("/api/" + path, {
      method: "POST",
      headers: { ...browser, ...headers },
      body: JSON.stringify(body),
    });
  async function sign(nonce, id, email = id + "@example.test", extra = {}) {
    return new SignJWT({ email_verified: true, email, nonce, ...extra })
      .setProtectedHeader({ alg: "RS256", kid: "test-key" })
      .setIssuer("https://accounts.google.com")
      .setAudience(client)
      .setSubject(id)
      .setIssuedAt()
      .setExpirationTime("10m")
      .sign(privateKey);
  }
  const cookie = (r) => r.headers.get("set-cookie").split(";")[0];
  async function guest(headers = {}) {
    const r = await post("session", headers);
    assert.equal(r.status, 201);
    const data = await r.json();
    assert.equal(data.account, null);
    return { ...browser, cookie: cookie(r), "x-twiggy-session": data.sessionId };
  }
  async function login(id, email, extra = {}, h) {
    h ??= await guest();
    const credential = await sign(h["x-twiggy-session"], id, email, extra);
    const response = await post("auth/google", h, { credential });
    const output = await response.json();
    assert.equal(response.status, 200, output.error);
    const signed = { ...browser, cookie: cookie(response) };
    const session = await post("session", signed);
    const state = await session.json();
    assert.equal(state.account?.provider, "google");
    assert.equal(state.googleClientId, client);
    return { ...signed, "x-twiggy-session": state.sessionId };
  }
  return {
    client,
    guest,
    sign,
    login,
    post,
    restore: () => {
      globalThis.fetch = network;
    },
  };
}
