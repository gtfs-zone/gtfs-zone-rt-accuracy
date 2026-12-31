import type { Translation } from 'gtfs-zone-web-common/i18n/index';
import type { en } from './catalog.en';

/** accuracy.rt.gtfs.zone's UI strings, in French. */
export const fr: Translation<typeof en> = {
  'app.title': 'Précision des prédictions GTFS Realtime | gtfs.zone',
  'home.title': 'Quelle est la précision des prédictions GTFS Realtime ?',
  'app.noWebgl':
    'La carte nécessite WebGL, que ce navigateur a désactivé ou ne prend pas en charge.',

  'shell.noData': 'Aucune donnée chargée',
  'shell.browse': 'Parcourir',
  'shell.help': 'Aide',

  'nav.theme': 'Changer de thème',
  'nav.guide': 'Guide',
  'nav.load': 'Charger',

  'search.vehicles': 'Véhicules',

  'load.archive': 'Temps réel enregistré',
  'load.from': 'Du',
  'load.to': 'Au',
  'load.days':
    '{n} jours archivés dans la période. L’archive compte {total} jours, du {first} au {last}.',
  'load.back': 'Retour',
  'load.gtfsRestored': 'GTFS de {label} restauré depuis la copie enregistrée',
  'load.submit': 'Charger',
  'load.cancel': 'Annuler',
  'load.indexFailed': 'Impossible de lire l’index de l’archive : {reason}',
  'load.badRange':
    'La période doit aller vers l’avant et couvrir au plus {max} jours.',
  'load.progress': 'Chargement des paquets {done}/{total}',
  'load.gtfsLoading': 'Chargement de l’instantané GTFS',
  'load.gtfsProgress': 'Chargement de l’instantané GTFS - {file} {bytes}',
  'load.gtfsIndexing': 'Indexation de l’instantané GTFS',
  'load.gtfsFailed':
    'Pas d’instantané GTFS : {reason}. Les noms de lignes, les arrêts et les fantômes manquent.',
  'load.scoring': 'Évaluation des prédictions',
  'load.loaded': '{label} chargé',
  'load.failed': 'Impossible de charger {label} : {reason}',
  'load.producer': 'Chargement de {producer} {done}/{total}',
  'load.producerFailed': 'Impossible de charger {producer} : {reason}',
  'load.producersGone': 'Non disponible pour ces jours : {producers}',
  'load.bigTitle': 'Charger autant de données ?',
  'load.big':
    'Cela représente environ {rows} millions de lignes de prédiction et peut occuper {memory} Go de mémoire. L’onglet risque d’en manquer, surtout sur un téléphone. Moins de jours ou de producteurs en demandent moins.',
  'load.bigConfirm': 'Charger quand même',
  'load.index': 'Lecture de l’index de l’archive',
  'load.noDays':
    'L’archive n’a aucun jour pour {label}. Choisissez-en d’autres avec Charger.',
  'load.dayFileFailed': '{file} du {date} ({reason})',
  'load.fileFailed': '{file} ({reason})',
  'load.retrying': 'nouvel essai de {file} (essai {attempt})',
  'load.retry': 'Réessayer',
  'load.problem.network': 'la connexion a échoué',
  'load.problem.stalled': 'il a cessé d’arriver',
  'load.problem.http': 'le serveur a répondu par l’erreur {status}',
  'load.problem.missing': 'il n’est pas dans l’archive',
  'load.problem.incomplete': 'il est arrivé incomplet',
  'load.problem.changed': 'il a été remplacé pendant la lecture',
  'load.scoringFailed': 'Impossible d’évaluer les prédictions : {reason}',
  'load.feedDays': '{producer}, {n} jours, dernier {last}',
  'load.dates': 'Dates',
  'load.full': 'Entièrement enregistré',
  'load.partial': 'Partiellement enregistré',
  'load.inRange': 'Dans la période',
  'load.notRecorded': 'Non enregistré',
  'load.dayInfo':
    '{trips} courses, {predictions} prédictions, {coverage} % enregistré',

  'slider.play': 'Lecture',
  'slider.pause': 'Pause',
  'slider.back': 'Reculer de {minutes} minutes',
  'slider.forward': 'Avancer de {minutes} minutes',
  'slider.time': 'Heure de la carte',
  'slider.vehicles': '{n} véhicules',
  'slider.ghosts': 'Fantômes',
  'timeline.title': 'Frise',
  'timeline.axis': 'Véhicules',
  'timeline.recorded': '{date} : {share} % enregistré',
  'crumb.data': 'Données',
  'crumb.vehicle': 'Véhicule',
  'crumb.vehicleTrip': '{vehicle}, course {trip}',

  'producers.title': 'Producteurs comparés : {n} sur {total}',
  'producers.recorded': 'enregistré',
  'producers.days_one': '{n} jour sur {count}',
  'producers.days_other': '{n} jours sur {count}',
  'producers.noDays': 'Aucune prédiction pour les jours chargés',
  'producers.mixed': 'versions antérieures',
  'producers.oldBuild_one':
    'ancienne v{version} avec les paramètres {hash} sur {count} jour',
  'producers.oldBuild_other':
    'ancienne v{version} avec les paramètres {hash} sur {count} jours',
  'producers.build_one':
    'v{version} avec les paramètres {hash} sur {count} jour',
  'producers.build_other':
    'v{version} avec les paramètres {hash} sur {count} jours',
  'producers.about': 'À propos des méthodes',

  'report.summary':
    '{trips} courses, {visits} passages avec une heure réelle, {samples} échantillons.',
  'report.unresolved':
    '{n} lignes de prédiction n’ont pu être associées à une course et un arrêt planifiés.',
  'report.noSamples': 'Aucun passage n’a d’heure réelle : rien à évaluer.',
  'report.metric': 'Mesure',
  'report.overall': 'Ensemble',
  'report.byHorizon': 'Par horizon (minutes avant l’heure réelle)',
  'report.chart': '{metric} par horizon',
  'report.byRoute': 'Par ligne',
  'report.byDate': 'Par date de service',
  'report.byHour': 'Par heure locale ({zone})',
  'report.gap': 'Interruption de {from} à {to} ({minutes} min)',
  'report.producer': 'Producteur',
  'report.covered':
    'Les erreurs reposent sur les {n} échantillons ({share} %) avec une prédiction.',
  'report.shared':
    'Les erreurs reposent sur les {n} échantillons ({share} %) que les {producers} producteurs couvrent tous.',
  'report.limiting':
    '{producer} limite le plus ce nombre : {n} de plus compteraient sans lui.',
  'report.fewest': '{producer} couvre le moins d’échantillons.',
  'report.mixed':
    '{producer} n’a pas été rejoué avec sa version actuelle tous les jours : {builds}. Des jours de versions différentes ne sont pas comparables.',
  'report.arrivalsByDeparture':
    '{producer} : {n} échantillons comparent une arrivée à un départ prédit, faute d’arrivée prédite.',
  'report.departuresByArrival':
    '{producer} : {n} échantillons comparent un départ à une arrivée prédite, faute de départ prédit.',
  'report.noProducers':
    'Choisissez au moins un producteur pour voir les scores.',
  'report.noGtfs':
    'Les noms de lignes, les arrêts et les fantômes nécessitent l’instantané GTFS, qui n’a pas pu être chargé.',
  'report.method':
    'Chaque passage est échantillonné chaque minute pendant les 3 heures avant son heure réelle. Les erreurs sont prédit moins réel, en minutes ; un biais positif signifie en retard. Un échantillon ne compte pour les erreurs que si chaque producteur comparé avait une prédiction. La couverture est la part de tous les échantillons où un producteur en avait une : s’il ne prédit qu’une heure à l’avance, il en couvre environ un tiers.',

  'benchmark.title': 'Référentiel publié',
  'benchmark.definition': 'définition',
  'benchmark.score': 'Score',
  'benchmark.bucket': '{from}-{to} min avant',
  'benchmark.window': 'de {sooner} plus tôt à {later} plus tard',
  'benchmark.bucketSamples': '{n} échantillons',
  'benchmark.soon': 'Passé trop tôt',
  'benchmark.late': 'Passé trop tard',
  'benchmark.samples': 'Échantillons',
  'benchmark.read':
    'Une prédiction est exacte quand le véhicule passe dans la fenêtre qui l’entoure. Le score et les parts passées trop tôt ou trop tard totalisent 100 %.',
  'benchmark.mean':
    'Le score est la moyenne simple des tranches : il n’y en a donc pas quand une tranche n’a aucun échantillon.',
  'benchmark.pooled':
    'Le score porte sur les échantillons de toutes les tranches réunies : une tranche sans échantillon ne le change donc pas.',
  'benchmark.ours': 'Règles de cette application, pas du référentiel :',
  'benchmark.oursList':
    'Chaque passage est échantillonné à chaque minute entière avant son heure réelle, la dernière fois 1 minute avant. Les premiers arrêts comptent aussi. Un échantillon ne compte que si chaque producteur comparé avait une prédiction : une prédiction manquante n’est donc pas une erreur.',
  'benchmark.about': 'À propos des référentiels',
  'benchmark.guide': 'Référentiels',
  'benchmark.guideTitle': 'Référentiels de précision publiés',
  'benchmark.intro':
    'D’autres ont publié des règles précises pour dire quand une prédiction est exacte. Le panneau les applique aux producteurs comparés. Les scores sont calculés par cette application, pas par les auteurs des règles.',
  'benchmark.ahead': 'Temps restant',
  'benchmark.soonerBy': 'Le véhicule peut passer plus tôt de',
  'benchmark.laterBy': 'Plus tard de',
  'benchmark.aheadActual':
    'Le temps restant va jusqu’au passage réel du véhicule. Une tranche comprend son début, pas sa fin.',
  'benchmark.aheadPredicted':
    'Le temps restant est l’attente prédite par le producteur : le nombre d’échantillons d’une tranche peut donc varier d’un producteur à l’autre. Une prédiction dont l’heure est déjà passée n’est pas comptée. Une tranche comprend son début, pas sa fin.',
  'benchmark.edgesAccurate':
    'Un véhicule exactement à la limite de la fenêtre compte comme exact.',
  'benchmark.edgesMissed':
    'Un véhicule exactement à la limite de la fenêtre compte comme une erreur.',
  'benchmark.sources': 'Sources :',

  'curve.title': 'Courbe de prédiction',
  'curve.intro':
    'Décale les prédictions selon leur temps restant. Elle est ajustée sur les premiers jours et testée sur les suivants, sur toutes les lignes.',
  'curve.none': 'Comparez une méthode rejouée pour lui ajuster une courbe.',
  'curve.recorded':
    'Les prédictions enregistrées n’indiquent pas quelle méthode les a produites : aucune courbe ne peut leur être ajustée.',
  'curve.curved':
    '{producer} a déjà une courbe ; une seconde serait ajustée sur des prédictions déjà décalées.',
  'curve.loading': 'Les prédictions sont encore en cours de chargement.',
  'curve.days':
    'Une courbe demande au moins {minFit} jours d’ajustement et {minTest} jours de test, rejoués avec la version actuelle. Il y en a ici {fit} et {test}. Chargez plus de jours ou déplacez la séparation.',
  'curve.samples':
    'Ces jours ont trop peu de prédictions proches d’un arrêt pour ajuster une courbe.',
  'curve.producer': 'Prédictions',
  'curve.testFrom': 'Tester dès le',
  'curve.perRoute': 'Courbe par ligne',
  'curve.fit': 'Ajuster',
  'curve.split': '{fit} jours d’ajustement, {test} jours de test.',
  'curve.fitting': 'Ajustement de la courbe',
  'curve.failed': 'Impossible d’ajuster la courbe : {reason}',
  'curve.chart': 'Secondes ajoutées, par minutes restantes',
  'curve.shift': 'Ajout',
  'curve.without': 'Sans courbe',
  'curve.with': 'Avec courbe',
  'curve.routes':
    '{n} lignes sur {total} ont leur propre courbe (traits fins) : {routes}. Les autres utilisent celle du réseau.',
  'curve.noRoutes':
    'Aucune ligne n’a {days} jours et assez de prédictions pour sa propre courbe : toutes utilisent celle du réseau.',
  'curve.worse':
    'Sur les jours de test, la courbe n’obtient pas un meilleur score que sans courbe.',
  'curve.tested':
    'Testée sur {days} jours du {from} au {to}, sur les mêmes {n} échantillons. Score : {benchmark} ({by}).',
  'curve.close':
    'Le résultat en direct sera proche, pas identique : la courbe y décale aussi les mises à jour qui répètent une prédiction, absentes de l’archive.',
  'curve.download': 'Télécharger la courbe',
  'curve.about': 'À propos des courbes',
  'curve.guide.label': 'Courbes',
  'curve.guide.title': 'Courbes de prédiction',
  'curve.guide.what':
    'Une méthode peut se tromper toujours de la même façon, par exemple annoncer un bus un peu trop tard quand il est à dix minutes. Une courbe corrige cela. Pour chaque temps restant, elle dit combien de secondes ajouter ou retirer, sans rien changer d’autre à la méthode.',
  'curve.guide.fit':
    'Elle est ajustée sur les erreurs passées. Pour plusieurs temps restants, l’application relève de combien les véhicules sont passés plus tôt ou plus tard que prédit, et prend un point dans cette dispersion. Loin à l’avance, c’est celui du milieu : la moitié est passée plus tôt, l’autre plus tard. Jusqu’à 15 minutes, elle penche du côté tôt, car un voyageur qui arrive trop tard manque le bus, alors que celui qui arrive trop tôt attend seulement. Le référentiel choisi dans le panneau décide de combien, en essayant plusieurs valeurs sur la dernière partie des jours d’ajustement.',
  'curve.guide.test':
    'Une courbe paraît toujours bonne sur les jours où elle a été ajustée. Les jours chargés sont donc séparés dans l’ordre du temps, par défaut {share} % pour ajuster et le reste pour tester, et le tableau ne montre que les jours de test. La courbe téléchargée est exactement celle du tableau.',
  'curve.guide.trade':
    'Le score s’améliore surtout parce que moins de véhicules passent avant l’heure prédite. Le prix est plus d’attente : davantage passent après, et l’erreur moyenne ne diminue pas forcément. Une courbe ne peut pas non plus suivre ce qui change d’une course à l’autre, et elle vieillit quand les horaires, le trafic ou la méthode changent.',
  'curve.guide.routes':
    'Les lignes peuvent avoir leur propre courbe avec au moins {days} jours d’ajustement et assez de prédictions. Cela aide quand les lignes diffèrent, mais chaque courbe repose sur moins de jours : elle peut aussi suivre le hasard et faire moins bien sur de nouveaux jours qu’une seule courbe pour toutes. Comparez les deux.',
  'curve.guide.preview':
    'L’archive n’a une ligne que lorsqu’une prédiction change, et le test décale chaque ligne une fois, selon son temps restant quand elle a été faite. En direct, la courbe est appliquée de nouveau à chaque mise à jour, même quand la prédiction n’a pas changé. Le test est donc proche du résultat en direct, pas identique.',
  'curve.guide.file':
    'Le fichier contient les points de la courbe et nomme la méthode, sa version et ses paramètres. La courbe n’est valable que pour ceux-ci.',
  'curve.guide.quantiles':
    'apprend la dispersion des erreurs d’un prédicteur à partir de ses erreurs passées, sans changer le prédicteur.',
  'curve.guide.adjusters':
    'décale les prédictions selon leur temps restant, avec des valeurs réglées à la main.',

  'metric.mae': 'EAM',
  'metric.median': 'Médiane',
  'metric.p90': 'p90',
  'metric.bias': 'Biais',
  'metric.coverage': 'Couverture',
  'metric.n': 'n',
  'metric.maeLong': 'Erreur absolue moyenne (min)',
  'metric.medianLong': 'Erreur absolue médiane (min)',
  'metric.p90Long': '90e centile de l’erreur absolue (min)',
  'metric.biasLong': 'Erreur signée moyenne (min, + = en retard)',
  'metric.coverageLong': 'Part de tous les échantillons avec une prédiction',
  'metric.nLong': 'Échantillons sur lesquels reposent les erreurs',

  'help.welcome.label': 'Bienvenue',
  'help.welcome.title': 'Bienvenue sur accuracy.rt.gtfs.zone',
  'help.welcome.lede':
    'Les prédictions d’arrivée GTFS Realtime sont-elles proches de la réalité ? Chargez des prédictions enregistrées pour le savoir.',
  'help.welcome.load': 'Charger des données',
  'help.welcome.loadText':
    'Choisissez un flux et des dates dans le jeu de données {dataset}.',
  'help.welcome.score': 'Lire les scores',
  'help.welcome.scoreText':
    'Chaque producteur est comparé aux heures réelles par horizon, ligne, date et heure.',
  'help.welcome.methods': 'Comparer à d’autres méthodes',
  'help.welcome.methodsText':
    'Choisissez les méthodes de prédiction à placer à côté des prédictions enregistrées. Chacune dit comment elle fonctionne et d’où vient son idée.',
  'help.welcome.replay': 'Rejouer la journée',
  'help.welcome.replayText':
    'Faites glisser sur la frise du panneau pour voir où étaient les véhicules.',
  'help.welcome.start': 'Commencer !',

  'methods.label': 'Méthodes',
  'methods.title': 'Méthodes de prédiction',
  'methods.intro':
    'gtfs.zone rejoue ces méthodes sur les jours enregistrés, en ne donnant à chacune que ce qui était connu à ce moment-là. Choisissez-les dans le panneau pour les comparer aux prédictions enregistrées.',
  'methods.caveat':
    'Les heures réelles viennent des mêmes positions de véhicules que lisent ces méthodes, alors qu’une agence peut prédire à partir d’autres données. Cela peut avantager ces méthodes juste avant un arrêt.',
  'methods.none': 'Aucune méthode rejouée n’est publiée.',
  'methods.unsupported':
    'La liste des méthodes est au format {version}, que cette version de l’application ne sait pas lire : aucune méthode n’est donc proposée.',
  'methods.failed': 'Impossible de lire la liste des méthodes : {reason}',
  'methods.needs': 'Utilise : {needs}',
  'methods.need.schedule': 'l’horaire',
  'methods.need.fixes': 'les positions du véhicule',
  'methods.need.recent': 'les autres véhicules plus tôt ce jour-là',
  'methods.need.history': 'les jours précédents',
  'methods.params': 'Paramètres',
  'methods.off': 'désactivé',
  'methods.yes': 'oui',
  'methods.no': 'non',
  'methods.credits': 'Crédits',

  'help.ghosts.label': 'Fantômes',
  'help.ghosts.title': 'Véhicules fantômes',
  'help.ghosts.text':
    'Activez un producteur dans la frise pour dessiner un fantôme pour chaque véhicule : un anneau là où le retard que ce producteur donne au prochain arrêt place le véhicule sur la ligne passant par les arrêts de la course. Une ligne pointillée le relie au vrai véhicule.',
  'help.ghosts.filter':
    'Cliquez sur une ligne, un arrêt ou un véhicule pour y restreindre les scores et les fantômes. Cliquez sur une zone vide de la carte pour tout afficher à nouveau.',

  'help.about.blurb':
    'accuracy.rt.gtfs.zone évalue les prédictions d’horaires GTFS Realtime par rapport aux heures auxquelles les véhicules ont réellement atteint chaque arrêt.',
  'help.about.blurb2':
    'Les données sont des paquets TIDES, enregistrés par gtfs.zone et publiés dans le jeu de données {dataset}. Tout est calculé dans votre navigateur.',
  'help.about.subject': 'Retour sur accuracy.rt.gtfs.zone',
  'help.about.sibling': 'suivre un flux GTFS Realtime en direct sur une carte',
};
