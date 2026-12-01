type Level = "debug" | "info" | "warn" | "error";

/** Minimal structured logger: one JSON object per line, suitable for Docker log collection. */
const write = (level: Level, message: string, meta?: Record<string, unknown>) => {
  const line = JSON.stringify({ time: new Date().toISOString(), level, message, ...meta });
  if (level === "error" || level === "warn") console.error(line);
  else console.log(line);
};

export const logger = {
  debug: (message: string, meta?: Record<string, unknown>) => {
    if (process.env.NODE_ENV !== "production") write("debug", message, meta);
  },
  info: (message: string, meta?: Record<string, unknown>) => write("info", message, meta),
  warn: (message: string, meta?: Record<string, unknown>) => write("warn", message, meta),
  error: (message: string, meta?: Record<string, unknown>) => write("error", message, meta),
};
