export function logInfo(scope: string, message: string, data?: unknown): void {
  const ts = new Date().toISOString().split('T')[1].slice(0, 8);
  if (data !== undefined) {
    console.log(`[${ts}] [${scope}] ${message}`, data);
  } else {
    console.log(`[${ts}] [${scope}] ${message}`);
  }
}
