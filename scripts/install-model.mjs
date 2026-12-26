import { createWriteStream, existsSync } from "node:fs";
import { mkdir, rename, rm } from "node:fs/promises";
import { dirname } from "node:path";
import { pipeline } from "node:stream/promises";
import { modelPath, modelURL, verifyModel } from "../server/model.mjs";
if (!existsSync(modelPath)) {
  await mkdir(dirname(modelPath), { recursive: true });
  const temp = modelPath + "." + process.pid + ".part";
  try {
    console.log("Downloading Qwen2.5 0.5B Instruct Q4_K_M (491 MB) from Hugging Face…");
    const response = await fetch(modelURL, { signal: AbortSignal.timeout(1800000) });
    if (!response.ok || !response.body)
      throw Error("Model download failed, HTTP " + response.status);
    await pipeline(response.body, createWriteStream(temp, { flags: "wx" }));
    await verifyModel(temp);
    await rename(temp, modelPath);
  } finally {
    await rm(temp, { force: true });
  }
} else await verifyModel(modelPath);
console.log("Qwen weights verified. Restart Twiggy to use the local model.");
