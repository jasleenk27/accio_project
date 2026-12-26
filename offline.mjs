import fs from "node:fs";
const read = (p) => fs.readFileSync("dist/" + p, "utf8");
const uri = (p, m) => "data:" + m + ";base64," + fs.readFileSync("dist/" + p).toString("base64");
const images = Object.fromEntries(
  fs.readdirSync("dist/food").map((f) => [f.split(".")[0], uri("food/" + f, "image/webp")]),
);
for (const folder of ["depth","detail"]) {
  for (const file of fs.readdirSync("dist/"+folder)) {
    const path=folder+"/"+file;
    images[path]=uri(path,folder==="depth"?"image/png":"image/webp");
  }
}
let html = read("index.html").replace(
  /<link [^>]*href="\/([^"]+.css)"[^>]*>/g,
  (_, f) =>
    "<style>" +
    read(f).replace(/\/type\/[\w.-]+\.woff/g, (v) => uri(v.slice(1), "font/woff")) +
    "</style>",
);
let script = "";
html = html.replace(/<script [^>]*src="\/([^"]+.js)"[^>]*><\/script>/, (_, f) => {
  script = read(f);
  return "";
});
fs.writeFileSync(
  "../Twiggy-Night-Kitchen.html",
  html.replace(
    "</body>",
    () =>
      "<script>window.twigAssets=" +
      JSON.stringify(images) +
      '</script><script type="module">' +
      script.replaceAll("</script", "<\\/script") +
      "</script></body>",
  ),
);
