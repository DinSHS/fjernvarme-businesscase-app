# app/skaermbilleder — skærmbilleder, layouttjek og DOM-mål

To slags værktøjer: de, der måler en **kørende app** (ingen harness; det er dem, den lokale udgave bruger), og de, der
bygger appen mod en **harness** med et databaseudtræk.

## Mod en kørende app (ingen harness)

Start den lokale udgave (`python -m fjernvarme_app --demo --data <kort mappe>`, se `community/README.md`) og giv
adressen i `FJV_URL`. Ruter med kørsels-id findes gennem serverens eget API (`lokal-ruter.mjs`), aldrig med et fast id.
Sammenligningssiden kommer kun med, hvis parret *Hvad er tanken værd?* er bestilt for værket (standard: Andeby).

| Script | Hvad | Kør |
|---|---|---|
| `layout.mjs` | Layoutreglerne R1–R6 (ingen vandret scroll, kort i samme række lige høje, ingen skjult fane fra 900 px, …) | `FJV_URL=http://127.0.0.1:8000 node skaermbilleder/layout.mjs [rute …]` · `FJV_BREDDER=1440,390` |
| `maal.mjs` | DOM-mål pr. sidetype ved 1440 px og 390 px med touch: andel tekst under 12 px, klikmål under 24 og 44 px, længste læselinje, korte tal-, dato- og kodeceller over flere linjer, vandret rul | `FJV_URL=… node skaermbilleder/maal.mjs <ud.json> [--mod <før.json>] [--krav]` |
| `tag_lokal.mjs` | Helsidebilleder af alle sidetyper, lyst og mørkt, 1440 og 390 px | `FJV_URL=… [FJV_TOM=…] [FJV_TEMA=…] [FJV_BREDDER=1440,1280,390] node skaermbilleder/tag_lokal.mjs <udmappe> [filter-regex]` |

`maal.mjs --krav` slutter med 1, hvis en side bryder et af de fire krav (`maal-regn.mjs`): **K1** ingen tekst under
12 px uden for grafer, **K2** ingen kort tal-, dato- eller kodecelle over flere linjer, **K3** ingen vandret rul,
**K4** på touch (390 px) ingen kontrol under 40 px — hver knap i et segment tæller for sig, også i skallen.
`--mod <før.json>` skriver hvert nøgletal, der har ændret sig siden en tidligere måling. De rene dele testes med
`node --test skaermbilleder/`.

Tre målte fælder, som værktøjerne tager højde for (gentag dem ikke i nye):

- **Vandret overløb måles mod den emulerede bredde, ikke `window.innerWidth`.** På en emuleret telefon zoomer Chrome
  ud, når indholdet er bredere end skærmen, og `innerWidth` vokser med: et kort på 900 px ved 390 px gav
  `innerWidth = 916` og intet brud.
- **Helsidebilleder tages ved at gøre det emulerede vindue lige så højt som siden.** `captureBeyondViewport` tegnede
  ca. hvert ottende billede ved 1440 px med reglerne for under 900 px (`cdp.mjs`).
- **En negativ kontrol (`FJV_INJICER`) indsætter et stilark og venter 400 ms.** En stil på ét element kan React tegne
  om, og Chrome regner ikke altid layoutet om straks i en fane uden fokus (3 af 8 gange stod målet uændret).

Chrome findes på standardstien på Windows; `FJV_CHROME=<sti>` peger på en anden.

## Mod en harness (et databaseudtræk)

`tag.mjs` og `temaer.mjs` (skærmbilleder pr. rute, bredde og tema), og `layout.mjs` uden `FJV_URL`, bygger appen med
`vite.skaerm.config.ts` mod en **harness** med en falsk Rayfin-klient og et udtræk af en installations database
(`harness/fixtures.json`, hentet med `hent_fixtures.mjs`, anonymiseret med `anonymiser.mjs`).

Ruter til bestemte rækker (et scenarie, en tidsserie) skrives aldrig med et fast række-id: `fixturevalg.mjs` finder rækken i
fixturen ud fra indhold — demokørsler på demokode (`viden/demo_scenarier.json`: navn + værk), øvrige på egenskaber —
så værktøjerne virker mod enhver installations udtræk (Codex K9 F3). Den læser `harness/fixtures.json` eller `FJV_FIXTURES`.

Harnessen er **ikke i repoet**, fordi udtrækket er en installations data. Uden den kan scripts i dette afsnit ikke køre.
Skærmbillederne i `doc/skaermbilleder/` er taget af den lokale udgave med `--demo` (modelrepoets egne cases) i temaet Nordisk.
