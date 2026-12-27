/**
 * The panel's curve section: fits a prediction curve for one of the compared
 * producers in the worker, shows how it does on later days, and saves it.
 */

import {
  ISO_DATE_CODEC,
  openCalendar,
} from 'gtfs-zone-web-common/ui/calendar-input';
import { showHelpModal } from 'gtfs-zone-web-common/ui/help-modal';
import type { HelpPage } from 'gtfs-zone-web-common/ui/help-pages';
import { escapeHtml } from 'gtfs-zone-web-common/util/escape-html';
import { t } from '../i18n/messages';
import type { Benchmark } from '../metrics/benchmarks';
import {
  FIT_SHARE,
  MIN_FIT_DAYS,
  MIN_ROUTE_DAYS,
  MIN_TEST_DAYS,
  serializeCurve,
  type CurveFile,
  type CurveOptions,
  type CurveResult,
  type CurveScore,
} from '../metrics/curve';
import { renderCurveChart } from './curve-chart';
import { WEEK_START } from './load-step';
import { formatMetric, metricLongLabel, type Metric } from './metrics-format';
import type { ProducerMark } from './producer-colors';
import type { ProducerOption } from './producer-options';
import { link, table } from './report-parts';

export const CURVES_PAGE = 'curves';

const SOURCES = {
  quantiles: {
    label: "O'Sullivan et al. 2016",
    url: 'https://orbit.dtu.dk/en/publications/uncertainty-in-bus-arrival-time-predictions-treating-heteroscedas/',
  },
  adjusters: {
    label: 'TheTransitClock',
    url: 'https://github.com/TheTransitClock/transitime',
  },
};

export interface CurveState {
  feed: string;
  /** The compared producers. */
  options: ProducerOption[];
  marks: ProducerMark[];
  /** The producers whose predictions the worker holds. */
  loaded: Set<string>;
  /** What the near quantile is chosen by. */
  benchmark: Benchmark;
}

type Fitted = Extract<CurveResult, { state: 'fitted' }>;

/** The first test day that leaves `FIT_SHARE` of `dates` to fit on. */
export function defaultSplit(dates: string[]): string {
  return dates[Math.floor(dates.length * FIT_SHARE)] ?? '';
}

/** Why no curve can be fitted for `option`, whatever the split, or null. */
export function curveRefusal(option: ProducerOption): string | null {
  if (!option.published) {
    return t('curve.recorded');
  }
  return option.published.curved
    ? t('curve.curved', { producer: option.label })
    : null;
}

export function curveFileName({ feed, method }: CurveFile): string {
  return `${feed}-${method}-curve.json`.replace(/[^\w.-]+/g, '_');
}

