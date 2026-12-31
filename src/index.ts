// Mounts the shell markup; must stay the first import.
import './shell';
import 'maplibre-gl/dist/maplibre-gl.css';
import {
  renderAutoZoomControl,
  syncAutoZoomControl,
  wireAutoZoomControl,
} from 'gtfs-zone-web-common/map/auto-zoom';
import type { GTFSScheduled } from 'gtfs-zone-web-common/gtfs/scheduled';
import {
  ParseCache,
  type CachedLoad,
} from 'gtfs-zone-web-common/gtfs/parse-cache';
import {
  showLoadModal,
  type OfferSection,
} from 'gtfs-zone-web-common/ui/load-modal';
import { formatBytes } from 'gtfs-zone-web-common/gtfs/feed-download';
import type { LoadProgress } from 'gtfs-zone-web-common/gtfs/store/store-client';
import {
  setHelpPages,
  showHelpModal,
  showHelpPageOnce,
} from 'gtfs-zone-web-common/ui/help-modal';
import {
  HELP_GROUP_ORDER,
  setHelpRuntimeData,
} from 'gtfs-zone-web-common/ui/help-pages';
import { notify } from 'gtfs-zone-web-common/ui/notification-system';
import {
  searchPlaces,
  type PlacePayload,
} from 'gtfs-zone-web-common/map/place-search';
import { SearchController } from 'gtfs-zone-web-common/ui/search-controller';
import {
  PanelResizer,
  restorePanelWidth,
} from 'gtfs-zone-web-common/ui/panel-resizer';
import { BottomSheetController } from 'gtfs-zone-web-common/ui/bottom-sheet';
import { ThemeController } from 'gtfs-zone-web-common/ui/theme-controller';
import {
  renderDockIcons,
  renderNavbarActions,
} from 'gtfs-zone-web-common/ui/navbar-actions';
import { datasetUrl } from 'gtfs-zone-web-common/util/data-links';
import { initFieldTooltipPortal } from 'gtfs-zone-web-common/util/tooltip-position';
import { archiveUrl } from './archive-base';
import { FileError, RETRY } from './archive-file';
import { CONFIG } from './config';
import { t } from './i18n/messages';
import {
  MapController,
  type AccuracyVehicle,
  type MapFocus,
} from './map-controller';
import type { Ghost } from './metrics/ghosts';
import type { Report, ScoreFilter } from './metrics/score';
import {
  datesInRange,
  fetchArchiveIndex,
  forgetArchiveIndex,
  type ArchiveIndex,
} from './modules/archive-index';
import {
  hashFor,
  readHash,
  writeHash,
  type ArchiveSelection,
} from './modules/hash-state';
import { ARCHIVE_LINK, helpPages } from './modules/help-pages';
import {
  FailureNotices,
  failureText,
  problemText,
  retryText,
} from './modules/load-failure';
import { pickedBenchmark } from './modules/benchmark-view';
import { resizeCurveChart } from './modules/curve-chart';
import { CurveView } from './modules/curve-view';
import { showLoadStep, sortedDates } from './modules/load-step';
import { confirmRows } from './modules/size-warning';
import { isMetric, type Metric } from './modules/metrics-format';
import { resizeHorizonChart } from './modules/horizon-chart';
import { DOCK_ICONS, NAVBAR_ACTIONS } from './modules/navbar-action-list';
import { fetchManifest, type ManifestResult } from './modules/methods-manifest';
import { manifestNote } from './modules/methods-page';
import {
  ProducerSlots,
  slotStyle,
  type ProducerMark,
} from './modules/producer-colors';
import {
  hasOldBuilds,
  recordedOption,
  variantOptions,
  type ProducerOption,
} from './modules/producer-options';
import { buildsText, ProducerPicker } from './modules/producer-picker';
import {
  renderStatus,
  ReportView,
  type ReportViewState,
} from './modules/report-view';
import { buildSearchGroups } from './modules/search-entries';
import { Timeline } from './modules/timeline';
import type {
  RequestBody,
  Response,
  ResponseBody,
  Source,
} from './worker/protocol';

// ─── Shell ────────────────────────────────────────────────────────────────────

renderNavbarActions(document.getElementById('navbar-actions')!, NAVBAR_ACTIONS);
renderDockIcons(DOCK_ICONS);
document.title = t('app.title');

const appContainer = document.querySelector<HTMLElement>('.app-container')!;
restorePanelWidth(appContainer);
notify.initialize();
initFieldTooltipPortal();
const themeController = new ThemeController();
themeController.initialize();

