import type { Translation } from 'gtfs-zone-web-common/i18n/index';
import type { en } from './catalog.en';

/** accuracy.rt.gtfs.zone's UI strings, in German. */
export const de: Translation<typeof en> = {
  'app.title': 'Wie genau sind GTFS-Realtime-Prognosen? | gtfs.zone',
  'home.title': 'Wie genau sind GTFS-Realtime-Prognosen?',
  'app.noWebgl':
    'Die Karte benötigt WebGL, das in diesem Browser deaktiviert ist oder nicht unterstützt wird.',

  'shell.noData': 'Keine Daten geladen',
  'shell.browse': 'Durchsuchen',
  'shell.help': 'Hilfe',

  'nav.theme': 'Design wechseln',
  'nav.guide': 'Anleitung',
  'nav.load': 'Laden',

  'search.vehicles': 'Fahrzeuge',

  'load.archive': 'Aufgezeichnete Echtzeitdaten',
  'load.from': 'Von',
  'load.to': 'Bis',
  'load.days':
    '{n} archivierte Tage im Zeitraum. Das Archiv umfasst {total} Tage, vom {first} bis {last}.',
  'load.back': 'Zurück',
  'load.gtfsRestored':
    'GTFS von {label} aus der gespeicherten Kopie wiederhergestellt',
  'load.submit': 'Laden',
  'load.cancel': 'Abbrechen',
  'load.indexFailed': 'Der Archivindex konnte nicht gelesen werden: {reason}',
  'load.badRange':
    'Der Zeitraum muss vorwärts laufen und darf höchstens {max} Tage umfassen.',
  'load.progress': 'Pakete werden geladen {done}/{total}',
  'load.gtfsLoading': 'GTFS-Momentaufnahme wird geladen',
  'load.gtfsProgress': 'GTFS-Momentaufnahme wird geladen - {file} {bytes}',
  'load.gtfsIndexing': 'GTFS-Momentaufnahme wird indiziert',
  'load.gtfsFailed':
    'Keine GTFS-Momentaufnahme: {reason}. Liniennamen, Haltestellen und Geister fehlen.',
  'load.scoring': 'Prognosen werden bewertet',
  'load.loaded': '{label} geladen',
  'load.failed': '{label} konnte nicht geladen werden: {reason}',
  'load.producer': '{producer} wird geladen {done}/{total}',
  'load.producerFailed': '{producer} konnte nicht geladen werden: {reason}',
  'load.producersGone': 'Für diese Tage nicht verfügbar: {producers}',
  'load.bigTitle': 'So viel laden?',
  'load.big':
    'Das sind etwa {rows} Millionen Prognosezeilen, die bis zu {memory} GB Speicher belegen können. Dem Tab kann der Speicher ausgehen, vor allem auf einem Telefon. Weniger Tage oder Erzeuger brauchen weniger.',
  'load.bigConfirm': 'Trotzdem laden',
  'load.index': 'Archivindex wird gelesen',
  'load.noDays':
    'Das Archiv hat keine Tage für {label}. Wählen Sie andere über Laden.',
  'load.dayFileFailed': '{file} vom {date} ({reason})',
  'load.fileFailed': '{file} ({reason})',
  'load.retrying': '{file} wird erneut versucht (Versuch {attempt})',
  'load.retry': 'Erneut versuchen',
  'load.problem.network': 'die Verbindung ist fehlgeschlagen',
  'load.problem.stalled': 'sie kam nicht weiter an',
  'load.problem.http': 'der Server antwortete mit Fehler {status}',
  'load.problem.missing': 'sie ist nicht im Archiv',
  'load.problem.incomplete': 'sie kam unvollständig an',
  'load.problem.changed': 'sie wurde während des Lesens ersetzt',
  'load.scoringFailed': 'Die Prognosen konnten nicht bewertet werden: {reason}',
  'load.feedDays': '{producer}, {n} Tage, zuletzt {last}',
  'load.dates': 'Daten',
  'load.full': 'Vollständig aufgezeichnet',
  'load.partial': 'Teilweise aufgezeichnet',
  'load.inRange': 'Im Zeitraum',
  'load.notRecorded': 'Nicht aufgezeichnet',
  'load.dayInfo':
    '{trips} Fahrten, {predictions} Prognosen, {coverage} % aufgezeichnet',

  'slider.play': 'Abspielen',
  'slider.pause': 'Pause',
  'slider.back': '{minutes} Minuten zurück',
  'slider.forward': '{minutes} Minuten vor',
  'slider.time': 'Kartenzeit',
  'slider.vehicles': '{n} Fahrzeuge',
  'slider.ghosts': 'Geister',
  'timeline.title': 'Zeitleiste',
  'timeline.axis': 'Fahrzeuge',
  'timeline.recorded': '{date}: {share} % aufgezeichnet',
  'crumb.data': 'Daten',
  'crumb.vehicle': 'Fahrzeug',
  'crumb.vehicleTrip': '{vehicle}, Fahrt {trip}',

  'producers.title': 'Verglichene Erzeuger: {n} von {total}',
  'producers.recorded': 'aufgezeichnet',
  'producers.days_one': '{n} von {count} Tag',
  'producers.days_other': '{n} von {count} Tagen',
  'producers.noDays': 'Keine Prognosen für die geladenen Tage',
  'producers.mixed': 'ältere Versionen',
  'producers.oldBuild_one':
    'ältere v{version} mit Parametern {hash} an {count} Tag',
  'producers.oldBuild_other':
    'ältere v{version} mit Parametern {hash} an {count} Tagen',
  'producers.build_one': 'v{version} mit Parametern {hash} an {count} Tag',
  'producers.build_other': 'v{version} mit Parametern {hash} an {count} Tagen',
  'producers.about': 'Über die Methoden',

  'report.summary':
    '{trips} Fahrten, {visits} Halte mit Ist-Zeit, {samples} Stichproben.',
  'report.unresolved':
    '{n} Prognosezeilen konnten keiner geplanten Fahrt und Haltestelle zugeordnet werden.',
  'report.noSamples':
    'Kein Halt hat eine Ist-Zeit, daher gibt es nichts zu bewerten.',
  'report.metric': 'Kennzahl',
  'report.overall': 'Gesamt',
  'report.byHorizon': 'Nach Horizont (Minuten vor der Ist-Zeit)',
  'report.chart': '{metric} nach Horizont',
  'report.byRoute': 'Nach Linie',
  'report.byDate': 'Nach Betriebstag',
  'report.byHour': 'Nach Ortszeit-Stunde ({zone})',
  'report.gap': 'Lücke von {from} bis {to} ({minutes} min)',
  'report.producer': 'Erzeuger',
  'report.covered':
    'Die Fehler beruhen auf den {n} Stichproben ({share} %) mit einer Prognose.',
  'report.shared':
    'Die Fehler beruhen auf den {n} Stichproben ({share} %), die alle {producers} Erzeuger abdecken.',
  'report.limiting':
    '{producer} begrenzt das am stärksten: Ohne ihn würden {n} mehr zählen.',
  'report.fewest': '{producer} deckt die wenigsten Stichproben ab.',
  'report.mixed':
    '{producer} wurde nicht an jedem Tag mit der aktuellen Version nachgespielt: {builds}. Tage mit verschiedenen Versionen sind nicht vergleichbar.',
  'report.arrivalsByDeparture':
    '{producer}: {n} Stichproben vergleichen eine Ankunft mit einer prognostizierten Abfahrt, weil keine Ankunft prognostiziert war.',
  'report.departuresByArrival':
    '{producer}: {n} Stichproben vergleichen eine Abfahrt mit einer prognostizierten Ankunft, weil keine Abfahrt prognostiziert war.',
  'report.noProducers':
    'Wählen Sie mindestens einen Erzeuger, um Bewertungen zu sehen.',
  'report.noGtfs':
    'Liniennamen, Haltestellen und Geister benötigen die GTFS-Momentaufnahme, die nicht geladen werden konnte.',
  'report.method':
    'Jeder Halt wird in den 3 Stunden vor seiner Ist-Zeit jede Minute abgetastet. Fehler sind Prognose minus Ist-Zeit, in Minuten; ein positiver Bias bedeutet verspätet. Eine Stichprobe zählt für die Fehler nur, wenn jeder verglichene Erzeuger eine Prognose hatte. Die Abdeckung ist der Anteil aller Stichproben, in denen ein Erzeuger eine hatte: Wer nur eine Stunde im Voraus prognostiziert, deckt etwa ein Drittel ab.',

  'benchmark.title': 'Veröffentlichter Benchmark',
  'benchmark.definition': 'Definition',
  'benchmark.score': 'Ergebnis',
  'benchmark.bucket': '{from}-{to} min vorher',
  'benchmark.window': '{sooner} früher bis {later} später',
  'benchmark.bucketSamples': '{n} Stichproben',
  'benchmark.soon': 'Zu früh gekommen',
  'benchmark.late': 'Zu spät gekommen',
  'benchmark.samples': 'Stichproben',
  'benchmark.read':
    'Eine Prognose ist genau, wenn das Fahrzeug innerhalb des Fensters um sie herum kommt. Das Ergebnis und die Anteile, die zu früh oder zu spät kamen, ergeben zusammen 100 %.',
  'benchmark.mean':
    'Das Ergebnis ist der einfache Durchschnitt der Abschnitte. Hat ein Abschnitt keine Stichproben, gibt es daher keines.',
  'benchmark.pooled':
    'Das Ergebnis gilt für die Stichproben aller Abschnitte zusammen. Ein Abschnitt ohne Stichproben ändert es daher nicht.',
  'benchmark.ours': 'Regeln dieser App, nicht des Benchmarks:',
  'benchmark.oursList':
    'Jeder Halt wird zu jeder vollen Minute vor seiner Ist-Zeit abgetastet, zuletzt 1 Minute vorher. Erste Haltestellen zählen mit. Eine Stichprobe zählt nur, wenn jeder verglichene Erzeuger eine Prognose hatte. Eine fehlende Prognose ist also kein Fehler.',
  'benchmark.about': 'Über die Benchmarks',
  'benchmark.guide': 'Benchmarks',
  'benchmark.guideTitle': 'Veröffentlichte Genauigkeits-Benchmarks',
  'benchmark.intro':
    'Andere haben genaue Regeln dafür veröffentlicht, wann eine Prognose als genau gilt. Das Panel wendet sie auf die verglichenen Erzeuger an. Die Ergebnisse berechnet diese App, nicht die Herausgeber der Regeln.',
  'benchmark.ahead': 'Restzeit',
  'benchmark.soonerBy': 'Fahrzeug darf früher kommen um',
  'benchmark.laterBy': 'Später um',
  'benchmark.aheadActual':
    'Die Restzeit läuft bis zur tatsächlichen Ankunft des Fahrzeugs. Ein Abschnitt enthält seinen Anfang, nicht sein Ende.',
  'benchmark.aheadPredicted':
    'Die Restzeit ist die vom Erzeuger prognostizierte Wartezeit. Die Zahl der Stichproben in einem Abschnitt kann sich daher je Erzeuger unterscheiden. Eine Prognose, deren Zeit schon vorbei ist, zählt nicht. Ein Abschnitt enthält seinen Anfang, nicht sein Ende.',
  'benchmark.edgesAccurate':
    'Ein Fahrzeug genau am Rand des Fensters zählt als genau.',
  'benchmark.edgesMissed':
    'Ein Fahrzeug genau am Rand des Fensters zählt als Fehler.',
  'benchmark.sources': 'Quellen:',

  'curve.title': 'Prognosekurve',
  'curve.intro':
    'Verschiebt Prognosen je nachdem, wie weit sie vorausblicken. Sie wird an den früheren Tagen angepasst und an den späteren getestet, über alle Linien.',
  'curve.none':
    'Vergleichen Sie eine nachgespielte Methode, um eine Kurve für sie anzupassen.',
  'curve.recorded':
    'Aufgezeichnete Prognosen sagen nicht, welche Methode sie erstellt hat. Für sie lässt sich daher keine Kurve anpassen.',
  'curve.curved':
    '{producer} hat schon eine Kurve. Eine zweite würde an bereits verschobenen Prognosen angepasst.',
  'curve.loading': 'Die Prognosen werden noch geladen.',
  'curve.days':
    'Eine Kurve braucht mindestens {minFit} Tage zum Anpassen und {minTest} zum Testen, nachgespielt mit der aktuellen Version. Hier sind es {fit} und {test}. Laden Sie mehr Tage oder verschieben Sie die Trennung.',
  'curve.samples':
    'Diese Tage haben zu wenige Prognosen kurz vor einem Halt, um eine Kurve anzupassen.',
  'curve.producer': 'Prognosen',
  'curve.testFrom': 'Testen ab',
  'curve.perRoute': 'Kurve je Linie',
  'curve.fit': 'Anpassen',
  'curve.split': '{fit} Tage zum Anpassen, {test} zum Testen.',
  'curve.fitting': 'Kurve wird angepasst',
  'curve.failed': 'Die Kurve konnte nicht angepasst werden: {reason}',
  'curve.chart': 'Addierte Sekunden, nach Minuten im Voraus',
  'curve.shift': 'Addiert',
  'curve.without': 'Ohne Kurve',
  'curve.with': 'Mit Kurve',
  'curve.routes':
    '{n} von {total} Linien haben eine eigene Kurve (dünne Linien): {routes}. Die anderen nutzen die Kurve des Feeds.',
  'curve.noRoutes':
    'Keine Linie hat {days} Tage und genug Prognosen für eine eigene Kurve. Alle nutzen die Kurve des Feeds.',
  'curve.worse':
    'An den Testtagen ist das Ergebnis mit Kurve nicht besser als ohne.',
  'curve.tested':
    'Getestet an {days} Tagen von {from} bis {to}, mit denselben {n} Stichproben. Ergebnis: {benchmark} ({by}).',
  'curve.close':
    'Live ist das Ergebnis ähnlich, nicht genau gleich: Dort verschiebt die Kurve auch Aktualisierungen, die eine Prognose wiederholen und im Archiv fehlen.',
  'curve.download': 'Kurve herunterladen',
  'curve.about': 'Über Kurven',
  'curve.guide.label': 'Kurven',
  'curve.guide.title': 'Prognosekurven',
  'curve.guide.what':
    'Eine Methode kann immer wieder auf dieselbe Art danebenliegen, etwa einen Bus etwas zu spät ankündigen, wenn er zehn Minuten entfernt ist. Eine Kurve gleicht das aus. Sie sagt für jede Restzeit, wie viele Sekunden dazukommen oder wegfallen, und lässt die Methode sonst, wie sie ist.',
  'curve.guide.fit':
    'Sie wird an vergangenen Fehlern angepasst. Für mehrere Restzeiten sammelt die App, wie viel früher oder später Fahrzeuge kamen als prognostiziert, und nimmt einen Punkt aus dieser Streuung. Weit im Voraus ist das der mittlere: Die Hälfte kam früher, die Hälfte später. Bis 15 Minuten im Voraus neigt sie zur frühen Seite, denn wer zu spät kommt, verpasst den Bus, und wer zu früh kommt, wartet nur. Wie stark, entscheidet der im Panel gewählte Benchmark, indem mehrere Werte am letzten Teil der Anpassungstage ausprobiert werden.',
  'curve.guide.test':
    'An den Tagen, an denen sie angepasst wurde, sieht eine Kurve immer gut aus. Deshalb werden die geladenen Tage zeitlich getrennt, standardmäßig {share} % zum Anpassen und der Rest zum Testen, und die Tabelle zeigt nur die Testtage. Die heruntergeladene Kurve ist genau die aus der Tabelle.',
  'curve.guide.trade':
    'Das Ergebnis wird vor allem besser, weil weniger Fahrzeuge vor ihrer prognostizierten Zeit kommen. Der Preis ist mehr Warten: Mehr von ihnen kommen später als prognostiziert, und der mittlere Fehler wird nicht unbedingt kleiner. Eine Kurve kann auch nicht abbilden, was sich von Fahrt zu Fahrt ändert, und sie veraltet, wenn sich Fahrplan, Verkehr oder Methode ändern.',
  'curve.guide.routes':
    'Linien können eigene Kurven haben, wenn sie mindestens {days} Anpassungstage und genug Prognosen haben. Das hilft, wo sich Linien unterscheiden. Jede dieser Kurven beruht aber auf weniger Tagen, kann also auch dem Zufall folgen und an neuen Tagen schlechter sein als eine Kurve für alle. Vergleichen Sie beides.',
  'curve.guide.preview':
    'Das Archiv hat nur dann eine Zeile, wenn sich eine Prognose ändert, und der Test verschiebt jede Zeile einmal, nach ihrer Restzeit bei der Erstellung. Live wird die Kurve bei jeder Aktualisierung neu angewendet, auch wenn die Prognose selbst gleich blieb. Der Test kommt dem Live-Ergebnis daher nahe, trifft es aber nicht genau.',
  'curve.guide.file':
    'Die Datei enthält die Punkte der Kurve und nennt die Methode, ihre Version und ihre Parameter. Die Kurve gilt nur für genau diese.',
  'curve.guide.quantiles':
    'lernt aus vergangenen Fehlern, wie die Fehler eines Prognoseverfahrens streuen, ohne das Verfahren zu ändern.',
  'curve.guide.adjusters':
    'verschiebt Prognosen nach ihrer Restzeit, mit von Hand gesetzten Werten.',

  'metric.mae': 'MAE',
  'metric.median': 'Median',
  'metric.p90': 'p90',
  'metric.bias': 'Bias',
  'metric.coverage': 'Abdeckung',
  'metric.n': 'n',
  'metric.maeLong': 'Mittlerer absoluter Fehler (min)',
  'metric.medianLong': 'Median des absoluten Fehlers (min)',
  'metric.p90Long': '90. Perzentil des absoluten Fehlers (min)',
  'metric.biasLong':
    'Mittlerer vorzeichenbehafteter Fehler (min, + = verspätet)',
  'metric.coverageLong': 'Anteil aller Stichproben mit einer Prognose',
  'metric.nLong': 'Stichproben, auf denen die Fehler beruhen',

  'help.welcome.label': 'Willkommen',
  'help.welcome.title': 'Willkommen bei accuracy.rt.gtfs.zone',
  'help.welcome.lede':
    'Wie nah kommen GTFS-Realtime-Ankunftsprognosen an die Wirklichkeit heran? Laden Sie aufgezeichnete Prognosen und finden Sie es heraus.',
  'help.welcome.load': 'Daten laden',
  'help.welcome.loadText':
    'Wählen Sie einen Feed und Daten aus dem Datensatz {dataset}.',
  'help.welcome.score': 'Bewertungen lesen',
  'help.welcome.scoreText':
    'Jeder Erzeuger wird nach Horizont, Linie, Datum und Stunde mit den Ist-Zeiten verglichen.',
  'help.welcome.methods': 'Mit anderen Methoden vergleichen',
  'help.welcome.methodsText':
    'Wählen Sie die Prognosemethoden, die neben den aufgezeichneten Prognosen stehen sollen. Jede sagt, wie sie arbeitet und woher ihre Idee stammt.',
  'help.welcome.replay': 'Den Tag nachspielen',
  'help.welcome.replayText':
    'Ziehe über die Zeitleiste im Panel, um zu sehen, wo die Fahrzeuge waren.',
  'help.welcome.start': 'Los geht’s!',

  'methods.label': 'Methoden',
  'methods.title': 'Prognosemethoden',
  'methods.intro':
    'gtfs.zone spielt diese Methoden auf den aufgezeichneten Tagen nach und gibt jeder nur, was zum jeweiligen Zeitpunkt bekannt war. Wählen Sie sie im Panel aus, um sie mit den aufgezeichneten Prognosen zu vergleichen.',
  'methods.caveat':
    'Die Ist-Zeiten stammen aus denselben Fahrzeugpositionen, die diese Methoden lesen, während ein Betreiber aus anderen Daten prognostizieren kann. Das kann diese Methoden kurz vor einem Halt begünstigen.',
  'methods.none': 'Es sind keine nachgespielten Methoden veröffentlicht.',
  'methods.unsupported':
    'Die Methodenliste hat das Format {version}, das diese Version der App nicht lesen kann. Es werden daher keine Methoden angeboten.',
  'methods.failed': 'Die Methodenliste konnte nicht gelesen werden: {reason}',
  'methods.needs': 'Nutzt: {needs}',
  'methods.need.schedule': 'den Fahrplan',
  'methods.need.fixes': 'die Positionen des Fahrzeugs',
  'methods.need.recent': 'andere Fahrzeuge früher am selben Tag',
  'methods.need.history': 'frühere Tage',
  'methods.params': 'Parameter',
  'methods.off': 'aus',
  'methods.yes': 'ja',
  'methods.no': 'nein',
  'methods.credits': 'Quellen',

  'help.ghosts.label': 'Geister',
  'help.ghosts.title': 'Geisterfahrzeuge',
  'help.ghosts.text':
    'Schalte in der Zeitleiste einen Erzeuger ein, um für jedes Fahrzeug einen Geist zu zeichnen: einen Ring dort, wo die Verspätung, die dieser Erzeuger an der nächsten Haltestelle angibt, das Fahrzeug auf der Linie durch die Haltestellen der Fahrt platziert. Eine gestrichelte Linie verbindet ihn mit dem echten Fahrzeug.',
  'help.ghosts.filter':
    'Klicken Sie auf eine Linie, eine Haltestelle oder ein Fahrzeug, um die Bewertungen und Geister darauf einzuschränken. Ein Klick auf eine leere Stelle der Karte zeigt wieder alles.',

  'help.about.blurb':
    'accuracy.rt.gtfs.zone bewertet GTFS-Realtime-Prognosen von Haltezeiten anhand der Zeiten, zu denen Fahrzeuge jede Haltestelle tatsächlich erreicht haben.',
  'help.about.blurb2':
    'Die Daten sind TIDES-Pakete, von gtfs.zone aufgezeichnet und im Datensatz {dataset} veröffentlicht. Alles wird in Ihrem Browser berechnet.',
  'help.about.subject': 'Feedback zu accuracy.rt.gtfs.zone',
  'help.about.sibling':
    'einen GTFS-Realtime-Feed live auf einer Karte verfolgen',
};
