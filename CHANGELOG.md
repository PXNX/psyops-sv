# Changelog

All notable changes to PsyOps will be documented in this file.

Entries are grouped by UTC day (`YYYY-MM-DD`): everything that shipped that day lives under one heading, so the log reads as a history rather than a version scheme.

## [Unreleased]

## [2027-01-01]

### Fixed

- fix(site): the UI polish loop tightened layouts and accessibility across the app - every page now shows its own tab title and one main landmark, overlays trap focus and lock the dock scroller, light-theme hover contrast is readable, controls and fields are labelled, state/region pickers use searchable Name (#id) dropdowns, nested interactive controls in chat and ballots are gone, reduced-motion and touch-target rules are respected, map markers and service tabs are keyboard operable, and admin, moderation, legal, docs, sign-in and onboarding pages gained clear exits and wrapping fixes
- fix(site): a page-by-page slop pass removed duplicate dashboards and CTAs, repeated panels, fake chrome and dead-end controls across the dashboard, map, Chronicle, battle, statecraft, economy, social, admin and onboarding pages while keeping the underlying mechanics

## [2026-12-31]

### Added

- feat(site): the whole interface is reorganized around a grouped navigation shell - a labelled sidebar on wide screens, an icon rail on tablets, a five-destination bar with a full navigation sheet on phones, and a grouped command palette listing every section - with tighter page layouts, clearer headers, responsive grids and reorganized dashboards, statecraft, economy, forces, social, admin and public pages

## [2026-12-30]

### Added

- feat(battle): the battle page opens with a battle console - a globe of the theatre, a topographic map with terrain, road and river layers, posture footprints that stretch along roads for a March order and clip along rivers, unit counters with range rings and inspector panels, a scenario editor for adding formations to either side, a tactical squad view with orders and air support, scenario save/load and an after-action report
- feat(battle): real sector geodata and doctrine rules - bake real OpenStreetMap sectors with a deterministic script (`bake:battle`, sample Berlin sector included with a keyless Terrarium elevation heightmap, balanced road/river/polygon class caps, checksum verification and compact JSON), draw the map with a MapLibre GL JS WebGL renderer switch, read APP-6/MIL-STD-2525-shaped symbol codes, ATP 4-16 March road space/pass time/route status with checkpoints (major-river crossings and division engineers), FM 3-34 gap-crossing assessments, WEGO command cycles/SOP stance and FM 3-0 after-action learning points

## [2026-12-23]

### Added

- feat(live): the world moves while you watch - when another player acts on a page you have open, it updates by itself, headers show who else is there, the status bar lists who is online and carries a news wire of wars, battles, votes and stories, and mail or a direct message announces itself on any page. Settings can hide you from the lists and stop moving scenes
- feat(chat): chats show who is listening and who is typing, messages take reactions, and /roll, /flip and /me put dice, a coin or a deed on the table
- feat(career): every commander has a rank with its own insignia - what you do across the game earns XP, five daily directives keep a streak alive, residents fill a weekly state effort together, and promotions are pinned on for everyone to read
- feat(battle): each combat round takes a sealed order from both sides, shown once the round is fought and worth an edge when it reads the enemy right - and battles, bills and elections take your call on how they end
- feat(drills): seven short drills to play between orders - break a cipher, lay a gun, hold a press at pressure, tune in a signal, route a convoy, spot changes in an aerial photo and pick the false line on the wire - with a daily list to climb
- feat(duels): play another commander head to head on the scenario maps - open a table or send a challenge, take turns against the clock, hold cities for points, climb the rated ladder and ask for a rematch, while others watch and cheer. The scenarios themselves are fought on the same board, with counters that move and damage you can see before you strike
- feat(social): profiles show a player's rank, duel record and best streak, and take a salute a day or a challenge to a duel - and stories and wars take reactions
- feat(market): call where a good closes tomorrow, hear at once when your listing sells, and read about the biggest trades on the news wire
- feat(map): put a mark on the situation map - look here, attack here, hold this, danger - and everyone in your state sees it drop at once
- feat(chronicle): shared worlds move for everybody at once - see who else is in the world, and follow their orders, seats and steps of the clock as they happen
- feat(site): the dashboard opens with something to play - the match that waits for your move, open tables and the drills you haven't run today - and sanctions make the news wire
- feat(social): parties, blocs, companies, regions and states hold a roll call every day - sign in, watch the places fill live, and once enough have come everyone present earns XP and the group's streak grows
- feat(social): light a candle for a fallen state or bloc on the memorial, and make yourself heard from the gallery on any bill in the docket
- feat(ops): orders that can't be called back - covert operations, commando missions, strikes, air missions and declarations of war - are given by pressing and holding, so a stray tap never starts one
- feat(site): the glossary has a word drill - read a definition, pick its term and see how long a run you can keep

### Fixed

- fix(site): the offline page waits for the server to answer again instead of reloading over and over
- fix(chronicle): a shared world can no longer be deleted while players are seated in it

## [2026-12-21]

### Added

- feat(press): the press reads as print - the posts feed is a front page with a masthead and an edition date, articles carry a folio line, printed ballots and letters to the editor, newspapers run as printed sheets, the mailroom's messages are letters and its telegrams real telegram blanks, and comms rooms are signal logs with a switchboard
- feat(trade): the exchange, treasury desk and factory look like their instruments - a ticker tape and quote board on the market, coupon-stub certificates on bonds, a bank statement for transactions, an arms tape and permit docket, a printed work order and punch card in production, a share certificate in the company books, and a waybill manifest with depot ledgers on supply
- feat(forces): the war room, fleet bridge and region dossier read as military paper - pinned front dispatches with a front strip, a sector map on the war report, a bridge card and flight-order strip for navy and air, an HQ letterhead for the order of battle, a SITREP board and case index in intel, constellation and blockade plots in the domains, and a gazetteer plate with a boarding pass for the region page
- feat(state): bills print on paper with ink stamps, a tally table and an enacting clause, parliament is an order paper with a division graphic and a fuller hemicycle, elections are ballot papers with a serial, stub and counted returns, bloc charters are signed treaties with a seal and a signature block, and passports carry a holder data page and an MRZ
- feat(site): the chronicle is an annal volume with a title page and a ledger strip, legal pages are an official gazette with numbered clauses and a signed-and-sealed footer, career is a service record on ruled paper, the dashboard gets a posting card and a press rack, the fallen list is a memorial register, and the glossary a field-manual lexicon
- feat(docs): the documentation is bound as a field manual - an FM-01 masthead with a classification strip, an index with roman group numerals and folio numbers, and each guide printed as a manual page with a running head, drop-cap prose and a folio footer
- feat(site): the main pages are restructured around the objects they model - the state page is a tabbed dossier, parliament a chamber with an order paper and a signed division record, the exchange a quote board, the war list a wall of fronts, intel a directorate desk, companies a register extract with an annual report, and the dashboard a commander's briefing sheet with the simulation date in the status bar
- feat(map): the situation map is a framed command chart - a neatline with a title block (DTG, scale, projection, source), a compass rose, degree labels on the graticule, a grouped collapsible chart key, a contact card for the selected region, and grouped instrument rails

### Fixed

- fix(site): signal tones stay readable in the light theme - red badges and danger notes no longer wash out on white, accent text inside paper documents prints as ink, and search placeholders are no longer near-invisible
- fix(chronicle): the chronicle's data readouts use the console's tabular mono figures
- fix(site): the transactions page keeps its PsyOps tab title

- fix(site): the sign-in page's terms and privacy links get a proper touch target
- fix(auth): an anonymous visit to the dashboard redirects to the login page instead of crashing on the missing account
- fix(site): the intel SITREP owner line and the docs sidebar titles wrap to two lines instead of being cut
- fix(site): dense military rows keep their names readable on phones - the training roster drops its order buttons below the unit name, corps posts get a full-width name, and armaments offers, trades, licence requests and deliveries wrap instead of cutting seller and state names
- fix(site): the region page's public-works summary wraps instead of being cut to a few icons
- fix(site): the company registration page's region link gets a proper touch target
- fix(admin): telemetry request paths wrap instead of being cut to the first segment on phones
- fix(chat): bot residents show as recently seen when they speak, instead of looking permanently offline
- fix(site): the settings email and the Chronicle war-cause labels wrap instead of being cut on phones
- fix(site): long names wrap instead of being cut on the profile's state line, the war history and the market cards
- fix(a11y): one main heading per page on the map, the DM page and the profile subpages
- fix(site): the dashboard's war cards wrap state names instead of cutting them, the chat topic wraps on phones, small header and region links get a proper touch target, and the chat scroller uses the console's steel scrollbar instead of a thin tinted one

## [2026-12-20]

### Added

- feat(chat): bot residents with their own voices now stir the global chat - an establishment chronicler, a wry merchant, an angry organiser, a warm gossip and a cryptic hermit - their messages carry a Bot badge, and the ones with a newspaper also file short dispatches
- feat(bridge): a real state can be linked to a Chronicle polity - the simulation's civilian mood (council legitimacy, street unrest, granaries, war, taxes, the ruler's standing) now feeds regime stability, and the state page shows the mood breakdown plus the seated council with bots and players marked
- feat(chronicle): you can now take a seat inside a Chronicle world as one of its oligarchs - found a new house or adopt a living magnate, act once a month from the same menu the bots use, and hold the council seal to set edicts, laws, taxes, wars and peace while bots keep every other office
- feat(chronicle): every oligarch now holds a seat - bot houses are listed as bots in the Court, a human can take over any of them (the seat is handed over, not duplicated) and hand it back on leaving, and only human seats make a world shared
- feat(chronicle): oligarch houses have distinct temperaments - kind houses are generous and forgive slights, neutral ones keep to the middle, bold ones chase ambition and risk - visible in the Court roster and the notable audit
- feat(chronicle): the Court roster now shows each house's portrait, its chartered company and its court party - Hearth, Banner or Ledger - and a party's standing rises or falls with the council's edict, so the blocs compete for the seal
- feat(chronicle): shared worlds - seats and orders live on the server under a revision lock, so several players can play the same world at once and the background tick keeps it moving between visits
- feat(party): the party page shows a member preview and a party-at-a-glance card, and the roster gains role filters, inline officer actions and a "You" marker
- feat(site): settings is a two-column page with a sticky section index, and the notification switches are grouped by area with proper icons instead of one long emoji list
- feat(map): the map opens on the world in land mode, the desktop view tools are now a slim icon rail matching the layer rail, and on phones both rails collapse into one compact button cluster plus a layers sheet
- feat(site): 22 achievements track your progress as a player - a Milestones card and a Next steps list on the dashboard point to what to do next, and a dedicated achievements page shows everything earned and still open
- feat(site): the inbox is a full notification center - filter by category or unread, mark everything read at once, and read messages grouped by day
- feat(site): a searchable glossary explains 99 game terms across 6 areas, reachable from the dock
- feat(sim): the council can declare a month of amnesty - it cools unrest and steadies the towns at a cost to the treasury
- feat(sim): a fire brigade law - where wildfires have burned, the crews hold the line and the harvest loses half as much to the flames
- feat(sim): chroniclers can commission a monument - lasting infrastructure, a steadier town and a more legitimate council for one point of influence
- feat(chronicle): press ? for a shortcut cheat-sheet, filter the event log by search or category chip, see when the next influence point arrives, and the world pauses itself while the tab is hidden
- feat(site): stored Chronicle worlds can be deleted from the dashboard, with a confirmation step
- feat(sim): locust swarms join the disasters - most likely in the plains, steppe and river valleys of Highsun and Harvest, they strip the granary and the soil and leave the fields thinner for the next season
- feat(sim): two more standing laws - poor relief feeds the destitute out of the treasury and cools unrest, while road tolls charge the caravans and spend the take on the roads
- feat(chronicle): the watcher drives the world from the keyboard (space plays or pauses, the arrows step a day, m/y a month or a year, +/- change speed), copies a seed link that reopens the exact world, and exports the settlement ledger and recorded history as CSV
- feat(sim): a dead oligarch's estate now passes to an heir - kin first, else the town's ablest notable - instead of always scattering, so houses survive their founders
- feat(chronicle): digits 1-6 jump between the Chronicle's sections, matching their order in the tab strip
- feat(site): the dashboard lists the Chronicle worlds stored on the server (seed, year, last save) with a link that reopens each one
- feat(sim): a fifth chronicler's intervention - hold a festival to cool a town's unrest, steady it and lift the council's legitimacy

