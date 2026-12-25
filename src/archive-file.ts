/**
 * Reads archive files over a connection that may drop, stall or cut them
 * short: each is tried a few times, and what still fails is a `FileError`
 * that says which file and why.
 */

import { archiveUrl } from './archive-base';

export type Problem =
  /** The connection failed or broke off. */
  | 'network'
  | 'stalled'
  /** The server answered with an error status. */
  | 'http'
  | 'missing'
  /** It ended early, or is not what it should be. */
  | 'incomplete'
  /** It was replaced while being read. */
  | 'changed';

export class FileError extends Error {
  constructor(
    /** Within the archive. */
    readonly path: string,
    readonly problem: Problem,
    readonly status?: number
  ) {
    super(`${path}: ${problem}${status ? ` ${status}` : ''}`);
  }

  /** Whether another try can turn out differently. */
  get passing(): boolean {
    return this.problem === 'http'
      ? this.status! >= 500 || this.status === 408 || this.status === 429
      : this.problem !== 'missing' && this.problem !== 'changed';
  }
}

export interface RetryOptions {
  /** Pauses before each further try, in ms. */
  delays: number[];
  /** A read with no bytes for this long is given up, in ms. */
  stallMs: number;
  /** Called before each further try, counted from 2. */
  onRetry?: (attempt: number) => void;
}

export const RETRY: RetryOptions = { delays: [1000, 3000], stallMs: 20_000 };

/** Rejects as stalled when `work` takes longer than `ms`, else as `network`. */
async function within<T>(
  work: Promise<T>,
  ms: number,
  path: string
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race<T>([
      work,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new FileError(path, 'stalled')), ms);
      }),
    ]);
  } catch (err) {
    if (err instanceof FileError) {
      throw err;
    }
    console.warn(`[Archive] ${path}`, err);
    throw new FileError(path, 'network');
  } finally {
    clearTimeout(timer);
  }
}

export interface OpenFile {
  body: ReadableStream<Uint8Array>;
  etag: string | null;
}

/** One try at opening `path`; its body fails instead of stalling. */
async function open(
  path: string,
  stallMs: number,
  signal: AbortSignal,
  again: boolean
): Promise<OpenFile> {
  // A cut-short answer may have been cached, so a further try goes past it.
  const res = await within(
    fetch(archiveUrl(path), { signal, cache: again ? 'reload' : 'default' }),
    stallMs,
    path
  );
  if (res.status === 404 || res.status === 403) {
    throw new FileError(path, 'missing');
  }
  if (!res.ok || !res.body) {
    throw new FileError(path, 'http', res.status);
  }
  const reader = res.body.getReader();
  return {
    etag: res.headers.get('ETag'),
    body: new ReadableStream<Uint8Array>(
      {
        // Only waiting counts as a stall, not the time spent on a chunk.
        async pull(controller) {
          const { done, value } = await within(reader.read(), stallMs, path);
          if (done) {
            controller.close();
          } else {
            controller.enqueue(value);
          }
        },
        cancel: (reason) => reader.cancel(reason),
      },
      { highWaterMark: 0 }
    ),
  };
}

/**
 * Runs `use` on the opened file, again from the start when a try fails with a
 * passing `FileError`. Anything else `use` throws is passed on at once.
 */
export async function readFile<T>(
  path: string,
  use: (file: OpenFile) => Promise<T>,
  { delays, stallMs, onRetry }: RetryOptions = RETRY
): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    const abort = new AbortController();
    try {
      return await use(await open(path, stallMs, abort.signal, attempt > 1));
    } catch (err) {
      abort.abort();
      if (
        !(err instanceof FileError) ||
        !err.passing ||
        attempt > delays.length
      ) {
        throw err;
      }
      onRetry?.(attempt + 1);
      await new Promise((r) => setTimeout(r, delays[attempt - 1]));
    }
  }
}

/** For small files, which should not keep the reader waiting. */
const RETRY_SMALL: RetryOptions = { ...RETRY, stallMs: 8000 };

/** A JSON file; one that does not parse counts as cut short. */
export function readJson(
  path: string,
  options: RetryOptions = RETRY_SMALL
): Promise<unknown> {
  return readFile(
    path,
    async ({ body }) => {
      // Response.text() would hide why the body failed behind its own error.
      const decoder = new TextDecoder();
      const reader = body.getReader();
      let text = '';
      for (;;) {
        const { done, value } = await reader.read();
        if (done) {
          break;
        }
        text += decoder.decode(value, { stream: true });
      }
      try {
        return JSON.parse(text) as unknown;
      } catch {
        throw new FileError(path, 'incomplete');
      }
    },
    options
  );
}
