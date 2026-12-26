/**
 * The shift a curve adds, by minutes ahead: the feed's curve in the producer's
 * color, those of single routes as thin lines behind it.
 */

import uPlot from 'uplot';
import 'uplot/dist/uPlot.min.css';
import { KNOTS, type CurveFile, type CurvePoint } from '../metrics/curve';
import { t } from '../i18n/messages';
import { chartInk } from './horizon-chart';
import { DASHES, type ProducerMark } from './producer-colors';

const HEIGHT = 180;
/** On these the axis is labelled; labels at every knot would touch. */
const LABELLED = new Set([0, 120, 300, 600, 1200, 2700, 5400, 10800]);

let chart: uPlot | null = null;

const signed = (v: number) => `${v > 0 ? '+' : ''}${v}`;

/** By knot, constant beyond the ends as when the curve is applied. */
function shifts(points: CurvePoint[]): (number | null)[] {
  const at = new Map(points);
  const [first, last] = [points[0], points[points.length - 1]];
  return KNOTS.map((k) =>
    k < first[0] ? first[1] : k > last[0] ? last[1] : (at.get(k) ?? null)
  );
}

export function renderCurveChart(
  el: HTMLElement,
  file: CurveFile,
  mark: ProducerMark
): void {
  chart?.destroy();
  const { axisStyle, faint } = chartInk();
  const routes = Object.values(file.routes ?? {});
  const xs = KNOTS.map((_, i) => i);
  const minutes = (i: number) => KNOTS[i] / 60;
  chart = new uPlot(
    {
      width: Math.max(240, el.clientWidth),
      height: HEIGHT,
      scales: { x: { time: false } },
      cursor: { points: { size: 8 } },
      legend: { live: true },
      axes: [
        {
          ...axisStyle,
          splits: () => xs,
          values: (_u, splits) =>
            splits.map((i) => (LABELLED.has(KNOTS[i]) ? minutes(i) : '')),
        },
        {
          ...axisStyle,
          space: 20,
          values: (_u, splits) => splits.map(signed),
        },
      ],
      series: [
        { label: 'min', value: (_u, i) => (i === null ? '' : minutes(i)) },
        ...routes.map(() => ({
          class: 'curve-route',
          stroke: faint,
          width: 1,
          spanGaps: true,
          points: { show: false },
        })),
        {
          label: t('curve.shift'),
          stroke: mark.color,
          width: 2,
          dash: mark.dash ? DASHES[mark.dash] : undefined,
          spanGaps: true,
          points: { size: 6, fill: mark.color },
          value: (_u: uPlot, v: number | null) =>
            v === null ? '--' : `${signed(v)} s`,
        },
      ],
    },
    [xs, ...routes.map((r) => shifts(r.points)), shifts(file.points)],
    el
  );
}

/** Keep the chart as wide as its container. */
export function resizeCurveChart(el: HTMLElement): void {
  chart?.setSize({ width: Math.max(240, el.clientWidth), height: HEIGHT });
}
