# Retry findings — mechanics candidates (FM 3-0 Fig 6-1, JP 3-0, APP-06, ATP 3-90.4)

Research date: 2026-12-30. Scope: retry the BLOCKED / UNVERIFIED items from
`mechanics.md` / `mechanics.json`. Read-only outside this directory; no record
files were edited.

Method note: native `websearch` returned HTTP 402 (billing); all searches used
`~/.local/bin/websearch` (DuckDuckGo/SearXNG/Bing/etc.) plus direct `curl`
with browser-like headers. PDF text extraction used `pypdf`; the FM 3-0 figure
was extracted as an embedded PNG and read visually (not OCR-guessed).

## 1. FM 3-0 Figure 6-1 — NOW VERIFIED (but content differs from the earlier assumption)

- Official PDF fetched: `https://armypubs.army.mil/epubs/DR_pubs/DR_a/ARN43326-FM_3-0-000-WEB-1.pdf`
  → HTTP 200, 10,927,139 bytes, 296 pages, 21 March 2025 (PDF page 143 = printed p. 129).
- Caption verified on page 129: **"Figure 6-1. Doctrinal template of depths and frontages"**.
  The figure is one embedded 900×1262 RGBA image (`Im0.png`) on the page, with the caption as
  text; it was rendered/read visually.
- Important correction: this figure is an **operational-level AO/fires diagram**, NOT a
  squad/platoon/company/battalion/brigade frontage table. No tactical-echelon
  frontage/depth values are printed anywhere in the figure.

### Values as actually printed (visually read from page 129)

| Graphic element      | Frontage (horizontal width) | Depth (vertical arrow, rear boundary → FLOT) |
| -------------------- | --------------------------- | -------------------------------------------- |
| Division AO          | 18–28 km                    | 24 km                                        |
| Corps AO             | 55–85 km                    | 45 km                                        |
| LCC or field army AO | 110–250 km                  | 200 km                                       |

Other printed content on the figure:

- Fires/ranges shown as vertical arrows: friendly side **35 km ARTY**, **70 km standard MLRS**,
  **150 km special MLRS**, **300 km ATACMS**; hostile side **29–35 km ARTY**, **70–90 km MRL**,
  **1000 km SRBM**.
- Area labels: Division support area, Corps support area, LCC or field army support area,
  Joint security area; symbols for base clusters and main or alternate supply routes.
- Figure footnote (exact): **"\*Distances may change based on METT-TC (I) conditions"**.
  Legend expands METT-TC (I): mission, enemy, terrain and weather, troops and support available,
  time available, civil considerations, and informational considerations.
- Flanking text p. 128 para 6-48: **"Figure 6-1 reflects a baseline doctrinal template for depths
  and frontages by echelon."** and Note: **"Political constraints, geography, ally and partner
  dynamics, forces available, the types of operations being conducted, and the enemy all
  influence the appropriate AO size for each echelon."**

### Suggested update to `FM 3-0 Operations (US Army)` record

- `access`: keep `open`; `verification`: keep `proven`.
- `summary`: keep 21 Mar 2025 / 296 pp.; add that Figure 6-1 gives division (18–28 km × 24 km),
  corps (55–85 km × 45 km) and LCC/field-army (110–250 km × 200 km) AO baselines, not tactical
  echelon footprints.
- `integration`: replace the claim that Fig 6-1 gives "source-backed scaling for posture
  footprints" across the console with: use Fig 6-1 only as operational-level AO/fires context
  (and division/corps/field-army AO bounds); for squad/platoon/company/battalion/brigade
  footprint sizes use explicit **design constants** (the figure prints no such values)
  until a tactical-echelon source is chosen.
- `limitations`: replace "frontage/depth template" wording with the verified correction:
  "Figure 6-1 is operational-level (Division/Corps/LCC or field army AO frontage/depth plus
  fires ranges/support areas), not a tactical-echelon frontage table; distances are qualified
  by METT-TC(I) and the para 6-48 note."
- `extras`: add the exact Figure 6-1 values, footnote quote, para 6-48 sentence + Note quote.
- `criteria`: unchanged (`open_access` yes, `offline_friendly` yes, `web_integration` partial,
  `battle_console_need` partial, `stable_primary` yes). `criteria_notes.battle_console_need`:
  note figure is operational-level only.
