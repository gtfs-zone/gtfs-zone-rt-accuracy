/**
 * The panel's timeline: play button and map time, a histogram of the vehicles
 * over the whole loaded range on one scale, with a gridline at each day and
 * unrecorded stretches hatched, and the ghost toggles. Dragging, clicking or
 * the arrow keys seek the map time.
 */

import { formatNumber } from 'gtfs-zone-web-common/i18n/fmt';
import { getLocale } from 'gtfs-zone-web-common/i18n/index';
import { escapeHtml } from 'gtfs-zone-web-common/util/escape-html';
import { CONFIG } from '../config';
import { t } from '../i18n/messages';
import {
  axisTop,
  hourTicks,
  joinBins,
  localTime,
  type TimelineDay,
  type TimelineRange,
} from '../metrics/timeline';
import { DASHES, type ProducerMark } from './producer-colors';

const PLAY_ICON =
  '<svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>';
const BACK_ICON =
  '<svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 6l-6 6 6 6"/></svg>';
const FORWARD_ICON =
  '<svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 6l6 6-6 6"/></svg>';
const PAUSE_ICON =
  '<svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" viewBox="0 0 24 24" fill="currentColor"><path d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg>';

/** Steps of the arrow keys, alone and with Shift, in seconds. */
const KEY_STEP_S = 60;
const KEY_STEP_LARGE_S = 3600;
/** Step of the buttons, for a pointer too coarse for a long range. */
const BUTTON_STEP_S = 600;

/** Narrowest bar, in px; bins are joined until theirs is at least this wide. */
const MIN_BAR_PX = 2;
/** Narrowest day that gets its hours labeled, in px. */
const HOURS_DAY_PX = 130;
/** Width a day label needs with and without its weekday, in px. */
const LONG_LABEL_PX = 84;
const LABEL_PX = 50;
/** Unrecorded stretches from this length on show at any scale, in seconds. */
const VISIBLE_GAP_S = 900;

function storedGhosts(): Set<string> {
  try {
    const raw = localStorage.getItem(CONFIG.GHOSTS_KEY);
    const list: unknown = raw ? JSON.parse(raw) : [];
    return new Set(
      Array.isArray(list)
        ? list.filter((v): v is string => typeof v === 'string')
        : []
    );
  } catch {
    return new Set();
  }
}

function ring({ color, dash }: ProducerMark): string {
  const dashes = DASHES[dash];
  return `<svg width="12" height="12" aria-hidden="true"><circle cx="6" cy="6" r="4.5" fill="none" stroke="${color}" stroke-width="2"${dashes.length ? ` stroke-dasharray="${dashes.join(' ')}"` : ''}/></svg>`;
}

const pct = (v: number) => `${(v * 100).toFixed(3)}%`;

export class Timeline {
  private data: TimelineRange | null = null;
  private zone = 'UTC';
  private producers: ProducerMark[] = [];
  private ghostsOn = storedGhosts();
  private time = 0;
  private vehicles = 0;
  private timer: ReturnType<typeof setInterval> | null = null;
  private dragging = false;
  private stamp = new Intl.DateTimeFormat();
  private moment = new Intl.DateTimeFormat();
  private width = 0;

  /** Called with the map time on every change. */
  onChange: ((time: number) => void) | null = null;
  /** Called with the enabled ghost producers whenever one is toggled. */
  onGhosts: ((producers: string[]) => void) | null = null;

  constructor(private el: HTMLElement) {
    el.addEventListener('click', (e) => {
      const target = e.target as HTMLElement;
      if (target.closest('[data-play]')) {
        if (this.timer) {
          this.stop();
        } else {
          this.start();
        }
        return;
      }
      const step = target.closest<HTMLElement>('[data-step]')?.dataset.step;
      if (step) {
        this.seek(this.time + Number(step) * BUTTON_STEP_S);
      }
    });
    el.addEventListener('change', (e) => {
      const box = e.target as HTMLInputElement;
      const producer = box.dataset.ghost;
      if (!producer) {
        return;
      }
      if (box.checked) {
        this.ghostsOn.add(producer);
      } else {
        this.ghostsOn.delete(producer);
      }
      try {
        localStorage.setItem(
          CONFIG.GHOSTS_KEY,
          JSON.stringify([...this.ghostsOn])
        );
      } catch {
        // The choice just won't persist.
      }
      this.onGhosts?.(this.enabledGhosts());
    });
    el.addEventListener('pointerdown', (e) => {
      const plot = (e.target as Element).closest<HTMLElement>('[data-plot]');
      if (!plot || e.button !== 0) {
        return;
      }
      this.dragging = true;
      plot.setPointerCapture(e.pointerId);
      this.seekAt(plot, e.clientX);
    });
    el.addEventListener('pointermove', (e) => {
      const plot = (e.target as Element).closest<HTMLElement>('[data-plot]');
      if (this.dragging && plot) {
        this.seekAt(plot, e.clientX);
      }
    });
    const endDrag = () => {
      this.dragging = false;
    };
    el.addEventListener('pointerup', endDrag);
    el.addEventListener('pointercancel', endDrag);
    el.addEventListener('keydown', (e) => {
      if (!(e.target as Element).closest('[data-plot]')) {
        return;
      }
      const to = this.keyTarget(e);
      if (to !== null) {
        e.preventDefault();
        this.seek(to);
      }
    });
    new ResizeObserver(() => {
      if (el.clientWidth && el.clientWidth !== this.width) {
        this.draw();
      }
    }).observe(el);
  }

