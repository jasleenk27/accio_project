import { createHash } from "node:crypto";
import { existsSync, createReadStream } from "node:fs";
import { fileURLToPath } from "node:url";
export const modelPath = fileURLToPath(new URL("../models/qwen.gguf", import.meta.url));
export const modelURL =
  "https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/resolve/9217f5db79a29953eb74d5343926648285ec7e67/qwen2.5-0.5b-instruct-q4_k_m.gguf";
export async function verifyModel(path) {
  const h = createHash("sha256");
  for await (const chunk of createReadStream(path)) h.update(chunk);
  if (h.digest("hex") !== "74a4da8c9fdbcd15bd1f6d01d621410d31c6fc00986f5eb687824e7b93d7a9db")
    throw Error("Qwen checksum mismatch. Remove the damaged file and run npm run model:install.");
}
export function localModel() {
  if (!existsSync(modelPath)) throw Error("Run npm run model:install first.");
  let loaded,
    queue = Promise.resolve(),
    pending = 0;
  async function init() {
    await verifyModel(modelPath);
    const { getLlama, LlamaChatSession } = await import("node-llama-cpp");
    const llama = await getLlama({ gpu: false, build: "never", logLevel: "error" });
    try {
      const model = await llama.loadModel({ modelPath });
      return { llama, model, LlamaChatSession };
    } catch (e) {
      await llama.dispose();
      throw e;
    }
  }
  async function run(prompt, choices, signal, onTextChunk) {
    signal.throwIfAborted();
    loaded ??= init();
    const { llama, model, LlamaChatSession } = await loaded;
    signal.throwIfAborted();
    // Each request gets an empty context. Never reuse chat history across accounts.
    const ctx = await model.createContext({ contextSize: 2048, threads: 4 });
    try {
      const session = new LlamaChatSession({
        contextSequence: ctx.getSequence(),
        systemPrompt: onTextChunk
          ? "You are a concise Indian food assistant. Output one provided sentence exactly."
          : "You are an Indian food recommendation assistant. Choose the best match for the customer from the offered menu. Output only its label.",
      });
      const grammar = await llama.createGrammar({
        grammar: "root ::= " + choices.map((s) => JSON.stringify(s)).join(" | "),
      });
      const answer = await session.prompt(prompt, {
        grammar,
        temperature: 0,
        maxTokens: onTextChunk ? 160 : 12,
        onTextChunk,
        signal,
      });
      if (!choices.includes(answer.trim())) throw Error("Invalid model choice");
      return answer.trim();
    } finally {
      await ctx.dispose();
    }
  }
  return {
    async choose(prompt, choices, signal, onTextChunk) {
      if (pending >= 4) throw Error("Model busy");
      pending++;
      const job = queue.then(() => run(prompt, choices, signal, onTextChunk));
      queue = job.catch(() => {});
      try {
        return await job;
      } finally {
        pending--;
      }
    },
    async close() {
      await queue;
      if (loaded)
        await loaded.then(
          ({ llama }) => llama.dispose(),
          () => {},
        );
    },
  };
}