- `verdict` / `verdict_note`: keep `reference`; adjust verdict_note to "operational AO baseline
  and MDO framing; not a source for tactical footprint radii".
- Sources: existing 2 official sources remain valid; no new source required.

## 2. JP 3-0 Joint Campaigns and Operations — 2022 text verified via mirror; Rev 1 + Appendix D still not primary-read

### Access attempts (exact results on 2026-12-30)

| URL                                                                                                                                                                                            | Result                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `https://www.jcs.mil/Doctrine/Joint-Doctrine-Pubs/3-0-Operations-Series/`                                                                                                                      | HTTP **200** with full browser-like headers (plain/minimal curl got 403/448 Access Denied earlier). Page says JP 3-0, Joint Campaigns and Operations and: "A full list of joint doctrine publications may be found on JEL+." (CAC required). No PDF links on page.                                                                                                                                                                                           |
| `https://www.jcs.mil/Portals/36/Documents/Doctrine/pubs/jp3_0.pdf`                                                                                                                             | HTTP **404** (Wayback CDX snapshots 2024–2026 are all 404/301; no archived PDF).                                                                                                                                                                                                                                                                                                                                                                             |
| `https://www.jcs.mil/Portals/36/Documents/Doctrine/pubs/jp3_0app_d.pdf` (also `jp30app_d.pdf`, `jp3_0_app_d.pdf`, `jp3_0(2024).pdf`)                                                           | HTTP **404** each.                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `https://jdeis.js.mil/jdeis/new_pubs/jp30app_d.pdf` and `https://jdeis.js.mil/jdeis/new_pubs/jp3_0.pdf`                                                                                        | HTTP **200** but body is a **BIG-IP logout page** (`<title>BIG-IP logout page</title>`, 5,274 bytes) = login required. Needed `-k` because DoD CA is not in the local trust store; still login-gated.                                                                                                                                                                                                                                                        |
| `https://jdeis.js.mil/jdeis/index.jsp?pindex=27&pubId=932`                                                                                                                                     | JEL+/JDEIS record; CAC/DoD account required (per USMCU libguide + prior pass).                                                                                                                                                                                                                                                                                                                                                                               |
| `https://grc-usmcu.libguides.com/JADO/doctrine`                                                                                                                                                | HTTP **200**. Links JP 3-0 (2022) to JDEIS (`pubId=932`) and "JP 3-0 APP D - Fundamentals of Joint All-Domain Operations (September 2024)" to `https://jdeis.js.mil/jdeis/new_pubs/jp30app_d.pdf`; both marked "CAC, DOD ID, or other account may be required". Description of Appendix D: "an overview of the fundamentals of JADO. It covers planning, organizational consideration, command and control, operational assessment, and the future of JADO." |
| `https://kupdf.net/download/div-class2qs3tf-truncatedtext-modulewrapperfg1km9p-classtruncatedtext-modulelineclamped85ulhh-style-max-lines5jp-3-0-june-2022-p-div_67b72757b6d692e9298b456a_pdf` | HTTP **200**, 900,360-byte HTML containing the full extracted text of the **18 June 2022** edition (cover + 865k chars; file listed 2.4 MB, uploaded 20 Feb 2025, anonymous). Preview PDF URL returned HTML viewer, not PDF (no captcha bypass attempted).                                                                                                                                                                                                   |
| Wayback CDX `jcs.mil/Portals/36/Documents/Doctrine/pubs/jp3_0*`                                                                                                                                | 200/503 intermittently; no archived valid `jp3_0.pdf` found; later IA CDX returned temporarily-offline/rate-limit pages.                                                                                                                                                                                                                                                                                                                                     |

### Verified text (18 June 2022 edition, via unofficial kupdf mirror — page labels from embedded text)

