/** Pieces the panel's sections share. */

import { escapeHtml } from 'gtfs-zone-web-common/util/escape-html';
import { lineSwatch, type ProducerMark } from './producer-colors';

export function swatch(mark: ProducerMark): string {
  return `<span class="inline-flex items-center gap-1 whitespace-nowrap" title="${escapeHtml(mark.producer)}">${lineSwatch(mark)}${escapeHtml(mark.label)}</span>`;
}

export function section(title: string, body: string): string {
  return `<section class="space-y-2"><h3 class="text-sm font-semibold">${title}</h3>${body}</section>`;
}

/** A link out of the app; `url` must be known to be safe. */
export function link({ label, url }: { label: string; url: string }): string {
  return `<a class="link" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(label)}</a>`;
}

/** `rowAttrs` holds extra attributes per row, such as a click target. */
export function table(
  head: string[],
  rows: string[][],
  rowAttrs?: string[]
): string {
  const th = head.map((h) => `<th>${h}</th>`).join('');
  const tr = rows
    .map(
      (r, n) =>
        `<tr ${rowAttrs?.[n] ?? ''}>${r.map((c, i) => `<td class="${i ? 'text-right tabular-nums' : ''}">${c}</td>`).join('')}</tr>`
    )
    .join('');
  return `<div class="overflow-x-auto"><table class="table table-xs"><thead><tr>${th}</tr></thead><tbody>${tr}</tbody></table></div>`;
}
