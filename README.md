# gtfs-zone-rt-accuracy

Static frontend at https://accuracy.rt.gtfs.zone that measures how accurate
GTFS Realtime stop time predictions are.

Pick a feed and dates from the [TIDES](https://github.com/TIDES-transit/TIDES)
data packages published by
[gtfs-zone-rt-archive](https://github.com/gtfs-zone/gtfs-zone-rt-archive).
Each producer's `stop_time_predictions` are compared with the actual times in
`stop_visits`, next to a simple baseline prediction computed in the browser.

## License

AGPL-3.0-or-later. See [LICENSE.txt](LICENSE.txt).
