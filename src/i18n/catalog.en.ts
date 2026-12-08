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
  'nav.check': 'Check',

  'search.vehicles': 'Vehicles',

  'load.archive': 'From rt-archive.gtfs.zone',
  'load.from': 'From',
  'load.to': 'To',
  'load.days':
    '{n} archived days in range. The archive holds {total} days, {first} to {last}.',
  'load.upload': 'Upload a package',
  'load.package': 'TIDES package (zip, or the files of one package folder)',
  'load.actuals': 'Actuals from another source (optional)',
  'load.actualsHint':
    'A TIDES package whose stop_visits replace the ones above, matched on service date, scheduled trip and stop sequence. Add its trips_performed when trip_id_performed differs from trip_id_scheduled.',
  'load.pickPackage': 'Pick a TIDES package to upload.',
  'load.packageTitle': 'TIDES package',
  'load.uploadPackage': 'Upload a TIDES package',
  'load.back': 'Back',
  'load.gtfsPicked': 'Schedule: {label}. The package brings the predictions.',
  'load.gtfsFromMeta':
    'The GTFS is the one the package’s datapackage.json names, if any.',
  'load.gtfsRestored': 'Restored the GTFS of {label} from the stored copy',
  'load.storedMissing': 'That stored feed is gone.',
  'load.submit': 'Load',
  'load.cancel': 'Cancel',
  'load.indexFailed': 'Could not read the archive index: {reason}',
  'load.badRange':
    'The date range must run forwards and span at most {max} days.',
  'load.progress': 'Loading packages {done}/{total}',
  'load.gtfsLoading': 'Loading the GTFS snapshot',
  'load.gtfsProgress': 'Loading the GTFS snapshot - {file} {bytes}',
  'load.gtfsIndexing': 'Indexing the GTFS snapshot',
  'load.gtfsFailed': 'No GTFS snapshot: {reason}. The gps baseline is skipped.',
  'load.scoring': 'Scoring predictions',
  'load.loaded': 'Loaded {label}',
  'load.failed': 'Could not load {label}: {reason}',
  'load.feedDays': '{producer}, {n} days, last {last}',
  'load.dates': 'Dates',
  'load.full': 'Fully recorded',
  'load.partial': 'Partly recorded',
  'load.inRange': 'In range',
  'load.notRecorded': 'Not recorded',
  'load.dayInfo':
    '{trips} trips, {predictions} predictions, {coverage}% recorded',
  'load.actualsFiles': 'TIDES package with stop_visits',

  'slider.play': 'Play',
  'slider.pause': 'Pause',
  'slider.time': 'Map time',
  'slider.vehicles': '{n} vehicles',
  'slider.ghosts': 'Ghosts',
  'timeline.title': 'Timeline',
  'timeline.recorded': '{date}: {share}% recorded',
  'crumb.data': 'Data',
  'crumb.vehicle': 'Vehicle',
  'crumb.vehicleTrip': '{vehicle}, trip {trip}',

  'report.summary':
    '{trips} trips, {visits} stop visits scored, {samples} samples.',
  'report.noSamples':
    'No stop visit has both a prediction and an actual time, so there is nothing to score.',
  'report.issues_one': '1 issue leaves data out of the scores or the map.',
  'report.issues_other': '{n} issues leave data out of the scores or the map.',
  'report.openCheck': 'Open Check',

  'check.title': 'Check',
  'check.schedule.label': 'GTFS snapshot missing',
  'check.schedule.why':
    'Without it the gps baseline is off, and routes and stops show as ids.',
  'check.schedule.none': 'No snapshot named by the packages',
  'check.unresolved.label': 'Predictions with no trip or stop',
  'check.unresolved.why':
    'Prediction rows lacking a trip id, a stop sequence or a prediction_timestamp are left out of the scores.',
  'check.offVisit.label': 'Predictions with no stop visit',
  'check.offVisit.why':
    'No stop_visits row has their trip and stop, so there is no actual time to score them against.',
  'check.notInSchedule.label': 'Trips not in the GTFS snapshot',
  'check.notInSchedule.why':
    'The packages name trips the snapshot does not have: they may have been built against another schedule version.',
  'check.noTripId': '(no trip id)',
  'check.droppedDetail_one': '{date}, 1 row, {reason}',
  'check.droppedDetail_other': '{date}, {rows} rows, {reason}',
  'check.reason.trip': 'no trip id',
  'check.reason.sequence': 'no stop sequence',
  'check.reason.timestamp': 'no prediction_timestamp',
  'check.reason.visit': 'no stop visit',
  'report.metric': 'Metric',
  'report.overall': 'Overall',
  'report.byHorizon': 'By horizon (minutes before the actual time)',
  'report.chart': '{metric} by horizon',
  'report.byRoute': 'By route',
  'report.byDate': 'By service date',
  'report.byHour': 'By local hour ({zone})',
  'report.gap': 'Gap {from} to {to} ({minutes} min)',
  'report.producer': 'Producer',
  'report.method':
    'Each stop visit is sampled every minute from its first prediction to its actual time. Errors are predicted minus actual, in minutes; a positive bias means late. A sample counts only when every producer had a prediction; coverage is the share of samples where one did.',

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
  'metric.coverageLong': 'Share of samples with a prediction',
  'metric.nLong': 'Samples scored head to head',

  'help.welcome.label': 'Welcome',
  'help.welcome.title': 'Welcome to accuracy.rt.gtfs.zone',
  'help.welcome.lede':
    'How close do GTFS Realtime arrival predictions get to what actually happened? Load recorded predictions and find out.',
  'help.welcome.load': 'Load data',
  'help.welcome.loadText':
    'Pick a feed and dates from rt-archive.gtfs.zone, or upload your own TIDES package.',
  'help.welcome.score': 'Read the scores',
  'help.welcome.scoreText':
    'Each producer is compared with actual times by horizon, route, date and hour.',
  'help.welcome.baselines': 'Compare with baselines',
  'help.welcome.baselinesText':
    'schedule, last-stop and gps are simple predictions made in your browser. A good feed beats them.',
  'help.welcome.replay': 'Replay the day',
  'help.welcome.replayText':
    'Drag across the timeline in the panel to see where the vehicles were.',
  'help.welcome.start': 'Get started!',

  'help.baselines.label': 'Baselines',
  'help.baselines.title': 'How the baselines predict',
  'help.baselines.schedule':
    'schedule: the scheduled time, as if the vehicle were always on time.',
  'help.baselines.lastStop':
    'last-stop: the delay at the last stop the vehicle left, carried to every later stop. Before the trip departs, how late its departure already is.',
  'help.baselines.gps':
    'gps: the latest vehicle position, at most 5 minutes old, placed on the line through the trip stops within a window around the schedule (see The gps window). Its delay is the time of the fix minus the scheduled time at that point.',
  'help.baselines.floor': 'No baseline predicts a time before the sample time.',

  'help.gpsWindow.label': 'The gps window',
  'help.gpsWindow.title': 'The gps window',
  'help.gpsWindow.why':
    'A vehicle position alone does not say which part of a trip it belongs to: a loop or an out-and-back route passes the same street twice. The gps baseline only looks for the vehicle where the schedule allows it to be at the time of the fix.',
  'help.gpsWindow.window':
    'The window runs from where the schedule had the vehicle 60 minutes before the fix (the vehicle is up to 60 min late) to where it will have it 10 minutes after (up to 10 min early).',
  'help.gpsWindow.edges':
    'The fix is placed on the nearest point of the trip line inside the window. A vehicle further off than the window allows is placed at its edge.',
  'help.gpsWindow.delay':
    'The delay is the time of the fix minus the scheduled time at that point, interpolated between stops.',
  'help.gpsWindow.origin':
    'Within 50 m of the first stop the trip counts as not yet departed: the delay is how late its departure already is, never negative.',
  'help.gpsWindow.age':
    'Only the latest fix is used, and only while it is at most 5 minutes old.',
  'help.gpsWindow.scheduled': 'scheduled now',
  'help.gpsWindow.fix': 'fix',
  'help.gpsWindow.late': '60 min late',
  'help.gpsWindow.early': '10 min early',

  'help.ghosts.label': 'Ghosts',
  'help.ghosts.title': 'Ghost vehicles',
  'help.ghosts.text':
    'Turn on a producer in the timeline to draw a ghost for each vehicle: a ring where the delay that producer gives at the next stop puts the vehicle on the line through the trip stops. A dashed line joins it to the real vehicle. Baselines have dashed rings.',
  'help.ghosts.filter':
    'Click a route, stop or vehicle to narrow the scores and the ghosts to it. Click empty map to show everything again.',

  'help.about.blurb':
    'accuracy.rt.gtfs.zone scores GTFS Realtime stop time predictions against the times vehicles actually reached each stop.',
  'help.about.blurb2':
    'Data comes as TIDES packages: recorded by gtfs.zone and published at rt-archive.gtfs.zone, or uploaded from your computer. Everything is computed in your browser.',
  'help.about.subject': 'accuracy.rt.gtfs.zone feedback',
  'help.about.sibling': 'watch a GTFS Realtime feed live on a map',
} as const;
