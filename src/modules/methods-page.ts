/** The "Methods" help page, written from the archive's manifest. */

import type { HelpPage } from 'gtfs-zone-web-common/ui/help-pages';
import { escapeHtml } from 'gtfs-zone-web-common/util/escape-html';
import { t } from '../i18n/messages';
import { localized } from '../i18n/text';
import {
  type Credit,
  type Manifest,
  type ManifestResult,
  type Method,
} from './methods-manifest';

export const METHODS_PAGE = 'methods';

const NEEDS = new Map([
  ['schedule', t('methods.need.schedule')],
  ['fixes', t('methods.need.fixes')],
  ['recent', t('methods.need.recent')],
  ['history', t('methods.need.history')],
]);

function paramValue(value: unknown, unit: string | null): string {
  if (value === null || value === undefined) {
    return t('methods.off');
  }
  if (typeof value === 'boolean') {
    return t(value ? 'methods.yes' : 'methods.no');
  }
  return unit ? `${String(value)} ${unit}` : String(value);
}

/** Every param, with the value each variant of the method gives it. */
function params(method: Method, manifest: Manifest): string {
  if (method.params.length === 0) {
    return '';
  }
  const variants = manifest.variants.filter((v) => v.method === method);
  const head = variants
    .map((v) => `<th class="text-right">${escapeHtml(v.id)}</th>`)
    .join('');
  const rows = method.params
    .map(
      (p) => `<tr>
        <td><div class="font-mono">${escapeHtml(p.name)}</div><div class="opacity-70">${escapeHtml(localized(p.description))}</div></td>
        ${variants.map((v) => `<td class="text-right whitespace-nowrap tabular-nums">${escapeHtml(paramValue(v.params[p.name], p.unit))}</td>`).join('')}
      </tr>`
    )
    .join('');
  return `<div class="overflow-x-auto"><table class="table table-xs">
    <thead><tr><th>${escapeHtml(t('methods.params'))}</th>${head}</tr></thead>
    <tbody>${rows}</tbody></table></div>`;
}

/** Whether `url` may be linked: the manifest is data from outside. */
function isHttps(url: string): boolean {
  try {
    return new URL(url).protocol === 'https:';
  } catch {
    return false;
  }
}

function credit(c: Credit): string {
  const project = isHttps(c.url)
    ? `<a class="link" href="${escapeHtml(c.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(c.project)}</a>`
    : escapeHtml(c.project);
  const by = [c.authors, c.license].filter(Boolean).map(escapeHtml).join(', ');
  return `<li>${project}${by ? ` (${by})` : ''}${c.idea ? `: <span lang="en">${escapeHtml(c.idea)}</span>` : ''}</li>`;
}

function methodSection(method: Method, manifest: Manifest): string {
  const needs = method.needs.map((n) => NEEDS.get(n) ?? n).join(', ');
  return `<section class="space-y-2" data-method="${escapeHtml(method.id)}">
    <h4 class="font-semibold">${escapeHtml(localized(method.name))} <span class="text-xs font-normal opacity-70">${escapeHtml(method.id)} v${method.version}</span></h4>
    <p>${escapeHtml(localized(method.summary))}</p>
    ${needs ? `<p class="text-xs opacity-70">${escapeHtml(t('methods.needs', { needs }))}</p>` : ''}
    ${params(method, manifest)}
    <div class="text-xs"><span class="font-medium">${escapeHtml(t('methods.credits'))}</span>
      <ul class="list-disc pl-5">${method.credits.map(credit).join('')}</ul></div>
  </section>`;
}

/** Why there is no manifest to show, or null when there is one. */
export function manifestNote(result: ManifestResult): string | null {
  switch (result.state) {
    case 'ok':
      return result.manifest.variants.length ? null : t('methods.none');
    case 'missing':
      return t('methods.none');
    case 'unsupported':
      return t('methods.unsupported', { version: result.version });
    case 'failed':
      return t('methods.failed', { reason: result.reason });
  }
}

/** `current` gives the manifest as last fetched, null before that. */
export function methodsPage(current: () => ManifestResult | null): HelpPage {
  return {
    id: METHODS_PAGE,
    label: t('methods.label'),
    group: 'Reference',
    title: t('methods.title'),
    render: () => {
      const result = current();
      const body =
        result?.state === 'ok'
          ? result.manifest.methods
              .map((m) => methodSection(m, result.manifest))
              .join('')
          : '';
      const note = result && manifestNote(result);
      return `<div class="space-y-5 text-sm">
        <p>${escapeHtml(t('methods.intro'))}</p>
        ${note ? `<p>${escapeHtml(note)}</p>` : ''}
        ${body}
        <p class="opacity-70">${escapeHtml(t('methods.caveat'))}</p>
        <p class="opacity-70">${escapeHtml(t('report.method'))}</p>
      </div>`;
    },
  };
}