const mapCtrl = new MapController();
try {
  mapCtrl.initialize('map');
} catch (e) {
  console.error('[map] failed to initialize:', e);
  document.getElementById('map')!.innerHTML =
    `<div class="h-full flex items-center justify-center p-6 text-center text-sm opacity-70">${t('app.noWebgl')}</div>`;
}
// The screenshot specs in e2e/ wait on this map.
(window as unknown as { gtfsAccuracy: unknown }).gtfsAccuracy = { mapCtrl };
mapCtrl.onSelect = (state) => select(state);
mapCtrl.onEmptySelect = () => select({ type: 'home' });
new PanelResizer(appContainer, mapCtrl);

document.getElementById('auto-zoom-mount')!.innerHTML = renderAutoZoomControl();
syncAutoZoomControl(mapCtrl.isAutoZoomEnabled());
wireAutoZoomControl(mapCtrl.getAutoZoom());

const bottomSheet = new BottomSheetController(
  document.getElementById('right-panel')!,
  [
    { id: 'dock-browse' },
    { id: 'dock-help', snap: null, onSelect: () => void showHelpModal() },
  ]
);
bottomSheet.onSnapChange((covered) => mapCtrl.setBottomPadding(covered));

let manifest: ManifestResult | null = null;
void fetchManifest().then((result) => {
  manifest = result;
});
setHelpPages(
  helpPages(() => manifest),
  HELP_GROUP_ORDER
);
setHelpRuntimeData({ version: __APP_VERSION__, shortcuts: [] });
document.getElementById('app-version')!.textContent = __APP_VERSION__;
document
  .getElementById('help-btn')!
  .addEventListener('click', () => void showHelpModal());

// ─── Panel ────────────────────────────────────────────────────────────────────

const panel = document.getElementById('panel-content')!;
panel.innerHTML = `<div class="flex flex-col gap-4">
  <div id="report-head"></div>
  <div id="failures" class="empty:hidden"></div>
  <div id="producers"></div>
  <div id="curve" class="empty:hidden"></div>
  <div id="timeline"></div>
  <div id="report-body"></div>
</div>`;
const reportBody = document.getElementById('report-body')!;
const failures = new FailureNotices(document.getElementById('failures')!);
const reportView = new ReportView(
  document.getElementById('report-head')!,
  reportBody,
  (focus) => hashFor(selection, focus, hashProducers()) || '#'
);

function storedMetric(): Metric {
  try {
    const v = localStorage.getItem(CONFIG.METRIC_KEY);
    return isMetric(v) ? v : 'mae';
  } catch {
    return 'mae';
  }
}

function storedBenchmark(): string | null {
  try {
    return localStorage.getItem(CONFIG.BENCHMARK_KEY);
  } catch {
    return null;
  }
}

let view: ReportViewState | null = null;
let metric = storedMetric();
let benchmark = storedBenchmark();

function render(patch: Partial<ReportViewState>): void {
  if (!view) {
    return;
  }
  view = { ...view, ...patch, marks: marks(), mixed: mixedVersions() };
  reportView.render(view);
}

reportView.onMetric = (next) => {
  metric = next;
  try {
    localStorage.setItem(CONFIG.METRIC_KEY, next);
  } catch {
    // The choice just won't persist.
  }
  render({ metric });
};

reportView.onBenchmark = (next) => {
  benchmark = next;
  try {
    localStorage.setItem(CONFIG.BENCHMARK_KEY, next);
  } catch {
    // The choice just won't persist.
  }
  render({ benchmark });
  renderCurve();
};

reportView.onNavigate = (focus) => select(focus);

themeController.onThemeChange(() => {
  mapCtrl.refreshAccentColor();
  // Series colors have their own light and dark steps.
  render({});
  renderProducers();
  drawGhosts();
});
new ResizeObserver(() => {
  const el = document.getElementById('horizon-chart');
  if (el) {
    resizeHorizonChart(el);
  }
  const curve = document.getElementById('curve-chart');
  if (curve) {
    resizeCurveChart(curve);
  }
}).observe(panel);

