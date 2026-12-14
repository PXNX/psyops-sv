# Changelog

## [2026-12-14]

### Added

- Chronicle, a deterministic civilization simulation forked from psyops-sv: a seed grows three oligarchic polities, nine settlements and dozens of notable inhabitants who keep living without a player or a storyteller.
- Its own calendar (twelve 30-day months), seasonal harvests, grain prices, trade, taxes and reserve granaries, migration driven by imperfect beliefs about other towns, council politics with named oligarchs competing for power, unrest and revolts, and wars decided by spears, skills and food logistics.
- A recorded history that chronicled disasters, grain fleets, takeovers, battles and treaties as they emerge, plus audit views for the economy, the military tension between polities, and individual minds.
- The world saves itself in the browser and can be exported and re-imported; the same seed and the same number of days always reproduce the same history.
- Worlds persist on the server keyed by seed, with a localStorage fallback when no database is configured.
- Science: each council funds research into one of nine technologies (agronomy, irrigation, logistics, medicine, metallurgy, manufacturing, tactics, engineering, printing), choosing its focus from what the polity needs most; progress pays partial benefits immediately and mastery is chronicled.
- Companies owned by oligarchs: banks that lend coin to councils and rivals at monthly interest (and eat defaults), news outlets whose newspapers report wars, weather and unrest through an editorial bias and shift opinion where they are read, and manufactories that turn ore, timber and stone into goods — and spears in wartime once metallurgy is known. On an owner's death a company passes to a local heir or is wound up.
- Waste and reclamation: harvests, kitchens, mines and workshops now shed refuse into timber, stone, ore, organic and goods streams. Sorting yards compost organics back into field fertility and recover real materials — scrap metal richest in long-neglected piles, since old slag concentrates over decades. Unprocessed refuse sickens towns, sours wells and pushes unrest until sanitation and reclamation research catch up. Primary veins, stands and quarries are finite: timber regrows, ore and stone do not, so recovered refuse becomes the deeper source over centuries.
- Education and civilian craft: settlements gain schooling from teachers, presses, roads and full granaries, and lose it to war and plague. Schooling raises personal skill by practice — farmers till better, artisans craft better, scribes research faster — and improves tax collection, wages, health recovery and how quickly people learn true prices and dangers. Educated people also drift toward schooled towns.
- The world now ticks on its own: a daily server job advances every stored world by one day, whether or not anyone has the page open (once per UTC day per world, so a browser save earlier that day is never double-advanced).