function download(file: CurveFile): void {
  const url = URL.createObjectURL(
    new Blob([serializeCurve(file)], { type: 'application/json' })
  );
  const a = document.createElement('a');
  a.href = url;
  a.download = curveFileName(file);
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

const small = (text: string) =>
  `<p class="text-xs opacity-70 [overflow-wrap:anywhere]">${escapeHtml(text)}</p>`;
const warn = (text: string) =>
  `<p class="text-xs border-l-2 border-warning pl-2">${escapeHtml(text)}</p>`;

function comparison(result: Fitted): string {
  const both = [result.without, result.with];
  const share = (v: number | null) =>
    v === null ? '-' : `${(v * 100).toFixed(1)}%`;
  const error = (metric: Metric & ('mae' | 'bias')) => [
    escapeHtml(metricLongLabel(metric)),
    ...both.map((s: CurveScore) => {
      const v = s[metric];
      return formatMetric(metric)(v === null ? null : v / 60);
    }),
  ];
  return table(
    ['', escapeHtml(t('curve.without')), escapeHtml(t('curve.with'))],
    [
      [
        `<span class="font-semibold">${escapeHtml(t('benchmark.score'))}</span>`,
        ...both.map(
          (s) =>
            `<span class="font-semibold">${share(s.benchmark.accurate)}</span>`
        ),
      ],
      [
        escapeHtml(t('benchmark.soon')),
        ...both.map((s) => share(s.benchmark.soon)),
      ],
      [
        escapeHtml(t('benchmark.late')),
        ...both.map((s) => share(s.benchmark.late)),
      ],
      error('mae'),
      error('bias'),
    ]
  );
}

export class CurveView {
  /** Fits a curve in the worker. */
  onFit: ((options: CurveOptions) => Promise<CurveResult>) | null = null;
  private state: CurveState | null = null;
  private open = false;
  private picked: string | null = null;
  /** Null for the default split. */
  private testFrom: string | null = null;
  private perRoute = false;
  /** Raised by whatever makes a running or shown fit stale. */
  private run = 0;
  private busy = false;
  private fit: {
    producer: string;
    benchmark: Benchmark;
    result: CurveResult;
  } | null = null;
  private error: string | null = null;

  constructor(private el: HTMLElement) {
    el.addEventListener('click', (e) => {
      const target = e.target as HTMLElement;
      if (target.closest('[data-curve-fit]')) {
        void this.start();
      } else if (target.closest('[data-curve-download]')) {
        if (this.fit?.result.state === 'fitted') {
          download(this.fit.result.file);
        }
      } else if (target.closest('[data-curves]')) {
        void showHelpModal(CURVES_PAGE);
      } else if (target.matches('#curve-from')) {
        this.pickDate(target as HTMLInputElement);
      }
    });
    el.addEventListener('change', (e) => {
      const target = e.target as HTMLInputElement;
      if (target.id === 'curve-producer') {
        this.picked = target.value;
        this.testFrom = null;
      } else if (target.id === 'curve-routes') {
        this.perRoute = target.checked;
      } else if (target.id === 'curve-from') {
        const valid = this.option()?.currentDates.some(
          (d) => d >= target.value
        );
        this.testFrom =
          valid && ISO_DATE_CODEC.parse(target.value) ? target.value : null;
      }
      this.clear();
      this.draw();
      this.el.querySelector<HTMLElement>(`#${target.id}`)?.focus();
    });
    el.addEventListener(
      'toggle',
      (e) => {
        this.open = (e.target as HTMLDetailsElement).open;
        this.drawChart();
      },
      true
    );
  }

  /** Forget the fit and the split, as another range is being loaded. */
  reset(): void {
    this.clear();
    this.testFrom = null;
    this.render(null);
  }

  /** Null hides the section. */
  render(state: CurveState | null): void {
    this.state = state;
    const known = state?.options.some((o) => o.producer === this.picked);
    if (state && !known) {
      this.clear();
      this.testFrom = null;
      this.picked =
        (state.options.find((o) => !curveRefusal(o)) ?? state.options[0])
          ?.producer ?? null;
    }
    this.draw();
  }

  private clear(): void {
    this.run++;
    this.busy = false;
    this.fit = null;
    this.error = null;
  }

  private option(): ProducerOption | undefined {
    return this.state?.options.find((o) => o.producer === this.picked);
  }

  private split(option: ProducerOption): string {
    return this.testFrom ?? defaultSplit(option.currentDates);
  }

  /** Why the button does nothing now, or null when it can be used. */
  private blocked(option: ProducerOption): string | null {
    const refusal = curveRefusal(option);
    if (refusal) {
      return refusal;
    }
    const from = this.split(option);
    const fit = option.currentDates.filter((d) => d < from).length;
    const test = option.currentDates.length - fit;
    if (fit < MIN_FIT_DAYS || test < MIN_TEST_DAYS) {
      return this.tooFewDays(fit, test);
    }
    return this.state?.loaded.has(option.producer) ? null : t('curve.loading');
  }

  private tooFewDays(fit: number, test: number): string {
    return t('curve.days', {
      fit,
      test,
      minFit: MIN_FIT_DAYS,
      minTest: MIN_TEST_DAYS,
    });
  }

  private pickDate(input: HTMLInputElement): void {
    const dates = this.option()?.currentDates ?? [];
    openCalendar(input, {
      value: input.value,
      codec: ISO_DATE_CODEC,
      weekStart: WEEK_START,
      min: dates[0],
      max: dates[dates.length - 1],
      dayInfo: (date) =>
        dates.includes(date)
          ? null
          : { disabled: true, title: t('producers.noDays') },
      onPick: (value) => {
        input.value = value;
        input.dispatchEvent(new Event('change', { bubbles: true }));
      },
    });
  }

  private async start(): Promise<void> {
    const option = this.option();
    const { state } = this;
    if (!state || !option?.published || this.busy || this.blocked(option)) {
      return;
    }
    this.clear();
    const run = this.run;
    const { benchmark } = state;
    const { method, params, paramsHash } = option.published;
    this.busy = true;
    this.draw();
    let result: CurveResult | null = null;
    let error: string | null = null;
    try {
      result = await this.onFit!({
        producer: option.producer,
        source: {
          feed: state.feed,
          method: method.id,
          method_version: method.version,
          params_hash: paramsHash,
          params,
        },
        dates: option.currentDates,
        testFrom: this.split(option),
        perRoute: this.perRoute,
        benchmark,
      });
    } catch (err) {
      error = err instanceof Error ? err.message : String(err);
    }
    if (run !== this.run) {
      return;
    }
    this.busy = false;
    this.fit = result && { producer: option.producer, benchmark, result };
    this.error = error;
    this.draw();
  }

  private draw(): void {
    const { state } = this;
    if (!state) {
      this.el.innerHTML = '';
      return;
    }
    const option = this.option();
    this.el.innerHTML = `<details class="space-y-2"${this.open ? ' open' : ''}>
      <summary class="cursor-pointer text-sm font-semibold">${escapeHtml(t('curve.title'))}</summary>
      ${small(t('curve.intro'))}
      ${option ? this.controls(state.options, option) : small(t('curve.none'))}
      <div data-curve-result class="space-y-2" aria-live="polite">${this.outcome()}</div>
      <button type="button" class="link text-xs" data-curves>${escapeHtml(t('curve.about'))}</button>
    </details>`;
    this.drawChart();
  }

  private controls(options: ProducerOption[], option: ProducerOption): string {
    const blocked = this.blocked(option);
    const from = this.split(option);
    const refused = curveRefusal(option) !== null;
    const fit = option.currentDates.filter((d) => d < from).length;
    const reason = blocked ?? '';
    return `<div class="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs">
        <label class="flex items-center gap-1.5 min-w-0"><span class="opacity-70">${escapeHtml(t('curve.producer'))}</span>
          <select id="curve-producer" class="select select-bordered select-xs w-auto max-w-full">${options
            .map(
              (o) =>
                `<option value="${escapeHtml(o.producer)}"${o === option ? ' selected' : ''}>${escapeHtml(o.label)}</option>`
            )
            .join('')}</select></label>
        <label class="flex items-center gap-1.5"><span class="opacity-70">${escapeHtml(t('curve.testFrom'))}</span>
          <input id="curve-from" type="text" class="input input-bordered input-xs w-28 font-mono tabular-nums" value="${escapeHtml(from)}" placeholder="YYYY-MM-DD" spellcheck="false" autocomplete="off"${refused ? ' disabled' : ''} /></label>
        <label class="flex items-center gap-1.5 cursor-pointer">
          <input id="curve-routes" type="checkbox" class="toggle toggle-xs"${this.perRoute ? ' checked' : ''}${refused ? ' disabled' : ''} />${escapeHtml(t('curve.perRoute'))}</label>
        <span title="${escapeHtml(reason)}"><button type="button" class="btn btn-primary btn-xs" data-curve-fit${blocked || this.busy ? ' disabled' : ''}>${escapeHtml(t('curve.fit'))}</button></span>
      </div>
      ${
        blocked
          ? warn(blocked)
          : small(
              t('curve.split', { fit, test: option.currentDates.length - fit })
            )
      }`;
  }

  private outcome(): string {
    if (this.busy) {
      return `<p class="flex items-center gap-2 text-sm"><span class="loading loading-spinner loading-xs"></span>${escapeHtml(t('curve.fitting'))}</p>`;
    }
    if (this.error !== null) {
      return warn(t('curve.failed', { reason: this.error }));
    }
    if (!this.fit) {
      return '';
    }
    const { result, benchmark } = this.fit;
    if (result.state === 'days') {
      return warn(this.tooFewDays(result.fit, result.test));
    }
    if (result.state === 'samples') {
      return warn(t('curve.samples'));
    }
    const { file, test } = result;
    const better =
      (result.with.benchmark.accurate ?? 0) >
      (result.without.benchmark.accurate ?? 0);
    const own = Object.keys(file.routes ?? {});
    const routes = !this.perRoute
      ? ''
      : own.length
        ? small(
            t('curve.routes', {
              n: own.length,
              total: result.routes,
              routes: own.join(', '),
            })
          )
        : small(t('curve.noRoutes', { days: MIN_ROUTE_DAYS }));
    return `<h4 class="text-xs font-semibold">${escapeHtml(t('curve.chart'))}</h4>
      <div id="curve-chart" class="w-full"></div>
      ${routes}
      <div data-curve-scores>${comparison(result)}</div>
      ${better ? '' : warn(t('curve.worse'))}
      ${small(
        t('curve.tested', {
          days: test.days,
          from: test.from,
          to: test.to,
          n: test.samples.toLocaleString(),
          benchmark: benchmark.name,
          by: benchmark.by,
        })
      )}
      ${small(t('curve.close'))}
      <button type="button" class="btn btn-xs" data-curve-download>${escapeHtml(t('curve.download'))}</button>`;
  }

  private drawChart(): void {
    const el = this.el.querySelector<HTMLElement>('#curve-chart');
    const mark = this.state?.marks.find((m) => m.producer === this.picked);
    if (this.open && el && mark && this.fit?.result.state === 'fitted') {
      el.replaceChildren();
      renderCurveChart(el, this.fit.result.file, mark);
    }
  }
}

export function curvesPage(): HelpPage {
  const paragraphs = [
    'curve.guide.what',
    'curve.guide.fit',
    'curve.guide.test',
    'curve.guide.trade',
    'curve.guide.routes',
    'curve.guide.preview',
    'curve.guide.file',
  ] as const;
  return {
    id: CURVES_PAGE,
    label: t('curve.guide.label'),
    group: 'Reference',
    title: t('curve.guide.title'),
    render: () => `<div class="space-y-3 text-sm">
      ${paragraphs
        .map(
          (key) =>
            `<p>${escapeHtml(t(key, { days: MIN_ROUTE_DAYS, share: FIT_SHARE * 100 }))}</p>`
        )
        .join('')}
      <div class="text-xs"><span class="font-medium">${escapeHtml(t('benchmark.sources'))}</span>
        <ul class="list-disc pl-5">
          <li>${link(SOURCES.quantiles)}: ${escapeHtml(t('curve.guide.quantiles'))}</li>
          <li>${link(SOURCES.adjusters)}: ${escapeHtml(t('curve.guide.adjusters'))}</li>
        </ul></div>
    </div>`,
  };
}
