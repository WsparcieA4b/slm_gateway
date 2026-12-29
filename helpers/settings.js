


export const PORT = Number(process.env.PORT ?? 4010);
export const HOST = "127.0.0.1";
export const UPSTREAM_URL = process.env.LLM_UPSTREAM_URL ?? "http://127.0.0.1:8080";
export const MODEL_NAME = process.env.LLM_MODEL ?? "qwen-local";
export const GATEWAY_TOKEN = process.env.GATEWAY_TOKEN ?? "";
// .env daje string, a Number("90_000") to NaN (= natychmiastowy timeout) - stad usuwanie "_"
export const TIMEOUT_MS = Number(String(process.env.REQUEST_TIMEOUT_MS ?? 90_000).replaceAll("_", ""));