  /** Where a key moves the map time, or null when it is not a seek key. */
  private keyTarget(e: KeyboardEvent): number | null {
    const step = e.shiftKey ? KEY_STEP_LARGE_S : KEY_STEP_S;
    switch (e.key) {
      case 'ArrowLeft':
      case 'ArrowDown':
        return this.time - step;
      case 'ArrowRight':
      case 'ArrowUp':
        return this.time + step;
      case 'PageUp':
        return this.sameTimeOn(1);
      case 'PageDown':
        return this.sameTimeOn(-1);
      case 'Home':
        return this.data?.first ?? null;
      case 'End':
        return this.data?.last ?? null;
      default:
        return null;
    }
  }

  /** The same local time `days` later, also across a clock change. */
  private sameTimeOn(days: number): number {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: this.zone,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
    }).formatToParts(new Date(this.time * 1000));
    const n = (type: string) =>
      Number(parts.find((p) => p.type === type)?.value ?? 0);
    const at = (plus: number) =>
      localTime(n('year'), n('month'), n('day') + plus, n('hour'), this.zone);
    return at(days) + (this.time - at(0));
  }

  /** The map time, in epoch seconds. */
  get current(): number {
    return this.time;
  }

  /** The producers whose ghosts are on, in display order. */
  enabledGhosts(): string[] {
    return this.producers
      .map((m) => m.producer)
      .filter((p) => this.ghostsOn.has(p));
  }

  /** Show `data`, starting at its first fix; null hides the timeline. */
  setData(data: TimelineRange | null, zone = 'UTC'): void {
    this.stop();
    this.data = data;
    this.zone = zone;
    if (!data) {
      this.el.innerHTML = '';
      return;
    }
    const clock = {
      timeZone: zone,
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    } as const;
    this.stamp = new Intl.DateTimeFormat(getLocale(), {
      ...clock,
      weekday: 'short',
      timeZoneName: 'short',
    });
    this.moment = new Intl.DateTimeFormat(getLocale(), clock);
    this.draw();
    this.seek(data.first);
  }

  /** Build a ghost toggle per producer. */
  setProducers(producers: ProducerMark[]): void {
    this.producers = producers;
    this.draw();
  }

  setVehicleCount(n: number): void {
    this.vehicles = n;
    const label = this.el.querySelector('[data-vehicles]');
    if (label) {
      label.textContent = t('slider.vehicles', { n });
    }
  }

  /** Move to `time`, clamped to the data span, and emit the change. */
  seek(time: number): void {
    const data = this.data;
    if (!data) {
      return;
    }
    this.time = Math.min(data.last, Math.max(data.first, time));
    this.placeCursor();
    this.onChange?.(this.time);
  }

  private seekAt(plot: HTMLElement, clientX: number): void {
    const data = this.data;
    if (!data) {
      return;
    }
    const box = plot.getBoundingClientRect();
    const f = Math.min(1, Math.max(0, (clientX - box.left) / box.width));
    const step = CONFIG.SLIDER_STEP_S;
    this.seek(
      data.start + Math.round((f * (data.end - data.start)) / step) * step
    );
  }

  private start(): void {
    const data = this.data;
    if (!data) {
      return;
    }
    if (this.time >= data.last) {
      this.seek(data.first);
    }
    this.timer = setInterval(() => {
      this.seek(this.time + CONFIG.PLAY_STEP_S);
      if (this.time >= data.last) {
        this.stop();
      }
    }, CONFIG.PLAY_TICK_MS);
    this.syncPlay();
  }

  private stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.syncPlay();
  }

  private syncPlay(): void {
    const btn = this.el.querySelector('[data-play]');
    if (!btn) {
      return;
    }
    btn.innerHTML = this.timer ? PAUSE_ICON : PLAY_ICON;
    btn.setAttribute(
      'aria-label',
      t(this.timer ? 'slider.pause' : 'slider.play')
    );
  }

  private placeCursor(): void {
    const data = this.data;
    if (!data) {
      return;
    }
    const f = (this.time - data.start) / (data.end - data.start);
    const cursor = this.el.querySelector<HTMLElement>('[data-cursor]');
    if (cursor) {
      cursor.style.left = pct(f);
    }
    const text = this.stamp.format(new Date(this.time * 1000));
    const label = this.el.querySelector('[data-time]');
    if (label) {
      label.textContent = text;
    }
    const plot = this.el.querySelector('[data-plot]');
    plot?.setAttribute('aria-valuenow', String(Math.round(this.time)));
    plot?.setAttribute('aria-valuetext', text);
  }

  /** Day labels at their gridline, on every `every`th day. */
  private dayLabels(
    data: TimelineRange,
    plotPx: number,
    every: number
  ): string {
    const length = data.end - data.start;
    const { days } = data;
    const dayPx = (86_400 / length) * plotPx;
    const label = new Intl.DateTimeFormat(getLocale(), {
      timeZone: 'UTC',
      month: 'short',
      day: 'numeric',
      ...(dayPx >= LONG_LABEL_PX ? { weekday: 'short' } : {}),
    });
    const cell = (day: TimelineDay, i: number) => {
      const left = (day.start - data.start) / length;
      const text = label.format(new Date(`${day.date}T00:00:00Z`));
      const fits = (1 - left) * plotPx >= LABEL_PX;
      const title = t('timeline.recorded', {
        date: text,
        share: Math.round(day.recorded * 100),
      });
      return `<span class="absolute inset-y-0 whitespace-nowrap pl-1" style="left:${pct(left)};width:${pct((day.end - day.start) / length)}" title="${escapeHtml(title)}">${i % every === 0 && fits ? escapeHtml(text) : ''}</span>`;
    };
    return `<div class="relative h-4 text-[10px] opacity-70 tabular-nums" data-days>${days.map(cell).join('')}</div>`;
  }

  /** Hours of the local clock, when the days are wide enough. */
  private hourLabels(data: TimelineRange, plotPx: number): string {
    const length = data.end - data.start;
    const dayPx = (86_400 / length) * plotPx;
    if (dayPx < HOURS_DAY_PX) {
      return '';
    }
    const labels = data.days
      .flatMap((day) => hourTicks(day, this.zone, 6))
      .map(({ hour, time }) => {
        const left = (time - data.start) / length;
        return `<span class="absolute ${left ? '-translate-x-1/2' : ''}" style="left:${pct(left)}">${String(hour).padStart(2, '0')}:00</span>`;
      })
      .join('');
    return `<div class="relative h-3.5 text-[10px] opacity-60 tabular-nums">${labels}</div>`;
  }

  /** What was not recorded, for a screen reader. */
  private spokenDays(data: TimelineRange): string {
    const date = new Intl.DateTimeFormat(getLocale(), {
      timeZone: 'UTC',
      dateStyle: 'medium',
    });
    const at = (time: number) => this.moment.format(new Date(time * 1000));
    const lines = [
      ...data.days.map((d) =>
        t('timeline.recorded', {
          date: date.format(new Date(`${d.date}T00:00:00Z`)),
          share: Math.round(d.recorded * 100),
        })
      ),
      ...data.gaps.map(([a, b]) =>
        t('report.gap', {
          from: at(a),
          to: at(b),
          minutes: Math.round((b - a) / 60),
        })
      ),
    ];
    return `<ul class="sr-only">${lines.map((l) => `<li>${escapeHtml(l)}</li>`).join('')}</ul>`;
  }

  private draw(): void {
    const data = this.data;
    if (!data) {
      return;
    }
    const refocus = Boolean(document.activeElement?.closest('[data-plot]'));
    const length = data.end - data.start;
    const max = data.counts.reduce((a, b) => Math.max(a, b), 0);
    const top = axisTop(max);
    const count = (n: number) => formatNumber(n);
    const gutter = Math.max(2, count(top).length + 0.5);
    this.width = this.el.clientWidth;
    // The gutter is in ch of the 10 px axis labels, some 6 px each.
    const plotPx = Math.max(1, this.width - gutter * 6);

    const size = Math.max(
      1,
      Math.ceil((data.counts.length * MIN_BAR_PX) / plotPx)
    );
    const at = (time: number) => this.moment.format(new Date(time * 1000));
    const bars = joinBins(data.counts, size)
      .map((n, i) => {
        if (!n) {
          return '';
        }
        const x = i * size;
        const h = (n / top) * 100;
        const from = data.start + x * data.binS;
        const text = `${at(from)}: ${t('slider.vehicles', { n })}`;
        return `<rect x="${x}" y="${100 - h}" width="${size * 0.85}" height="${h}"><title>${escapeHtml(text)}</title></rect>`;
      })
      .join('');
    const gaps = data.gaps
      .map(
        ([a, b]) =>
          `<div class="timeline-gap absolute inset-y-0 ${b - a >= VISIBLE_GAP_S ? 'min-w-px' : ''}" style="left:${pct((a - data.start) / length)};width:${pct((b - a) / length)}"></div>`
      )
      .join('');
    const every = Math.ceil(LABEL_PX / ((86_400 / length) * plotPx));
    const midnights = [
      ...data.days.map((d) => d.start),
      data.days[data.days.length - 1].end,
    ]
      .map((time, i) =>
        time > data.start && time < data.end
          ? `<div class="absolute inset-y-0 w-px ${i % every ? 'bg-base-content/15' : 'bg-base-content/40'}" style="left:${pct((time - data.start) / length)}"></div>`
          : ''
      )
      .join('');
    const levels = [top, top / 2, 0];
    const grid = levels
      .map(
        (_, i) =>
          `<div class="absolute inset-x-0 h-px bg-base-content/15" style="top:${i * 50}%"></div>`
      )
      .join('');
    const axis = levels
      .map(
        (n, i) =>
          `<span class="absolute right-1 -translate-y-1/2" style="top:${i * 50}%">${count(n)}</span>`
      )
      .join('');

    const toggles = this.producers.length
      ? `<div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
          <span class="opacity-70">${t('slider.ghosts')}</span>
          ${this.producers
            .map(
              (
                m
              ) => `<label class="flex items-center gap-1.5 cursor-pointer whitespace-nowrap">
                <input type="checkbox" class="toggle toggle-xs" data-ghost="${escapeHtml(m.producer)}" ${this.ghostsOn.has(m.producer) ? 'checked' : ''} />
                ${ring(m)}${escapeHtml(m.label)}</label>`
            )
            .join('')}
        </div>`
      : '';
    const stepButton = (sign: number, icon: string, label: string) =>
      `<button type="button" class="btn btn-ghost btn-xs btn-square" data-step="${sign}" aria-label="${escapeHtml(label)}" title="${escapeHtml(label)}">${icon}</button>`;
    const minutes = BUTTON_STEP_S / 60;

    this.el.innerHTML = `
      <section class="space-y-2" aria-label="${t('timeline.title')}">
        <div class="flex items-center gap-1 text-sm">
          <button type="button" class="btn btn-ghost btn-xs btn-square" data-play></button>
          ${stepButton(-1, BACK_ICON, t('slider.back', { minutes }))}
          ${stepButton(1, FORWARD_ICON, t('slider.forward', { minutes }))}
          <span class="tabular-nums ml-1" data-time></span>
          <span class="ml-auto text-xs opacity-70 tabular-nums whitespace-nowrap" data-vehicles></span>
        </div>
        <div class="text-[10px]">
          <div class="opacity-60 mb-1.5">${escapeHtml(t('timeline.axis'))}</div>
          <div class="grid" style="grid-template-columns:${gutter}ch minmax(0,1fr)">
            <div class="relative opacity-60 tabular-nums" aria-hidden="true">${axis}</div>
            <div class="relative h-20 bg-base-200 cursor-pointer touch-none select-none focus-visible:outline-2 focus-visible:outline-primary" data-plot role="slider" tabindex="0" aria-label="${t('slider.time')}" aria-valuemin="${Math.round(data.first)}" aria-valuemax="${Math.round(data.last)}">
              ${grid}
              ${gaps}
              <svg class="absolute inset-0 w-full h-full text-base-content/60" viewBox="0 0 ${data.counts.length} 100" preserveAspectRatio="none" fill="currentColor" aria-hidden="true">${bars}</svg>
              ${midnights}
              <div class="absolute inset-y-0 w-0.5 -ml-px bg-primary pointer-events-none" data-cursor></div>
            </div>
            <div class="col-start-2 pt-1 overflow-hidden" aria-hidden="true">
              ${this.hourLabels(data, plotPx)}
              ${this.dayLabels(data, plotPx, every)}
            </div>
          </div>
        </div>
        ${this.spokenDays(data)}
        ${toggles}
      </section>`;
    this.syncPlay();
    this.setVehicleCount(this.vehicles);
    this.placeCursor();
    if (refocus) {
      this.el.querySelector<HTMLElement>('[data-plot]')?.focus();
    }
  }
}
