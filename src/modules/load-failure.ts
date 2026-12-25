/** What failed while loading, kept in the panel until it is tried again. */

import { escapeHtml } from 'gtfs-zone-web-common/util/escape-html';
import { FileError } from '../archive-file';
import { t } from '../i18n/messages';

const DAY_FILE = /^tides\/[^/]+\/(\d{4}-\d{2}-\d{2})\/(.+)$/;

/** Splits an archive path into the day it belongs to, if any, and its file. */
function dayFile(path: string): { date: string | null; file: string } {
  const m = DAY_FILE.exec(path);
  return m ? { date: m[1], file: m[2] } : { date: null, file: path };
}

/** Why something failed, in a few words. */
export function problemText(err: unknown): string {
  if (!(err instanceof FileError)) {
    return String((err as Error)?.message || err);
  }
  return err.problem === 'http'
    ? t('load.problem.http', { status: err.status ?? '' })
    : t(`load.problem.${err.problem}`);
}

/** Which file of which day failed, and why. */
export function failureText(err: unknown): string {
  if (!(err instanceof FileError)) {
    return problemText(err);
  }
  const { date, file } = dayFile(err.path);
  const reason = problemText(err);
  return date
    ? t('load.dayFileFailed', { date, file, reason })
    : t('load.fileFailed', { file, reason });
}

/** The status line while a file is tried again. */
export function retryText(path: string, attempt: number): string {
  const { date, file } = dayFile(path);
  return t('load.retrying', { file: date ? `${date} ${file}` : file, attempt });
}

interface Failure {
  text: string;
  /** Null when trying again cannot help. */
  retry: (() => void) | null;
}

/** The failures shown, each under a key that a new try clears. */
export class FailureNotices {
  private failures = new Map<string, Failure>();

  constructor(private el: HTMLElement) {
    el.addEventListener('click', (e) => {
      const key = (e.target as HTMLElement).closest<HTMLElement>('[data-retry]')
        ?.dataset.retry;
      const failure = key === undefined ? undefined : this.failures.get(key);
      if (key !== undefined && failure) {
        this.clear(key);
        failure.retry?.();
      }
    });
  }

  show(key: string, text: string, retry: (() => void) | null): void {
    this.failures.set(key, { text, retry });
    this.draw();
  }

  /** Clears one failure, or all of them. */
  clear(key?: string): void {
    if (key === undefined) {
      this.failures.clear();
    } else {
      this.failures.delete(key);
    }
    this.draw();
  }

  private draw(): void {
    this.el.innerHTML = [...this.failures]
      .map(
        ([key, { text, retry }]) =>
          `<div role="alert" class="border-l-2 border-error pl-3 py-1 mb-2 space-y-2 text-sm" data-failure="${escapeHtml(key)}">
            <p class="[overflow-wrap:anywhere]">${escapeHtml(text)}</p>
            ${retry ? `<button type="button" class="btn btn-sm" data-retry="${escapeHtml(key)}">${escapeHtml(t('load.retry'))}</button>` : ''}
          </div>`
      )
      .join('');
  }
}
