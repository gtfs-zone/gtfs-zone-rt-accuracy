/**
 * The panel's producer picker: a row per recorded producer and per published
 * method variant, picked for the comparison by clicking it.
 */

import { SELECTED_ROW_CLASS } from 'gtfs-zone-web-common/ui/selectable-row';
import { showHelpModal } from 'gtfs-zone-web-common/ui/help-modal';
import { escapeHtml } from 'gtfs-zone-web-common/util/escape-html';
import { t } from '../i18n/messages';
import { METHODS_PAGE } from './methods-page';
import { lineSwatch, type ProducerStyle } from './producer-colors';
import { hasOldBuilds, type ProducerOption } from './producer-options';

export interface PickerState {
  options: ProducerOption[];
  /** The style of each ticked producer. */
  ticked: Map<string, ProducerStyle>;
  /** Archive days in the loaded range. */
  days: number;
  /** Set when methods cannot be described or listed. */
  note: string | null;
}

/** Every version and params the days of a range were replayed with. */
export function buildsText({ builds }: ProducerOption): string {
  return builds
    .map((b) =>
      t(b.current ? 'producers.build' : 'producers.oldBuild', {
        version: b.version,
        hash: b.paramsHash,
        count: b.days,
      })
    )
    .join(', ');
}

function row(o: ProducerOption, state: PickerState): string {
  const style = state.ticked.get(o.producer);
  const empty = o.variant !== null && o.dates.length === 0;
  const mixed = hasOldBuilds(o)
    ? `<span class="badge badge-xs badge-warning" title="${escapeHtml(buildsText(o))}">${escapeHtml(t('producers.mixed'))}</span>`
    : '';
  const meta =
    o.variant === null
      ? t('producers.recorded')
      : [
          o.builds.length === 1 ? `v${o.builds[0].version}` : '',
          t('producers.days', { n: o.dates.length, count: state.days }),
        ]
          .filter(Boolean)
          .join(', ');
  const swatch = style
    ? lineSwatch(style)
    : '<span class="w-4 shrink-0"></span>';
  const reason = empty ? t('producers.noDays') : o.producer;
  return `<li title="${escapeHtml(reason)}">
    <button type="button" class="w-full text-left rounded px-2 py-1 ${style ? SELECTED_ROW_CLASS : ''} ${empty ? 'opacity-50' : 'cursor-pointer hover:bg-base-200'}" data-producer="${escapeHtml(o.producer)}" aria-pressed="${Boolean(style)}"${empty ? ' disabled' : ''}>
      <span class="flex items-center gap-2">
        ${swatch}
        <span class="text-sm min-w-0 [overflow-wrap:anywhere]">${escapeHtml(o.label)}</span>
        <span class="ml-auto flex items-center gap-1 text-xs whitespace-nowrap">${mixed}<span class="opacity-70 tabular-nums">${escapeHtml(meta)}</span></span>
      </span>
      ${o.summary ? `<span class="block pl-6 text-xs opacity-70 line-clamp-2">${escapeHtml(o.summary)}</span>` : ''}
    </button>
  </li>`;
}

export class ProducerPicker {
  /** Called with a producer whose row was clicked. */
  onToggle: ((producer: string) => void) | null = null;
  private open = true;

  constructor(private el: HTMLElement) {
    el.addEventListener('click', (e) => {
      const target = e.target as HTMLElement;
      const picked = target.closest<HTMLElement>('[data-producer]');
      if (picked?.dataset.producer) {
        this.onToggle?.(picked.dataset.producer);
      } else if (target.closest('[data-methods]')) {
        void showHelpModal(METHODS_PAGE);
      }
    });
    el.addEventListener(
      'toggle',
      (e) => {
        this.open = (e.target as HTMLDetailsElement).open;
      },
      true
    );
  }

  /** Null hides the picker. */
  render(state: PickerState | null): void {
    if (!state) {
      this.el.innerHTML = '';
      return;
    }
    const focused = (document.activeElement as HTMLElement | null)?.dataset
      .producer;
    this.el.innerHTML = `<details class="space-y-2"${this.open ? ' open' : ''}>
      <summary class="cursor-pointer text-sm font-semibold">${escapeHtml(t('producers.title', { n: state.ticked.size, total: state.options.length }))}</summary>
      <ul class="space-y-1">${state.options.map((o) => row(o, state)).join('')}</ul>
      ${state.note ? `<p class="text-xs opacity-70">${escapeHtml(state.note)}</p>` : ''}
      <button type="button" class="link text-xs" data-methods>${escapeHtml(t('producers.about'))}</button>
    </details>`;
    if (focused) {
      this.el
        .querySelector<HTMLElement>(`[data-producer="${CSS.escape(focused)}"]`)
        ?.focus();
    }
  }
}