function renderEmpty(): void {
  document.getElementById('report-head')!.innerHTML = '';
  picker.render(null);
  curveView.reset();
  timeline.setData(null);
  reportBody.innerHTML = `
    <section class="space-y-3 text-sm">
      <h1 class="text-lg font-semibold">${t('home.title')}</h1>
      <p>${t('help.welcome.lede')}</p>
      <p>${t('help.welcome.loadText', { dataset: ARCHIVE_LINK })}</p>
      <button class="btn btn-primary btn-sm" data-empty-load>${t('nav.load')}</button>
    </section>`;
  reportBody
    .querySelector('[data-empty-load]')
    ?.addEventListener('click', () => void openLoad());
}

// ─── Map search ───────────────────────────────────────────────────────────────
// Selecting a feed object narrows the panel like a map click; a place only
// moves the map.
const searchController = new SearchController<MapFocus | PlacePayload>({
  getGroups: () => buildSearchGroups(gtfsFeed, frameVehicles),
  getRemoteEntries: (query, signal) =>
    searchPlaces(query, mapCtrl.getCenter(), signal),
  onSelect: (payload) => {
    if ('kind' in payload) {
      mapCtrl.focusPlace(payload);
    } else {
      select(payload);
    }
  },
});
searchController.initialize();

// ─── Map time ─────────────────────────────────────────────────────────────────

const timeline = new Timeline(document.getElementById('timeline')!);
/** The worker whose dataset is loaded, or null while a load runs. */
let ready: Worker | null = null;

timeline.onChange = () => requestFrame();
timeline.onGhosts = () => requestFrame();

// ─── Loading ──────────────────────────────────────────────────────────────────

let worker: Worker | null = null;

let nextRequestId = 0;

type Progress = Extract<ResponseBody, { type: 'progress' }>;

/** Runs one request; resolves with its first response that is not progress. */
function call(
  w: Worker,
  req: RequestBody,
  onProgress?: (progress: Progress) => void
): Promise<Exclude<ResponseBody, { type: 'progress' | 'error' }>> {
  const id = ++nextRequestId;
  return new Promise((resolve, reject) => {
    const done = () => {
      w.removeEventListener('message', onMessage);
      w.removeEventListener('error', onError);
    };
    const onMessage = (e: MessageEvent<Response>) => {
      const msg = e.data;
      if (msg.id !== id) {
        return;
      }
      if (msg.type === 'progress') {
        onProgress?.(msg);
        return;
      }
      done();
      if (msg.type === 'error') {
        const { file } = msg;
        reject(
          file
            ? new FileError(file.path, file.problem, file.status)
            : new Error(msg.message)
        );
      } else {
        resolve(msg);
      }
    };
    const onError = (e: ErrorEvent) => {
      done();
      reject(new Error(e.message));
    };
    w.addEventListener('message', onMessage);
    w.addEventListener('error', onError);
    w.postMessage({ ...req, id });
  });
}

// ─── Filter and ghosts ────────────────────────────────────────────────────────

let gtfsFeed: GTFSScheduled | null = null;
let selection: ArchiveSelection | null = null;
let filter: MapFocus = { type: 'home' };
/** The unfiltered report, restored when the filter is cleared. */
let fullReport: Report | null = null;
let scoreSeq = 0;

/** A stop and its descendants, so a station matches its platforms. */
function stopFamily(stopId: string): string[] {
  const out = [stopId];
  for (let i = 0; i < out.length; i++) {
    out.push(...(gtfsFeed?.childrenByParent.get(out[i]) ?? []));
  }
  return out;
}

function scoreFilter(focus: MapFocus): ScoreFilter | undefined {
  switch (focus.type) {
    case 'route':
      return { routeId: focus.route_id };
    case 'stop':
      return { stopIds: stopFamily(focus.stop_id) };
    case 'vehicle':
      return focus.tripKey ? { tripKey: focus.tripKey } : undefined;
    default:
      return undefined;
  }
}

/** Focus the map on `focus` and narrow the panel and ghosts to it. */
function select(focus: MapFocus): void {
  mapCtrl.focus(focus);
  void applyFilter(focus);
}

async function applyFilter(focus: MapFocus): Promise<void> {
  filter = focus;
  writeHash(selection, focus, hashProducers());
  requestFrame();
  render({ filter });
  // The end of a sync scores for the filter of that moment.
  if (!syncing) {
    await rescore();
  }
}

