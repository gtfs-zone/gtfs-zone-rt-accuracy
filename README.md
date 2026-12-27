# gtfs-zone-rt-accuracy

Static frontend at https://accuracy.rt.gtfs.zone that measures how accurate
GTFS Realtime stop time predictions are.

Pick a feed and dates from the [TIDES](https://github.com/TIDES-transit/TIDES)
data packages published by
[gtfs-zone-rt-archive](https://github.com/gtfs-zone/gtfs-zone-rt-archive).
Each recorded producer's `stop_time_predictions` are compared with the actual
times in `stop_visits`.

Pick the producers to compare in the panel. Next to the recorded ones it lists
the prediction methods the archive has replayed over the same days, described
and credited from the archive's
[`methods.json`](https://github.com/gtfs-zone/gtfs-zone-rt-delay-estimator/blob/main/docs/methods-json.md).
The app knows no method by name, so a new one needs no change here.

The panel also scores the compared producers with accuracy benchmarks that
others have published, such as Transit's
[ETA Accuracy Benchmark](https://github.com/TransitApp/ETA-Accuracy-Benchmark).
Their definitions are in [`src/metrics/benchmarks.ts`](src/metrics/benchmarks.ts).

## Prediction curves

For a replayed method the panel can fit a curve that moves its predictions by an
amount that depends on how far ahead they are, for the whole feed or per route.
It is fitted on the earlier loaded days, tested on the later ones, and saved as
JSON for
[gtfs-zone-rt-delay-estimator](https://github.com/gtfs-zone/gtfs-zone-rt-delay-estimator)
to apply. The guide in the app explains the method, its sources and its limits.

## Trying a method before it is published

`gtfs-zone-rt-replay --out <dir>` from
[gtfs-zone-rt-delay-estimator](https://github.com/gtfs-zone/gtfs-zone-rt-delay-estimator)
writes the archive's layout. Serve it to a dev server:

```bash
pnpm serve-archive <dir>
VITE_ARCHIVE_BASE=http://localhost:8091 pnpm dev
```

Built versions ignore `VITE_ARCHIVE_BASE`.

## License

AGPL-3.0-or-later. See [LICENSE.txt](LICENSE.txt).
