export type RetryOptions = {
  retries?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  shouldRetry?: (err: any) => boolean;
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function withRetry<T>(fn: () => Promise<T>, opts: RetryOptions = {}): Promise<T> {
  const {
    retries = 2,
    baseDelayMs = 250,
    maxDelayMs = 1500,
    shouldRetry = (err) => {
      // Retry only when online and error looks transient
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
      const msg = String(err?.message || err || '');
      const code = err?.code;
      return (
        code === 0 ||
        /network|timeout|temporar|fetch|ECONN|ENOTFOUND/i.test(msg)
      );
    },
  } = opts;

  let attempt = 0;
  // eslint-disable-next-line no-constant-condition
  while (true) {
    try {
      return await fn();
    } catch (err) {
      attempt++;
      if (attempt > retries || !shouldRetry(err)) throw err;
      const delay = Math.min(maxDelayMs, baseDelayMs * Math.pow(2, attempt - 1));
      await sleep(delay);
    }
  }
}


