/**
 * Accuracy benchmarks published by others, as data: the scorer, the panel and
 * the guide read everything from here, so adding one needs no other code. Only
 * definitions that are public and exact belong here. Describe them in our own
 * words, and link and credit the source.
 */

import type { Text } from '../i18n/text';

/** Every time is in seconds. */
interface BenchmarkBucket {
  /** Time ahead, from `from` up to but not including `to`. */
  from: number;
  to: number;
  /** How much sooner than predicted the vehicle may come. */
  sooner: number;
  /** How much later than predicted the vehicle may come. */
  later: number;
}

export interface Benchmark {
  id: string;
  name: string;
  /** Who published it, short enough for a button. */
  by: string;
  summary: Text;
  /** Ordered by time ahead, without overlaps. */
  buckets: BenchmarkBucket[];
  /** Whether the time ahead runs to the actual or to the predicted time. */
  ahead: 'actual' | 'predicted';
  /** Whether a vehicle exactly at the edge of the window is accurate. */
  edges: 'accurate' | 'missed';
  /**
   * `mean`: the plain average of the bucket shares, whatever their sizes.
   * `pooled`: the share over the samples of all buckets together.
   */
  combine: 'mean' | 'pooled';
  /** The definition first. */
  sources: { label: string; url: string }[];
  credit: Text;
}

export const BENCHMARKS: readonly Benchmark[] = [
  {
    id: 'transit-eta-accuracy',
    name: 'ETA Accuracy Benchmark',
    by: 'Transit',
    summary: {
      en: 'Made to give agencies and vendors one shared meaning of an accurate prediction. It is stricter the closer the vehicle is, and stricter on a vehicle that comes sooner than predicted, because riders then miss it.',
      fr: 'Conçu pour donner aux réseaux et aux fournisseurs un même sens à « prédiction exacte ». Il est plus strict quand le véhicule est proche, et plus strict pour un véhicule qui passe plus tôt que prédit, car les voyageurs le manquent alors.',
      de: 'Soll Betreibern und Anbietern ein gemeinsames Verständnis einer genauen Prognose geben. Er ist strenger, je näher das Fahrzeug ist, und strenger bei Fahrzeugen, die früher als prognostiziert kommen, weil Fahrgäste sie dann verpassen.',
    },
    buckets: [
      { from: 0, to: 180, sooner: 30, later: 90 },
      { from: 180, to: 360, sooner: 60, later: 150 },
      { from: 360, to: 600, sooner: 60, later: 210 },
      { from: 600, to: 900, sooner: 90, later: 270 },
    ],
    ahead: 'actual',
    edges: 'accurate',
    combine: 'mean',
    sources: [
      {
        label: 'TransitApp/ETA-Accuracy-Benchmark',
        url: 'https://github.com/TransitApp/ETA-Accuracy-Benchmark',
      },
    ],
    credit: {
      en: 'Published by Transit, based on a method first developed by IBI Group.',
      fr: 'Publié par Transit, d’après une méthode mise au point par IBI Group.',
      de: 'Veröffentlicht von Transit, nach einer ursprünglich von der IBI Group entwickelten Methode.',
    },
  },
  {
    id: 'mbta-arrival-prediction-accuracy',
    name: 'Arrival Prediction Accuracy',
    by: 'MBTA',
    summary: {
      en: 'How the transit agency of the Boston area measures its own bus and subway predictions. It looks further ahead and allows more than Transit’s benchmark for vehicles that come sooner. The windows are on its website; the edges and the way buckets are combined come from its open source prediction_analyzer.',
      fr: 'La façon dont le réseau de transport de la région de Boston mesure ses propres prédictions de bus et de métro. Elle regarde plus loin et tolère davantage que celle de Transit les véhicules qui passent plus tôt. Les fenêtres figurent sur son site ; les limites et la combinaison des tranches viennent de son logiciel libre prediction_analyzer.',
      de: 'So misst der Verkehrsbetrieb im Raum Boston seine eigenen Bus- und U-Bahn-Prognosen. Er blickt weiter voraus und lässt bei Fahrzeugen, die früher kommen, mehr zu als der Benchmark von Transit. Die Fenster stehen auf seiner Website; die Ränder und die Zusammenfassung der Abschnitte stammen aus seiner freien Software prediction_analyzer.',
    },
    buckets: [
      { from: 0, to: 180, sooner: 60, later: 60 },
      { from: 180, to: 360, sooner: 90, later: 120 },
      { from: 360, to: 720, sooner: 150, later: 210 },
      { from: 720, to: 1800, sooner: 240, later: 360 },
    ],
    ahead: 'predicted',
    edges: 'missed',
    combine: 'pooled',
    sources: [
      {
        label: 'mbta.com',
        url: 'https://www.mbta.com/performance-metrics/arrival-prediction-accuracy',
      },
      {
        label: 'mbta/prediction_analyzer',
        url: 'https://github.com/mbta/prediction_analyzer',
      },
    ],
    credit: {
      en: 'Published by the Massachusetts Bay Transportation Authority; prediction_analyzer is under the MIT license.',
      fr: 'Publié par la Massachusetts Bay Transportation Authority ; prediction_analyzer est sous licence MIT.',
      de: 'Veröffentlicht von der Massachusetts Bay Transportation Authority; prediction_analyzer steht unter der MIT-Lizenz.',
    },
  },
];