- Cover/date: **"Joint Publication 3-0 / Joint Campaigns and Operations / 18 June 2022"**.
- Supersession (Preface): **"This publication supersedes JP 3-0, Joint Operations, 17 January 2017, Incorporating Change 1, 22 October 2018."**
- Seven joint functions (Executive Summary p. xiv): **"There are seven joint functions common to joint operations: command and control (C2), information, intelligence, fires, movement and maneuver, protection, and sustainment."** Chapter III para 1.b (p. III-1) repeats the list as **"C2, information, intelligence, fires, movement and maneuver, protection, and sustainment."**
- Operational areas (Chapter IV, "Organizing Operational Areas", p. IV-19): **"While the UCP assigns AORs, CCDRs and other JFCs designate smaller OAs (e.g., joint operations area [JOA] and area of operations) temporarily. OAs have physical dimensions composed of some combination of air, land, and maritime domains."**
- Competition continuum: Summary of Changes says "Integrates the competition continuum terminology"; Chapter V is "The Competition Continuum" (p. V-1).
- The 2022 text contains **0 matches** for "Joint All-Domain" and **0 matches** for "Appendix D", consistent with Appendix D being added by the September 2024 change.

### Appendix D / Rev 1 (10 Sep 2024) — secondary only

- Primary text still not retrieved (JEL+ CAC gate). Official identity/date corroborated by USMCU libguide (above) and prior JCS/USNWC/MARADMIN evidence.
- Open secondary analysis: Modern War Institute (West Point), Chase Metcalf, "Convergence Is a Joint Problem: 'How the Army Fights' and Joint All-Domain Operations", URL `https://mwi.westpoint.edu/convergence-is-a-joint-problem-how-the-army-fights-and-joint-all-domain-operations/` (HTTP **200**). It paraphrases (not verbatim quotes from) JP 3-0 Appendix D: emphasis on creating dilemmas for adversaries by converging capabilities/effects at decisive points; deconfliction no longer sufficient and integration increasingly required at JFC level; JADO typically limited in duration (sometimes only hours) and rarely decisive alone; JFC is primary integration echelon; JP 3-0 App D repeatedly describes JFCs converging capabilities and effects at decisive points; joint doctrine does not formally define "convergence". No page citations.
- The earlier "US Army Line of Departure" quote was **not re-verified** this pass; keep it labeled secondary or drop it.

### Suggested update to `JP 3-0 Joint Operations` record

- `verification`: keep **`probable`** overall (2022 edition/core text now verified via unofficial mirror; current Rev 1 10 Sep 2024 and Appendix D Sep 2024 primary text still unread). If a record-level distinction is wanted, mark 2022 content proven and Appendix D probable.
- `access`: change from `blocked-waf` to **`login`** (JCS index page is public HTTP 200 with browser headers, but current JP text/App D is behind JEL+ CAC; `jdeis.js.mil/jdeis/new_pubs/*.pdf` returns BIG-IP logout). Update source rows:
  - JCS series page source: `access: open` (HTTP 200 with browser headers; no direct PDFs) — or keep blocked-waf note if retaining plain-curl semantics.
  - Old `jcs.mil/Portals/36/.../jp3_0.pdf` source: `access: dead` (HTTP 404; Wayback 404).
  - Add `https://jdeis.js.mil/jdeis/new_pubs/jp30app_d.pdf` as `access: login` (BIG-IP logout page).
  - Add kupdf mirror URL as `access: open` with title explicitly "unofficial full-text mirror of JP 3-0 18 June 2022" and caveat.
  - Add MWI article as `access: open` secondary analysis.
- `summary`: keep edition/supersession text; add that 18 Jun 2022 full text is verified (seven joint functions; operational areas; competition continuum) while Rev 1 and Appendix D JADO addendum remain primary-unread.
- `limitations`: replace "full current text could not be downloaded ... section-level quotes and exact page numbers were not verified" with: "Official JCS index is reachable with browser headers but currently links only to JEL+ (CAC); direct JCS PDF path is 404 and JDEIS new_pubs PDFs return a BIG-IP logout/LDAP login page. 18 June 2022 text was read via an unofficial public mirror (not official host), so page labels come from its extracted text; Rev 1 (10 Sep 2024) and Appendix D (Sep 2024) text, page-level quotes and exact wording remain unverified (only secondary paraphrases from USMCU libguide and MWI article)."
- `extras`: add verified quotes with page labels (p. xiv, III-1, IV-19) and the supersession quote; add USMCU Appendix D description; add MWI secondary caveat; remove/flag unverified Line of Departure quote.
- `criteria`: `open_access` stays `partial` (US Gov work but practically gated behind JEL+ CAC); `offline_friendly` stays `partial`; `web_integration`/`battle_console_need`/`stable_primary` unchanged. Update `criteria_notes.open_access` to mention JCS index 200 but JEL+ CAC gate and unofficial mirror.
- `verdict`: keep `reference`; `verdict_note`: mention 2022 full text verified, Rev 1/Appendix D still CAC-gated.

