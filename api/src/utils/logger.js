// Tiny structured logger: one JSON object per line, so Render/Railway/Datadog/Loki can parse it.
// No dependency on purpose. LOG_LEVEL=debug|info|warn|error|silent (default info, silent in tests).
const LEVELS = { debug: 10, info: 20, warn: 30, error: 40, silent: 100 };
const SECRET_KEYS = /pass(word)?|token|secret|authorization|accesstoken|cookie|api_?key/i;

export const redact = (value, depth = 0) => {
  if (value == null || depth > 4) return value;
  if (value instanceof Error) return { name: value.name, message: value.message, stack: value.stack };
  if (Array.isArray(value)) return value.map((v) => redact(v, depth + 1));
  if (typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, SECRET_KEYS.test(k) ? "[redacted]" : redact(v, depth + 1)])
    );
  }
  return value;
};

const threshold = () =>
  LEVELS[process.env.LOG_LEVEL] ?? (process.env.NODE_ENV === "test" || process.env.VITEST ? LEVELS.silent : LEVELS.info);

const write = (level, msg, fields = {}) => {
  if (LEVELS[level] < threshold()) return;
  const line = JSON.stringify({ level, time: new Date().toISOString(), msg, ...redact(fields) });
  (level === "error" || level === "warn" ? process.stderr : process.stdout).write(line + "\n");
};

export const logger = {
  debug: (msg, f) => write("debug", msg, f),
  info: (msg, f) => write("info", msg, f),
  warn: (msg, f) => write("warn", msg, f),
  error: (msg, f) => write("error", msg, f),
};
export default logger;