/** Score the ticked producers for the current filter. */
async function rescore(): Promise<void> {
  const seq = ++scoreSeq;
  const w = ready;
  if (!w) {
    return;
  }
  const narrowed = scoreFilter(filter);
  if (!narrowed && fullReport) {
    render({ report: fullReport, status: null });
    return;
  }
  failures.clear('score');
  render({ status: t('load.scoring') });
  try {
    const scored = await call(w, {
      type: 'score',
      producers: ticked,
      timeZone: view?.timeZone ?? 'UTC',
      filter: narrowed,
    });
    if (seq === scoreSeq && scored.type === 'report') {
      if (!narrowed) {
        fullReport = scored.report;
      }
      render({ report: scored.report, status: null });
    }
  } catch (err) {
    if (seq === scoreSeq) {
      render({ status: null });
      failures.show(
        'score',
        t('load.scoringFailed', { reason: problemText(err) }),
        () => void rescore()
      );
    }
  }
}

// ─── Compared producers ───────────────────────────────────────────────────────

const picker = new ProducerPicker(document.getElementById('producers')!);
const curveView = new CurveView(document.getElementById('curve')!);
const slots = new ProducerSlots();
/** What the loaded range can be scored for, in display order. */
let options: ProducerOption[] = [];
/** The producers compared, in display order. */
let ticked: string[] = [];
/** The method variants the worker holds. */
let added = new Set<string>();
/** Prediction rows of the packages themselves, which are always loaded. */
let recordedRows = 0;
/** The most rows the reader agreed to load at once. */
let agreedRows = 0;
let rangeDays = 0;
/** Set while a load or a tick still has files to read before scoring. */
let syncing = false;

/** Producers to compare in a load, next to all the recorded ones or not. */
interface Wanted {
  producers: string[];
  allRecorded: boolean;
}
/** What a running load was asked for, until its producers are known. */
let wanted: Wanted | null = null;

/** The producers for the URL, or null when they are all the recorded ones. */
function hashProducers(): string[] | null {
  if (wanted) {
    return wanted.allRecorded ? null : wanted.producers;
  }
  const recorded = options.filter((o) => o.variant === null);
  const standard =
    ticked.length === recorded.length &&
    recorded.every((o) => ticked.includes(o.producer));
  // In slot order, so a link gives everyone the same colors.
  return standard
    ? null
    : [...ticked].sort((a, b) => slots.get(a) - slots.get(b));
}

function tickedOptions(): ProducerOption[] {
  return options.filter((o) => ticked.includes(o.producer));
}

function marks(): ProducerMark[] {
  return tickedOptions().map(({ producer, label }) => ({
    producer,
    label,
    ...slotStyle(slots.get(producer)),
  }));
}

function mixedVersions(): ReportViewState['mixed'] {
  return tickedOptions()
    .filter(hasOldBuilds)
    .map((o) => ({ label: o.label, builds: buildsText(o) }));
}

curveView.onFit = async (options) => {
  if (!ready) {
    throw new Error(t('curve.loading'));
  }
  const fitted = await call(ready, { type: 'fit', options });
  if (fitted.type !== 'curve') {
    throw new Error(fitted.type);
  }
  return fitted.result;
};

function renderCurve(): void {
  const picked = pickedBenchmark(benchmark);
  curveView.render(
    options.length && selection && picked
      ? {
          feed: selection.feed,
          options: tickedOptions(),
          marks: marks(),
          loaded: added,
          benchmark: picked,
        }
      : null
  );
}

/** Draws the picker, the curve section and the ghost toggles. */
function renderProducers(): void {
  const shown = marks();
  timeline.setProducers(shown);
  renderCurve();
  if (!options.length) {
    picker.render(null);
    return;
  }
  picker.render({
    options,
    ticked: new Map(shown.map((m) => [m.producer, m])),
    days: rangeDays,
    note: manifest && manifestNote(manifest),
  });
}

/** Set the compared producers; `order` decides who gets the first free slot. */
function setTicked(order: string[]): void {
  slots.assign(order);
  ticked = options.map((o) => o.producer).filter((p) => order.includes(p));
  writeHash(selection, filter, hashProducers());
  renderProducers();
  render({});
}

function rowsOf(list: ProducerOption[]): number {
  return list.reduce((sum, o) => sum + o.rows, 0);
}

/** Whether `rows` may be loaded, asking the reader when they are many. */
async function mayLoad(rows: number): Promise<boolean> {
  if (rows > agreedRows && !(await confirmRows(rows))) {
    return false;
  }
  agreedRows = Math.max(agreedRows, rows);
  return true;
}

picker.onToggle = (producer) => void toggleProducer(producer);

