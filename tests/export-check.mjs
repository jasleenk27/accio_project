import { readFileSync, readdirSync } from "node:fs";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
const html = readFileSync("../Twiggy-Night-Kitchen.html", "utf8");
const grab = (pattern) => {
  const result = html.match(pattern);
  assert(result, pattern.toString());
  return result[1];
};
const pictures = JSON.parse(grab(/<script>window.twigAssets=(.*?)<\/script>/s));
const files = readdirSync("dist/food");
for (const folder of ["depth", "detail"]) {
  for (const name of readdirSync("dist/" + folder)) {
    const path = folder + "/" + name;
    assert.equal(pictures[path].split(",")[1], readFileSync("dist/" + path).toString("base64"));
  }
}
for (const file of files) {
  const key = file.slice(0, -5);
  assert.equal(
    pictures[key],
    "data:image/webp;base64," + readFileSync("dist/food/" + file).toString("base64"),
  );
}
const style = grab(/<style>(.*?)<\/style>/s);
const fonts = readdirSync("dist/type").filter((f) => f.endsWith(".woff"));
for (const file of fonts)
  assert(style.includes(readFileSync("dist/type/" + file).toString("base64")), file);
const script = grab(/<script type="module">(.*?)<\/script>/s);
const result = spawnSync(process.execPath, ["--input-type=module", "--check"], {
  input: script,
  encoding: "utf8",
});
assert.equal(result.status, 0, result.stderr);
assert(!/<script [^>]*src=|<link [^>]*stylesheet|url\(['"]?\/type\//.test(html));
assert(!html.includes("Phone check"));
console.log(
  "Portable file OK.",
  files.length,
  "images,",
  fonts.length,
  "fonts and a valid inline JS module.",
);
