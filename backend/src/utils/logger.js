const format = (level, message, meta) => {
  const timestamp = new Date().toISOString();
  const base = `[${timestamp}] [${level.toUpperCase()}] ${message}`;
  if (meta !== undefined) {
    try {
      return `${base} ${typeof meta === 'string' ? meta : JSON.stringify(meta)}`;
    } catch {
      return base;
    }
  }
  return base;
};

export const logger = {
  info(message, meta) {
    console.error(format('info', message, meta));
  },
  warn(message, meta) {
    console.error(format('warn', message, meta));
  },
  error(message, meta) {
    console.error(format('error', message, meta));
  },
  debug(message, meta) {
    if (process.env.NODE_ENV === 'development') {
      console.error(format('debug', message, meta));
    }
  },
};