async function toggleProducer(producer: string): Promise<void> {
  const gen = generation;
  const adding = !ticked.includes(producer);
  if (adding) {
    const next = options.filter(
      (o) => o.producer === producer || ticked.includes(o.producer)
    );
    if (!(await mayLoad(recordedRows + rowsOf(next)))) {
      return;
    }
  }
  if (gen !== generation) {
    return;
  }
  failures.clear(producer);
  setTicked(
    adding ? [...ticked, producer] : ticked.filter((p) => p !== producer)
  );
  // While a load runs, the sync at its end takes the change along.
  if (!syncing) {
    await syncProducers();
  }
}

/**
 * Makes the worker hold the ticked method variants and no others, then scores.
 * Ticks made meanwhile are taken along.
 */
async function syncProducers(): Promise<void> {
  const w = ready;
  if (!w || !selection) {
    return;
  }
  const feed = selection.feed;
  syncing = true;
  scoreSeq++;
  for (;;) {
    const unticked = [...added].filter((p) => !ticked.includes(p));
    if (unticked.length) {
      unticked.forEach((p) => added.delete(p));
      await call(w, { type: 'drop', producers: unticked });
      if (w !== worker) {
        return;
      }
      continue;
    }
    const next = tickedOptions().find(
      (o) => o.variant !== null && !added.has(o.producer)
    );
    if (!next) {
      break;
    }
    const progress = ({ done, total, retry }: Omit<Progress, 'type'>) =>
      render({
        status: [
          t('load.producer', { producer: next.label, done, total }),
          retry ? retryText(retry.path, retry.attempt) : '',
        ]
          .filter(Boolean)
          .join(' - '),
      });
    progress({ done: 0, total: next.dates.length });
    try {
      await call(
        w,
        {
          type: 'add',
          producer: next.producer,
          variant: next.variant!,
          packages: next.dates.map((date) => ({
            feed,
            date,
            predictions: next.rowsByDate[date],
          })),
        },
        (p) => {
          if (w === worker) {
            progress(p);
          }
        }
      );
      added.add(next.producer);
      renderCurve();
    } catch (err) {
      if (w !== worker) {
        return;
      }
      failures.show(
        next.producer,
        t('load.producerFailed', {
          producer: next.label,
          reason: failureText(err),
        }),
        () => void toggleProducer(next.producer)
      );
      setTicked(ticked.filter((p) => p !== next.producer));
    }
    if (w !== worker) {
      return;
    }
  }
  syncing = false;
  fullReport = null;
  requestFrame();
  await rescore();
}

let ghosts: Ghost[] = [];
/** The vehicles of the last drawn frame, for the map search. */
let frameVehicles: AccuracyVehicle[] = [];
let ghostSeq = 0;
let ghostBusy = false;
let ghostAgain = false;

function drawGhosts(): void {
  const styles = new Map(marks().map((m) => [m.producer, m]));
  mapCtrl.showGhosts(
    ghosts.flatMap((g) => {
      const style = styles.get(g.producer);
      return style ? [{ ...g, color: style.color, dash: style.dash }] : [];
    })
  );
}

/**
 * Ask for the vehicles and ghosts at the slider time; one request runs at a
 * time, and the latest slider time is asked for when it finishes.
 */
function requestFrame(): void {
  const seq = ++ghostSeq;
  if (!ready || ready !== worker) {
    timeline.setVehicleCount(0);
    frameVehicles = [];
    mapCtrl.showVehicles([]);
    ghosts = [];
    drawGhosts();
    return;
  }
  if (ghostBusy) {
    ghostAgain = true;
    return;
  }
  ghostBusy = true;
  const w = ready;
  call(w, {
    type: 'frame',
    time: timeline.current,
    producers: timeline.enabledGhosts(),
    maxAge: CONFIG.FIX_MAX_AGE_S,
    filter: scoreFilter(filter),
  })
    .then((msg) => {
      if (seq === ghostSeq && w === worker && msg.type === 'frame') {
        const vehicles: AccuracyVehicle[] = msg.vehicles.map((v) => ({
          ...v,
          entityId: v.key,
          raw: null,
        }));
        timeline.setVehicleCount(vehicles.length);
        frameVehicles = vehicles;
        mapCtrl.showVehicles(vehicles);
        ghosts = msg.ghosts;
        drawGhosts();
      }
    })
    .catch(() => {
      // A failed frame request leaves the last frame drawn.
    })
    .finally(() => {
      ghostBusy = false;
      if (ghostAgain) {
        ghostAgain = false;
        requestFrame();
      }
    });
}