### Changed

- feat(profile): the decorations cabinet is folded into the achievements board - honours now sit in the same section as compact chips (earned ones bright, open ones with their hint), and the medal awards are titled "Medals & citations" so the two stop reading as the same thing
- style(site): scrollbars match the console now - a steel thumb on a recessed track in both themes, with a stronger variant for high-contrast preferences
- feat(chronicle): a Court tab brings your persona, purse, estate, office and the bot's own advice together, with a roster of everyone seated in the world - digits 1-7 now jump between sections
- feat(sim): oligarch actions live in one shared routine, so a human's house and a bot's house resolve through exactly the same code, and councils stand back from a seated ruler's edicts and laws for a season
- feat(sim): worlds save as version 6 - older saves migrate automatically with an empty player roster
- feat(profile): achievements live on the career record now - the board with your overall completion and the unlocked, in-progress and locked groups sits right under your service record
- feat(nav): the dock keeps only the core entry points - Overview, Map, Posts, Forces and Production plus Profile; Chronicle stays linked from the Overview, and Comms, Market and the glossary are reached from their own pages, the command palette and the docs
- feat(settings): the about pages moved out of /about - Changelog, Licenses, Support, Terms and Privacy are linked from an "About & legal" block in settings and live at their own short URLs (/licenses, /support, /terms, /privacy)
- chore(site): the app runs on the latest SvelteKit, Svelte, Vite and Bun releases, and the Svelte code uses the current syntax throughout - derived declarations instead of `{@const}` tags and class expressions instead of `class:` directives - with no visible behaviour change

