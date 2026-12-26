/** accuracy.rt.gtfs.zone's UI strings, in English: the source of the keys. */
export const en = {
  'app.title':
    'accuracy.rt.gtfs.zone - How accurate are GTFS Realtime predictions?',
  'app.noWebgl':
    'The map needs WebGL, which this browser has turned off or does not support.',

  'shell.noData': 'No data loaded',
  'shell.browse': 'Browse',
  'shell.help': 'Help',

  'nav.theme': 'Toggle theme',
  'nav.guide': 'Guide',
  'nav.load': 'Load',

  'search.vehicles': 'Vehicles',

  'load.archive': 'From rt-archive.gtfs.zone',
  'load.from': 'From',
  'load.to': 'To',
  'load.days':
    '{n} archived days in range. The archive holds {total} days, {first} to {last}.',
  'load.back': 'Back',
  'load.gtfsRestored': 'Restored the GTFS of {label} from the stored copy',
  'load.submit': 'Load',
  'load.cancel': 'Cancel',
  'load.indexFailed': 'Could not read the archive index: {reason}',
  'load.badRange':
    'The date range must run forwards and span at most {max} days.',
  'load.progress': 'Loading packages {done}/{total}',
  'load.gtfsLoading': 'Loading the GTFS snapshot',
  'load.gtfsProgress': 'Loading the GTFS snapshot - {file} {bytes}',
  'load.gtfsIndexing': 'Indexing the GTFS snapshot',
  'load.gtfsFailed':
    'No GTFS snapshot: {reason}. There are no route names, stops or ghosts.',
  'load.scoring': 'Scoring predictions',
  'load.loaded': 'Loaded {label}',
  'load.failed': 'Could not load {label}: {reason}',
  'load.producer': 'Loading {producer} {done}/{total}',
  'load.producerFailed': 'Could not load {producer}: {reason}',
  'load.producersGone': 'Not available for these days: {producers}',
  'load.bigTitle': 'Load this much?',
  'load.big':
    'This is about {rows} million prediction rows and may take {memory} GB of memory. The tab may run out of it, above all on a phone. Fewer days or producers need less.',
  'load.bigConfirm': 'Load anyway',
  'load.index': 'Reading the archive index',
  'load.noDays': 'The archive has no days for {label}. Pick others with Load.',
  'load.dayFileFailed': '{file} of {date} ({reason})',
  'load.fileFailed': '{file} ({reason})',
  'load.retrying': 'trying {file} again (try {attempt})',
  'load.retry': 'Retry',
  'load.problem.network': 'the connection failed',
  'load.problem.stalled': 'it stopped arriving',
  'load.problem.http': 'the server answered with error {status}',
  'load.problem.missing': 'it is not in the archive',
  'load.problem.incomplete': 'it arrived incomplete',
  'load.problem.changed': 'it was replaced while being read',
  'load.scoringFailed': 'Could not score the predictions: {reason}',
  'load.feedDays': '{producer}, {n} days, last {last}',
  'load.dates': 'Dates',
  'load.full': 'Fully recorded',
  'load.partial': 'Partly recorded',
  'load.inRange': 'In range',
  'load.notRecorded': 'Not recorded',
  'load.dayInfo':
    '{trips} trips, {predictions} predictions, {coverage}% recorded',

  'slider.play': 'Play',
  'slider.pause': 'Pause',
  'slider.back': 'Back {minutes} minutes',
  'slider.forward': 'Forward {minutes} minutes',
  'slider.time': 'Map time',
  'slider.vehicles': '{n} vehicles',
  'slider.ghosts': 'Ghosts',
  'timeline.title': 'Timeline',
  'timeline.axis': 'Vehicles',
  'timeline.recorded': '{date}: {share}% recorded',
  'crumb.data': 'Data',
  'crumb.vehicle': 'Vehicle',
  'crumb.vehicleTrip': '{vehicle}, trip {trip}',

  'producers.title': 'Compared producers: {n} of {total}',
  'producers.recorded': 'recorded',
  'producers.days_one': '{n} of {count} day',
  'producers.days_other': '{n} of {count} days',
  'producers.noDays': 'No predictions for the loaded days',
  'producers.mixed': 'older versions',
  'producers.oldBuild_one':
    'older v{version} with params {hash} on {count} day',
  'producers.oldBuild_other':
    'older v{version} with params {hash} on {count} days',
  'producers.build_one': 'v{version} with params {hash} on {count} day',
  'producers.build_other': 'v{version} with params {hash} on {count} days',
  'producers.about': 'About the methods',

  'report.summary':
    '{trips} trips, {visits} stop visits with an actual time, {samples} samples.',
  'report.unresolved':
    '{n} prediction rows could not be matched to a scheduled trip and stop.',
  'report.noSamples':
    'No stop visit has an actual time, so there is nothing to score.',
  'report.metric': 'Metric',
  'report.overall': 'Overall',
  'report.byHorizon': 'By horizon (minutes before the actual time)',
  'report.chart': '{metric} by horizon',
  'report.byRoute': 'By route',
  'report.byDate': 'By service date',
  'report.byHour': 'By local hour ({zone})',
  'report.gap': 'Gap {from} to {to} ({minutes} min)',
  'report.producer': 'Producer',
  'report.covered':
    'Errors rest on the {n} samples ({share}%) with a prediction.',
  'report.shared':
    'Errors rest on the {n} samples ({share}%) that all {producers} producers cover.',
  'report.limiting':
    '{producer} limits this most: {n} more would count without it.',
  'report.fewest': '{producer} covers the fewest samples.',
  'report.mixed':
    '{producer} was not replayed with its current version on every day: {builds}. Days with different versions are not comparable.',
  'report.arrivalsByDeparture':
    '{producer}: {n} samples score an arrival against a predicted departure, for lack of a predicted arrival.',
  'report.departuresByArrival':
    '{producer}: {n} samples score a departure against a predicted arrival, for lack of a predicted departure.',
  'report.noProducers': 'Pick at least one producer to see scores.',
  'report.noGtfs':
    'Route names, stops and ghosts need the GTFS snapshot, which did not load.',
  'report.method':
    'Each stop visit is sampled every minute over the 3 hours before its actual time. Errors are predicted minus actual, in minutes; a positive bias means late. A sample counts towards the errors only when every compared producer had a prediction. Coverage is the share of all samples where one had a prediction, so a producer that only predicts an hour ahead covers about a third.',

  'benchmark.title': 'Published benchmark',
  'benchmark.definition': 'definition',
  'benchmark.score': 'Score',
  'benchmark.bucket': '{from}-{to} min ahead',
  'benchmark.window': '{sooner} sooner to {later} later',
  'benchmark.bucketSamples': '{n} samples',
  'benchmark.soon': 'Came too soon',
  'benchmark.late': 'Came too late',
  'benchmark.samples': 'Samples',
  'benchmark.read':
    'A prediction is accurate when the vehicle comes within the window around it. The score and the shares that came too soon or too late add up to 100%.',
  'benchmark.mean':
    'The score is the plain average of the buckets, so there is none when a bucket has no samples.',
  'benchmark.pooled':
    'The score is taken over the samples of all buckets together, so a bucket without samples does not change it.',
  'benchmark.ours': 'Rules of this app, not of the benchmark:',
  'benchmark.oursList':
    'Each stop visit is sampled every full minute before its actual time, the last time 1 minute before. First stops count too. A sample counts only when every compared producer had a prediction, so a missing prediction is not a miss.',
  'benchmark.about': 'About the benchmarks',
  'benchmark.guide': 'Benchmarks',
  'benchmark.guideTitle': 'Published accuracy benchmarks',
  'benchmark.intro':
    'Others have published exact rules for when a prediction counts as accurate. The panel applies them to the compared producers. The scores are computed by this app, not by the publishers of the rules.',
  'benchmark.ahead': 'Time ahead',
  'benchmark.soonerBy': 'Vehicle may come sooner by',
  'benchmark.laterBy': 'Later by',
  'benchmark.aheadActual':
    'The time ahead runs until the vehicle actually came. A bucket includes its start, not its end.',
  'benchmark.aheadPredicted':
    'The time ahead is the wait the producer predicted, so producers can have different numbers of samples in a bucket. A prediction whose time has already passed is not counted. A bucket includes its start, not its end.',
  'benchmark.edgesAccurate':
    'A vehicle exactly at the edge of the window counts as accurate.',
  'benchmark.edgesMissed':
    'A vehicle exactly at the edge of the window counts as a miss.',
  'benchmark.sources': 'Sources:',

  'metric.mae': 'MAE',
  'metric.median': 'Median',
  'metric.p90': 'p90',
  'metric.bias': 'Bias',
  'metric.coverage': 'Coverage',
  'metric.n': 'n',
  'metric.maeLong': 'Mean absolute error (min)',
  'metric.medianLong': 'Median absolute error (min)',
  'metric.p90Long': '90th percentile absolute error (min)',
  'metric.biasLong': 'Mean signed error (min, + = late)',
  'metric.coverageLong': 'Share of all samples with a prediction',
  'metric.nLong': 'Samples the errors rest on',

  'help.welcome.label': 'Welcome',
  'help.welcome.title': 'Welcome to accuracy.rt.gtfs.zone',
  'help.welcome.lede':
    'How close do GTFS Realtime arrival predictions get to what actually happened? Load recorded predictions and find out.',
  'help.welcome.load': 'Load data',
  'help.welcome.loadText': 'Pick a feed and dates from rt-archive.gtfs.zone.',
  'help.welcome.score': 'Read the scores',
  'help.welcome.scoreText':
    'Each producer is compared with actual times by horizon, route, date and hour.',
  'help.welcome.methods': 'Compare with other methods',
  'help.welcome.methodsText':
    'Pick the prediction methods to set beside the recorded predictions. Each one says how it works and where its idea comes from.',
  'help.welcome.replay': 'Replay the day',
  'help.welcome.replayText':
    'Drag across the timeline in the panel to see where the vehicles were.',
  'help.welcome.start': 'Get started!',

  'methods.label': 'Methods',
  'methods.title': 'Prediction methods',
  'methods.intro':
    'gtfs.zone replays these methods over the recorded days, giving each only what was known at the time. Pick them in the panel to compare them with the recorded predictions.',
  'methods.caveat':
    'Actual times come from the same vehicle positions these methods read, while an agency may predict from other data. That can favor these methods shortly before a stop.',
  'methods.none': 'No replayed methods are published.',
  'methods.unsupported':
    'The list of methods has format {version}, which this version of the app cannot read, so no methods are offered.',
  'methods.failed': 'Could not read the list of methods: {reason}',
  'methods.needs': 'Uses: {needs}',
  'methods.need.schedule': 'the timetable',
  'methods.need.fixes': 'the vehicle’s positions',
  'methods.need.recent': 'other vehicles earlier that day',
  'methods.need.history': 'earlier days',
  'methods.params': 'Params',
  'methods.off': 'off',
  'methods.yes': 'yes',
  'methods.no': 'no',
  'methods.credits': 'Credits',

  'help.ghosts.label': 'Ghosts',
  'help.ghosts.title': 'Ghost vehicles',
  'help.ghosts.text':
    'Turn on a producer in the timeline to draw a ghost for each vehicle: a ring where the delay that producer gives at the next stop puts the vehicle on the line through the trip stops. A dashed line joins it to the real vehicle.',
  'help.ghosts.filter':
    'Click a route, stop or vehicle to narrow the scores and the ghosts to it. Click empty map to show everything again.',

  'help.about.blurb':
    'accuracy.rt.gtfs.zone scores GTFS Realtime stop time predictions against the times vehicles actually reached each stop.',
  'help.about.blurb2':
    'Data comes as TIDES packages, recorded by gtfs.zone and published at rt-archive.gtfs.zone. Everything is computed in your browser.',
  'help.about.subject': 'accuracy.rt.gtfs.zone feedback',
  'help.about.sibling': 'watch a GTFS Realtime feed live on a map',
} as const;