## 3. NATO APP-06 Edition E — official NSO metadata verified via API; E text still not retrieved

### Access attempts / findings

- NSO pages are an Angular SPA/WAF (Akamai):
  - `https://nso.nato.int/nso/nsdd/main/standards/stanag-details/9441/EN` and `.../ap-details/3562/EN`: plain curl → **403 Access Denied**; with full browser-like headers (Accept-Language, Sec-Fetch, compressed) → **200**, 1,492-byte HTML shell (`<nso-root>`, scripts runtime/polyfills/main). Later requests intermittently returned 403/400 ("Your web browser sent an incomplete request") due bot protection.
  - Guessed PDF paths `https://nso.nato.int/nso/nsdd/...`: `/nso/zPublic/ap/PROM/APP-6%20EDD%20V1%20E.pdf` and `APP-06%20EDD%20V1%20E.pdf` → **404**; `/nso/nsdd/zPublic/...` or `/nso/nsdd/main/standards/zPublic/...` → SPA HTML fallback (not a PDF). No APP-06 PDF was downloaded or copied.
- NSO public **web API** discovered from the SPA bundle (`apiEndpoint: "../webapi"`), queried with browser-like headers:
  - `GET https://nso.nato.int/nso/nsdd/webapi/api/stanag-details/9441` → HTTP **200 JSON**:
    - `stanagNumber: 2019`, `englishTitle: "NATO JOINT MILITARY SYMBOLOGY - APP-06 EDITION E"`, `edition: 8`, `status: PROMULGATED`, `securityClass: NON CLASSIFIED`, `promulgationDate: 2023-10-11T00:00:00Z`, `ratificationDueDate: 2023-06-16T00:00:00Z`, `linkUrlEn: "../zPublic/stanags/CURRENT/2019EFed08.pdf"`, `standards[0]: APP-06 edition E PROMULGATED id 3562`.
  - `GET https://nso.nato.int/nso/nsdd/webapi/api/ap-details/3562` → HTTP **200 JSON**:
    - `shortTitle: "APP-06"`, `englishTitle: "NATO JOINT MILITARY SYMBOLOGY"`, `edition: "E"`, `version: "2"`, `statusText: "PROMULGATED"`, `promulgationDate: "16-10-2025"`, `classification: "NON CLASSIFIED"`, cover `STANAG 2019 Ed 8`, `linkUrlEn: "../zPublic/ap/PROM/APP-06 EDE V2 E.pdf"`, `isClassifiedEn: false`.
  - Note discrepancy: NSO API marks E Ver 2 non-classified and exposes a `zPublic` link path, whereas DLA ASSIST (prior pass) lists Version 2 / Amendment 2 (16 Oct 2025) as **Distribution C (restricted)**. The PDF was **not** fetched/copied; V1 AP record id was not retrieved (search API POST kept returning bot-protection 400 and later requests were rate-limited/403).
- Milestone dates now official-source verified: STANAG 2019 Edition 8 promulgated **11 Oct 2023**; APP-06 Edition E Version 2 promulgated **16 Oct 2025** (NSO API). DLA Version 1 = Rev E (10 Nov 2023, Distribution A) and Version 2 = 16 Oct 2025 (Distribution C) remains from prior pass.

### Publicly confirmable SIDC detail (primary public standard + secondary APP-06 sources)

- From **MIL-STD-2525E w/Change 1 (public Distribution A PDF)**, Appendix A pp. 57–59 (PDF pp. 74–76):
  - A.5.1: **"A symbol identification code (SIDC) is a 30-position code that uniquely identifies the core elements needed to build a joint military compliant symbol. The SIDC shall only use the hexadecimal range of values (0-9 and A-F)."**
  - A.5.2: **"The SIDC is composed of fourteen elements of information which are presented in three sets of ten values."** Set A: version (1–2), standard identity (3–4), symbol set (5–6), status (7), HQ/Task Force/Dummy (8), amplifying descriptor (9–10); Set B: entity (11–12), entity type (13–14), entity subtype (15–16), sector 1 modifier (17–18), sector 2 modifier (19–20); Set C: sector 1 common modifier identifier (21–22), sector 2 common modifier identifier (23–24), frame shape (25), reserved (26–27), nationality/country/geopolitical name or entity numeric code (28–30).
  - Table A-I (p. 59) harmonised versions: 10 = MIL-STD-2525D (Jun 2014) / APP-06(D)(1) (Oct 2017); 13 = MIL-STD-2525E (31 Dec 2022); **14 = APP-06(E)(1) (Oct 2023)**; 15 = MIL-STD-2525E(1) (2 Mar 2025); **16 = APP-06(E)(2) (14 Oct 2025)**.
  - Caveat in A.5.2 note: SIDC values are assigned by DISA and "Other SIDC values may be assigned to other organizations such as values used in STANAG 2019 (APP-06)." So the 2525E layout must not be assumed identical to APP-06(E)'s field value tables.