### Fixed

- fix(chronicle): a polity that loses every town no longer keeps a president - the council seal is cleared at the monthly reckoning, so the record never shows an oligarch presiding over a state the map does not have
- fix(nav): the phone dock is pinned to the viewport instead of riding the page flow, so no page or browser viewport quirk can scroll it away; the content area keeps clear of it and stops scroll chaining
- fix(nav): the phone bottom bar lays out as a real flex column again - the dock items were never flex containers, so their icons and labels piled up inline instead of centering
- fix(changelog): the changelog page actually shows the changelog - the markdown is bundled into the build instead of read from disk at runtime, which failed on serverless deployments and left the page claiming none was available
- fix(battle): the conditions row is valid markup again instead of nesting a block inside a paragraph
- fix(site): a settings change that fails to save now rolls back and says so, instead of silently diverging from the server
- fix(map): a tap on a land region opens it even where the sea grid is drawn on top
- fix(chronicle): the Chronicle toolbar wraps on phones instead of clipping its buttons
- fix(chronicle): the section tabs scroll in a single row on phones instead of wrapping out under the dock
- fix(site): the dock labels no longer run together on narrow phones, and the header drops the section name instead of truncating it to "OVER..."
- fix(achievements): the completion summary stacks cleanly on phones instead of squeezing its text into a one-word column

## [2026-12-19]

### Added

- feat(admin): an admin health view shows live request, cron, auth and rate-limit metrics

### Changed

- perf(site): the service worker no longer precaches the whole art library (coats of arms, backgrounds, icons) - roughly 250 MB less background download after the first visit and each deploy
- perf(game): region, state, bloc and population pages run far fewer database queries - civic opinion, regional supply and world-history reads are batched instead of one query per region
- perf(map): hex ranges and marker positions are computed once instead of rescanning the whole grid on every lookup
- perf(site): the DM Sans and DM Serif Display fonts are served by the app itself instead of a font CDN, and coat thumbnails are served resized per list instead of as full-size artwork
- feat(ui): progress bars are native `<progress>` elements - screen readers announce them and the look stays the same
- perf(ui): stagger delays use `sibling-index()` and training lookups run in parallel instead of one after another

### Fixed

- fix(ui): the top gaps from the UX audit are closed across screens, including heading order, undersized tap targets and grid overflow edges
- fix(ui): lists that can render nothing now show an empty state instead of a blank block, and quiet market groups say why they are empty
- fix(ui): commando stores and state offices wrap instead of truncating their names
- fix(ui): the navy submit button is sized like every other button, the chat height hack is gone and the company footer collapses cleanly
- fix(site): the selected snapshot loads in full and reactive captures no longer go stale

## [2026-12-15]

### Added

