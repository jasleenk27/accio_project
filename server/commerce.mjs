import { readFileSync } from "node:fs";
import { restaurantAction } from "./restaurant.mjs";
import { configureGroup, contribute } from "./groups.mjs";
import { DatabaseSync } from "node:sqlite";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { defaultProfile } from "./catalog.mjs";
import { readOnly, requireValue, invalidate, fresh, snapshot, operate } from "./core.mjs";
export { Problem, tools, status } from "./core.mjs";
const secret = () => randomBytes(32).toString("hex");
const key = (t) => createHash("sha256").update(t).digest("hex");
// A workspace survives sign-out. Only expiring, hashed login credentials point to it.
// Existing guest workspaces keep their original hashed IDs during the migration.
export function commerce(path, { clock = Date.now } = {}) {
  const db = new DatabaseSync(path);
  db.exec(`PRAGMA journal_mode=WAL;
    PRAGMA busy_timeout=4000;
    PRAGMA foreign_keys=ON;
    CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, data TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS group_lookup ON sessions(json_extract(data,'$.group.digest'));
    CREATE TABLE IF NOT EXISTS accounts (
      workspace TEXT PRIMARY KEY REFERENCES sessions(id),
      realm TEXT NOT NULL, subject TEXT NOT NULL, email TEXT NOT NULL,
      verifier TEXT, UNIQUE(realm,subject)
    );
    CREATE TABLE IF NOT EXISTS logins (
      digest TEXT PRIMARY KEY, workspace TEXT NOT NULL REFERENCES accounts(workspace),
      expires INTEGER NOT NULL, parent TEXT
    );
    CREATE INDEX IF NOT EXISTS expiry ON logins(expires);
    CREATE INDEX IF NOT EXISTS children ON logins(parent);
    CREATE TABLE IF NOT EXISTS guest_expiry (
      id TEXT PRIMARY KEY REFERENCES sessions(id) ON DELETE CASCADE, expires INTEGER NOT NULL
    );`);
  db.exec(readFileSync(new URL("../drizzle/0002_restaurant_access.sql", import.meta.url), "utf8"));
  const month = 30 * 86400000;
  db.prepare(
    "INSERT OR IGNORE INTO guest_expiry SELECT id,? FROM sessions WHERE length(id)=64",
  ).run(clock() + month);
  const get = db.prepare("SELECT data FROM sessions WHERE id=?");
  const save = db.prepare("UPDATE sessions SET data=? WHERE id=?");
  const guest = db.prepare("SELECT id FROM guest_expiry WHERE id=? AND expires>?");
  const login = db.prepare(
    "SELECT workspace AS id,email,realm,expires,parent FROM logins JOIN accounts USING(workspace) WHERE digest=? AND expires>?",
  );
  const find = db.prepare("SELECT * FROM accounts WHERE realm=? AND subject=?");
  const revoke = db.prepare("DELETE FROM logins WHERE digest=? OR parent=?");
  const dropGuest = db.prepare(
    "DELETE FROM sessions WHERE id IN (SELECT id FROM guest_expiry WHERE id=?)",
  );
  function transact(fn) {
    db.exec("BEGIN IMMEDIATE");
    try {
      const value = fn();
      db.exec("COMMIT");
      return value;
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
  let cleanupAt = 0;
  function clean() {
    if (clock() < cleanupAt) return;
    db.prepare("DELETE FROM logins WHERE expires<=?").run(clock());
    db.prepare(
      "DELETE FROM sessions WHERE id IN (SELECT id FROM guest_expiry WHERE expires<=?)",
    ).run(clock());
    cleanupAt = clock() + 3600000;
  }
  function resolve(token) {
    if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) return;
    const digest = key(token);
    return login.get(digest, clock()) || guest.get(digest, clock());
  }
  function identity(token) {
    const row = resolve(token);
    requireValue(row, "Your session ended. Please sign in again.", 401);
    return row;
  }
  function insert(id, profile = defaultProfile(), transfer) {
    const data = transfer ? JSON.parse(get.get(transfer).data) : fresh(profile);
    invalidate(data);
    data.group = null;
    db.prepare("INSERT INTO sessions VALUES (?,?)").run(id, JSON.stringify(data));
  }
  function issue(id, expires, parent = null) {
    const token = secret();
    db.prepare("INSERT INTO logins VALUES (?,?,?,?)").run(key(token), id, expires, parent);
    return { token, expires };
  }
  function logout(token) {
    if (!token) return;
    const digest = key(token);
    revoke.run(digest, digest);
    dropGuest.run(digest);
  }
  return {
    close: () => db.close(),
    create(profile = defaultProfile(), lifetime = month) {
      return transact(() => {
        clean();
        const token = secret(),
          id = key(token);
        insert(id, profile);
        db.prepare("INSERT INTO guest_expiry VALUES (?,?)").run(id, clock() + lifetime);
        return token;
      });
    },
    valid: (token) => !!resolve(token),
    session: (token) => key("browser:" + token).slice(0, 32),
    lookup: (realm, subject) => find.get(realm, subject),
    authenticate({ realm, subject, email, verifier = null, signup, ttl }, previous) {
      return transact(() => {
        clean();
        const prior = resolve(previous);
        requireValue(!prior?.realm, "Sign out before changing accounts.", 409);
        const account = find.get(realm, subject);
        requireValue(!signup || !account, "Unable to create this account. Try signing in.", 409);
        requireValue(account || signup || realm !== "local", "Invalid email or password.", 401);
        const id = account?.workspace || randomUUID();
        if (!account) {
          insert(id, defaultProfile(), signup || realm === "google" ? prior?.id : undefined);
          db.prepare("INSERT INTO accounts VALUES (?,?,?,?,?)").run(
            id,
            realm,
            subject,
            email,
            verifier,
          );
        } else if (account.email !== email) {
          db.prepare("UPDATE accounts SET email=? WHERE workspace=?").run(email, id);
        }
        logout(previous);
        return issue(id, clock() + ttl);
      });
    },
    grant(token) {
      const user = identity(token);
      requireValue(user.realm && !user.parent, "Sign in to create an MCP credential.", 403);
      const parent = key(token);
      db.prepare("DELETE FROM logins WHERE parent=?").run(parent);
      return issue(user.id, Math.min(clock() + 3600000, user.expires), parent);
    },
    revokeGrant(token) {
      db.prepare("DELETE FROM logins WHERE parent=?").run(key(token));
    },
    logout: (token) => transact(() => logout(token)),
    state(token) {
      const user = identity(token);
      const s = JSON.parse(get.get(user.id).data);
      return {
        account: user.realm
          ? {
              provider:
                user.realm === "google" ? "google" : user.realm === "local" ? "local" : "firebase",
              email: user.email,
              expires: user.expires,
            }
          : null,
        sessionId: this.session(token),
        ...snapshot(s),
      };
    },
    restaurant(token, cmd) {
      const user = identity(token);
      requireValue(user.realm && !user.parent, "Sign in to access restaurant tools.", 403);
      return restaurantAction(db, user, cmd);
    },
    group(token, cmd) {
      return transact(() => {
        const { id } = identity(token);
        const caller = JSON.parse(get.get(id).data);
        if (cmd.action !== "add") {
          const response = configureGroup(caller, cmd);
          save.run(JSON.stringify(caller), id);
          return response;
        }
        const row = db
          .prepare(
            "SELECT id,data FROM sessions WHERE json_extract(data,'$.group.digest')=? AND id<>? AND (id IN (SELECT id FROM guest_expiry WHERE expires>?) OR EXISTS (SELECT 1 FROM accounts WHERE workspace=sessions.id))",
          )
          .get(cmd.digest, id, clock());
        requireValue(row, "Invite expired or unavailable.", 409);
        const host = JSON.parse(row.data);
        const response = contribute(host, caller, cmd);
        save.run(JSON.stringify(host), row.id);
        return response;
      });
    },
    recall(token) {
      const s = JSON.parse(get.get(identity(token).id).data);
      return s.chatSession === this.session(token) ? (s.lastOffer ?? null) : null;
    },
    remember(token, lastOffer, version) {
      const session = this.session(token);
      transact(() => {
        const id = identity(token).id;
        const s = JSON.parse(get.get(id).data);
        if (s.version !== version) return;
        s.lastOffer = lastOffer;
        s.chatSession = session;
        save.run(JSON.stringify(s), id);
      });
    },
    execute(token, name, args = {}) {
      const read = readOnly(name);
      const execute = () => {
        const { id } = identity(token);
        const s = JSON.parse(get.get(id).data);
        const result = operate(s, name, args);
        if (!read) {
          if (s.orders.length > 150) s.orders.length = 150;
          save.run(JSON.stringify(s), id);
        }
        return result;
      };
      return read ? execute() : transact(execute);
    },
  };
}
