/**
 * Published benchmarks in the panel and in the guide. Everything specific to
 * one comes from its entry in `metrics/benchmarks.ts`.
 */

import type { HelpPage } from 'gtfs-zone-web-common/ui/help-pages';
import { escapeHtml } from 'gtfs-zone-web-common/util/escape-html';
import { t } from '../i18n/messages';
import { localized } from '../i18n/text';
import { BENCHMARKS, type Benchmark } from '../metrics/benchmarks';
import type { Report } from '../metrics/score';
import type { ProducerMark } from './producer-colors';
import { link, section, swatch, table } from './report-parts';

export const BENCHMARKS_PAGE = 'benchmarks';

type Bucket = Benchmark['buckets'][number];

function duration(seconds: number): string {
  const min = Math.floor(seconds / 60);
  const s = seconds % 60;
  return [min ? `${min} min` : '', s || !min ? `${s} s` : '']
    .filter(Boolean)
    .join(' ');
}

function bucketLabel({ from, to }: Bucket): string {
  return t('benchmark.bucket', { from: from / 60, to: to / 60 });
}

function percent(share: number | null | undefined): string {
  return typeof share === 'number' ? `${Math.round(share * 100)}%` : '-';
}

const combineText = (b: Benchmark) =>
  t(b.combine === 'mean' ? 'benchmark.mean' : 'benchmark.pooled');
const aheadText = (b: Benchmark) =>
  t(
    b.ahead === 'actual' ? 'benchmark.aheadActual' : 'benchmark.aheadPredicted'
  );

function scores(
  benchmark: Benchmark,
  report: Report,
  marks: ProducerMark[]
): string {
  const results = marks.map(
    (m) => report.benchmarks[benchmark.id]?.[m.producer]
  );
  return table(
    ['', ...marks.map(swatch)],
    [
      [
        `<span class="font-semibold">${escapeHtml(t('benchmark.score'))}</span>`,
        ...results.map(
          (r) => `<span class="font-semibold">${percent(r?.accurate)}</span>`
        ),
      ],
      ...benchmark.buckets.map((b, i) => [
        `<div>${escapeHtml(bucketLabel(b))}</div><div class="opacity-70">${escapeHtml(t('benchmark.window', { sooner: duration(b.sooner), later: duration(b.later) }))}</div>`,
        ...results.map((r) => {
          const n = (r?.buckets[i].n ?? 0).toLocaleString();
          return `<span title="${escapeHtml(t('benchmark.bucketSamples', { n }))}">${percent(r?.buckets[i].accurate)}</span>`;
        }),
      ]),
      [
        escapeHtml(t('benchmark.soon')),
        ...results.map((r) => percent(r?.soon)),
      ],
      [
        escapeHtml(t('benchmark.late')),
        ...results.map((r) => percent(r?.late)),
      ],
      [
        escapeHtml(t('benchmark.samples')),
        ...results.map((r) => (r?.n ?? 0).toLocaleString()),
      ],
    ]
  );
}

function picker(list: readonly Benchmark[], picked: Benchmark): string {
  if (list.length < 2) {
    return '';
  }
  const buttons = list
    .map(
      (b) =>
        `<button type="button" class="join-item btn btn-xs ${b === picked ? 'btn-active btn-primary' : ''}" data-benchmark="${escapeHtml(b.id)}" aria-pressed="${b === picked}" title="${escapeHtml(b.name)}">${escapeHtml(b.by)}</button>`
    )
    .join('');
  return `<div class="join">${buttons}</div>`;
}

/** The benchmark with the id `picked`, or the first when there is none. */
export function pickedBenchmark(
  picked: string | null,
  list: readonly Benchmark[] = BENCHMARKS
): Benchmark | undefined {
  return list.find((b) => b.id === picked) ?? list[0];
}

/** The scores of one benchmark, with a choice when there are more. */
export function benchmarkSection(
  report: Report,
  marks: ProducerMark[],
  picked: string | null,
  list: readonly Benchmark[] = BENCHMARKS
): string {
  const benchmark = pickedBenchmark(picked, list);
  if (!benchmark) {
    return '';
  }
  const small = (text: string) =>
    `<p class="text-xs opacity-70">${escapeHtml(text)}</p>`;
  return section(
    escapeHtml(t('benchmark.title')),
    `<div id="benchmark" class="space-y-2">
      ${picker(list, benchmark)}
      <p class="text-sm">${escapeHtml(benchmark.name)} (${escapeHtml(benchmark.by)}): ${link({ label: t('benchmark.definition'), url: benchmark.sources[0].url })}</p>
      ${scores(benchmark, report, marks)}
      ${small(`${t('benchmark.read')} ${combineText(benchmark)}`)}
      ${small(aheadText(benchmark))}
      ${small(`${t('benchmark.ours')} ${t('benchmark.oursList')}`)}
      <button type="button" class="link text-xs" data-benchmarks>${escapeHtml(t('benchmark.about'))}</button>
    </div>`
  );
}

function guideSection(b: Benchmark): string {
  const windows = table(
    [t('benchmark.ahead'), t('benchmark.soonerBy'), t('benchmark.laterBy')].map(
      escapeHtml
    ),
    b.buckets.map((bucket) => [
      escapeHtml(bucketLabel(bucket)),
      escapeHtml(duration(bucket.sooner)),
      escapeHtml(duration(bucket.later)),
    ])
  );
  const rules = [
    aheadText(b),
    t(
      b.edges === 'accurate'
        ? 'benchmark.edgesAccurate'
        : 'benchmark.edgesMissed'
    ),
    combineText(b),
  ];
  return `<section class="space-y-2" data-benchmark-guide="${escapeHtml(b.id)}">
    <h4 class="font-semibold">${escapeHtml(b.name)} <span class="text-xs font-normal opacity-70">${escapeHtml(b.by)}</span></h4>
    <p>${escapeHtml(localized(b.summary))}</p>
    ${windows}
    <ul class="list-disc pl-5">${rules.map((r) => `<li>${escapeHtml(r)}</li>`).join('')}</ul>
    <p class="text-xs">${escapeHtml(localized(b.credit))} ${escapeHtml(t('benchmark.sources'))} ${b.sources.map(link).join(', ')}</p>
  </section>`;
}

export function benchmarksPage(
  list: readonly Benchmark[] = BENCHMARKS
): HelpPage {
  return {
    id: BENCHMARKS_PAGE,
    label: t('benchmark.guide'),
    group: 'Reference',
    title: t('benchmark.guideTitle'),
    render: () => `<div class="space-y-5 text-sm">
      <p>${escapeHtml(t('benchmark.intro'))}</p>
      ${list.map(guideSection).join('')}
      <section class="space-y-2">
        <h4 class="font-semibold">${escapeHtml(t('benchmark.ours'))}</h4>
        <p>${escapeHtml(t('benchmark.oursList'))}</p>
        <p>${escapeHtml(t('benchmark.read'))}</p>
      </section>
    </div>`,
  };
}
