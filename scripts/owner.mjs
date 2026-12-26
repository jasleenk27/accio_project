// Run on the server after checking the identity of an existing account.
// Local password registration alone never grants a role by email.
import { DatabaseSync } from "node:sqlite";
import { existsSync } from "node:fs";
if (existsSync(".env")) process.loadEnvFile();
const db = new DatabaseSync(process.env.TWIGGY_DB || "twiggy.sqlite", { open: true });
try {
  const [realm, addr, confirmed] = process.argv.slice(2);
  const email = addr?.trim().toLowerCase();
  if (!realm || !email) throw Error("Usage: node scripts/owner.mjs REALM EMAIL [WORKSPACE_ID]");
  const account = db
    .prepare("SELECT workspace FROM accounts WHERE realm=? AND email=?")
    .all(realm, email);
  if (account.length !== 1) throw Error("Expected one existing account in that realm.");
  const id = account[0].workspace;
  if (!confirmed)
    console.log("Verify the account, then repeat with its workspace ID as the final argument.", id);
  else {
    if (confirmed !== id) throw Error("Account does not match confirmation.");
    db.prepare(
      "INSERT INTO restaurant_access(id,restaurant,member,label) VALUES('owner','*',?,?)",
    ).run(id, email);
    console.log("Restaurant owner access enabled.");
  }
} finally {
  db.close();
}
