import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { gzipSync } from 'node:zlib';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import type { RetryOptions } from '../src/archive-file';

/** How the server treats one request: a status, or where and how it ends. */
type Fault =
  | { status: number }
  | { at: number; then: 'end' | 'drop' | 'stall' }
  | { silent: true }
  | null;

const server = vi.hoisted(() => ({ base: '' }));
vi.mock('../src/archive-base', () => ({
  archiveUrl: (path: string) => `${server.base}/${path}`,
  dayPath: (feed: string, date: string, file: string) =>
    `tides/${feed}/${date}/${file}`,
}));

const { FileError, readJson } = await import('../src/archive-file');
const { readCsv } = await import('../src/worker/load');

const LINES = Array.from({ length: 5000 }, (_, i) => `${i},value ${i}`);
const CSV = `id,text\n${LINES.join('\n')}\n`;
const EXPECTED = LINES.map((_, i) => String(i));

let http: Server;
/** One per request, in order; none left means a good answer. */
let faults: Fault[] = [];
let etags: string[] = [];
let gzip = false;
let requests = 0;

beforeAll(async () => {
  http = createServer((req, res) => {
    requests++;
    const fault = faults.shift() ?? null;
    const etag = etags.shift();
    if (etag) {
      res.setHeader('ETag', etag);
    }
    if (fault && 'silent' in fault) {
      return;
    }
    if (fault && 'status' in fault) {
      res.writeHead(fault.status).end();
      return;
    }
    const text = req.url!.endsWith('.json') ? '{"a": [1, 2]}' : CSV;
    const body = gzip ? gzipSync(text) : Buffer.from(text);
    if (gzip) {
      res.setHeader('Content-Encoding', 'gzip');
    }
    if (!fault) {
      res.end(body);
      return;
    }
    res.write(body.subarray(0, Math.floor(body.length * fault.at)), () => {
      if (fault.then === 'end') {
        res.end();
      } else if (fault.then === 'drop') {
        setTimeout(() => req.socket.destroy(), 20);
      }
    });
  });
  await new Promise<void>((r) => http.listen(0, '127.0.0.1', r));
  server.base = `http://127.0.0.1:${(http.address() as AddressInfo).port}`;
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterAll(() => {
  http.closeAllConnections();
  http.close();
  vi.restoreAllMocks();
});
beforeEach(() => {
  faults = [];
  etags = [];
  gzip = false;
  requests = 0;
});

/** Reads the CSV and gives the ids handed on and the tries announced. */
async function read(expected = 0) {
  const ids: (string | undefined)[] = [];
  const tries: number[] = [];
  const options: RetryOptions = {
    delays: [1, 1],
    stallMs: 150,
    onRetry: (n) => tries.push(n),
  };
  let error: unknown = null;
  try {
    await readCsv(
      'f.csv',
      (rows) => ids.push(...rows.map((r) => r.id)),
      expected,
      options
    );
  } catch (err) {
    error = err;
  }
  return { ids, tries, error };
}

describe('reading an archive file', () => {
  const passing: [string, Fault][] = [
    ['a server error', { status: 503 }],
    ['a dropped connection', { at: 0.5, then: 'drop' }],
    ['a stall before the answer', { silent: true }],
    ['a stall in the middle', { at: 0.5, then: 'stall' }],
    ['a body cut within a row', { at: 0.5, then: 'end' }],
  ];
  for (const [name, fault] of passing) {
    it(`hands each row on once after ${name}`, async () => {
      faults = [fault, fault];
      const { ids, tries, error } = await read();
      expect(error).toBeNull();
      expect(ids).toEqual(EXPECTED);
      expect(tries).toEqual([2, 3]);
    });
  }

  it('hands each row on once when a gzipped body is cut', async () => {
    gzip = true;
    faults = [{ at: 0.5, then: 'end' }];
    const { ids, error } = await read();
    expect(error).toBeNull();
    expect(ids).toEqual(EXPECTED);
  });

  const lasting: [string, Fault, string][] = [
    ['server errors', { status: 503 }, 'http'],
    ['dropped connections', { at: 0.5, then: 'drop' }, 'network'],
    ['stalls', { at: 0.5, then: 'stall' }, 'stalled'],
    ['cut bodies', { at: 0.5, then: 'end' }, 'incomplete'],
  ];
  for (const [name, fault, problem] of lasting) {
    it(`gives up after three tries on ${name}`, async () => {
      faults = [fault, fault, fault, null];
      const { error } = await read();
      expect(error).toBeInstanceOf(FileError);
      expect(error).toMatchObject({ path: 'f.csv', problem });
      expect(requests).toBe(3);
    });
  }

  it('does not retry a missing file', async () => {
    faults = [{ status: 404 }];
    expect((await read()).error).toMatchObject({ problem: 'missing' });
    expect(requests).toBe(1);
  });

  it('notices a file with fewer rows than the index counts', async () => {
    expect((await read(5001)).error).toMatchObject({ problem: 'incomplete' });
    expect((await read(5000)).error).toBeNull();
  });

  it('does not mix two versions of a file', async () => {
    faults = [{ at: 0.5, then: 'drop' }];
    etags = ['"1"', '"2"'];
    expect((await read()).error).toMatchObject({ problem: 'changed' });
  });

  it('retries JSON that was cut short', async () => {
    faults = [
      { at: 0.5, then: 'end' },
      { at: 0.5, then: 'drop' },
    ];
    const options = { delays: [1, 1], stallMs: 150 };
    expect(await readJson('x.json', options)).toEqual({ a: [1, 2] });
    expect(requests).toBe(3);
  });

  it('passes on an error of the reader itself at once', async () => {
    const failing = readCsv('f.csv', () => {
      throw new Error('bug');
    });
    await expect(failing).rejects.toThrow('bug');
    expect(requests).toBe(1);
  });
});