- A command palette: Cmd/Ctrl+K (or the Search button on wide screens) opens a filterable jump list for every section, with arrow-key and Enter navigation - the dock stays short and the index is one keystroke away.
- The Chronicle is mobile-first now: on a phone the header collapses to the title, date, a scrollable control strip and the tab bar within the first screen (it used to push the tabs a full screen down), with the description, seed and save details reserved for wider screens.
- Numbers in the Chronicle explain themselves: tap population, grain, militia, treasury, tax rate, grain reserve, military power, legitimacy or influence and a bottom sheet says what the number means and what moves it.
- App installation is offered when the browser supports it (an install button appears in the top bar), and the manifest now declares a stable app identity, a display fallback and launch behaviour.
- Newspapers now sell ad space to other companies: banks and manufactories buy standing pages in the papers that reach their customers (preferring their own polity), paying monthly coin that flows to the press, and reading that reach back as trade - more deposits for banks, better prices for manufactured goods. An ad contract ends when the advertiser closes or runs dry, and every new one is recorded in the chronicle.
- The Chronicle is one screen per concern now: World, Powers, Economy, People, History and Chronicle tabs instead of one endless scroll, with the tab in the URL so a view can be linked and reloaded. Watching at a season per step also got much cheaper, since only the open tab is rendered.
- Time reads your way now: Settings → Appearance has a Time display preference that switches absolute moments such as an election's start and close or a journey's arrival between real time (NATO DTG, UTC) and game time (the world calendar, where one real week is a game year), and the top bar always carries the full date-time (26 NOV 2026, 11:45), with the game date in its tooltip.
- The dock is entry points now, not an index: Overview, Chronicle, Map, Posts, Comms, Market and Profile. Every other section - Intel, Ops, Supply, Armaments, Patronage, Domains, Production, Bonds, Seasons, Forces - is reached from the pages that own it and listed in an "All sections" directory on the Overview.
- The Chronicle's settlement panel shows the current season and its harvest multiplier, and the simulation docs list every seasonal effect: harvest yields on grain and goods, estate granaries, season-weighted disaster odds, and the hunger chain that follows from them.
- The command console got a modern pass across the whole app: the dock is grouped into Command / World / Forces / You clusters with headings, phones show the UTC clock in the top bar, page titles use the display serif with an optional section kicker, and the dashboard is now a proper command deck with four distinct readouts - wallet, party, station and wars - each linking to where it is acted on, instead of the duplicated wallet and party cards it had before.
- The world now keeps living while you are away at a steady pace: the server advances every stored world by one simulation day per real hour, so a season takes under 4 real days and a year 15, and an open browser still takes over the clock (a world saved by a player is left to the player until it has been idle for the interval).
- The Chronicle now plays smoothly at every speed: the simulation runs outside the interface's reactive state and the page refreshes once per step, so watching at a season per step no longer stalls the page, and intervening stays instant while it runs.
- The world now plays itself: Chronicle opens already running (with speeds up to a season per step, and your pause/speed choice remembered across reloads), and the new chronicler's hand lets you interfere here and there without taking over. Influence is earned once a season and spent to whisper an edict into a council, endow a research chair, open a granary for a hungry town, or broker peace in a war. Every act rides a system the simulation already runs on, and the council may overrule your edict at its next reckoning.
- Science now carries the weapons and workshops properly: metallurgy, manufacturing, tactics and engineering compete for the scribes in peacetime too (ore-rich hills call for furnaces, goods-poor towns for workshops, stronger rivals for drill and walls), and three deeper arts build on them — steelworking turns workshop iron into spears that hold an edge and goods worth more, siege engineering raises walls faster and breaches enemy ones, and accountancy teaches double-entry books so banks lend larger sums at kinder rates and papers and works keep their coin. A prerequisite at 60% is mastered well enough to build the next art on.
- The old psyops interface is back as the front door: the site opens on the familiar command-console dashboard again (top bar, icon dock, live UTC clock, situation briefing), and the Chronicle simulation now lives inside that same shell at `/chronicle` (also reachable as `/chronicles`) with a Chronicle entry in the dock and a quick action on the dashboard. The simulation itself is unchanged — same seed, same history — it just runs on top of the psyops UI instead of replacing it.
- Banks, news outlets and manufactories actually pay now: newspapers earn subscriptions and market advertising from every reader they reach (more with presses and credibility), so profitable outlets buy new presses and grow into chains of three, four or five papers that report wars, weather and unrest through their owner's bias; manufactories charge real fees for the ore, timber and stone they work — and in wartime, with steelworking, arm far more militia. Bank lending widened to disaster reconstruction, fortification works and expansion loans for cash-poor works and presses, granted through their owners, who now stake their own coin in a struggling firm.

### Fixed

- Post pages no longer answer with a server error: the server-side HTML sanitiser now works on the Bun runtime the app is served with.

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
- Governments now legislate: 23 standing laws (census and cadastre, estate taxes, grain requisition and price controls, land reform, public schooling, sanitation codes, quarantine, guild and labor codes, conscription, a standing army, tariffs, border permits, press licensing, a university charter and more), each reshaping taxes, trade, health, schooling, unrest and war. Laws are decided through the existing offices — presidents decree in emergencies, the responsible minister acts within their remit, and parliament votes the rest into durable law (and repeals it when conditions change).
- Admins can now study the whole past: the monthly reckoning records births, deaths, migration, unrest, schooling and treasuries alongside the old series, and every settlement keeps its own monthly snapshot. A new history view charts population against grain, births against deaths, unrest against schooling and the treasuries over time, counts recorded events year by year, and replays the map month by month — who held each town, how big it was, which wars burned and what had just happened there. The chronicle itself gains text search, and clicking an event sets the replay map to its date.
- Senior political leaders are now listed separately, like the oligarchs: each polity's president and cabinet ministers appear as their own user cards with a deterministic portrait, name and office — the same people the legislative automation names when laws are made. The person audit also shows their portrait and office, and oligarch cards gained portraits too.
- No login is required any more: the inherited auth is commented out and every request runs with a prefilled admin session, and the site now opens directly on the Chronicle simulation.
- Natural disasters now have teeth: wildfires and earthquakes join droughts, floods, blights, epidemics and harsh winters, each likelier in its own biome and season (wildfires in Highsun forests and steppe, floods in thaw-time river towns, earthquakes rarely in hills and coastal faults). When disaster strikes it immediately destroys grain stores, timber and goods, smashes buildings and fortifications, scorches or silts the soil, kills civilians and militia — sometimes named notables, whose estates break up as usual — and forces the council to spend treasury on relief. Damage heals through the ordinary monthly repair and composting, so a flooded town limps for seasons before it thrives again.

## [2026-12-13]

### Added

- feat(intel): an uncertain figure is shown as a letter grade (A confirmed … F unknown) next to its interval, never as an invented average with a range slider

### Fixed

- fix(ui): a de-bloat pass over every screen - each number, link and label now has one home on the dashboard, intel, ops, supply, domains, seasons, bonds, moderators, my-moderation, fallen, civic, armaments, inbox, profile, chat, market, premium, giftcode, training, party, company, bloc, newspaper, war, battle, region, state and admin/moderation pages
- fix(map): the situation map's 692 KB world artwork loads as its own cached chunk, so the page script drops from 847 KB to 156 KB

## [2026-12-12]

### Added

- feat(ui): the map history panel uses a themed calendar - keyboard navigation, min/max days and a clear button - instead of the browser's native date field, and search dropdowns use daisyUI's dropdown
- feat(ui): the desktop shell keeps every section in the left command rail so the page gets the full width, and the phone "More" sheet is a native menu; the shell is built entirely from Tailwind and daisyUI utilities
- feat(docs): the documentation layout's typography comes from Tailwind prose modifiers instead of a bespoke style block

### Fixed