/** GTFS tables accuracy never reads. */
const SKIP_TABLES = [
  'calendar_dates',
  'transfers',
  'translations',
  'frequencies',
  'levels',
  'attributions',
  'fare_attributes',
  'fare_rules',
  'fare_media',
  'fare_products',
  'fare_leg_rules',
  'fare_leg_join_rules',
  'fare_transfer_rules',
  'rider_categories',
  'timeframes',
  'areas',
  'stop_areas',
  'networks',
  'route_networks',
  'location_groups',
  'location_group_stops',
  'booking_rules',
];

/** The status line for one GTFS load step. */
function gtfsProgressText(p: LoadProgress): string {
  if (p.stage === 'index') {
    return t('load.gtfsIndexing');
  }
  const bytes = p.total
    ? `${formatBytes(p.bytes)} / ${formatBytes(p.total)}`
    : formatBytes(p.bytes);
  return t('load.gtfsProgress', {
    file: p.table ? `${p.table}.txt` : '',
    bytes,
  });
}

const parseCache = new ParseCache('accuracy');

/**
 * The GTFS at `url`, tried a few times. A download that stalls is given up;
 * parsing is local and may take its time.
 */
async function loadGtfs(
  feed: string,
  url: string,
  w: Worker
): Promise<CachedLoad> {
  // Every trip stays on the main thread for the report; stop_times only as
  // stop lists, for route geometry where the feed has no shapes.
  const options = {
    mirror: 'trips',
    stopTimes: 'patterns',
    skipTables: SKIP_TABLES,
  } as const;
  for (let attempt = 1; ; attempt++) {
    const abort = new AbortController();
    const superseded = () => abort.abort();
    gtfsAbort.signal.addEventListener('abort', superseded);
    let stalled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const watch = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        stalled = true;
        abort.abort();
      }, RETRY.stallMs);
    };
    watch();
    try {
      return await parseCache.load({ url }, { label: feed }, options, {
        signal: abort.signal,
        onProgress: (p) => {
          if (p.stage === 'read') {
            watch();
          } else {
            clearTimeout(timer);
          }
          if (w === worker) {
            render({ status: gtfsProgressText(p) });
          }
        },
      });
    } catch (err) {
      if (w !== worker || attempt > RETRY.delays.length) {
        throw stalled ? new FileError(url, 'stalled') : err;
      }
      console.warn(`[load] GTFS, try ${attempt}`, err);
      render({ status: retryText(url, attempt + 1) });
      await new Promise((r) => setTimeout(r, RETRY.delays[attempt - 1]));
    } finally {
      clearTimeout(timer);
      gtfsAbort.signal.removeEventListener('abort', superseded);
    }
  }
}

function describe(choice: ArchiveSelection): string {
  return choice.from === choice.to
    ? `${choice.feed} ${choice.from}`
    : `${choice.feed} ${choice.from} to ${choice.to}`;
}

let generation = 0;
/** Aborts the GTFS load of a superseded `load`. */
let gtfsAbort = new AbortController();

/**
 * Load the GTFS of the loaded range, then the timeline and the ghosts that
 * need it. The scores do without it, so a failure is shown with a way to try
 * again and does not end the load. False when another load took over.
 */
async function loadSchedule(
  w: Worker,
  feed: string,
  dates: string[],
  url: string | null
): Promise<boolean> {
  render({ status: t('load.gtfsLoading') });
  let cached: CachedLoad | null = null;
  try {
    if (url) {
      cached = await loadGtfs(feed, url, w);
    }
  } catch (err) {
    if (w === worker) {
      failures.show(
        'gtfs',
        t('load.gtfsFailed', { reason: problemText(err) }),
        () => void retrySchedule(w, feed, dates, url)
      );
    }
  }
  const gtfs = cached?.feed ?? null;
  if (w !== worker) {
    gtfs?.release();
    return false;
  }
  if (cached?.restored) {
    notify.info(t('load.gtfsRestored', { label: cached.entry?.label ?? '' }));
  }
  if (cached?.storeError) {
    notify.warning(cached.storeError);
  }
  const timeZone = gtfs?.agencies[0]?.timezone || 'UTC';
  gtfsFeed = gtfs;
  if (gtfs) {
    mapCtrl.loadScheduledFeed(gtfs);
  } else {
    mapCtrl.clearScheduledFeed();
  }
  const bins = await call(w, {
    type: 'timeline',
    dates,
    timeZone,
    binS: CONFIG.TIMELINE_BIN_S,
  });
  if (w !== worker || bins.type !== 'timeline') {
    return false;
  }
  timeline.setData(bins.range, timeZone);
  render({ timeZone, feed: gtfs, gtfsMissing: !gtfs });
  if (gtfs) {
    await call(w, {
      type: 'stops',
      stops: [...gtfs.stops.values()].map((s) => [s.id, s.lat, s.lon]),
    });
  }
  return w === worker;
}

