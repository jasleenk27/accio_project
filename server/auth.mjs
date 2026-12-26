import { googleIdentity, googleWebClient } from "./google.mjs";
import { evaluationProfile, evaluationReply, evaluationTTL } from "./contract.mjs";
import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { z } from "zod";
import { Problem } from "./commerce.mjs";

const derive = promisify(scrypt);
const emailSchema = z.string().trim().toLowerCase().pipe(z.email().max(254));
const form = z.strictObject({ email: emailSchema, password: z.string().min(1).max(128) });
const wrong = () => new Problem("Invalid email or password.", 401);
const unavailable = () =>
  new Problem("The account service is unavailable. Please try again later.", 503);
import { limiter, limited } from "./limits.mjs";
async function local(shop, { email, password }, signup) {
  const entry = shop.lookup("local", email);
  const [salt, expected] = ((!signup && entry?.verifier) || "").split(".");
  const actualSalt = salt || randomBytes(16).toString("hex");
  const value = await derive(password, actualSalt, 64, {
    N: 131072,
    r: 8,
    p: 1,
    maxmem: 256 * 1024 * 1024,
  });
  if (!signup && (!expected || !timingSafeEqual(value, Buffer.from(expected, "hex"))))
    throw wrong();
  return {
    realm: "local",
    email,
    subject: email,
    verifier: actualSalt + "." + value.toString("hex"),
    ttl: 12 * 3600000,
  };
}

function firebaseClient(env) {
  const emulator = env.FIREBASE_AUTH_EMULATOR_HOST;
  if (
    emulator &&
    (!/^(127\.0\.0\.1|localhost):\d{2,5}$/.test(emulator) || env.NODE_ENV === "production")
  )
    throw Error("Firebase emulator requires a loopback address in development.");
  const project = env.FIREBASE_PROJECT_ID;
  const key = emulator ? "demo-key" : env.FIREBASE_WEB_API_KEY;
  if (!project || !key || (emulator && !project.startsWith("demo-")))
    throw Error(
      "Set FIREBASE_PROJECT_ID and FIREBASE_WEB_API_KEY. Use a demo-* project for emulator testing.",
    );
  const root =
    (emulator ? "http://" + emulator + "/" : "https://") +
    "identitytoolkit.googleapis.com/v1/accounts:";
  const realm = (emulator ? "emulator:" : "firebase:") + project;
  async function send(method, body) {
    let r, data;
    try {
      r = await fetch(root + method + "?key=" + encodeURIComponent(key), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(10000),
        redirect: "error",
      });
      data = await r.json();
    } catch {
      throw unavailable();
    }
    if (r.ok) return data;
    const message = data?.error?.message || "";
    if (r.status === 429 || message.startsWith("TOO_MANY_ATTEMPTS")) throw limited();
    if (method === "sendOobCode" && /EMAIL_NOT_FOUND|USER_DISABLED/.test(message)) return {};
    if (
      /INVALID_LOGIN_CREDENTIALS|EMAIL_NOT_FOUND|INVALID_PASSWORD|USER_DISABLED|INVALID_EMAIL/.test(
        message,
      )
    )
      throw wrong();
    if (/EMAIL_EXISTS/.test(message))
      throw new Problem("Unable to create this account. Try signing in.", 409);
    if (/WEAK_PASSWORD|PASSWORD_DOES_NOT_MEET_REQUIREMENTS/.test(message))
      throw new Problem("Choose a stronger password with mixed letters, numbers and symbols.");
    throw unavailable();
  }
  return {
    reset: (email) => send("sendOobCode", { requestType: "PASSWORD_RESET", email }),
    async verify({ email, password }, signup) {
      const proof = await send(signup ? "signUp" : "signInWithPassword", {
        email,
        password,
        returnSecureToken: true,
      });
      if (!proof.idToken || !proof.localId) throw unavailable();
      const { users } = await send("lookup", { idToken: proof.idToken });
      const user = users?.[0];
      if (
        !user ||
        user.disabled ||
        user.localId !== proof.localId ||
        user.email?.toLowerCase() !== email
      )
        throw wrong();
      // The bearer comes directly from Identity Toolkit and was checked by accounts:lookup.
      // Check the configured tenant as well, before binding a workspace to the returned UID.
      let aud;
      try {
        aud = JSON.parse(Buffer.from(proof.idToken.split(".")[1], "base64url")).aud;
      } catch {
        throw unavailable();
      }
      if (aud !== project) throw unavailable();
      const seconds = Math.min(3600, Number(proof.expiresIn));
      if (!Number.isFinite(seconds) || seconds <= 0) throw unavailable();
      return { realm, subject: user.localId, email, ttl: seconds * 1000 };
    },
  };
}

