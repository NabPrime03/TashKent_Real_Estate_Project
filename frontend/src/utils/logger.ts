const isDev = typeof __DEV__ !== 'undefined' ? __DEV__ : true;

function timestamp(): string {
  return new Date().toISOString().split('T')[1].slice(0, 8);
}

export const logger = {
  info(scope: string, message: string, data?: unknown): void {
    if (!isDev) return;
    if (data !== undefined) {
      console.log(`[${timestamp()}] [INFO] [${scope}] ${message}`, data);
    } else {
      console.log(`[${timestamp()}] [INFO] [${scope}] ${message}`);
    }
  },
  warn(scope: string, message: string, data?: unknown): void {
    if (!isDev) return;
    if (data !== undefined) {
      console.warn(`[${timestamp()}] [WARN] [${scope}] ${message}`, data);
    } else {
      console.warn(`[${timestamp()}] [WARN] [${scope}] ${message}`);
    }
  },
  error(scope: string, message: string, data?: unknown): void {
    if (data !== undefined) {
      console.error(`[${timestamp()}] [ERROR] [${scope}] ${message}`, data);
    } else {
      console.error(`[${timestamp()}] [ERROR] [${scope}] ${message}`);
    }
  },
};