/** Try the GTFS again, then score again: the hours depend on its time zone. */
async function retrySchedule(
  w: Worker,
  feed: string,
  dates: string[],
  url: string | null
): Promise<void> {
  if (w !== worker || syncing) {
    return;
  }
  syncing = true;
  if (await loadSchedule(w, feed, dates, url)) {
    await syncProducers();
  }
}

/** Loads `choice`; false when the reader declined its size. */
async function load(
  choice: ArchiveSelection,
  index: ArchiveIndex | null,
  want: Wanted,
  focus: MapFocus = { type: 'home' },
  agreed = 0
): Promise<boolean> {
  const feed = index?.feeds[choice.feed];
  const dates = feed ? datesInRange(feed, choice.from, choice.to) : [];
  manifest = await fetchManifest();
  const variants = variantOptions(
    feed?.dates ?? {},
    dates,
    manifest.state === 'ok' ? manifest.manifest : null
  );
  const rows = dates.reduce((n, d) => n + feed!.dates[d].predictions, 0);
  const total =
    rows + rowsOf(variants.filter((o) => want.producers.includes(o.producer)));
  if (total > agreed && !(await confirmRows(total))) {
    return false;
  }

  const gen = ++generation;
  agreedRows = Math.max(agreed, total);
  recordedRows = rows;
  rangeDays = dates.length;
  wanted = want;
  options = [];
  ticked = [];
  added = new Set();
  syncing = true;
  failures.clear();
  gtfsAbort.abort();
  gtfsAbort = new AbortController();
  const label = describe(choice);
  worker?.terminate();
  const w = new Worker(
    new URL('./worker/accuracy.worker.ts', import.meta.url),
    {
      type: 'module',
    }
  );
  worker = w;
  ready = null;
  fullReport = null;
  // The old schedule's worker goes before the new one is built.
  gtfsFeed?.release();
  gtfsFeed = null;
  mapCtrl.clearScheduledFeed();
  filter = focus;
  ghosts = [];
  ghostBusy = false;
  ghostAgain = false;
  curveView.reset();
  renderProducers();
  timeline.setData(null);
  frameVehicles = [];
  mapCtrl.clearVehicles();
  mapCtrl.showGhosts([]);
  view = {
    label,
    timeZone: 'UTC',
    status: t('load.progress', { done: 0, total: dates.length }),
    report: null,
    marks: [],
    mixed: [],
    gtfsMissing: false,
    metric,
    benchmark,
    feed: null,
    filter: { type: 'home' },
  };
  render({});
  bottomSheet.close();

  const packages: Source[] = dates.map((date) => ({
    feed: choice.feed,
    date,
    trips: feed!.dates[date].trips,
    predictions: feed!.dates[date].predictions,
  }));
  selection = choice;
  writeHash(selection, focus, hashProducers());

  if (!packages.length) {
    render({ status: null });
    failures.show('load', t('load.noDays', { label }), null);
    return true;
  }

  try {
    const loaded = await call(
      w,
      { type: 'load', packages },
      ({ done, total, retry }) => {
        if (gen === generation) {
          const status = t('load.progress', { done, total });
          render({
            status: retry
              ? `${status} - ${retryText(retry.path, retry.attempt)}`
              : status,
          });
        }
      }
    );
    if (gen !== generation || loaded.type !== 'loaded') {
      return true;
    }
    ready = w;
    options = [...loaded.recorded.map(recordedOption), ...variants];
    wanted = null;
    const available = new Set([
      ...loaded.recorded,
      ...variants.filter((o) => o.dates.length).map((o) => o.producer),
    ]);
    const gone = want.producers.filter((p) => !available.has(p));
    if (gone.length) {
      notify.warning(t('load.producersGone', { producers: gone.join(', ') }));
    }
    setTicked([
      ...new Set([
        ...(want.allRecorded ? loaded.recorded : []),
        ...want.producers.filter((p) => available.has(p)),
      ]),
    ]);
    const url = loaded.metas[loaded.metas.length - 1]?.gtfs;
    if (
      !(await loadSchedule(w, choice.feed, dates, url ? archiveUrl(url) : null))
    ) {
      return true;
    }
    if (filter.type !== 'home') {
      select(filter);
    }
    await syncProducers();
    if (gen === generation && view?.report) {
      notify.success(t('load.loaded', { label }));
    }
  } catch (err) {
    if (gen !== generation) {
      return true;
    }
    // Nothing was scored, so nothing is left on screen that could mislead.
    picker.render(null);
    curveView.reset();
    timeline.setData(null);
    render({ status: null });
    failures.show(
      'load',
      t('load.failed', { label, reason: failureText(err) }),
      () => void retryLoad(choice, want, agreedRows)
    );
  }
  return true;
}