export function accountRoutes(app, shop, env, view) {
  const provider =
    env.AUTH_PROVIDER ||
    (env.FIREBASE_WEB_API_KEY || env.FIREBASE_AUTH_EMULATOR_HOST ? "firebase" : "local");
  if (!["firebase", "local"].includes(provider)) throw Error("Unknown AUTH_PROVIDER");
  if (env.NODE_ENV === "production" && !env.PUBLIC_ORIGIN?.startsWith("https://"))
    throw Error("Production requires an HTTPS PUBLIC_ORIGIN.");
  if (env.GOOGLE_CLIENT_ID && !googleWebClient(env.GOOGLE_CLIENT_ID))
    throw Error("Invalid Google OAuth web client ID.");
  const firebase = provider === "firebase" ? firebaseClient(env) : null;
  const cookie = {
    httpOnly: true,
    sameSite: "strict",
    secure: !!env.PUBLIC_ORIGIN?.startsWith("https://"),
    path: "/",
  };
  const throttle = limiter(45, 300000),
    perAddress = limiter(10, 300000),
    resets = limiter(3, 900000),
    guests = limiter(100, 60000);
  let pending = 0;
  app.use(["/api", "/mcp"], (req, res, next) => {
    res.set("Cache-Control", "no-store");
    const origin = req.get("origin");
    if (
      (origin && origin !== (env.PUBLIC_ORIGIN || req.protocol + "://" + req.get("host"))) ||
      req.get("sec-fetch-site") === "cross-site"
    )
      return res.status(403).json({ error: "Unexpected origin" });
    const header = req.get("authorization");
    req.token = header
      ? header.match(/^Bearer ([a-f0-9]{64})$/i)?.[1]
      : req.get("cookie")?.match(/(?:^|;\s*)twiggy=([a-f0-9]{64})(?:;|$)/)?.[1];
    if (
      req.get("x-twiggy-session") &&
      (!shop.valid(req.token) || shop.session(req.token) !== req.get("x-twiggy-session"))
    )
      return res.status(401).json({ error: "Session changed. Refresh the page." });
    next();
  });
  app.post("/api/eval/token", (req, res) => {
    guests(req.ip);
    const profile = evaluationProfile(req.body);
    const token = shop.create(profile, evaluationTTL);
    res.json(evaluationReply(token, shop.session(token), profile));
  });
  app.post("/api/session", (req, res) => {
    guests(req.ip);
    if (req.get("x-twiggy-browser") && shop.valid(req.token)) return res.json(view(req.token));
    if (shop.valid(req.token) && shop.state(req.token).account)
      throw new Problem("Sign out before starting another session.", 409);
    const token = shop.create(req.body?.profile);
    res.cookie("twiggy", token, { ...cookie, maxAge: 30 * 86400000 });
    res.status(201).json({ ...(req.get("x-twiggy-browser") ? {} : { token }), ...view(token) });
  });
  if (env.GOOGLE_CLIENT_ID) {
    app.post("/api/auth/google", async (req, res) => {
      throttle(req.ip);
      if (
        !req.is("application/json") ||
        !req.get("x-twiggy-session") ||
        req.get("authorization") ||
        !shop.valid(req.token)
      )
        throw new Problem("Start a guest session before using Google.", 403);
      if (shop.state(req.token).account)
        throw new Problem("Sign out before changing accounts.", 409);
      const { credential } = z
        .strictObject({ credential: z.string().min(1).max(8192) })
        .parse(req.body);
      const identity = await googleIdentity(
        credential,
        env.GOOGLE_CLIENT_ID,
        shop.session(req.token),
      );
      if (!shop.valid(req.token)) throw new Problem("Session changed. Please try again.", 409);
      const { token } = shop.authenticate(identity, req.token);
      res.cookie("twiggy", token, { ...cookie, maxAge: identity.ttl });
      res.json(view(token));
    });
  }
  app.post(["/api/auth/signup", "/api/auth/login", "/api/auth/reset"], async (req, res) => {
    if (!req.is("application/json")) throw new Problem("Expected JSON.", 415);
    throttle(req.ip);
    if (req.path.endsWith("/reset")) {
      if (!firebase) throw new Problem("Password reset requires Firebase.", 400);
      const email = emailSchema.safeParse(req.body?.email);
      if (!email.success) throw new Problem("Enter a valid email address.");
      resets(email.data);
      await firebase.reset(email.data);
      return res.json({ ok: true });
    }
    if (shop.valid(req.token) && shop.state(req.token).account)
      throw new Problem("Sign out before changing accounts.", 409);
    const signup = req.path.endsWith("/signup");
    const parsed = form.safeParse(req.body);
    if (!parsed.success)
      throw new Problem("Enter a valid email address and password of up to 128 characters.");
    const { email, password } = parsed.data;
    perAddress(email);
    if (signup && password.trim().length < 12)
      throw new Problem("Use at least 12 characters in your password.");
    if (pending >= (firebase ? 20 : 2)) throw limited();
    pending++;
    try {
      const identity = await (firebase
        ? firebase.verify(parsed.data, signup)
        : local(shop, parsed.data, signup));
      const { token } = shop.authenticate({ ...identity, signup }, req.token);
      res.cookie("twiggy", token, { ...cookie, maxAge: identity.ttl });
      res.status(signup ? 201 : 200).json(view(token));
    } finally {
      pending--;
    }
  });
  app.use(["/api", "/mcp"], (req, res, next) => {
    const mcp = req.baseUrl.toLowerCase() === "/mcp" || /^\/mcp\/?$/i.test(req.path);
    if (!shop.valid(req.token) || (mcp && !req.get("authorization"))) {
      if (mcp) res.set("WWW-Authenticate", 'Bearer realm="Twiggy"');
      return res.status(401).json({ error: "Start a session first." });
    }
    next();
  });
  app.post("/api/auth/logout", (req, res) => {
    shop.logout(req.token);
    if (req.get("x-twiggy-browser") && !req.get("authorization")) {
      res.cookie("twiggy", shop.create(), { ...cookie, maxAge: 30 * 86400000 });
    } else res.clearCookie("twiggy", cookie);
    res.json({ ok: true });
  });
  app.post("/api/auth/mcp-token", (req, res) => res.status(201).json(shop.grant(req.token)));
  app.delete("/api/auth/mcp-token", (req, res) => {
    shop.revokeGrant(req.token);
    res.json({ ok: true });
  });
  return provider;
}
