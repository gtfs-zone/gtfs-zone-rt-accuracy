# AGENTS.md

Static frontend at accuracy.rt.gtfs.zone that scores GTFS Realtime
predictions. It loads TIDES data packages from `rt-archive.gtfs.zone`
(published by gtfs-zone-rt-archive) and compares the ticked producers, recorded
in `stop_time_predictions` or replayed in `predictions/<variant>.csv`, against
the actual times in `stop_visits`. Built on gtfs-zone-web-common, laid out like
gtfs-zone-rt-viewer.

The `stop_time_predictions` table is defined on the `gtfs-zone/predictions`
branch of [gtfs-zone/TIDES](https://github.com/gtfs-zone/TIDES).

## Commands

```bash
pnpm dev          # dev server on :8090
pnpm check        # typecheck, lint, knip, vitest
pnpm e2e          # screenshot specs (Playwright, web-common preset)
pnpm vuln         # osv-scanner vulnerability gate
pnpm serve-archive <dir>   # replay output as an archive for VITE_ARCHIVE_BASE
```

Deployed to its Cloudflare Worker (`wrangler.jsonc`) by `deploy.yml`: `v*`
tags go to production, pull requests get a preview, and kept builds are served
under `/v/<version>/` (ADR 0006). The Worker and its domain are in
gtfs-zone-infra's `tofu/apps.tf`.

## Architecture

- `src/metrics/`: pure scoring, unit tested in `tests/`. `dataset.ts` joins
  TIDES tables on service_date + trip_id_scheduled + scheduled_stop_sequence,
  with one prediction table per producer;
  `score.ts` samples each stop visit every minute back to 3 h before its actual
  time, takes errors only where every compared producer has a prediction, and
  aggregates by horizon, route, service date and local hour (quantiles from
  10 s histograms). `score_replay.test.ts` in gtfs-zone-rt-delay-estimator
  imports `DatasetBuilder`, `TABLE_ORDER` and `score`.
- Prediction methods are data. The app never names one: ids, text, params and
  credits come from the archive's `methods.json` (`modules/methods-manifest.ts`)
  and days, versions and row counts from `index.json`
  (`modules/producer-options.ts`). Treat both as untrusted: escape their text
  and link only https URLs.
- Published accuracy benchmarks are data too (`metrics/benchmarks.ts`): windows,
  how buckets combine, text and sources. The scorer, the panel and the guide
  (`modules/benchmark-view.ts`) name none of them. Add only definitions that are
  public and exact, described in our own words.
- `src/metrics/curve.ts`: prediction curves (apply, validate, fit, test,
  serialize). The file format is shared with gtfs-zone-rt-delay-estimator, which
  applies it. The fit walks the scorer's samples (`metrics/samples.ts`) and is
  measured from each row's own timestamp, as that is all the estimator has. Test
  days never reach the fit, only days replayed with the manifest's version and
  params are used, and a variant with a `curve` is refused.
  `modules/curve-view.ts` is its panel section and guide.
- `src/worker/`: fetches and parses packages and runs the scorer off the main
  thread. `protocol.ts` is the message contract.
- `src/archive-file.ts` reads every archive file: a few tries, a limit on
  stalls, and a `FileError` naming the file. A range is never scored with a
  file missing or cut short (row counts come from the index); the panel says
  which one failed and offers a retry (`modules/load-failure.ts`).
- `src/index.ts`: the shell (map + panel, from gtfs-zone-web-common), the load
  dialog, the producer picker (`modules/producer-picker.ts`), the GTFS snapshot
  for the map and the ghosts, and the panel timeline (`modules/timeline.ts`,
  data from `metrics/timeline.ts`) that places `vehicle_locations` on the map. The timeline is one axis over
  all loaded service days, joining bins by their maximum to fit the width.

## Conventions

- **Commits**: Conventional Commits, enforced by the `commit-msg` hook. Never add
  Co-Authored-By trailers. Setup is in [CONTRIBUTING.md](CONTRIBUTING.md).
- **Verification**: stop at `pnpm typecheck` / `pnpm build` and hand off; the
  user checks in the browser.
- **Screenshots**: `e2e/screenshots.spec.ts` serves web-common's MBTA demo feed
  and a TIDES package built from it (`e2e/tides-fixture.ts`) as the archive,
  with a made-up method that `e2e/producers.spec.ts` checks end to end.
  `screenshots.yml` runs it on `v*` tags (Argos, plus data.gtfs.zone/screenshots/accuracy-rt/)
  and on manual runs (Argos only).
- **UI**: conventions live in gtfs-zone-web-common's `AGENTS.md`.
- **Plans**: the central plan is `CURRENT_PLAN.md` in gtfs-zone-rt-archive.
  A local `CURRENT_PLAN.md` here is neither tracked nor gitignored: never
  stage or commit it.
