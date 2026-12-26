import { build } from "vite";
import { cp, mkdir, rename, rm, readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
if (!existsSync("dist/index.html")) throw Error("Run npm run build first.");
await rm("dist/client", { force: true, recursive: true });
await mkdir("dist/client");
for (const entry of ["index.html", "assets", "detail", "depth", "food", "type", "favicon.png"]) {
  await rename("dist/" + entry, "dist/client/" + entry);
}
await build({
  configFile: false,
  define: { __TWIGGY_HTML__: JSON.stringify(await readFile("dist/client/index.html", "utf8")) },
  publicDir: false,
  build: {
    outDir: "dist/server",
    target: "es2022",
    minify: true,
    lib: { entry: "worker/index.mjs", formats: ["es"], fileName: () => "index.js" },
  },
});
if (existsSync(".openai/hosting.json")) {
  await mkdir("dist/.openai", { recursive: true });
  await cp(".openai/hosting.json", "dist/.openai/hosting.json");
  await cp("drizzle", "dist/.openai/drizzle", { recursive: true });
}