- Secondary (open) sources:
  - Cosmos Studio blog `https://www.cosmos.studio/blog/military-symbology-ui-design` (HTTP 200): states "30 characters in APP-6E"; "APP-6(E) also uses a 30-character code; take its field values from APP-6(E) itself, not from 2525E." (secondary comparison; not primary text).
  - milsymbol README (`https://github.com/spatialillusions/milsymbol`, MIT): says supports STANAG APP-6 B, D, **E**; README examples use 30-character SIDCs; v3.0.7.
- Therefore, publicly confirmed: 30-character SIDC is certain for MIL-STD-2525E (hex 0–9/A–F, 14 fields in 3×10, Table A-I maps APP-06 E v1/v2 to versions 14/16); APP-06(E) is reported by secondary sources to use a 30-character SIDC, but APP-06(E)'s own field layout/character set is **not** verified from the E text.

### Suggested update to `NATO APP-6` record

- `verification`: recommend changing from `proven` to **`probable`** unless the E-specific SIDC sentence is narrowed/removed; official metadata and APP-6D/MIL-STD-2525E are strong, but APP-06(E) text/SIDC layout remains unread/secondary. (If keeping `proven`, explicitly scope it to metadata + field model from APP-6D/MIL-STD-2525E.)
- `access`: change from `blocked-waf` to **`js-shell`** (NSO portal is SPA; page returns 403 to plain curl and 1,492-byte JS shell with full browser headers; official metadata available via webapi JSON; PDF not retrieved). Keep the PDF/portal source access notes (403/404, intermittent bot protection).
- `summary`: replace "DLA ASSIST 16 Oct 2025" attribution with official NSO API-confirmed dates (STANAG 2019 Ed 8 promulgated 11 Oct 2023; APP-06 Ed E Ver 2 promulgated 16 Oct 2025); avoid saying E SIDC is "30 alphanumeric" as verified — say MIL-STD-2525E uses 30-position hex SIDC and APP-06(E) is harmonised with versions 14/16; E's 30-character code is secondary-reported.
- `limitations`: replace the current SIDC sentence with: "MIL-STD-2525E Appendix A (pp. 57–59) defines a 30-position SIDC (hex 0–9/A–F) in 14 fields / 3 sets of 10; Table A-I lists APP-06(E)(1) as version 14 and APP-06(E)(2) as version 16. APP-06(E) itself could not be read: NSO frontend/API metadata was reachable with browser headers but the PDF paths were 404/not served; NSO API marks Version 2 non-classified with a zPublic path while DLA ASSIST lists Version 2/Amd 2 as Distribution C (unresolved discrepancy). Secondary sources (Cosmos Studio; milsymbol README) report a 30-character APP-6E code, but its field values/character set must be taken from APP-06(E), not assumed from 2525E. Do not copy artwork/PDF."
- `extras`: add NSO API JSON results/dates and MIL-STD-2525E quotes/table; update existing bullet that said 30-char from secondary by clarifying hex-vs-alphanumeric and primary vs secondary.
- `criteria`: `open_access` stays `partial`; `offline_friendly` yes; `web_integration` yes; `battle_console_need` yes; `stable_primary` yes. `criteria_notes.open_access`: note NSO API metadata open with browser headers; current E v2 restated by DLA as Distribution C; no open redistribution licence.
- `sources`: add official NSO webapi URLs (`.../api/stanag-details/9441`, `.../api/ap-details/3562`) as `access: open` (JSON metadata; note intermittent bot protection); optionally add Cosmos Studio URL as secondary `open`; keep DLA blocked-waf and Wayback APP-6D archived. Add MIL-STD-2525E reference/cross-link in notes rather than duplicating source (already in MIL-STD record).
- `verdict`: keep `adopt`; `verdict_note`: unchanged except avoid implying full E text verified.

