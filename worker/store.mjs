import { configureGroup, contribute } from "../server/groups.mjs";
import { invalidate, readOnly, fresh, operate, Problem, snapshot } from "../server/core.mjs";
const ttl = 30 * 86400000;
const hex = (bytes) => Array.from(bytes, (x) => x.toString(16).padStart(2, "0")).join("");
const secret = () => hex(crypto.getRandomValues(new Uint8Array(32)));
async function digest(s) {
  return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s))));
}
const unauthorized = () => new Problem("Sign in or supply a valid Twiggy token.", 401);
const valid = "(expires IS NULL OR expires>?)";
export async function workspace(
  request,
  db,
  {
    create = false,
    lifetime = ttl,
    profile,
    external = false,
    managed = false,
    googleClientId,
  } = {},
) {
  const auth = request.headers.get("authorization");
  const subject = managed && external && !auth && request.headers.get("oai-authenticated-user-id");
  const rawCookie = request.headers
    .get("cookie")
    ?.match(/(?:^|;\s*)twiggy_guest=([a-f0-9]{64})(?:;|$)/)?.[1];
  const fromApp = request.headers.get("x-twiggy-browser") === "1";
  const now = Date.now();
  let record,
    guestToken,
    account = null,
    loginHash,
    authoritative = false,
    grantHash;
  const find = (id) =>
    db
      .prepare("SELECT * FROM twiggy_workspaces WHERE id=? AND " + valid)
      .bind(id, now)
      .first();
  async function make(id, expires, p) {
    await db
      .prepare("INSERT OR IGNORE INTO twiggy_workspaces(id,body,expires) VALUES(?,?,?)")
      .bind(id, JSON.stringify(fresh(p)), expires)
      .run();
    return find(id);
  }
  // The hosting gateway provides the visitor identity on the managed routes.
  // Generic HTTP MCP requests always authenticate explicitly, never via a cookie.
  if (subject) {
    const id = await digest("account:" + subject);
    record = (await find(id)) || (await make(id, null));
  } else if (auth) {
    const token = auth.match(/^Bearer ([a-f0-9]{64})$/i)?.[1];
    if (!token) throw unauthorized();
    const guestId = await digest("guest:" + token);
    record = await find(guestId);
    if (!record && external) {
      grantHash = await digest("grant:" + token);
      record = await db
        .prepare(
          "SELECT * FROM twiggy_workspaces WHERE grant_hash=? AND grant_until>? AND " + valid,
        )
        .bind(grantHash, now, now)
        .first();
    }
  } else if (!external) {
    if (rawCookie && (!create || fromApp)) {
      record = await find(await digest("guest:" + rawCookie));
      if (!record) {
        const hash = await digest("login:" + rawCookie);
        const login = await db
          .prepare(
            "SELECT workspace,email,authoritative,expires FROM twiggy_browser_sessions WHERE digest=? AND expires>?",
          )
          .bind(hash, now)
          .first();
        if (login) {
          record = await find(login.workspace);
          if (record) {
            loginHash = hash;
            authoritative = !!login.authoritative;
            account = { provider: "google", email: login.email, expires: login.expires };
          }
        }
      }
    }
    if (!record && create) {
      guestToken = secret();
      record = await make(await digest("guest:" + guestToken), now + lifetime, profile);
      await db
        .prepare(
          "DELETE FROM twiggy_workspaces WHERE id IN (SELECT id FROM twiggy_workspaces WHERE expires<=? LIMIT 32)",
        )
        .bind(now)
        .run();
    }
  }
  if (!record) throw unauthorized();
  const id = record.id;
  const sessionId = (await digest("ui:" + (loginHash || id))).slice(0, 32);
  if (
    request.headers.has("x-twiggy-session") &&
    request.headers.get("x-twiggy-session") !== sessionId
  )
    throw unauthorized();
  const data = JSON.parse(record.body);
  let dirty = false;
  return {
    actor: account && { id, email: account.email, authoritative },
    sessionId,
    guestToken,
    data,
    view(agent) {
      return { ...snapshot(data), agent, sessionId, authProvider: "site", googleClientId, account };
    },
    // Upgrade this browser's guest session once. Never use an incoming email
    // or platform header as proof of Google account ownership.
    async signIn(identity) {
      if (auth || external || account || !rawCookie || !record.expires || !fromApp)
        throw new Problem("Start a guest session before signing in.", 409);
      const target = await digest("google:" + identity.subject);
      const token = secret(),
        hash = await digest("login:" + token);
      const expires = Date.now() + identity.ttl;
      const guest = [id, record.revision, Date.now()];
      const check = " FROM twiggy_workspaces WHERE id=? AND revision=? AND expires>?";
      // Never transfer pending checkout approvals or shared group invitations.
      invalidate(data);
      data.lastOffer = null;
      data.group = null;
      const results = await db.batch([
        db
          .prepare("INSERT OR IGNORE INTO twiggy_workspaces(id,body) SELECT ?,?" + check)
          .bind(target, JSON.stringify(data), ...guest),
        db
          .prepare(
            "INSERT INTO twiggy_browser_sessions(digest,workspace,email,authoritative,expires) SELECT ?,?,?,?,?" +
              check,
          )
          .bind(hash, target, identity.email, Number(identity.authoritative), expires, ...guest),
        db.prepare("DELETE" + check).bind(...guest),
        db
          .prepare(
            "DELETE FROM twiggy_browser_sessions WHERE digest IN (SELECT digest FROM twiggy_browser_sessions WHERE expires<=? LIMIT 32)",
          )
          .bind(Date.now()),
      ]);
      if (!results[1].meta.changes)
        throw new Problem("Session changed. Refresh and try again.", 409);
      return token;
    },
    async signOut() {
      if (!loginHash || !fromApp) throw unauthorized();
      await db.batch([
        db.prepare("DELETE FROM twiggy_browser_sessions WHERE digest=?").bind(loginHash),
        db
          .prepare("UPDATE twiggy_workspaces SET grant_hash=NULL,grant_until=NULL WHERE id=?")
          .bind(id),
      ]);
    },
    execute(name, args) {
      const output = operate(data, name, args);
      if (!readOnly(name)) dirty = true;
      return output;
    },
    async save(memory) {
      if (memory !== undefined) {
        data.lastOffer = memory;
        dirty = true;
      }
      if (!dirty) return;
      if (data.orders.length > 150) data.orders = data.orders.slice(0, 150);
      const values = [JSON.stringify(data), id, record.revision, Date.now()];
      if (grantHash) values.push(grantHash, Date.now());
      if (loginHash) values.push(loginHash, Date.now());
      const result = await db
        .prepare(
          "UPDATE twiggy_workspaces SET body=?, revision=revision+1 WHERE id=? AND revision=? AND " +
            valid +
            (grantHash ? " AND grant_hash=? AND grant_until>?" : "") +
            (loginHash
              ? " AND EXISTS (SELECT 1 FROM twiggy_browser_sessions WHERE digest=? AND expires>?)"
              : ""),
        )
        .bind(...values)
        .run();
      if (!result.meta.changes)
        throw new Problem("Session or cart changed. Refresh before trying again.", 409);
      dirty = false;
      record.revision++;
    },
    async group(cmd) {
      if (cmd.action !== "add") {
        const result = configureGroup(data, cmd);
        dirty = true;
        await this.save();
        return result;
      }
      const row = await db
        .prepare(
          "SELECT id,body,revision FROM twiggy_workspaces WHERE json_extract(body,'$.group.digest')=? AND id<>? AND " +
            valid,
        )
        .bind(cmd.digest, id, Date.now())
        .first();
      if (!row) throw new Problem("Invite expired or unavailable.", 409);
      const host = JSON.parse(row.body);
      const result = contribute(host, data, cmd);
      const saved = await db
        .prepare(
          "UPDATE twiggy_workspaces SET body=?,revision=revision+1 WHERE id=? AND revision=? AND " +
            valid,
        )
        .bind(JSON.stringify(host), row.id, row.revision, Date.now())
        .run();
      if (!saved.meta.changes) throw new Problem("Group changed. Please try again.", 409);
      return result;
    },
    async issue() {
      const token = secret(),
        expires = Math.min(account?.expires ?? record.expires ?? Infinity, Date.now() + 3600000);
      await db
        .prepare("UPDATE twiggy_workspaces SET grant_hash=?,grant_until=? WHERE id=?")
        .bind(await digest("grant:" + token), expires, id)
        .run();
      return { token, expires };
    },
    async revoke() {
      await db
        .prepare("UPDATE twiggy_workspaces SET grant_hash=NULL,grant_until=NULL WHERE id=?")
        .bind(id)
        .run();
    },
  };
}
