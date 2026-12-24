/**
 * How each compared producer is drawn: a color, and a dash once the colors run
 * out. A producer takes the first free slot when it is ticked and keeps it
 * until it is unticked, so ticking another one never repaints it. Validated
 * light and dark steps, in an order that keeps neighbors apart for color-blind
 * readers (dataviz reference palette).
 */

const LIGHT = [
  '#2a78d6',
  '#eb6834',
  '#1baf7a',
  '#eda100',
  '#e87ba4',
  '#6250d6',
];
const DARK = ['#3987e5', '#d95926', '#199e70', '#c98500', '#d55181', '#9085e9'];
/** Dash patterns, as line and gap in px. The first is solid. */
export const DASHES: number[][] = [[], [6, 4], [2, 3]];

export interface ProducerStyle {
  color: string;
  /** Index into `DASHES`. */
  dash: number;
}

/** A producer as the panel, chart and map show it. */
export interface ProducerMark extends ProducerStyle {
  producer: string;
  label: string;
}

function isDark(): boolean {
  return document.documentElement.dataset.theme === 'dark';
}

export function slotStyle(slot: number, dark = isDark()): ProducerStyle {
  const colors = dark ? DARK : LIGHT;
  return {
    color: colors[slot % colors.length],
    dash: Math.floor(slot / colors.length) % DASHES.length,
  };
}

export class ProducerSlots {
  private slots = new Map<string, number>();

  /** Frees the slots of producers not in `ticked`, then fills them in order. */
  assign(ticked: string[]): void {
    for (const p of [...this.slots.keys()]) {
      if (!ticked.includes(p)) {
        this.slots.delete(p);
      }
    }
    for (const p of ticked) {
      if (!this.slots.has(p)) {
        const taken = new Set(this.slots.values());
        let slot = 0;
        while (taken.has(slot)) {
          slot++;
        }
        this.slots.set(p, slot);
      }
    }
  }

  get(producer: string): number {
    return this.slots.get(producer) ?? 0;
  }
}

/** A short line in the producer's color and dash. */
export function lineSwatch({ color, dash }: ProducerStyle): string {
  const dashes = DASHES[dash];
  return `<svg class="shrink-0" width="16" height="10" aria-hidden="true"><line x1="1" y1="5" x2="15" y2="5" stroke="${color}" stroke-width="2"${dashes.length ? ` stroke-dasharray="${dashes.join(' ')}"` : ''}/></svg>`;
}