## 4. Follow-up: ATP 3-90.4 (gap/river crossing) — current edition is CUI and CAC-gated; public fallback verified

- Official APD record: `https://armypubs.army.mil/ProductMaps/PubForm/Details.aspx?PUB_ID=1025080` → HTTP **200**.
  - Pub/Form Number: **ATP 3-90.4**
  - Title: **"(CUI) COMBINED ARMS MOBILITY {MCTP 3-34A (MCWP 3-17.8)}"**
  - Pub/Form Date: **06/10/2022**; Changes: **001 - 04/30/2026**; Status: **ACTIVE**; Proponent: **T2COM**; Unit of Issue: BK, PDF.
  - Footnote: "PUBLICATION MAY ALSO BE FOUND ON THE CAR AT: https://atiam.atis.army.mil/catalog/#/dashboard".
- Official PDF: `https://armypubs.army.mil/epubs/DR_pubs/DR_c/ARN46363-ATP_3-90.4-001-WEB-3.pdf` → HTTP **302** chain to `https://federation.eams.army.mil/sso/authenticate/...` (Army SSO/CAC; final 200 empty HTML) — **not publicly downloadable**. Title marked CUI; do not bundle/redistribute.
- Corroborated in public open **FM 3-34 Engineer Operations (16 Dec 2025)** references p. 153: "ATP 3-90.4/MCTP 3-34A (MCWP 3-17.8). Combined Arms Mobility. 10 June 2022."
- Verified public key points (from open FM 3-34, 16 Dec 2025, which cites ATP 3-90.4):
  1. Para 2-105: ATP 3-90.4 primary mobility tasks: conduct breaching; conduct clearing (route and area); conduct a gap crossing; construct and maintain combat roads and trails; construct and maintain forward airfields and landing zones; conduct traffic management and enforcement.
  2. Para 2-111: "A gap crossing is the projection of combat power across a linear obstacle (wet or dry gap) (ATP 3-90.4)." Gap crossings are synchronized combined-arms activities requiring specialized crossing resources and a force dedicated to bridgehead security.
  3. Para 2-112: gap-crossing fundamentals: surprise, extensive preparation (less for a hasty crossing), flexible planning, traffic management, organization, speed.
- Verified public predecessor/fallback (older, not current): **FM 3-90.12/MCWP 3-17.1 (FM 90-13), Combined Arms Gap-Crossing Operations, 1 July 2008**, full text/PDF via Internet Archive `https://archive.org/details/MManuals` / `https://archive.org/download/MManuals/Fm3-90-12CombinedArmsGap-crossingOperations.pdf` (PDF 9.0 MB, HTTP 200): 4. Para 4-55: offensive deliberate wet-gap crossing has **five phases** (distinct for planning, "no pause between them in execution"): **I Advance to the gap** (attack to seize nearside objective); **II Assault across the gap** (assault across to seize farside objective, eliminating direct fire into crossing sites); **III Advance from the farside** (attack to secure exit bank and intermediate objectives eliminating direct/observed indirect fires into crossing area); **IV Secure the bridgehead line** (secure bridgehead objectives against counterattack, gain time/space for buildup); **V Continue the attack** (attack out of bridgehead to defeat enemy at subsequent/final objective).
- Suggested update:
  - Add **ATP 3-90.4 / MCTP 3-34A (MCWP 3-17.8), (CUI) Combined Arms Mobility** as a `reference` candidate (or at minimum add to FM 3-34 sources/notes): `url` = APD PUB_ID 1025080; `access` = **`login`**; `verification` = **`probable`** (official metadata/edition verified; current text unread); `license` = US Government work, CUI/unclassified controlled — not public-release; do not bundle/redistribute; criteria: `open_access: no`, `offline_friendly: partial`, `web_integration: partial`, `battle_console_need: yes`, `stable_primary: yes`; verdict `reference` (follow-up, not adopt).
  - In `FM 3-34 Engineer Operations` record: update `limitations` to note current ATP 3-90.4 is **CUI, 10 Jun 2022 with Change 001 30 Apr 2026, CAC/ATIS-gated** (APD PUB_ID 1025080) and that public FM 3-90.12 (1 Jul 2008) supplies the five deliberate wet-gap crossing phases as a verified historical fallback; add archive.org FM 3-90.12 source with `access: archived/open`.
  - Key points to use in battle-console rule design (clearly label): gap crossing requires dedicated crossing resources + bridgehead security; six fundamentals as risk/prerequisite modifiers; five-phase deliberate wet-gap structure (from 2008 predecessor, not current 2026 CUI text); current ATP 3-90.4 detailed phases/definitions remain unverified until accessed via official CAC/ATIS.

