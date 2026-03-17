type Env = Record<string, string | undefined>;
const env = import.meta.env as unknown as Env;

const normalizeBackendUrl = (value?: string): string | undefined => {
  if (value === undefined) return undefined;
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (trimmed.toLowerCase() === "same-origin") return "";
  return trimmed;
};

export const backendUrl =
  normalizeBackendUrl(env.VITE_BACKEND_URL) ??
  normalizeBackendUrl(env.BACKEND_URL) ??
  // In dev, prefer same-origin so Vite proxy (`vite.config.ts`) handles `/api/*` and avoids CORS.
  (import.meta.env.DEV ? "" : "http://127.0.0.1:8000");