- fix(ui): search boxes, filters, toggles and form fields across the map, party, state, war, training, posts, giftcode, bloc, moderators, admin and moderation screens have accessible names
- fix(ui): disabled buttons look disabled instead of keeping their hover styles
- fix(ui): moderator reports redirect to the real login page, empty-state links point at existing routes, and the party-create cancel button returns to the party list
- fix(admin): the telemetry top-users table shows names and emails, scheduled jobs run without leaving the admin page, and the gift-code dialog reports errors in place and uses the themed date picker
- fix(moderation): report review dates and reviewer names are shown, and the dismissal note is labelled
- fix(settings): the delete-account confirmation is a real modal with Escape and focus handling
- fix(supply): the stabilize button stays disabled until its action finishes
- fix(welcome): the region step's copy matches the list shown when geolocation fails

## [2026-12-11]

### Added

- feat(bonds): the lending desk shows a portfolio summary (outstanding, interest, next coupon, average coupon), offerings as cards with grade, capacity and an expandable rate breakdown, and certificates with maturity progress and next coupon
- feat(stability): the regime stability page draws the score as a gauge with gains/losses and a diverging contribution bar per lever
- feat(power): the power rating page leads with the score and rank, shows the exact components as a stacked composition bar and ranks every state with relative power bars
- feat(blocs): the alliance directory gets summary tiles and a pinned "your alliance" banner, the bloc profile gets status badges, a membership panel, strength stats and signatory state cards, and founding gets a live charter preview and requirements panel
- feat(companies): the company directory becomes a filterable business register with sectors, share quotes and market caps, the profile gets a stat strip, price chart, ownership and your stake, and incorporation gets a live register preview
- feat(politics): the civic hub shows works in progress and regional desks, party profiles show leadership and newest members, the roster is searchable by rank, the proposal docket has tabs, decision bars and countdowns, and the drafting desk previews the motion with a requirements checklist
- feat(war): the war room lists active conflicts with belligerents, fronts, scores and stances plus a finished-war archive, the war detail is a situation report with aims, tally, front line and filterable engagements, and the corps page adds formation and readiness cards
- feat(ops): the spy network becomes a region-grouped asset board with exposure and access meters, and the Kommando desk gets live odds, garrison intel, team cards and a mission feed
- feat(history): state, party and bloc timelines get a richer shared ledger with milestones, grouped entries and counts
- feat(government): the cabinet and ministry desk screens get fuller layouts
- feat(chat): the chat rooms are finished with identity, roster and composer polish
- feat(fallen): a memorial ledger for fallen states and blocs with aggregate stats, falls by year, bloc grouping and lifespan bars
- feat(economy): the richest-players list becomes a wealth board with overview tiles, a distribution strip, your position, a podium and the full ranked list
- feat(press): the newspaper pages become a newsstand and newsroom - real analytics with 30-day charts and best-article ranking, and a create form with live masthead preview and preflight checklist
- feat(profile): the reputation (gauge, signed factor bars, recent changes), karma (standing band, source split, activity feed), articles (portfolio aggregates, publication chips) and net worth (composition, exact rank, neighbours, balance sheet) pages are filled in
- feat(moderation): a command centre, searchable grouped action and report lists, full case-file detail pages and a my-moderation record with standing and timeline
- feat(housing): housing is owned by the player who built it: rent from occupied households is split between owners by the levels they own, and each owner pays a 20% property tax on it into the state treasury; the construction page shows gross rent, tax, owner payouts, your own share and the landlord list

### Fixed

- fix(ui): every Svelte compiler warning is cleared - form state seeded from page data is explicitly untracked, drop zones have ARIA roles, colour swatches are labelled, and the ballot is a real radiogroup
- fix(ui): the dock shell fits very narrow screens (280-320px) - the topbar, rail and main column can shrink and rail labels ellipsize instead of pushing the page wider
- fix(energy): the plant-type test covers all eleven power sources, including oil, tidal and SMR

## [2026-12-10] - Route map and a tighter phone menu

### Added

- docs(agents): a route map of every page and the links between them, as a Mermaid chart
- feat(seasons): every scenario has its own hex map with two sides and is played singleplayer after choosing a side and a difficulty (easy boosts you, hard boosts the AI); runs are saved per player
- feat(energy): grid centralization (interties, national grid, supergrid) decides how much power can move from windy or sunny regions to high-demand ones, with line losses; battery parks add dispatchable storage and surplus or shortfall is imported/exported on the world market
- feat(energy): oil, tidal and small modular reactor plants join the source mix
- feat(housing): housing blocks are a regional building; rent from occupied households pays the treasury, and rent above the fair level costs regime stability (set from the construction page)
- feat(comms): communications links (fibre backbone, tropospheric scatter stations, satellite uplink, radio masts) give redundancy that absorbs jamming; GPS spoofing risk rises with jamming and falls with navigation satellites, slowing ships on a false fix; the Domains space panel shows the comms picture and a tropo station is a new connectivity building
- feat(civilians): every region has a base power draw and hospitals draw more; an unmet electricity need sours opinion through hardship, and a blackout raises hospital mortality only slightly
- feat(construction): a region has finite building space, scaling with its land area and infrastructure; the construction page shows the levels used, and orders and proposals are refused once it is full

### Fixed

- fix(ui): the phone More sheet only lists the sections with no other link (supply, bonds, armaments, seasons); intel, ops, comms, market, patronage and domains are reached from the pages themselves
- fix(ui): the party page is a compact poster - manifesto, leader and an at-a-glance panel - with the roster only on its members page
- fix(ui): the state overview leaves the region list to its region page, and a destination is linked once per page (bloc badge, debt chip)
- fix(ui): the richest players leaderboard is a page of its own again, linked from the net worth rank instead of embedded beside the balance sheet
- fix(visas): the travel passport page lists your previous expired or revoked visas for the state, not only the current one
- fix(ui): a page links each destination once - empty states and repeated call-to-action buttons drop their duplicate link - except per-entity id links that lead to different pages
- fix(energy): decentralized grids are harder to knock out in an attack but less efficient and a bit dearer to build; grid attacks now bite according to how centralized the grid is

## [2026-12-09] - Cleanup pass: fewer pages, safer money, faster loads

