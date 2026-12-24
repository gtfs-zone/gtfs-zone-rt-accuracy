/** The panel: a breadcrumb trail over what was loaded, and the scores. */

import {
  routeCrumb,
  stopCrumbs,
  truncateCrumb,
} from 'gtfs-zone-web-common/gtfs/breadcrumbs';
import type { GTFSScheduled } from 'gtfs-zone-web-common/gtfs/scheduled';
import {
  renderBreadcrumbTrail,
  type BreadcrumbItem,
} from 'gtfs-zone-web-common/ui/breadcrumb-trail';
import { escapeHtml } from 'gtfs-zone-web-common/util/escape-html';
import { t } from '../i18n/messages';
import type { MapFocus } from '../map-controller';
import type { GroupStats, Report } from '../metrics/score';
import { renderHorizonChart } from './horizon-chart';
import {
  formatMetric,
  metricLabel,
  metricLongLabel,
  metricValue,
  METRICS,
  type Metric,
} from './metrics-format';
import { lineSwatch, type ProducerMark } from './producer-colors';

export interface ReportViewState {
  label: string;
  timeZone: string;
  /** Set while loading or scoring. */
  status: string | null;
  report: Report | null;
  /** The compared producers, in display order. */
  marks: ProducerMark[];
  /** Producers with days not replayed by their current version. */
  mixed: { label: string; builds: string }[];
  gtfsMissing: boolean;
  metric: Metric;
  /** Route and stop names; null without a GTFS snapshot. */
  feed: GTFSScheduled | null;
  /** What the scores are narrowed to. */
  filter: MapFocus;
}

function swatch(mark: ProducerMark): string {
  return `<span class="inline-flex items-center gap-1 whitespace-nowrap" title="${escapeHtml(mark.producer)}">${lineSwatch(mark)}${escapeHtml(mark.label)}</span>`;
}

function section(title: string, body: string): string {
  return `<section class="space-y-2"><h3 class="text-sm font-semibold">${title}</h3>${body}</section>`;
}

/** `rowAttrs` holds extra attributes per row, such as a click target. */
function table(head: string[], rows: string[][], rowAttrs?: string[]): string {
  const th = head.map((h) => `<th>${h}</th>`).join('');
  const tr = rows
    .map(
      (r, n) =>
        `<tr ${rowAttrs?.[n] ?? ''}>${r.map((c, i) => `<td class="${i ? 'text-right tabular-nums' : ''}">${c}</td>`).join('')}</tr>`
    )
    .join('');
  return `<div class="overflow-x-auto"><table class="table table-xs"><thead><tr>${th}</tr></thead><tbody>${tr}</tbody></table></div>`;
}

/** A route's short-name badge in its color and its long name, else its id. */
function routeLabel(routeId: string, feed: GTFSScheduled | null): string {
  const route = feed?.routes.get(routeId);
  if (!route) {
    return escapeHtml(routeId);
  }
  const short = route.short_name || route.long_name || route.id;
  const long =
    route.short_name && route.long_name
      ? ` <span class="text-xs opacity-80">${escapeHtml(route.long_name)}</span>`
      : '';
  return `<span class="inline-flex items-center gap-1 whitespace-nowrap"><span class="badge badge-sm font-semibold border-0 ring-1 ring-base-content/20" style="background:${escapeHtml(route.color)};color:${escapeHtml(route.text_color)}">${escapeHtml(short)}</span>${long}</span>`;
}

/** Producers as columns, one row per group, showing `metric`. */
function breakdown(
  groups: GroupStats[],
  marks: ProducerMark[],
  metric: Metric,
  label: (key: string) => string = escapeHtml,
  rowAttrs?: (key: string) => string
) {
  const fmt = formatMetric(metric);
  return table(
    ['', ...marks.map(swatch)],
    groups.map((g) => [
      label(g.key),
      ...marks.map((m) => fmt(metricValue(g.producers[m.producer], metric))),
    ]),
    rowAttrs ? groups.map((g) => rowAttrs(g.key)) : undefined
  );
}