/** Load again after a failure, for the view asked for meanwhile. */
async function retryLoad(
  choice: ArchiveSelection,
  want: Wanted,
  agreed: number
): Promise<void> {
  const gen = generation;
  render({ status: t('load.index') });
  forgetArchiveIndex();
  const [index, error] = await archiveIndex();
  if (gen !== generation) {
    return;
  }
  if (!index) {
    render({ status: null });
    failures.show('load', error!, () => void retryLoad(choice, want, agreed));
    return;
  }
  await load(choice, index, want, filter, agreed);
}

async function archiveIndex(): Promise<[ArchiveIndex | null, string | null]> {
  try {
    return [await fetchArchiveIndex(), null];
  } catch (err) {
    return [null, t('load.indexFailed', { reason: problemText(err) })];
  }
}

/** The archive feeds as the shared modal's first section. */
function archiveSection(
  index: ArchiveIndex | null,
  error: string | null
): OfferSection {
  const feeds = index ? Object.keys(index.feeds).sort() : [];
  return {
    heading: t('load.archive'),
    headingHref: datasetUrl('rt-archive'),
    note: error ?? undefined,
    offers: feeds.map((feed) => {
      const dates = sortedDates(index!, feed);
      return {
        id: feed,
        name: feed,
        subtitle: t('load.feedDays', {
          producer: index!.feeds[feed].producer,
          n: dates.length,
          last: dates[dates.length - 1] ?? '-',
        }),
        active: feed === selection?.feed,
      };
    }),
  };
}

/** The ticked producers carry over; another feed has its own recorded ones. */
function wantedFor(feed: string): Wanted {
  if (!selection) {
    return { producers: [], allRecorded: true };
  }
  if (wanted && feed === selection.feed) {
    return wanted;
  }
  if (feed === selection.feed) {
    const producers = hashProducers();
    return { producers: producers ?? [], allRecorded: producers === null };
  }
  return {
    producers: tickedOptions()
      .filter((o) => o.variant !== null)
      .map((o) => o.producer),
    allRecorded: true,
  };
}

async function openLoad(): Promise<void> {
  loadBtn.disabled = true;
  const [index, error] = await archiveIndex();
  loadBtn.disabled = false;
  for (;;) {
    const result = await showLoadModal(null, {
      realtime: false,
      appFeedsOnly: true,
      sections: [archiveSection(index, error)],
    });
    if (result?.kind !== 'offer' || !index) {
      return;
    }
    const feed = result.id;
    console.log(`[load] picked ${feed}`);
    const choice = await showLoadStep(feed, index, readHash());
    if (choice === 'back') {
      continue;
    }
    if (choice) {
      await load(choice, index, wantedFor(choice.feed));
    }
    return;
  }
}

const loadBtn = document.getElementById('load-btn') as HTMLButtonElement;
loadBtn.addEventListener('click', () => void openLoad());

// ─── Boot ─────────────────────────────────────────────────────────────────────

async function boot(): Promise<void> {
  const linked = readHash();
  if (linked) {
    document.getElementById('report-head')!.innerHTML = renderStatus(
      t('load.index')
    );
    const [index, error] = await archiveIndex();
    if (index) {
      const { focus, producers, feed, from, to } = linked;
      const want = {
        producers: producers ?? [],
        allRecorded: producers === null,
      };
      if (await load({ feed, from, to }, index, want, focus)) {
        return;
      }
    } else {
      renderEmpty();
      failures.show('load', error!, () => void boot());
      return;
    }
  }
  renderEmpty();
  await showHelpPageOnce('welcome', { continueLabel: t('help.welcome.start') });
}

void boot();