### Added

- feat(ui): phones get the top bar and a More sheet with every section the bottom dock leaves out
- feat(ui): the inbox lists personal messages (open to mark read, or mark all) and an Orders log of state, party and bloc broadcasts
- feat(parliament): the chamber is a hemicycle with one wedge per group, the majority in the centre and a seat table that filters the chart and members
- feat(ui): the newspaper page lists its staff and the richest-players leaderboard sits beside your net worth; /navy, /broadcasts and /chat/en redirect

### Fixed

- fix(about): the about, support, licenses, terms and privacy pages are short single-column pages; terms and privacy describe what is actually stored
- fix(auth): /admin and /moderation are guarded by role on every request, and signing out is a POST from settings
- fix(economy): treasury spending is booked as negative amounts; company deposits, payrolls, factory expansions and edits debit atomically and reject non-numeric input; company and party founding can't overdraw a wallet
- fix(economy): gift codes respect their redemption cap and pay currency into the wallet; every onboarding path starts with the same balance
- fix(diplomacy): presidents can sanction from the state page, and no state can sanction itself or a missing state
- fix(bloc): only the bloc leader edits the bloc and declares embargoes
- fix(moderation): action pages open the right record and only staff see who reported or flagged it; report counters cover every report
- fix(press): an article view counts once per reader per day
- fix(market): the trade ticket follows the loaded good and its cooldown
- fix(perf): the chat list, moderation queue and dashboard need a handful of queries instead of several per row
- fix(ui): state, party and bloc history lives on its own page again instead of a long inline section
- fix(navy): hexes are picked on the map; the fleet console drops the q,r inputs and keeps the contact list

## [2026-12-08] - Route hardening and dead-end cleanup

### Added

- feat(ui): the About hub is a short index now - one hero, two buttons and four plain links instead of stat tiles, two card grids and a release list

### Fixed

- fix(routing): invalid region and state ids return 404 instead of a 500
- fix(state): foreign ministry cards are locked with a hint instead of linking to a 403 desk, and the market's back link points at the state page when the economy desk is restricted
- fix(ui): changelog search shows the matching changes open and highlighted instead of collapsed releases, and docs search ranks guides by relevance and shows the matching section

## [2026-12-07] - Forces depth: sectors, sustainment, formations and battle deployment

### Added

- feat(forces): assign fleets to several sea sectors and wings to one air sector or division from the map
- feat(forces): resting units recover organization, strength and supply, with a Reinforce action for units and selections
- feat(forces): formation designer with aggregate stats, reserve fill and saved templates
- feat(forces): modernize units along upgrade paths, paying the equipment gap and losing some experience to retraining
- feat(battle): formation-level deployment console with frontage preview, engaged/reserve stances and withdrawal
- feat(war): war room index with every active conflict, and a commander corps screen with assignments and academy actions
- feat(map): naval and aerial map modes with named sea zones, task forces, a fleet log and per-sector air superiority
- feat(imagery): population density now shapes urban density in sensor frames
- feat(site): docs and about pages with search, table of contents, breadcrumbs and cross-links
- feat(forces): paratroopers, mountaineers and a Kraken-inspired Kommandoeinheit, each with a niche (airdrop insertion, terrain bonuses, a wartime cap) and marines kept amphibious
- feat(battle): paratroopers may deploy from any region of their state when it has air presence over the battle's Luftraum sector; commandos ignore half of fortification protection
- feat(economy): military-industry factories - dockyards, aviation, heavy-vehicle, ammunition, missile and radar plants - whose state-wide industrial base cuts training/build cost and time, adds radar coverage and air-defence strength, and gates capital ships, jets and armor
- feat(intel): recon passes now need an owned satellite or drone; platforms lost to interception must be replaced, and the report UI reads like a dossier with stamps, prints and redactions
- feat(forces): Kommando missions - sabotage factories, knock out radar, raid supply depots and decapitate commanders behind the lines, with odds shaped by the garrison, radar, fortifications and team experience, lost or mauled teams, looted ammunition, a mission ledger and one mission per team at a time
- feat(map): optional MapLibre strategic view beside the SVG command map, lazy-loaded and tile-free, with state colours, war shading, tooltips and click-to-select synced to the region panel
- feat(forces): commander ranks, promotions and medals with citations - awarded automatically for victories, stubborn defences, wounds, covert missions and naval kills, plus presidential commendations on the corps screen
- feat(forces): naval crew veterancy - ships earn experience and ranks (Green to Crack) from combat, missions and blockade duty, with modest damage, defence and repair bonuses shown on their cards
- feat(battle): animated battle replay - a deterministic tactical screen re-fights each stored round shell by shell with ballistic arcs, impact sparks, camera kick, round banners and live strength bars, plus play/pause, speed, scrubbing and reduced-motion support
- feat(forces): fleet doctrines - Gunline, Carrier Screen, Wolfpack and Coastal Guard tilt damage, defence and dock repair, with a fit bonus for hulls matching the role and a per-fleet selector in the navy console
- feat(forces): minesweeping - corvettes clear enemy minefields under their hull, spending fuel and risking a detonation, earning crew experience for the sweep, with friend-or-foe markers on the navy console
- feat(forces): action replay on the navy console - recent fleet hits involving your state animate as ballistic shells between ship tokens on a tactical screen, with play/pause, replay and reduced-motion support
- feat(forces): fleet flagships - designate one hull per fleet whose crew standard lifts the whole formation's attack and defence, marked with a star in the roster and managed from the fleet card
- feat(war): ceasefires - the main belligerents' presidents can offer a 48-hour ceasefire, accept it to end the war in a white peace, decline it (with a cooldown) or withdraw, with notifications and an offer history on the war page
- feat(ui): a sharper incident report page - tone accent and status watermark, a stable case number, quick links on 404, retry on server errors and a cleaner request-ID block

### Fixed