/** The loaded data, then what the scores are narrowed to. */
function trail(state: ReportViewState): BreadcrumbItem<MapFocus>[] {
  const root: BreadcrumbItem<MapFocus> = {
    typeLabel: t('crumb.data'),
    label: truncateCrumb(state.label),
    pageState: { type: 'home' },
  };
  const { filter, feed } = state;
  switch (filter.type) {
    case 'route':
      return [root, routeCrumb(feed, filter.route_id)];
    case 'stop':
      return [root, ...stopCrumbs(feed, filter.stop_id)];
    case 'vehicle': {
      const trip = filter.tripKey.slice(filter.tripKey.indexOf('|') + 1);
      const routeId = trip ? feed?.trips.get(trip)?.route_id : undefined;
      return [
        root,
        ...(routeId ? [routeCrumb(feed, routeId)] : []),
        {
          typeLabel: t('crumb.vehicle'),
          label: truncateCrumb(
            trip
              ? t('crumb.vehicleTrip', { vehicle: filter.key, trip })
              : filter.key
          ),
          pageState: filter,
        },
      ];
    }
    default:
      return [root];
  }
}

function overall(report: Report, marks: ProducerMark[]): string {
  return table(
    [t('report.producer'), ...METRICS.map(metricLabel)],
    marks.map((mark) => [
      swatch(mark),
      ...METRICS.map((m) =>
        formatMetric(m)(metricValue(report.overall.producers[mark.producer], m))
      ),
    ])
  );
}

/** A line saying what is being waited for. */
export function renderStatus(text: string): string {
  return `<p class="flex items-center gap-2 text-sm"><span class="loading loading-spinner loading-xs"></span><span class="min-w-0 [overflow-wrap:anywhere]">${escapeHtml(text)}</span></p>`;
}

/** Something to know before reading the scores. */
function note(text: string): string {
  return `<p class="text-xs border-l-2 border-warning pl-2">${escapeHtml(text)}</p>`;
}

/** What the errors rest on: the shared samples, and what to know about them. */
function basis(state: ReportViewState, report: Report): string {
  const { counts, limiting, substituted } = report;
  const label = (producer: string) =>
    state.marks.find((m) => m.producer === producer)?.label ?? producer;
  const vars = {
    n: counts.shared.toLocaleString(),
    share: counts.samples
      ? ((counts.shared / counts.samples) * 100).toFixed(1)
      : '0',
  };
  const shared =
    report.producers.length > 1
      ? t('report.shared', { ...vars, producers: report.producers.length })
      : t('report.covered', vars);
  const limit = !limiting
    ? ''
    : limiting.samples
      ? ` ${t('report.limiting', { producer: label(limiting.producer), n: limiting.samples.toLocaleString() })}`
      : ` ${t('report.fewest', { producer: label(limiting.producer) })}`;
  const notes = [
    ...state.mixed.map((m) =>
      t('report.mixed', { producer: m.label, builds: m.builds })
    ),
    ...state.marks.flatMap(({ producer, label }) => {
      const swaps = substituted[producer];
      return [
        swaps?.arrivals
          ? t('report.arrivalsByDeparture', {
              producer: label,
              n: swaps.arrivals.toLocaleString(),
            })
          : '',
        swaps?.departures
          ? t('report.departuresByArrival', {
              producer: label,
              n: swaps.departures.toLocaleString(),
            })
          : '',
      ].filter(Boolean);
    }),
  ];
  return `<p class="text-sm" id="report-shared">${escapeHtml(shared + limit)}</p>${notes.map(note).join('')}`;
}

function metricPicker(metric: Metric): string {
  const buttons = METRICS.map(
    (m) =>
      `<button class="join-item btn btn-xs ${m === metric ? 'btn-active btn-primary' : ''}" data-metric="${m}" title="${escapeHtml(metricLongLabel(m))}">${metricLabel(m)}</button>`
  ).join('');
  return `<div class="flex items-center gap-2 flex-wrap"><span class="text-xs opacity-70">${t('report.metric')}</span><div class="join">${buttons}</div></div>`;
}

