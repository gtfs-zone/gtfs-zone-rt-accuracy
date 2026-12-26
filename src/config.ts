/** Application-wide constants. */
export const CONFIG = {
  /** The public bucket gtfs-zone-rt-archive publishes TIDES packages to. */
  ARCHIVE_BASE: 'https://rt-archive.gtfs.zone',

  // Per-device map preferences, not part of a shared link.
  MAP_VIEW_KEY: 'accuracy.map.view',
  MAP_APPEARANCE_KEY: 'accuracy.map.appearance',
  /** Producers whose ghost vehicles are drawn, per device. */
  GHOSTS_KEY: 'accuracy.map.ghosts',
  /** The metric the panel shows, per device. */
  METRIC_KEY: 'accuracy.metric',
  /** The benchmark the panel shows, per device. */
  BENCHMARK_KEY: 'accuracy.benchmark',

  /** A vehicle drops off the map this long after its last fix, in seconds. */
  FIX_MAX_AGE_S: 300,
  /** Finest step of a click or drag on the timeline, in seconds. */
  SLIDER_STEP_S: 30,
  /** Finest timeline histogram bin, in seconds. */
  TIMELINE_BIN_S: 300,
  /** Playback: simulated seconds per tick, and the tick length. */
  PLAY_STEP_S: 30,
  PLAY_TICK_MS: 200,

  /** Longest archive date range one load may span. */
  MAX_RANGE_DAYS: 31,
  /** Prediction rows above which the reader is asked before loading. */
  WARN_ROWS: 6_000_000,
  /** Peak tab memory, measured in Chromium: a base, and bytes per row. */
  MEMORY_BASE: 900_000_000,
  BYTES_PER_ROW: 45,
} as const;