- fix(map): paradrops now drop paratroopers (not any aircraft) and need a ready transport aircraft
- fix(map): lakes no longer count as coast, so inland water grants no sea hexes, EEZ or ports
- fix(imagery): downward-looking sensor frames no longer show stars or the moon
- fix(forces): only docks build sea units, not the drill yard
- fix(air): clearer squadron picker with mission-fit filtering
- fix(forces): the ships list opens the hull you click, not the first one sharing its port, and marks the selected ship
- fix(map): the strategic view loads MapLibre's worker from a real asset, so regions render instead of a blank screen
- fix(ui): the war header and the file-upload drop zone no longer nest invalid elements, removing their hydration mismatches
- fix(ui): reactive pickers and selections - air squadron and wing choices, supply routes, the premium gift plan, search-select ids and user link sizes now follow reloaded data
- fix(ui): form labels tied to their controls on the user, author and premium forms, and the image cropper's overlay canvas is a proper element

## [2026-12-06] - Supply polish, campaign outlook and battle reports

### Added

- feat(elections): add public campaign outlook panel with mood, projected seats and appeal drivers
- feat(battle): add after-action report with momentum, turning point and outcome projection
- feat(domains): break down blockade impact in the sea panel with strength and time left
- feat(supply): add convoy escort packages (none/armed/heavy) with risk/cost tradeoffs and escort visibility
- feat(supply): preview convoy capacity boost and projected supply impact before dispatch
- feat(supply): add dispatch pending states, safeguards, and recommended-route badges in convoy dispatch
- feat(home): add ready-actions briefing card with context-aware next steps
- feat(supply): add animated network health score to logistics dashboard

### Fixed

- fix(about): normalize package repository shorthands so the licenses page prerenders again
- fix(civic): use existing fluent icons in the campaign outlook (the old imports failed the build)
- fix(home): replace remaining war emoji with fluent-emoji icon
- fix(home): surface birthday reward in situation briefing
- fix(about): move prerender option to layout module so about routes render correctly
- fix(home): replace remaining birthday emojis with fluent-emoji icons

## [2026-12-05] - Admin telemetry, convoy advice and supply tooling

### Added

- feat(admin): add player activity telemetry dashboard with per-user/day game-mode time and hits
- feat(supply): add one-click stabilize action for critical regions
- feat(supply): highlight recommended convoy route on flow map
- feat(supply): add convoy performance stats, vulnerable-region logistics warnings, and one-click dispatch recommendations
- feat(supply): add convoy ETA/progress tracker, dispatch preview, cargo presets and weakest-target shortcut
- feat(supply): add emergency rationing action for immediate local supply boosts
- feat(supply): add animated logistics flow map with health-driven route pulses
- test(bot): port core bot payload/plan/DTG/admin parsing tests to Rust

### Changed

- feat(docs): overhaul docs UI with search/filter, TOC, progress, mobile nav, copy-link, and improved reading layout
- fix(ui): replace emojis with fluent-emoji icon components in key UI surfaces
- refactor(bot): replace the Python Telegram bot with a Rust bot (tokio/reqwest/tokio-postgres) keeping login, premium, Stars/TON, telemetry and admin profile commands

### Fixed

- fix(ui): remove jump-to-top button from dock layout
- fix(history): show newest history entries first on history timelines
- fix(bot): support TLS Postgres connections for the Rust Telegram bot

## [2026-12-04] - Supply and logistics overhaul

### Added

- feat(supply): dispatch convoys and repair infrastructure directly from the supply page
- feat(logistics): show region and state supply/logistics status with route, hub, depot and blockade indicators
- feat(supply): polish supply page with animated stats, route bars, critical/strained badges and convoy route names
- test(logistics): cover route integrity, sea/land lift, and hub/depot helpers
- feat(supply): add logistics and supply page with routes, hubs, depots, ports/ferries/RORO and convoy ledger
- feat(logistics): make bridges, railways, streets, ports, ferries and RORO matter in supply capacity
- feat(strike): add supply hub, depot and port/sea-lift strike targets for lowering supply
- feat(intel): damaged, destroyed, and reconstructing building looks in EO/IR/SAR imagery, revealed through intel reports
- feat(utils): add psyops-utils-rs Rust REST service for DTG formatting
- test: add unit coverage for war, cron, money, region, url, moderation, game-time, and safe-html helpers
- test(e2e): add mock-mode API/page smoke script (`bun run test:e2e`)

### Changed

- feat(ui): subtle engaging polish across supply and bonds with animated cards, hover transitions and clearer status badges
- feat(intel): dim nighttime EO lights after destroyed/non-operational power plants or grid attacks

## [2026-12-03] - Intel night lights and animated gazetteer pages

### Added

- feat(intel): nighttime EO city lights scale with constructed buildings and dim on grid/power blackout; distinct building signatures in EO/IR/SAR
- feat(region): animated gazetteer with count-up stats and staggered entrance
- feat(state): animated atlas cards with count-up stats and staggered entrance
- feat(training): animated training progress, polished condition meters, and springy service tabs
- feat(market): animated wallet and quantity counters for a livelier trading floor
- feat(battle): animated standing/loss/damage counters for livelier combat readouts
- feat(battle): shinier gradient strength bars with clearer progress feedback
- feat(chat): staggered channel and direct message entrance animations
- feat(inbox): animated entrance for telegrams and compose panel
- feat(dashboard): always-on world pulse showing wars, battles and states
- feat(war): critical exhaustion warning when white peace is near
- feat(dashboard): war cards show live exhaustion bars for at-a-glance war pressure
- feat(ui): floating scroll-to-top button in the command console
- feat(war): animated exhaustion bar, staggered front line and battle lists, and stronger active-war visuals
- feat(dashboard): urgent battle state pulses the situation briefing with alarm styling
- feat(dashboard): animated situation briefing with live alerts and count-up stats
- feat(posts): staggered feed entrance animations for a livelier dispatch stream
- feat(seasons): richer season cards with rank progress, animated scores and featured highlights
- feat(travel): animated travel progress with shine, motion-safe plane marker and clearer ETA
- feat(premium): starter bundle — a seven-day plan at 150 Stars for first-time members, available in the bot and on the membership page
- feat(aide): floating aide-de-camp with next steps and a "while you were away" digest drawn from the shared activity log
- feat(quality-of-life): bulk actions — pass out all finished formations, exercise selected units, queue the next affordable batch and collect wages while clocking back in
- feat(away): away mode with a caretaker for queued work and a digest delivered to the inbox on return
- feat(onboarding): interactive tutorial tasks that run real game actions and advance on a live progress checklist
- feat(career): decorations cabinet at the top of the career record, with earned honours and hinted locked slots
- feat(events): daily field events with story-only and small real-effect choices, shown in the aide-de-camp briefing
- style(cyber): breathing trace meter, animated terminal lines, rolling CCTV scanlines and blacked-out file redactions
- feat(seasons): fictional scenario seasons, including Putin vs. the West, scored from ordinary play
- feat(posts): dispatch flavours (press release, leaked dossier, field report, satire) in the editor, feed and article view