export class ReportView {
  /** Called when the reader picks another metric. */
  onMetric: ((metric: Metric) => void) | null = null;
  /** Called when a By route row or a breadcrumb is clicked. */
  onNavigate: ((focus: MapFocus) => void) | null = null;

  /**
   * `head` gets the trail and status, `body` the scores. `href` gives a
   * crumb's link, for clicks that open it elsewhere.
   */
  constructor(
    private head: HTMLElement,
    private body: HTMLElement,
    private href: (focus: MapFocus) => string
  ) {
    const onClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      const btn = target.closest<HTMLElement>('[data-metric]');
      if (btn?.dataset.metric) {
        this.onMetric?.(btn.dataset.metric as Metric);
        return;
      }
      const crumb = target.closest<HTMLElement>('[data-nav]');
      if (crumb?.dataset.nav) {
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) {
          return;
        }
        e.preventDefault();
        this.onNavigate?.(JSON.parse(crumb.dataset.nav) as MapFocus);
        return;
      }
      const row = target.closest<HTMLElement>('[data-route]');
      if (row?.dataset.route) {
        this.onNavigate?.({ type: 'route', route_id: row.dataset.route });
      }
    };
    head.addEventListener('click', onClick);
    body.addEventListener('click', onClick);
  }

  render(state: ReportViewState): void {
    const status = state.status ? renderStatus(state.status) : '';
    this.head.innerHTML = `<div class="flex flex-col gap-2">${renderBreadcrumbTrail(trail(state), this.href)}${status}</div>`;

    const parts: string[] = [];
    const filter = state.filter;
    const r = state.report;
    const marks = state.marks.filter((m) => r?.producers.includes(m.producer));
    if (r) {
      parts.push(
        `<p class="text-sm">${escapeHtml(
          t('report.summary', {
            trips: r.counts.trips.toLocaleString(),
            visits: r.counts.visitsWithActual.toLocaleString(),
            samples: r.counts.samples.toLocaleString(),
          })
        )}</p>`
      );
      if (r.counts.unresolvedPredictions) {
        parts.push(
          note(
            t('report.unresolved', {
              n: r.counts.unresolvedPredictions.toLocaleString(),
            })
          )
        );
      }
      if (state.gtfsMissing) {
        parts.push(`<p class="text-xs opacity-70">${t('report.noGtfs')}</p>`);
      }
      if (r.counts.samples === 0) {
        parts.push(`<p class="text-sm">${t('report.noSamples')}</p>`);
      } else if (marks.length === 0) {
        parts.push(`<p class="text-sm">${t('report.noProducers')}</p>`);
      } else {
        parts.push(basis(state, r));
        const m = state.metric;
        const byTrip = filter.type === 'vehicle';
        const byRoute = filter.type !== 'route' && !byTrip;
        parts.push(
          section(t('report.overall'), overall(r, marks)),
          metricPicker(m),
          section(
            t('report.chart', { metric: metricLongLabel(m) }),
            '<div id="horizon-chart" class="w-full"></div>'
          ),
          section(t('report.byHorizon'), breakdown(r.byHorizon, marks, m)),
          byRoute
            ? section(
                t('report.byRoute'),
                breakdown(
                  r.byRoute,
                  marks,
                  m,
                  (key) => routeLabel(key, state.feed),
                  (key) =>
                    key === '-'
                      ? ''
                      : `class="cursor-pointer hover" data-route="${escapeHtml(key)}"`
                )
              )
            : '',
          byTrip
            ? ''
            : section(t('report.byDate'), breakdown(r.byDate, marks, m)),
          section(
            t('report.byHour', { zone: state.timeZone }),
            breakdown(r.byHour, marks, m)
          ),
          `<p class="text-xs opacity-70">${t('report.method')}</p>`
        );
      }
    }
    this.body.innerHTML = `<div class="flex flex-col gap-4">${parts.join('')}</div>`;
    const chartEl = this.body.querySelector<HTMLElement>('#horizon-chart');
    if (r && chartEl) {
      renderHorizonChart(
        chartEl,
        r,
        marks,
        state.metric,
        formatMetric(state.metric)
      );
    }
  }
}