## What remains blocked/unverified and what would settle it

1. **JP 3-0 Rev 1 (10 Sep 2024) + Appendix D (Sep 2024)**: blocked behind JEL+ CAC (`jdeis.js.mil` returns BIG-IP logout; JCS site has no public PDF). Settle with CAC/DoD-authenticated access to JEL+ or an official library copy; then verify Appendix D page numbers/wording (JADO definition, convergence, joint functions unchanged?).
2. **APP-06 Edition E (v1 2023 / v2 2025) full text**: NSO metadata verified via webapi, but PDF not retrieved (404/SPA/WAF; DLA v2 Distribution C; NSO marks non-classified with zPublic link — discrepancy unresolved). Secondary confirms 30-character APP-6E SIDC only. Settle via national standardisation authority/NSO authenticated access to Edition E v1 (Distribution A per DLA) and review of Edition E SIDC chapter/character set; do not copy artwork or restricted v2.
3. **ATP 3-90.4 current text**: CUI/CAC-gated (Army SSO). Settle via official CAC/ATIS access; otherwise use FM 3-34 (open, 2025) and FM 3-90.12 (open, 2008; clearly historical) as labeled fallbacks.
4. **JP 3-0 "Line of Departure" quote**: not re-verified; remove or keep explicitly secondary.

## Access/quote source list (fetched/checked 2026-12-30)

- FM 3-0 21 Mar 2025 PDF — https://armypubs.army.mil/epubs/DR_pubs/DR_a/ARN43326-FM_3-0-000-WEB-1.pdf (open, HTTP 200; p. 129 figure).
- JP 3-0 2022 mirror — https://kupdf.net/download/div-class2qs3tf-truncatedtext-modulewrapperfg1km9p-classtruncatedtext-modulelineclamped85ulhh-style-max-lines5jp-3-0-june-2022-p-div_67b72757b6d692e9298b456a_pdf (open, HTTP 200, unofficial).
- MWI article — https://mwi.westpoint.edu/convergence-is-a-joint-problem-how-the-army-fights-and-joint-all-domain-operations/ (open, HTTP 200, secondary).
- USMCU JADO libguide — https://grc-usmcu.libguides.com/JADO/doctrine (open, HTTP 200).
- NSO API metadata — https://nso.nato.int/nso/nsdd/webapi/api/stanag-details/9441 and .../api/ap-details/3562 (JSON, HTTP 200 with browser headers; intermittent bot protection).
- MIL-STD-2525E w/Change 1 public PDF — https://mildb.net/files/downloads/mil-std-2525-e.pdf (open, HTTP 200; Appendix A pp. 57–59).
- Cosmos Studio blog — https://www.cosmos.studio/blog/military-symbology-ui-design (open, HTTP 200, secondary).
- milsymbol — https://github.com/spatialillusions/milsymbol (open, MIT; README supports APP-6 E).
- ATP 3-90.4 APD record — https://armypubs.army.mil/ProductMaps/PubForm/Details.aspx?PUB_ID=1025080 (open, HTTP 200, CUI title).
- ATP 3-90.4 current PDF — https://armypubs.army.mil/epubs/DR_pubs/DR_c/ARN46363-ATP_3-90.4-001-WEB-3.pdf (login/SSO 302).
- FM 3-34 16 Dec 2025 PDF — https://armypubs.army.mil/epubs/DR_pubs/DR_a/ARN45471-FM_3-34-000-WEB-1.pdf (open, HTTP 200).
- FM 3-90.12 1 Jul 2008 — https://archive.org/details/MManuals / https://archive.org/download/MManuals/Fm3-90-12CombinedArmsGap-crossingOperations.pdf (archived public, HTTP 200).
