# Changelog

## v0.9.0 (2026-12-31)

### Feat

- head the page with what it does, evaluate predictions
- ask the page's question in the title and heading, add a share image

## v0.8.0 (2026-12-27)

### Feat

- link the gtfs.zone data pages

## v0.7.0 (2026-12-27)

### Feat

- say that the curve preview is close, not exact
- fit, test and export prediction curves

### Refactor

- share the sample walk of the scorer

### Perf

- skip samples between two predictions faster

## v0.6.0 (2026-12-26)

### Feat

- show the benchmarks in the panel and the guide
- **score**: score published accuracy benchmarks
- **timeline**: show the whole range on one axis instead of day buttons
- pick the producers to compare, with methods described by the archive
- **load**: list only archive feeds in the load dialog
- **load**: load archive days only
- **map**: load pathways for the station internals

### Fix

- **load**: retry archive files and say which one failed
- **load**: list an archive feed once in the load dialog
- **dataset**: drop the stop_visits sequence fallback

### Refactor

- share localized text and the panel's table pieces

## v0.5.6 (2026-12-12)

### Fix

- **deps**: update gtfs-zone-web-common to v11.1.0
- **deps**: update gtfs-zone-web-common to v9.0.0

## v0.5.5 (2026-12-06)

### Fix

- **deps**: update dependency gtfs-zone-web-common to v7.31.1
- **deps**: update dependency gtfs-zone-web-common to v7.29.0

## v0.5.4 (2026-12-02)

### Fix

- **deps**: update gtfs-zone-web-common to v7.28.0

## v0.5.3 (2026-12-01)

### Fix

- **deps**: update gtfs-zone-web-common to v7.23.1

## v0.5.2 (2026-11-30)

### Fix

- **build**: import process in the vite config
- **deps**: update dependency gtfs-zone-web-common to v7.20.0
- **deps**: update dependency gtfs-zone-web-common to v7.19.0

## v0.5.1 (2026-11-25)

## v0.5.0 (2026-11-21)

### Feat

- **search**: map search with stops, routes, vehicles and places
- **load**: pick feeds in the shared load modal, keep the GTFS in the parse cache
- **load**: stream TIDES packages one day at a time
- **load**: show GTFS load progress and skip unused GTFS tables
- **feed**: load the schedule through the web-common v5.22.0 feed store

### Perf

- **worker**: serve map vehicles and timeline bins from the worker
- **dataset**: keep predictions and vehicle fixes as typed-array tables

## v0.4.0 (2026-11-12)

### Feat

- panel timeline, breadcrumbs, archive calendar, gps window help
- coverage timeline, map filters, ghost vehicles, route labels, windowed gps baseline

## v0.3.0 (2026-11-11)

### Feat

- **archive**: read packages from rt-archive.gtfs.zone

## v0.2.0 (2026-11-09)

### Feat

- **i18n**: add German

## v0.1.0 (2026-11-05)

### Feat

- score TIDES stop time predictions against stop visits and baselines