export interface BenchmarkShares {
  /** Samples counted. */
  n: number;
  /** Shares that sum to 1; null when there is nothing to take them of. */
  accurate: number | null;
  /** The vehicle came sooner than the window allows. */
  soon: number | null;
  /** The vehicle came later than the window allows. */
  late: number | null;
}

export interface BenchmarkScore extends BenchmarkShares {
  /** In the order of the benchmark's buckets. */
  buckets: BenchmarkShares[];
}

function shares(n: number, soon: number, late: number): BenchmarkShares {
  return n
    ? { n, accurate: (n - soon - late) / n, soon: soon / n, late: late / n }
    : { n: 0, accurate: null, soon: null, late: null };
}

/** Counts one producer's samples for one benchmark. */
export class BenchmarkTally {
  private n: Float64Array;
  private soon: Float64Array;
  private late: Float64Array;

  constructor(private benchmark: Benchmark) {
    const size = benchmark.buckets.length;
    this.n = new Float64Array(size);
    this.soon = new Float64Array(size);
    this.late = new Float64Array(size);
  }

  /**
   * `ahead` is how long before the actual time the sample was taken, and
   * `error` is predicted - actual, so a vehicle that came sooner than
   * predicted has a positive one.
   */
  add(ahead: number, error: number): void {
    const { buckets, edges } = this.benchmark;
    const wait = this.benchmark.ahead === 'actual' ? ahead : ahead + error;
    for (let i = 0; i < buckets.length; i++) {
      const b = buckets[i];
      if (wait < b.from || wait >= b.to) {
        continue;
      }
      this.n[i]++;
      const over = error > 0 ? error - b.sooner : -error - b.later;
      if (over > 0 || (over === 0 && edges === 'missed')) {
        (error > 0 ? this.soon : this.late)[i]++;
      }
      return;
    }
  }

  score(): BenchmarkScore {
    const buckets = Array.from(this.n, (n, i) =>
      shares(n, this.soon[i], this.late[i])
    );
    const sum = (col: Float64Array) => col.reduce((a, b) => a + b, 0);
    const total = sum(this.n);
    if (this.benchmark.combine === 'pooled') {
      return { ...shares(total, sum(this.soon), sum(this.late)), buckets };
    }
    const mean = (key: 'accurate' | 'soon' | 'late') =>
      buckets.some((b) => b.n === 0)
        ? null
        : buckets.reduce((a, b) => a + b[key]!, 0) / buckets.length;
    return {
      n: total,
      accurate: mean('accurate'),
      soon: mean('soon'),
      late: mean('late'),
      buckets,
    };
  }
}
