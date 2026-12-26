import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
export async function fixture() {
  const worker = (
    await import(
      process.argv.includes("--built") ? "../../dist/server/index.js" : "../../worker/index.mjs"
    )
  ).default;
  const sql = new DatabaseSync(":memory:");
  sql.exec(readFileSync(new URL("../../drizzle/0000_workspaces.sql", import.meta.url), "utf-8"));
  sql.exec(readFileSync(new URL("../../drizzle/0001_groups.sql", import.meta.url), "utf-8"));
  sql.exec(
    readFileSync(new URL("../../drizzle/0002_restaurant_access.sql", import.meta.url), "utf-8"),
  );
  sql.exec(
    readFileSync(new URL("../../drizzle/0003_google_sessions.sql", import.meta.url), "utf8"),
  );
  const env = {
    DB: {
      async batch(statements) {
        sql.exec("BEGIN");
        try {
          const results = [];
          for (const stmt of statements) results.push(await stmt.run());
          sql.exec("COMMIT");
          return results;
        } catch (e) {
          sql.exec("ROLLBACK");
          throw e;
        }
      },
      prepare(query) {
        const stmt = sql.prepare(query);
        return {
          bind(...v) {
            return {
              async all() {
                return { results: stmt.all(...v) };
              },
              async first() {
                return stmt.get(...v);
              },
              async run() {
                return { meta: stmt.run(...v) };
              },
            };
          },
        };
      },
    },
  };
  const url = "https://twiggy.example.test";
  return {
    url,
    sql,
    env,
    fetch: async (path, init = {}) => worker.fetch(new Request(new URL(path, url), init), env),
    async close() {
      sql.close();
    },
  };
}