### Changed

- refactor(profile): career and history are one service record — the world timeline is now a "World" filter in the same dated ledger, and `/user/{id}/history` is gone
- refactor(armaments): market page rebuilt around shared cards, stat bars, condition rings and shipment progress; tutorial-style tooltips removed and delivery ETA shown as a percentage
- chore(cron): fire every Vercel schedule hourly; daily/weekly/6-hour jobs keep their cadence through UTC slot guards, with a todo to restore tight schedules off Vercel
- docs(styleguide): add STYLEGUIDE.md covering config, services, Svelte UI, testing, bot and commit conventions

## [2026-11-23] - CI and changelog fixes

### Fixed

- fix(ci): run rstest under Bun's runtime and give builds a DATABASE_URL
- fix(changelog): label releases by date and build number
- fix(ci): align Bun version with the development toolchain
- fix(map): end the hex grid before each coast so the EEZ reads as a band of water between shore and hexes
- fix(map): clip coastal hexes to the real shoreline and keep regions visible in naval mode
- fix(mermaid): resolve theme CSS variables to hex so diagrams render with readable colours
- fix(navy): offset the standalone hex-map viewBox so edge hexes are not clipped

### Changed

- Bump dependencies to latest; keep TypeScript pinned to 6.0.3

### Added

- feat(bloc): defence-spending guideline with member compliance
- feat(bloc): declare and lift trade embargoes
- feat(posts): Mermaid diagrams, polls, comments with upvotes and reports, YouTube players and internal link previews
- feat(users): community karma separate from civilian reputation
- feat(site): history timelines for states, blocs and parties
- feat(site): redesigned about hub with licenses, support and changelog pages
- feat(pwa): app icon, theme-colour sync, notification test and install shortcuts
- feat(changelog): in-app changelog grouped by type and scope
- feat(commander): academy, traits, portraits and ten experience levels
- feat(navy): fleets, airgroups, divisions and battlefield command
- feat(navy): naval landings and paradrops gated on sea/air dominance
- feat(map): larger hexes, sea states and hover conditions
- feat(map): multi-select sea hexes and fleet area assignment
- feat(intel): procedural sea and coastal sensor imagery

## [2026-11-22] - Type and data-precision fixes across the domains

### Fixed

- fix(population): keep full precision in a region's share of the grid
- fix(domains): import stateAutonomy used by the domains dashboard
- fix(cyber): type the record date helper used by file templates
- fix(dock): declare personalPromise before the load uses it
- fix(build): build without storage credentials and prerender docs reliably

### Added

- feat(intel): EO/IR sea sweeps from hexes and show all branch units
- feat(map): coast-anchored EEZ hex sea, union airspace and unified Forces page
- feat(air): directable bombing, logistic, naval, transport, recon, refuel and support missions

## [2026-11-21] - Industry, trade lanes, cabinet and research

### Added

- feat(industry): hardware and datacenter chain with power and water constraints
- feat(trade): air and sea lanes, closures and relief convoys
- feat(government): cabinet portfolios, bloc representatives and research fields
- feat(civilians): conscription, hospital strain and basic-need shortages shape population
- feat(cyber): realistic intrusions with cascading attack effects

## [2026-07-06] - Visas, account deletion and residence tracking

### Added

- Visa system: purchase and manage visas for cross-region travel
- Ability to delete your own account
- Separate tracking of current region and residence
- Additional push notifications for in-game events

### Changed

- Overhauled the posts editor and publishing flow
- Modernized the market trading interface
- Redesigned the political party UI and reworked bloc mechanics
- Simplified the transactions view
- Improved onboarding and navigation across the app
- More expressive war and battle animations
- Prefer bottom sheets for actions, menus and short forms

### Fixed

- Rich text editor stability and build issues
- Training-related bug fixes

## [2026-06-12] - Mobile UI, mock backend and demo data

### Added

- Gaming-style UI with mobile optimization
- Mockable REST backend for local development (rest-mock package)
- Mock data for auth, users, elections and wars
- Animations throughout the interface

### Changed

- Migrated the backend to PostgreSQL running on Bun
- Standardized UI patterns and components
- Switched deployment to the Vercel adapter

### Fixed

- Tailwind v4 build error

## [2026-03-12] - Telegram sign-in, subscriptions and push notifications

### Added

- Standalone Telegram sign-in and sign-up with OAuth2 integration
- Subscribed posts page and notification settings
- Push notifications for chat messages, travel arrival and factory shift completion
- Introduction page and simplified transactions
- Image cropper component with touch support for uploads
- Open Graph and Twitter Card meta tags for shareable pages
- Confetti animations for region selection, party and company creation
- Persistent theme and image loading settings stored in the database

### Changed

- Improved error handling with request IDs
- Moved profile editing to a dedicated settings sub-page

### Security

- Removed hardcoded Telegram bot token in favour of environment variables

## [2026-03-02] - State budgets, transaction history and newspapers

### Added

- State budget management
- Transaction history
- Newspaper subscriptions and statistics
- Push notifications

### Changed

- Redesigned the newspaper experience
- Nicer chat interface
- Require residence to be set

## [2026-02-19] - Market chart, trade rework and editor fixes

### Added

- Interactive market chart

### Changed

- Reworked the trade system
- Editor page fixes and refinements

## [2024-12-26] - Initial release

### Added

- Initial release of the PsyOps political simulation platform
- User registration and authentication system
- Interactive regional map with navigation
- Newspaper creation and rich text editor (TipTap)
- Internationalization (i18n) support
- PostgreSQL-backed persistence
- Core UI foundation with reusable components
