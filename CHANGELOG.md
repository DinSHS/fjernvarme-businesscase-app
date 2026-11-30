# Ændringslog

Versionerne følger [semantisk versionering](https://semver.org/lang/da/): **MAJOR** ændrer en beregning, et skema, der
kræver migrering, eller noget, en bruger har bygget på; **MINOR** tilføjer noget bagudkompatibelt; **PATCH** retter
uden at ændre betydning. Versionen står i `app/package.json`, `app/rayfin/rayfin.yml` og
`community/fjernvarme_app/__init__.py` (wheel'en).

Hver version siger, hvilken model- og df-data-commit den er pinnet til, og hvilke trin en eksisterende Fabric-installation
skal køre ([`doc/FABRIC.md`](doc/FABRIC.md#opdatér-en-eksisterende-installation)). Tal fra før en ny modelpin kan ikke
sammenlignes med tal efter.

## [Ikke udgivet] — 0.6.0

Model **`939228a`** (uændret), df-data **`1e9a595`** (før `106b9fc`; runde 17, del K, se *Ændret*). Runde 16, del 1: de små fund fra UX-gennemgangen
18. november 2026. Ingen beregning er ændret; det er anbefalingens regler og tekster, tilgængelighed og nogle små ting
i bestillingen.

**Det kræver af en installation.** Intet skemaskift og ingen migrering. En Fabric-installation, der vil vise, hvornår
dens kapacitet udløber, sætter `kapacitet.udloeb` (og evt. `kapacitet.navn`) i `config/installation.json` og kører
`scripts/installation.py paafoer` før `rayfin-up`; uden nøglen siger appen intet om et udløb (se *Ændret*).

Runde 17, del B: designplanens trin 0–2 (målegrundlag, typografisk skala og linjemål, én linkstil, én knapfamilie og
ét segment) og to fejl fra designgennemgangen 24. november 2026. Ingen tal, grafer eller faglige tekster er ændret.

**Dataskiftet (runde 17, del K) kræver** `deploy.py kode` og appen (`rayfin-up`), ikke `fjv_importer_vaerker`; en
bestilling i køen med den gamle data-SHA afvises og skal bestilles igen ([`doc/FABRIC.md`](doc/FABRIC.md)).

### Tilføjet
- **To nye temaer, og formen er nu en del af temaet** (runde 17, del C, trin 3; ejerens valg af designretning).
  *Arbejdsbord* er ny standard i den offentlige udgave: bløde, hævede flader (12/8 px radius, pilleformede segmenter,
  blød skygge i lys og en kant i mørk, navy handlinger). *Kontrolrum* er samme opbygning i et stramt udtryk (4/3 px
  radius, hårfine kanter, ingen skygger, blæk som handlingsfarve), så brugerne kan vælge mellem de to. Temaformatet har
  fået `form.radius_segment`, `form.radius_maerke` og `skygge_valgt` pr. modus, og kortets kant afledes af skyggen
  (et hævet kort har ingen kant). Nordisk er stadig basistemaet, som de andre arver fra, og kan stadig vælges; et lokalt
  tema med højere `standard` er stadig standard i en Fabric-installation. IBCS-notationens farver er uændrede i alle
  temaer. `node scripts/kontrast.ts`: 9 temaer × 2 modi, 0 brud. Se `app/TEMAER.md`.
- **Kvitteringer og forklaringer, der også virker på touch og tastatur** (runde 17, del C, trin 4; designgennemgangens
  E13 og E14). *Kvittering:* kopiering, gem og bestilling af et par giver en kvittering nederst i vinduet, som en
  skærmlæser får læst op (Sonner); en fejl står stadig ved det felt eller den knap, den handler om. Ved kopiering
  skiftede knappens tekst før et øjeblik; ved gem og bestilling står beskeden også stadig i kortet. *Forklaring:* ⓘ i
  kørselslistens kolonnehoveder åbner en forklaring med link til ordlisten (base-ui Popover); før stod den kun som
  `title` og kunne ikke læses på touch eller med tastaturet. *Temavælgeren* bruger samme popover: fokus flyttes ind i
  panelet, og det holder sig inden for vinduet. Bibliotekerne hentes først, når de bruges: startfilen er uændret
  (92,4 → 92,8 kB gzip inkl. dens statiske importer), og alle filer tilsammen er vokset fra 536,0 til 582,0 kB gzip i
  den lokale udgave. `THIRD_PARTY_NOTICES.txt` har fået otte MIT-licenser (`@base-ui/react`, `@base-ui/utils`, fire
  `@floating-ui`-pakker, `use-sync-external-store`, `sonner`). Nye udviklingsafhængighed: `@testing-library/user-event`
  til tastaturtestene.
- **Layouttjek og DOM-mål uden harness** (runde 17, trin 0). `app/skaermbilleder/layout.mjs` kunne i forvejen pege på
  en kørende app med `FJV_URL`, men stoppede alligevel med "Byg først", når harness-bygget manglede; nu måler den en
  kørende lokal udgave direkte, også ved telefonbredde (`FJV_BREDDER=1440,390`). Nye: `maal.mjs` (andel tekst under
  12 px, klikmål, læselinje, brudte tal- og kodeceller, vandret rul; `--krav` og `--mod <før.json>`) og `tag_lokal.mjs`
  (helsidebilleder af alle sidetyper, lyst og mørkt). Vandret overløb måles mod den emulerede bredde: på en emuleret
  telefon vokser `window.innerWidth` med indholdet, så et kort på 900 px ved 390 px gav intet brud (målt med en
  negativ kontrol). Se `app/skaermbilleder/README.md`.

### Ændret
- **df-data-pinnen fra `106b9fc` til `1e9a595`** (runde 17, del K; brugerens beslutning 30. november 2026).
  `1e9a595` er datarepoet pr. 23. november 2026 ("Automatisk dataopdatering 2026-11-23"), det nyeste pr. 30. november;
  modelpinnen `939228a` er uændret. Skiftet tilføjer data fra 26. oktober til 22. november 2026 og ændrer ingen række
  før 23. oktober 2026 (målt række for række); modellens indlæste input er det samme ved de to versioner i alle
  referencevinduer. Regnet igen med `run_case.py` direkte ved den nye pin: Andeby 5.–6. januar 2026 uden
  balancemarked **866.567,72 kr.** (facit, også gennem fladen på en frisk demo-datamappe, hvor `data_zip_sha256` er
  ny), budstrategiens fire kontroltal, Spor A-ankeret, Spor B og Andeby helår uden balancering — alle de samme til
  øren. De to tal uden optimum (Billunds rullende år, Andeby helår med balancering) er ikke regnet igen
  (`noter/maaling_dfdata_1e9a595.md`). Appen genkender kørsler ved begge versioner som README-referencer
  (`referencetal.json` › `datakrav.df_data_kendt`), men et par med hver sin df-data-version er stadig ikke direkte
  sammenligneligt: bestil begge kørsler ved samme pin. Pinnen står i `fabric/fjv/konstanter.py`, `CREDITS.md`,
  `kilde.ts`, kreditterne og `viden/modelspejl.json`; df-datas licens og README er byte-ens ved de to versioner.
- ***Nyt scenarie* er én side: spørgsmål og kør** (runde 17, del G; UX-gennemgangen 26. november 2026, retning B).
  Før var siden fire trin for én beslutning: en værkstabel, 16 ens knapper med forklaringen kun i `title`, opsætningen
  og et ordrepanel i tre spalter og en trinlinje. På telefon lå *Bekræft og kør* 2.581 px under det valgte spørgsmål,
  og ved 1440 px flyttede spørgsmålet sig 880 px ved klikket. Nu spørger siden "Hvad vil du vide om <værk>?": værket står
  i en linje (et `select`, når der er flere; uden værk i adressen det sidst brugte), spørgsmålene er en radiogruppe med
  synlig forklaring, *Mest brugt* (tank, balancemarked, enhed) står åbent, de øvrige grupper er lukkede folder med antal,
  og de spørgsmål, værket mangler noget til, står i folden *Kan ikke stilles til <værk>* med grunden i almindeligt sprog.
  Forslaget står lige efter det valgte spørgsmål (fra 1100 px i højre spalte, klæbende) med *Som i dag* og *Ændret*,
  tid og kørsler og knappen; *Justér* og *Grundlag og antagelser* (modelrepoets forklaring og kilde, gabet som egen
  antagelse) er foldet sammen. Er netop det par regnet før — begge kørsler færdige med præcis samme frosne input og
  pins, og Analysers dom siger direkte sammenlignelig — viser forslaget kørslernes egen differens, og *Se svaret* er
  hovedknappen. Værkets side har fået *Stil et spørgsmål*. *Mest brugt*, gruppenavnene og de korte forklaringer er
  appens egne (`viden/spoergsmaal_visning.json`, egen antagelse); `knapper.json` er uændret. Ingen beregning er ændret.
  `layout.mjs` har fået R8 (spørgsmålet må højst flytte sig 24 px ved et valg, og hovedknappen skal stå inden for ét
  vindue under det; ved 1440 px skal listen stå i første vindue).
- **Skallen er en skinne med arbejdsgangen** (runde 17, del C, trin 5; ejerens valg af opbygning). Navigationen var
  fem ligestillede faner i en topbjælke med Dokumentation først. Nu står arbejdsgangen for sig i den rækkefølge,
  arbejdet har — 1 Konfiguration, 2 Scenarier, 3 Analyser — og opslagene (Information, Dokumentation) for sig, sammen
  med *Opdatér* og tema. Fra 1180 px er skinnen en fast venstre spalte på 208 px; derunder folder den til en top, så
  indholdet får hele bredden (også i Fabric-iframen). På telefon deler de tre trin bredden ligeligt: før lå
  navigationen i en vandret rullende linje, og det aktive punkt kunne ligge uden for skærmen. Tastaturets rækkefølge
  er den synlige ved alle bredder. En **kontekstlinje** øverst siger, hvor man er (område › underområde › sidens
  titel), og bliver stående ved rul fra 900 px; sidens egen områdelinje over titlen er derfor skjult. **En adresse,
  der ikke findes, er sin egen tilstand** med vejene videre; før blev Konfiguration vist under en advarsel med fanen
  Konfiguration som den aktive. Sidefoden står nederst i vinduet, også på en kort side, og en kort side ruller ikke:
  det er skallen, ikke indholdsspalten, der har vinduets højde (målt ved 1440, 1180, 1024 og 390 px; i første udgave
  af trinnet var en kort side 3–159 px højere end vinduet, og sidefoden lå under kanten på telefon). Områdernes navne
  og adresser er uændrede.
- **Værkets fanelinje står på én linje ved 1440 px, også med skinnen** (runde 17, del C). Skinnen tog 208 px af
  bredden, og de 12 faner (1.196 px) fik 1.184: sidste fane, *Kildefil*, var afskåret. Fanerne står nu uden mellemrum
  og med 8 px luft (1.126 px). `app/skaermbilleder/layout.mjs` har fået reglen R6: fra 1440 px må en navigationslinje
  i indholdet ikke skjule et punkt. Fra 900 px ombrydes fanerne til to linjer, når de ikke kan stå på én (målt ved
  1280 og 1366 px, hvor de sidste faner før lå skjult uden tegn på rul); kun på telefon ruller linjen. R6 gælder nu
  fra 900 px.
- **Scenarielisten viser de første 50 scenarier og resten med *Vis flere*** (runde 17, del D, trin 11), som
  kørselslisten. Afprøvet mod værst tænkelige data (164 scenarier, 147 kørsler, en værkskode på 60 tegn): scenarielisten
  10.788 → 4.043 px ved 1440 px, kørselslisten 18.619 → 9.432 px (kronologisk 18.538 → 5.628 px), *Hvad blev ændret*
  278 → 40 rækker uden "undefined", og *Eksportér* i værkslisten er synlig ved den lange kode. Ingen side har vandret
  overløb ved 1440, 720 eller 320 px. Skærmbillederne i `doc/skaermbilleder/` er taget om med den nye flade.
- **Læsevisningen i Dokumentation og Information** (runde 17, del D, trin 10). Overskrifterne har tre trin, der kan
  skelnes ved skimning (20 / 18 / 15 px over 14 px brød; før 16 / 14 / 13 px, den sidste grå i brødstørrelse).
  Læseteksten er 14/22 px på højst 68ch, ca. 78 tegn pr. linje (før 13 px og ca. 96 tegn; målt længste brødlinje på
  *Information* 86 → 73 tegn). Indholdslisten markerer det afsnit, man læser. **Ordlisten** læses ned ad to spalter
  (før løb alfabetet på tværs) og har et bogstavregister; opslagsordene er klikmål på mindst 24 px (43 → 1 under
  24 px). **Ingen versaler:** gruppenavne og tabelhoveder står ikke længere i versaler (husets regel i `layout.css`);
  i markdown-tabeller ændrede versalerne også teksten, så et commit-id stod som "939228A" og "kr." som "KR.".
- **Nyt scenarie: trinlinje, grupperede spørgsmål og et ordrepanel, der følger med** (runde 17, del D, trin 9;
  designgennemgangens fund 7). En linje øverst viser, hvor i bestillingen man er (Værk › Spørgsmål › Opsætning ›
  Bekræft), og dens punkter ruller til deres kort. Spørgsmålene står som en liste under deres gruppe. Opsætningen har
  etiketten til venstre og kontrollen med sin hjælp til højre i fuld bredde; før var valget skåret af i en spalte på
  190 px. *Bekræft og kør* står i en spalte for sig, der bliver stående ved rul (fra 1280 px): knappen står ved
  y = 523 px ved 1440 px og y = 561 px ved 1280 px; før ca. 1.090 px, under folden. Efter bestillingen viser panelet
  forløbet for de to kørsler (I kø › Regner › Færdig) og, når begge er færdige, *Se sammenligningen*; linjerne om,
  hvad der ville blive bestilt, vises ikke længere bagefter. Facit holder gennem den nye flade: et par for Andeby
  5.–6. januar 2026 bestilt i browseren gav referencen 866.567,72 kr.
- **Feltlisten: værdien ved etiketten, forklaring bag et fold** (runde 17, del D, trin 8; designgennemgangens fund 3).
  Værdien stod 600–1.050 px fra sit feltnavn, og fire af fem linjer pr. felt var sti, forklaring og kilde. Nu står
  værdien lige ved navnet som rækkens tydeligste tal, og sti, forklaring, kommentar og kilde åbnes med ⓘ ved feltet (i
  redigering er de åbne). Fejl og advarsler er altid synlige. På telefon er hvert felt en blok med værdien og enheden
  under navnet; før var enheden skåret af ("4,462" uden MW). **Enhedsfanen** viser den valgte enheds felter og
  COP-kurven som en inspektør ved siden af enhedstabellen; tabellen har derfor otte kolonner (startomkostning og min.
  op-/nedetid står i enhedens felter). Målt: værkets side 3.412 → 1.929 px ved 1440 px og 6.280 → 3.391 px ved
  390 px; *El og tarif* 4.503 → 2.574 og 9.041 → 3.972 px. **Værkslisten** er ét kort pr. værk på telefon, og lange
  koder og navne ombrydes i stedet for at skubbe *Eksportér* ud af kortet.
- **Svaret står øverst på sammenligningssiden** (runde 17, del D, trin 7; designgennemgangens fund 1 og 10). Før var
  sidens største tal scenariets niveau, differensen stod i 12,5 px, og anbefalingen kom først 1.200 px nede. Nu
  begynder siden med et svarkort: Δ driftsomkostning i 32 px med tolerancen og den relative ændring, og ved siden af
  anbefalingens mærke og sætning (målt: anbefalingen ved y = 396 px ved 1440 px; før y ≈ 1.190). Reglerne er Δ-kortets:
  et par, der ikke kan sammenlignes, får intet svar. Siden er delt i seks sektioner (Svar, Forklaring, Grundlag,
  Produktion, Balancemarked og lager, Dispatch) med en linje *På siden* og adresser, der kan deles
  (`#/analyser/sammenlign/<a>/<b>/<sektion>`). Nøgletallene er en stribe i stedet for kort i kortet. Graferne er
  uændrede (62 grafer på 18 sider sammenlignet før og efter: samme markup ved samme bredde). **Kørselslisten** tegner
  de første 50 kørsler (hele grupper) og resten med *Vis flere*; et filter følger ikke længere sin længste
  valgmulighed, og Rolle-kolonnen brydes ikke over syv linjer. Mangler en kørsel sit frosne input, viser *Hvad blev
  ændret* én sætning i stedet for en tabel med "undefined".
- **Ingen tabel ruller vandret ved 1280–1440 px, og klikmål er mindst 24 px** (runde 17, del E; leads afgørelser efter
  del D). Tabelhoveder og mærker må ombrydes (tal og datoer brydes stadig aldrig): scenarielistens dom om referencen
  fylder flere linjer i stedet for at gøre en række på telefon over 1.000 px bredere end skærmen. Kørselslistens
  tekstkolonner deler den plads, rammen har; enheds- og tidsserieoversigten får inspektøren og upload-kortet under sig,
  når fanen er for smal til begge; referencetallenes tekst har kortets fulde bredde, og kørselssidens frosne input
  ombrydes. Målt på demo-installationen ved 1440, 1366 og 1280 px: ingen tabel ruller i sin ramme (før
  rullede scenarielisten, kørselslisten, enheds- og tidsserieoversigten, referencetallenes tabel og det frosne input).
  Fritstående links, etiketterne om afkrydsningsfelter, sorteringsknapperne, foldene og nøgletallenes ⓘ er mindst
  24 × 24 px (WCAG 2.5.8; før 135 klikmål under 24 px på målerens 36 sider, nu 0). Måleværktøjerne har fået kravene:
  `layout.mjs` R7 (ingen stablet tabel ruller på telefon; fra 1280 px ingen tabel) og `maal.mjs` K5 og K6. Information
  har egen højde på de to rækker med mest tom flade (792 og 453 px).
- **Tabeller på telefon og kort med egen højde** (runde 17, del D, trin 6; designgennemgangens fund 4 og 8).
  En tabel, der er bredere end sit kort, viser nu en skygge i den kant, hvor der er mere, og første kolonne bliver
  stående ved vandret rul. Tre tabeller, hvor dommen står i en af de sidste kolonner (*Kan de to kørsler
  sammenlignes?*, scenarielisten og *README mod Fabric*), er under 640 px ét kort pr. række med kolonnens navn foran
  hver værdi; før var "Ens?", ΔRef og Status skåret af uden tegn på rul. Indholdslisten ved siden af en lang tekst
  (Dokumentation, Information) har sin egen højde og bliver stående under kontekstlinjen ved rul; før var den strakt til
  tekstens højde (283 px til 4.184 px) og rullede væk efter første skærm. Fodnoten i et kort står lige efter indholdet,
  ikke i bunden af et strakt kort. Målt ved 1440 px: tom flade i strakte kort 27.511 → 13.988 px. Layoutreglen R2
  (lige høje kort) har fået en udtrykkelig undtagelse, `<Gitter hoejde="egen">`; uden mærket er et ulige par stadig et
  brud i `app/skaermbilleder/layout.mjs`.
- **Ingen tekst under 12 px, og fodnoter med en læselinje** (runde 17, trin 1; designgennemgangens fund 2). Skalaens
  bund er løftet ét trin i `app/src/styles/layout.css`: fodnote, tabelhoved og mærke 12 px (før 11,5 og 11), tabel 13
  (før 12,5), sidens budskab 16 (før 15). Målt i DOM på 18 sidetyper ved 1440 og 390 px: andelen af tekst under 12 px
  faldt fra 4–77 % til 0 på alle 36 målinger. Grafernes tekst (`--t-akse`, `--t-datalabel`, 11 px) er ikke rørt; den
  følger IBCS-notationen. Fodnoter løb i kortets fulde bredde, op til 236 tegn pr. linje; de holder nu ca. 97, og
  stregen over kortets fodnote går stadig fra kant til kant. Dokumenternes afsnit følger brødtekstens 80ch (før 100ch).
- **Tal, datoer og perioder deles ikke over to linjer.** Talceller (`.fjv-h`) brydes aldrig; tabellen ruller i stedet
  vandret i sit kort. Datokolonner er mærket (`fast` på `Kolonne`), og en værdi af ukendt slags holdes samlet, når den
  er kort og kun tal, dato eller periode (`erUdelt`, `Udelt`). Før stod fx "24.11.2026, 11.25" og
  "05-01-2026 – 16-01-2026" over to linjer ved 390 px.
- **Markdown-tabeller deler ikke tal, datoer og kode** (designgennemgangens fund 6). `overflow-wrap: anywhere` på hele
  dokumentteksten lod en tabels kolonner krympe til ét tegns bredde: i *Information › Referencetal* stod gabet som
  "0,10" / "9 %" og perioden "2. marts–23. juni 2026" over fire linjer; i *Dokumentation › Kørsel* var
  `--start YYYY-MM-DD` og filnavne delt midt i (52 celler ved 390 px). I tabelceller deles ord nu ikke, kode står
  samlet, og en celle, der kun er tal, dato eller periode (også med månedsnavn), holdes på én linje; er tabellen
  bredere end kortet, ruller den vandret. Løbende tekst kan stadig dele en lang sti. Periodecellerne i
  tidsserielisten og i sammenligningens grundlag er mærket på samme måde. Målt med `maal.mjs --krav`: 46 brud ved
  runde 16's slutning, 0 nu.
- **Én linkstil** (runde 17, trin 2; designgennemgangens fund 5). Et link er linkfarve og understregning, og kun det:
  én regel i `layout.css` (`.fjv-lnk` og links uden klasse i indholdet). Før fandtes fem udtryk (blå halvfed uden
  streg, blå understreget, blå fed, sort uden streg, og links, der lignede brødtekst). Kørselsnavne i listen ser nu ud
  som de links, de er. På siderne *Værket findes ikke* og *Kørslen findes ikke* stod vejen videre som løs tekst i
  16 px; den første er nu en knap, og løs tekst i et kort står i brødtekstens størrelse.
- **Ændret er ikke et link.** En ændret værdi (scenariets ændringer, forhåndsvisningen, parrets forskelle) stod i
  samme blå, fede skrift som linkene ved siden af. Den står nu i tekstfarven med vægt og en lille firkant foran.
- **Én knapfamilie med fire typede varianter** (`Knap`, `LinkKnap`: `primaer`, `sekundaer`, `fare`, `stille`).
  *Fjern blokken* og *Fjern enheden* er `fare` (rød tekst og kant); *Ryd valg* er `stille`. En deaktiveret knap er en
  neutral flade i stedet for en bleg primærknap (før `opacity: 0,5`). Et tryk giver en lille sammentrækning
  (`transform: scale(0.97)`, ikke ved `prefers-reduced-motion`). Fareknappens flader er dem, kontrastscriptet i
  forvejen måler med rød tekst; ingen temafarver er ændret.
- **Ét segment** (`Segment` i `components/layout/`). Tabellernes farvevalg og farvesæt, målvalget, temavælgerens
  lys/mørk/system, kørselslistens *Grupperet/Kronologisk* og tidsseriens zoom var fire udformninger i tre højder; nu
  er det én kontrol i kontrolhøjden. Den valgte visning i kørselslisten var udfyldt som sidens primærknap.
- **Den aktive fane er en flade med en streg**, ikke primærknappens udfyldte farve (topbjælken og indholdslisten i
  Dokumentation og Information). Stregen står i tekstfarven: primærfarven mod den valgte flade er kun 2,2:1 i mørk
  modus (målt i alle temaer).
- **Mærket *Større end tolerancen* er neutralt** (runde 17, designgennemgangens A8). Som grønt mærke stod det lige under
  et rødt "+23,5 t.kr. ΔRef" og læstes som en godkendelse af scenariet; det siger kun, at forskellen kan skelnes fra
  nul. Advarslerne (*Inden for solverens tolerance*, *Præcis på tolerancen*, *Tolerance ukendt*) er uændrede.
- **Et anker lander under topbjælken** (`scroll-margin-top` fra ét token, `--l-rulmargen`): før lå den valgte
  overskrift ved y = 16 px bag en topbjælke på 55 px. **Kontroller er 40 px høje på touch** (`pointer: coarse`); med
  mus er de 32 px som før.
- **Kapacitetens udløb er installationens egen oplysning.** *Information › Hvor regnes der*, emneteksten og
  dokumentet *Arkitektur* fortalte enhver, der hentede appen, at regnekapaciteten udløber en bestemt dag — én
  installations prøvekapacitet (UX-gennemgangen 3.2). Navn og dag er nu valgfri installationsværdier
  (`config/installation.json` › `kapacitet.navn`, `kapacitet.udloeb` som `ÅÅÅÅ-MM-DD`), som `paafoer` skriver ind i
  Fabric-udgavens `app/src/backend/rayfin/installation.ts` lokalt (skip-worktree, som `konfig.ts`); `fjern` ruller
  tilbage. Uden en dag vises hverken kortet eller en nedtælling, og teksterne taler kun om kapaciteter i almindelighed.
  En dag, der ikke er en dato, afviser `paafoer`. Den lokale udgave har sin egen, altid tomme fil (aliaset
  `@/backend/installation`), så en wheel aldrig bærer en installations oplysninger. Startdatoen vises ikke længere.
- **`paafoer` beskytter, før den skriver** (Codex-review af runde 16). Før blev de sporede filer skrevet først, og gits
  returkode blev ikke læst: med et låst indeks meldte scriptet succes uden `skip-worktree`, og `git add` kunne lægge
  installationens værdier i indekset. Nu sættes og kontrolleres flaget på hver fil først; kan det ikke sættes, stopper
  `paafoer` med exitkode 2 uden at have skrevet noget. En installationsfil uden for `config/` (`--config`,
  `FJV_INSTALLATION`) kendte gaten ikke; `paafoer` lægger derfor de påførte værdier i
  `config/installation.paafoert.json` (git-ignoreret), som gaten læser, og `fjern` sletter den.

### Fjernet
- **Det døde komponentlag** (runde 17, designgennemgangens E11): `app/src/components/ui.tsx` (et parallelt sæt knapper,
  felter og mærker med hårdkodet skygge og farver uden om temaet), `app/src/lib/utils.ts` og `app/components.json`
  havde ingen importører i nogen af de to udgaver. Pakkerne `clsx` og `tailwind-merge`, som kun `utils.ts` brugte, er
  fjernet fra `app/package.json`. De blev ikke bundtet før (ingen importerede dem), så `THIRD_PARTY_NOTICES.txt` er
  uændret.

### Rettet
- ***Regnet før* og spørgsmålssiden efter fjerde gennemgang** (runde 17, del H). *Regnet før* vises først, når værkets
  tidsserier er kendt (ikke ved en læsefejl), kun for det oprindelige par (scenariet er oprettet med referencen, så
  Analyser viser samme retning), og kun med et beløb, når dommen er entydig (begge gab kendt, fortegnet afgjort) — ellers
  "Regnet før, men svaret er usikkert (…)" med *Regn igen* som hovedknap; afvises den nyeste kombination, prøves den
  næste. Svaret står i spørgsmålets retning ("Tanken sparer 23.516 kr. i perioden"; skabeloner i
  `viden/spoergsmaal_visning.json`, egen antagelse), også øverst på Analysers sammenligning, når knappen kendes. En
  forskel under en krone hedder "under 1 kr. mere/mindre" (også i Analyser). Tilbage genoptager en bestilling på
  bestillingens eget værk. Tab og pil ned når spørgsmålene i en nyåbnet fold, og folden med det valgte spørgsmål kan ikke
  lukkes. Handlingen står lige efter sætningen og svaret, og knappens advarsler står før den. Foden skelner en aktiv og en
  færdig genbrugt reference, "som modelrepoets kørsel" står kun, når den kørsel findes, og profilens dækning tjekkes på
  den profil, hver side faktisk bruger. `layout.mjs` R8 måler nu også ved 320 × 568 og et spørgsmål i en fold.
- **Rettelser før prod efter overholdelsesrevisionen og den ekstra test** (runde 17, del I). Skallens navigation
  ombrydes ved 320 px i stedet for at skære ord af ("Konfiguratio", "InformationDokumentation"); `layout.mjs` R1 måler
  afskæring og mellemrum i navigationen. Knappens advarsel på spørgsmålssiden står i driftssprog (appens gengivelse i
  `viden/spoergsmaal_visning.json`, egen antagelse); modelrepoets ordlyd med fil- og linjehenvisninger står under
  *Grundlag og antagelser*. *Bestil helårskørsel* på anbefalingskortet åbner med helåret, ikke vintervinduet.
  Balancemarkedets fortegnskrav stilles ikke, når scenariets kapacitetsprisgate er i mode `driven`, eller modet ikke kan
  aflæses (TROFASTHED §5). En varmelast med et hul, så den dækker under 95 % af kørslens periode, spærrer knappen før
  klik, og beskeden nævner kørslens periode. En kørsel på en anden værksrevision kaldes ikke længere "Gentagelse", og et
  scenarie beholder sit par med en reference på sin egen revision. Flytning: et værksark fra et værk, der ikke findes
  her, får arkets egen kode, når den er ledig (arbejderen læser den af anmodningen; intet skemaskift); en familie, hvis
  kørsler ikke kan importeres, springes helt over i stedet for at efterlade scenarier uden kørsler; og teksterne lover
  ikke længere, at det er nok at uploade værksarket. README-billederne af spørgsmålssiden og sammenligningen er taget om.
- **Efter femte gennemgang** (runde 17, del J). Varmelastens dækning regnes på kørslens effektive akse, også ved
  *Værkets egen* med værkets klokkeslæt; små huller beskrives som målinger, modellen udfylder. Analyser parrer også en
  ældre kørsel på samme scenarie, og gentagelser og par skelner kørslernes frosne data (varmelast, solprofil, pins), så
  et scenarie regnet igen med målt last beholder sit gamle par. En arkivkørsel i konflikt stopper hele familien.
  Værkskoden tjekkes som hel streng, og importen bruger kun en ønsket kode, der står i arkets egen markering.
  Balancemarkedets fortegnskrav gælder ved et aflæst `bound`, også uden `enabled`. Uploadkortet lover ikke længere, at
  kørsler kan flyttes, og folden kalder de tekniske advarsler appens (efter modelrepoet).
- **Scenarieoversigten sorterer nyeste først på tidspunktet** (runde 17, del G, fund 13). Scenarier fra 26.11.2026 stod
  under dem fra 24.11: rækkerne blev sorteret på `String(oprettet)`, og for en `Date` er det "Thu Nov 26 …" mod
  "Tue Nov 24 …", så ugedagens navn afgjorde rækkefølgen.
- **Profiladvarslen kommer kun, når profilen ikke dækker perioden** (runde 17, del G, fund 12). "Værket bruger en
  produktionsprofil …" stod gult ved ethvert valg for et værk med solvarme. En af repoets profilfiler holdes nu op mod
  sin målte dækning (`viden/data_krav.json`); en tidsserie måles som før.
- **Ordrepanelets fod sagde "Referencen bestilles først", når referencen blev genbrugt** (runde 17, del G, fund 9).
- **En hjælpefil, der ikke kan hentes, vælter ikke længere appen** (runde 17, review). Kvitteringernes visning og
  temapanelet hentes først, når de bruges, og lå uden for områdets fejlgrænse: en 404 på filen (en fane, der stod åben
  hen over en opdatering) gjorde hele vinduet til "Noget gik galt". Nu har hver sin egen fejlgrænse: navigationen og
  den faste tekst i kortet bliver stående, og skallen viser "Genindlæs appen".
- **En bestilling overlever browserens Tilbage og Frem** (runde 17, review). *Nyt scenarie* monteres på ny, når
  adressen skifter, og bestillingens spærring, klientnøgle og delvise resultat lå i siden selv: mens et par var
  undervejs, stod knappen klar igen efter Tilbage og Frem, og et tryk sendte en ny nøgle — ekstra scenarier og kørsler.
  Bestillingen huskes nu sammen med formularen, som den stod: knappen er stadig spærret, svaret lander på siden, og
  *Prøv igen* sender samme nøgle. Et nyt valg på siden er som før et nyt par.
- **Samme parbestilling kan ikke sendes to gange** (runde 17, anden gennemgang). Spærringen fulgte adressen, og ethvert
  tryk på siden glemte den: et tryk på det allerede valgte spørgsmål, mens første svar ventede, eller adressen uden
  periode (samme bestilling som `…/vinter`) gav fire bestillinger og fire kørsler for én uændret formular. Nu følger
  spærringen og klientnøglen bestillingens indhold — bruger, værk, spørgsmål, den opløste periode og opsætningen — og en
  bestilling undervejs glemmes aldrig af et tryk.
- **Forløbet efter bestilling går ikke i stå på *I kø*** (runde 17, anden gennemgang). Forløbet fik kørslernes status fra
  værkets kørselsliste; fejlede det første opslag, eller var listen tom, blev der aldrig spurgt igen. Nu slår det selv
  de bestilte kørsler op, straks og derefter hvert 20. sekund, til de er færdige.
- ***Vis flere* viser flere ved første klik** (runde 17, anden gennemgang). I den grupperede kørselsliste kunne en stor
  familie allerede vise flere rækker end grænsen, og et klik hævede kun grænsen (målt: *Viser 101 af 107* før og
  efter). Efter klikket står fokus på den første nye række, og antallet huskes, når man går Tilbage fra en kørsel eller
  et scenarie.
- **Kvitteringerne vises foldet ud** (runde 17, anden gennemgang). Sonners sammenfoldede stak skjulte teksten på to af de
  tre viste, mens deres tid løb. En stille kvittering (gem) er ikke længere et tabstop uden navn.
- **Mindre rettelser fra anden gennemgang** (runde 17). Trinlinjens genvej flytter fokus til kortet, så næste Tab
  fortsætter dér; indholdslisten markerer det rigtige afsnit nær dokumentets bund; en feltforklaring, der er åbnet,
  bliver stående ved *Redigér*; sammenligningens ankre prøves nu på den rigtige side.
- **Et uafklaret bestillingsforsøg erstattes ikke af et nyt** (runde 17, tredje gennemgang). Svarede serveren 503, efter at
  referencen var oprettet, glemte et tryk på det valgte spørgsmål forsøget, og en ny bekræftelse gav tre scenarier og tre
  kørsler. Nu sender den samme nøgle som *Prøv igen*: to scenarier og to kørsler (målt i Chrome).
- **Pinnede versioner ruller ikke** (runde 17, tredje gennemgang). Commit-id'erne under *Dokumentation › Om og kredit*
  står forkortet til 7 tegn med det fulde id i linkets titel; tabellen rullede ved 1280–1440 px. `layout.mjs` måler nu
  alle sider (51 ruter), ikke en håndskrevet liste, som manglede netop den side. Den fandt også et langt ord uden mellemrum, der flød ud
  over et kort (en sammenligningsside 340 px bred ved 320 px med værst tænkelige data); tekst i et kort brydes nu hellere.
- **Mindre rettelser fra tredje gennemgang** (runde 17). Forløbet efter bestilling flyttes ikke tilbage af et sent
  statussvar og spørger højst én gang pr. 20 sekunder; efter Tilbage fra scenarielisten har rækken, man kom fra, fokus og
  står i vinduet; et klik i indholdslisten vinder kun, indtil man selv ruller; tre prøver måler nu den beregnede stil.
- **Ental og flertal i indledningerne** (runde 17, del E). »1 referencer«, »1 enkeltkørsler«, »1 scenarier« og
  »31 kørseler regner« står nu i ental, hvor tallet er 1, og med rigtigt flertal.
- ***Spring til indhold* ruller ikke længere overskriften ind bag kontekstlinjen** (runde 17, review). Fokus flyttes
  uden rul, og siden rulles, så indholdet begynder lige under den klæbende linje (målt: overskriften på y = 68, linjen
  på y = 0–44; før y = 24).
- **Temapanelet følger fokus** (runde 17, review). Var panelets fil langsom, og gik brugeren videre med Escape eller
  Tab, stod knappen som udvidet uden et panel, og panelet åbnede og tog fokus, når filen kom. Og Tab forbi panelets
  sidste kontrol gav et skjult fokusstop og derefter sidens begyndelse, mens panelet stod åbent. Nu lukker knappen selv,
  mens panelet hentes, og Tab fra sidste kontrol lukker panelet og går til kontrollen efter knappen.
- **Det valgte punkt i et segment kan ses** (runde 17, review). I temaet Arbejdsbord, lys, var det valgte en hvid flade
  mod banen (1,13:1) med en svag skygge; intet nåede 3:1. Det valgte har nu altid en ring, og dens farve er afledt i
  `tema-kerne.ts`: feltkanten, mørknet netop så den står mindst 3:1 mod både det valgte og banen (målt 3,0–3,8:1 i de
  offentlige temaer; ingen temafarver er ændret). `scripts/kontrast.ts` måler ringen i alle temaer.
- **Segmentets knapper er 40 px høje på touch** (runde 17, review). Kontrolhøjden på touch er 40 px, men hver knap i
  et segment var 34 px (rammens luft og kant trukket fra), og måleren talte rammen. `maal.mjs` måler nu hvert klikmål
  for sig, også i skallen, og har fået kravet K4 (ingen kontrol under 40 px på touch): 21 knapper på tre sider før, 0
  efter.
- **En afkortet sammenligningsadresse siger *Adressen findes ikke*** (runde 17, review). `#/analyser/sammenlign/<én
  kørsel>` viste kørselslisten uden et ord om adressen. Nu står der, at en sammenligning har to kørsler, med en knap til
  kørselslisten.
- **Kvitteringen siger *Scenariet er bestilt*, når referencen genbruges** (runde 17, review). Før stod der *Parret er
  bestilt*, også når kun én kørsel blev bestilt.
- **Installationens eget tema vinder over et offentligt med samme id** (runde 17, review). De nye offentlige temaer
  hedder `arbejdsbord` og `kontrolrum`; en installation, der i forvejen havde sit eget tema med et af de id'er, ville
  have fået de offentlige farver under samme id. Basistemaet `nordisk` er fortsat altid det offentlige.
- **Højst tre kvitteringer ad gangen; resten venter** (runde 17, review). Kom der flere end tre på én gang, stod de
  ældste skjult og udløb uden at være set. Nu vises de i rækkefølge, efterhånden som der bliver plads.
- **Et gem læses kun op én gang** (runde 17, review). Både kortets svar og kvitteringen blev annonceret for en
  skærmlæser. Kortets tekst er det varige spor og annoncerer; kvitteringen ses, men læses ikke op en gang til.
- **Kontrasttjekket måler links på en valgt række og under musen** (runde 17, review). `scripts/kontrast.ts` giver en
  advarsel, når linkfarven står under 4,5:1 på `flade_hover` eller `flade_valgt` (kørselslistens navne er links). De
  offentlige temaer holder kravet; ingen temaer er ændret.
- **En dato først på linjen blev til en nummereret liste** (runde 17). I *Information › Referencetal* stod "… perioden
  fra" efterfulgt af en liste med ét punkt, "1. oktober 2025, også vinduerne nedenfor …", og i *Metoden bag modellen*
  begyndte en linje med "23. november 2026". Linjeskiftet er flyttet i de to tekster
  (`viden/app_tekster/information/08_referencetal.md`, `viden/METODE.md`); ordlyden er uændret, og appens kopier er
  bygget igen. En test finder nu enhver linje i appens egne tekster, der starter en nummereret liste midt i et afsnit.
- **Nyt scenarie følger adressen, også når siden allerede er åben** (runde 17, designgennemgangens E5). Værk,
  spørgsmål og periode blev kun læst fra adressen, da siden blev åbnet: et link til et andet spørgsmål (fx *Bestil
  helårskørsel*) og browserens frem og tilbage viste den gamle tilstand. Målt i browseren før: fire adresser gav
  samme side; nu vælger hver adresse sit værk, spørgsmål og vindue. Brugerens egne valg nulstilles kun af et link.
- **En tom installation venter ikke længere for evigt under Nyt scenarie** (runde 17, designgennemgangens S1). Uden
  værker blev der aldrig hentet parametre, så kortet *2 · Spørgsmål* viste et indlæsningsskelet, der ikke forsvandt
  (målt: det stod der efter 12 s), og kort 1 bad brugeren vælge i en tom liste. Nu vises én tom-tilstand med en knap
  til Konfiguration. Et link med en værkskode, der ikke findes, ramte samme fejl; det siger nu, at koden ikke findes,
  og beder om et valg. Mens værker eller parametre faktisk hentes, vises skelettet som før.
- **Referencen er kun markeret som ændret, når den afviger fra værket** (runde 17, designgennemgangens E4). I tabellen
  over parrets forskelle under *Nyt scenarie* stod referencens "Uden" markeret, selv om den var værkets værdi: teksten
  blev sammenlignet med "Uden (modelrepoet)". Markeringen følger nu værdien.
- **Fortegnstjekket for tanke kalder kun fortegnet umuligt, når det er det** (UX-gennemgangen 3.1). Reglen "uden tank er
  der færre muligheder" så bort fra varmetabet og kravet om samme indhold ved slut som ved start: en tank med tab og et
  startindhold over nul skal lades op igen inden periodens slut, og det kan koste mere, end tanken tjener i en kort
  periode. Genmålt med `run_case.py` uændret ved `939228a`: Andeby 5.–7. januar 2026 koster 1.149.877,73 kr. med
  `tank_lav` og 1.148.826,78 kr. uden (+1.050,95 kr., begge løst til gab 0) — appen svarede "Fortegnet kan ikke passe".
  Nu stilles kravet kun, når kørslens frosne input beviser, at tanken kan stå urørt hele perioden
  (`self_discharge_per_hour = 0`, `e_initial_mwh = 0` eller `cycle_binding = false`; målt: 1.148.733,07, 1.148.826,78 og
  1.045.158,56 kr.). Ellers er differensen et resultat, og sætningen siger hvorfor ("varmetabet og kravet om samme
  indhold ved slut som ved start koster her mere, end tanken tjener") i stedet for "det kan ikke passe". Reglen står i
  `viden/anbefalingsregler.json` › `fortegn`, i METODE §6a og som *egen antagelse* i `doc/TROFASTHED.md` §5.
  *Hvor stor skal tanken være?* havde et fortegnskrav i regelfilen, som koden aldrig prøvede; det prøves nu på samme
  betingelse, og begrundelsen nævner det spørgsmål, parret er genkendt som. Uden slutbinding kræves desuden et tab
  mellem 0 og 1 (Codex-review af runde 16): tankens indhold skal også blive inden for sine grænser i hvert interval,
  og med et tab over 1 skal tanken lades i første time (målt: Billund i dag 1.–2. januar 2023, 152.168,85 kr. med
  tanken mod 150.675,81 kr. uden).
- *Hvor stor skal tanken være?* skrev "En tank på 1 m³ sparer …": volumen blev læst af inputforskellens første række,
  som er tankens til/fra (`true` → 1). Sætningen læser nu volumenrækken.
- *Hvor stor skal tanken være?* siger, hvad der sammenlignes med (Codex-review af runde 16). Sætningerne sagde "mod
  ingen tank", men spørgsmålets reference slår kun den valgte tank fra; værkets øvrige tanke er med i begge kørsler.
  Nu står der "referencen uden tank_lav (tank_hoej er stadig med)". Målt: Andeby 5.–7. januar 2026 med 0,2 % tab pr.
  time i `tank_lav` koster 1.150.643,06 kr. mod referencens 1.148.826,78 kr., hvor `tank_hoej` er i drift.
- **Tre tekster** (UX-gennemgangen 3.2). Næste skridt *Beregn annuiteten af investeringen* henviste til
  `anbefalingsregler.json`, som brugeren ikke kan se; det henviser nu til *Dokumentation › Metoden bag modellen*,
  afsnit 6a, med linket *Se formlen*. *Kør parret igen med balancemarkedet slået til* foreslås ikke længere, når begge
  parrets kørsler er bestilt med balancemarked (det frosne flag afgør det). Spørgsmålet *Hvad er en ny enhed værd?*
  kaldte differensen "den årlige driftsbesparelse" uanset periode; forklaringen siger nu, at den er periodens, og kun
  for et helt år den årlige.
- **Tilgængelighed** (UX-gennemgangen afsnit 2 og 3.3). ⓘ-linkene i kørselslistens overskrifter har et klikmål på
  mindst 24 × 24 px (WCAG 2.5.8; før 11,5 × 16 px) uden at rykke overskriften. Rækkerne i kørselslisten kan åbnes med
  tastaturet: navnet er et link til kørslen (før kun et klik på rækken), og linkets tilgængelige navn bærer værk og
  periode, så to kørsler af samme spørgsmål kan skelnes i en skærmlæsers linkliste (Codex-review). `aria-label` står ikke længere på et element
  uden rolle: grafernes forklaring er en `note`, og skelettet *Henter data* en `status`. Skallen har fået *Spring til
  indhold* som første fokusstop; det flytter fokus til indholdet og lader adressen være (hash-ruterne gør et
  almindeligt anker til en adresse, der ikke findes). Klikmålet er sat i stilarket og ikke målt i en browser.
- **En periode før df-datas begyndelse afvises i formularen** (UX-gennemgangen, top 10 nr. 9: "en periode i 2020
  accepteres"). Spotpriser og vejr begynder 31. december 2022 kl. 23 UTC (`viden/data_krav.json` › `maalt_daekning`),
  så en periode, der begynder før 1. januar 2023, er nu en fejl under *Scenarier* i stedet for en kørsel, der stopper i
  regnemotoren. Målt med `run_case.py` ved `939228a` og df-data `106b9fc`: 5.–6. januar 2020 og 31. december 2022 –
  1. januar 2023 stopper på manglende data, 1.–2. januar 2023 regner. Periodens slutning advares der stadig kun om
  (den flytter sig hver mandag). Den betroede logik er ikke ændret: en bestilling uden om formularen stopper som før
  i regnemotoren. Grænsen holdes op mod periodens første time, ikke dens dato (Codex-review af runde 16): værkets
  egen timeblok bruges med klokkeslæt, og et værk, der begynder 31. december 2022 kl. 23 UTC, kan regnes (målt:
  49 timer, 102.790,20 kr.; én time tidligere stopper modellen på manglende vejr) og afvises ikke længere.
  Fejlen er knyttet til feltet *Fra og med* (`aria-invalid`, `aria-describedby`) i begge formularer, så en
  skærmlæser læser den med feltet; det samme gælder de øvrige datofejl og deres felt.

## [Ikke udgivet] — 0.5.0

Model **`939228a`** (modelrepoets v0.11.0; før `90fb16e`), df-data **`106b9fc`** (uændret). **Tallene er de samme som ved
`90fb16e`:** modelrepoets 0.10.0 (tekstfiler læses som UTF-8) og 0.11.0 (oliekedel) flytter ingen tal, og det er målt
gennem appens kæde: Andeby 5.–6. januar 2026 uden balancemarked **866.567,72 kr.** ved begge versioner, og 16 andre
kørsler (demo-scenarierne D01–D11, budstrategiens kontroltal, Spor A, Spor B og Billunds rullende år) er ens til øren
(`noter/maaling_model_939228a.md`). Kørsler ved `90fb16e` kan derfor sammenlignes med nye; kørsler ved `eef950a` og
ældre kan stadig ikke (spotrettelsen, se 0.4.0). df-data er ikke skiftet: modellen pinner ikke df-data, koden ved
`939228a` læser ingen ny datafil, og `bea2c1e` (modelrepoets CHANGELOG) afviger kun fra `106b9fc` i rækker fra
23. oktober 2026 og frem (målt).

**Det kræver af en installation.** Intet skemaskift og ingen migrering.

- **Lokal udgave:** byg og installér den nye wheel (README, *Kom i gang*: `npm run build:community`,
  `community/pakke.py`, `pip install … [model]`). Modelkoden ved `939228a` hentes som zip ved første kørsel (kræver net
  én gang). Databasen og datamappen bruges uændret.
- **Fabric:** `deploy.py kode` (motoren, feltkataloget og pins i `dbo.Motors`), appen (`rayfin-up`, eller de to deltrin
  i en installation med skemaafvigelsen) og `deploy.py koer fjv_importer_vaerker`
  ([`doc/FABRIC.md`](doc/FABRIC.md#opdatér-en-eksisterende-installation)). Casefilerne er uændrede mellem de to
  versioner, så importen melder repoværkerne som `uaendret`. En bestilling, der ligger i køen med de gamle pins,
  afvises; bestil den igen. Ikke afprøvet i Fabric.
  **Functions skal udrulles** (appens `rayfin-up`): `startBestilling` tager nu en lås pr. bestilling, før den læses,
  og svarer `teknisk`, når en fejl er teknisk (se *Rettet*). Brugerfladen tåler en ældre Functions: uden de nye
  svarfelter arkiverer den intet og genoptager bestillingen ved *Prøv igen*. I Fabric-udgaven bliver en afvist
  bestilling stående som `Bestilling`-række (funktionen kender ikke kalderen og sletter derfor ikke). Låsens SQL er
  ikke kørt mod en Fabric-database.
- **Værksark eksporteret før opgraderingen** kan ikke genuploades som en revision bagefter: arkets indholdshash dækker
  cellernes placering, og Priser-arkets rækker er rykket. Appen siger *eksportér igen*; eksportér værket på ny og før
  rettelserne over, eller upload arket som et nyt værk. (Udledt af koden, `analyse.ts`; ikke afprøvet med et gammelt ark.)
  Et ark bygget på modelrepoets gamle skabelon kan stadig uploades som nyt værk: modelscriptet læser Priser på
  etiketterne (modelrepoets CHANGELOG 0.11.0).

### Tilføjet
- **Oliekedel** (modelrepoets enhedstype `oil_boiler` med brændslet `fuel_oil`): typen kan vælges under *Konfiguration ›
  Tilføj enhed* og i guiden *Nyt værk*, med prisen *Fyringsoliepris* (`prices.fuel_oil.value`, kr. pr. MWh olie inkl.
  energiafgift) og CO₂-faktoren 0,266 t/MWh fra modelscriptet (tung fuelolie: ret til ca. 0,28). Mangler værket
  olieprisen, spørger *Tilføj enhed* om den og opretter den sammen med enheden. Valideringen kræver olieprisen og en
  CO₂-pris, som modellen og modelscriptet gør — i browseren og i den betroede logik i begge udgaver (fælles vektorer).
  Værksarket bærer oliekedlen (typen i Anlaeg, prisen i rækken *fyringsolie*; en anden CO₂-faktor end scriptets står i
  fanen *Start og drift*). I Analyser hedder enheden *oliekedlen*, og olieprisen er en brændselspris i knappen
  *Hvor følsom er økonomien for brændselsprisen?*. CO₂-opgørelsen er modellens egen og tæller olien med.
  Målt: Andeby med en oliekedel på 20 MW i stedet for gaskedlen, 5.–6. januar 2026: **1.083.242,38 kr.** direkte med
  `run_case.py`, ad appens bestillingsvej (timefil og KPI-fil ens byte for byte) og gennem hele arbejderkæden;
  5.–16. januar: 4.001.969,31 kr. ad alle tre veje (`noter/maaling_model_939228a.md`).
- `tjek_trofasthed.py` [5] holder appens enhedstyper, brændsler, CO₂-faktorer og priser op mod modelscriptets egne
  tabeller (modelspejlets `vaerksark_typer`). Før var gaten grøn med en app, der ikke kendte en ny enhedstype.
- `skabelon.spec.ts`: eksporten er bundet til selve skabelonfilen (etiketterne i Priser, hvert stilindeks, velformet
  XML, præcis én valgt fane). Rundturs-beviset har varianten `andeby_olie`.
- **Forslag om længere tidsgrænse**: stoppede en af et pars kørsler på solverens tidsgrænse, og er usikkerheden mindst
  10 % af forskellen (eller ukendt), er første næste skridt i anbefalingen en ny kørsel med længere tidsgrænse — med
  den nuværende grænse, appens loft (3.600 s) og et link til scenariet. De 10 % er appens egen antagelse. En færdig
  kørsel, der stoppede på tidsgrænsen, får mærket *Stoppet på tidsgrænsen* i kørselslisten, i Scenarier-oversigten og
  på scenariets side, som også viser usikkerheden.
- **Rækken *Alle lagre*** i lagertabellen i en sammenligning, og et forbehold i kortene *Lager* og *Intervaldispatch*:
  med flere lagre er fordelingen mellem dem ikke entydig. `bevis_app_vej.py` kræver fortsat byte-lighed (objektiv,
  `_hourly.csv`, `_kpi.csv`); er timefilerne ikke byte-ens, er casen en `FORSKEL`, og beviset skriver en diagnose af,
  om kun fordelingen mellem lagrene afviger — summen over lagre af niveau, netto, opladning og afladning, med endelige
  tal og komplette serier (`viden/vaerktoej/lagersum.py`, modprøver i `test_trofasthed.py`). Diagnosen giver ikke en
  bestået case. Målt 23. november 2026: beviset er byte-ens for Andeby i begge januarvinduer.
- Kørslens side advarer, når modelkoden eller df-data ikke er hentet som zip af regnemotoren (tomt
  `model_zip_sha256`/`data_zip_sha256`). En adresse, der ikke findes (`#/findes/ikke`), giver en besked i stedet for
  stille at vise Konfiguration.

### Ændret
- **Hvornår en differens er et resultat.** Et par vises kun som godt eller dårligt — virkningsfarve, grønt mærke,
  "billigere/dyrere", en anbefaling — når det er direkte sammenligneligt. Det kræver nu også **samme værksrevision**
  (appens egen antagelse; før en note). Ellers står tallene side om side med grunden først. Par på tværs af
  værksrevisioner forsvinder derfor fra *Anbefalinger*; kør referencen igen ved den nye revision.
- **Sammenligningssidens roller følger ændringen, ikke rækkefølgen i linket.** Scenariet er den kørsel, der bærer
  ændringen i forhold til værket; `#/analyser/sammenlign/<a>/<b>` betyder ikke længere altid "a er referencen".
  Siden siger, når rollerne er omvendt af valget, og *Byt reference og scenarie* vises kun, når ingen af kørslerne
  peges ud.
- **Intet årstal af en kortere periode.** Anbefalingen viste Δ × 365 / døgn for perioder på 7–364 døgn (12 januardøgn
  i Andeby blev til "ca. 715.000 kr." om året). Nu vises kun periodens beløb; et årstal står der alene, når perioden
  selv er mindst 365 døgn. Reglen og teksterne står i `viden/anbefalingsregler.json` (`aarstal`).
- **"Gentagelse"** kræver nu samme periode, ikke kun samme værk og navn, og mærket afhænger ikke af, hvilket par der
  blev kørt først. Perioden står ved scenariets navn i kørselslisten og i Scenarier-oversigten.
- **CO₂-udledningen vises som *ikke opgjort***, når en tændt enhed med fossilt brændsel (naturgas, fyringsolie) har
  produceret varme med emissionsfaktor 0 — som Billund-casene, hvor CO₂-omkostningen ligger i gasprisen. Før stod
  der "0 t". Appen gætter ingen faktor; økonomien er uændret (egen antagelse, `doc/TROFASTHED.md` §5).
  En enhed har produceret, når produktionen er over 0 *eller* den har mindst ét driftsinterval (modellen afrunder
  produktionen til 0,1 MWh, så en oliekedel med 0,04 MWh og én driftstime står med 0,0 MWh). Mangler tallene —
  ingen nøgletal for enheden, eller kørslens frosne input kendes ikke — står der *ukendt* med sin egen forklaring.
- **README-mærket i kørselslisten** følger referencens egne modelversioner: en Spor A-kørsel ved `90fb16e` eller
  `939228a` genkendes nu som README-referencen 5.204.555, og en gammel ved `eef950a` gør det ikke længere. Pinnens
  df-data (`106b9fc`, 26. oktober 2026) er en kendt commit.
- Begrundelsen ved *Kan ikke afgøres* siger, om det er solverens tolerance eller væsentlighedsgrænsen, der binder
  (eller begge); et gab over 0 og under 1 kr. skrives "< 1 kr." i stedet for "0 kr.". Knappen i *Nyt scenarie* hedder
  *Bekræft og kør scenariet*, når referencen genbruges.
- **Værksarkets skabelon ved `939228a`**: Priser har fået rækken *fyringsolie* (række 10), så CO₂ og alt under er
  rykket én række ned, og filen er nu skrevet direkte af openpyxl (før gemt af LibreOffice). Eksporten skriver i de nye
  rækker (ét sted: `PRISER_RAEKKER`), og Excel-skriveren bærer begge XML-former. Målt: `tjek_eksport_rundtur.py` 11
  værker, 0 fejl.
- **Referencetal**: README's Spor A-anker er regnet igen efter spotrettelsen (5.204.555 kr.; før 5.069.729). En
  reference kan nu bære sin egen liste af modelversioner (`regnet_ved`): Spor A måles ved `90fb16e` eller `939228a`, de
  fire øvrige README-tal stadig ved `eef950a`.
- Gatens undtagelse for modelforfatterens kontaktlinje i skabelonen peger på arkets XML (`offentlig/regler.json`): samme
  linje og samme regel som før, kun stien er flyttet med den nye skabelon.
- `PYTHONUTF8=1` er ikke længere nødvendig for modellen (0.10.0 læser selv UTF-8). Den sættes stadig: den skader ikke,
  og en kørsel ved en ældre pin kræver den på Windows.
- Vektorerne `skema/vektorer/fra_ts_testene` er optaget igen (to tilfælde fra runde 14c manglede).

### Rettet
Fundene fra den uafhængige test 18. november 2026 (appen ved `251aa93`). Beregningen var rigtig; fejlene lå i
præsentationen og i datahåndteringen omkring kørslerne.
- **Kørsler, der ikke kan sammenlignes, blev vist som et grønt resultat.** Sammenligningssiden farvede Δ
  driftsomkostning og satte mærket "Større end tolerancen" for to kørsler med hver sin periode, sit værk, sin
  opløsning, df-data, modelversion eller sit gab; advarslen stod i sjette kort. Samme fejl i kandidatlisten ("X kr.
  billigere end denne"), på scenariets kørselskort og i Scenarier-oversigten, som også viste et ΔRef fra en ældre
  kørsel ved siden af status "Fejl".
- **Scenarier og Analyser kunne dømme samme par forskelligt** (kodegennemgangen af runde 15). Scenarier havde sin
  egen regel: to ukendte felter talte som ens, og perioden blev sammenlignet som tekst, så et par uden kendt
  opløsning, pins og gab fik grønt mærke dér og "Kan ikke afgøres" i Analyser. Begge områder spørger nu den samme
  dom over kørslens frosne profil (rækkens egne felter, manifestet og det frosne input — aldrig scenariets levende
  felter). Kendes et nødvendigt felt ikke for begge kørsler, er dommen *kan ikke afgøres*: ingen farve og intet
  "billigere/dyrere", men heller ikke "kan ikke sammenlignes". Sammenlignelighedskortet påstår ikke "samme
  værksrevision", når revisionen ikke kendes, og vandfaldets fodnote nævner kun rød, når trinene er farvet.
- ***Scenariet fortalt* kunne fortælle den anden kørsel end nøgletallene.** Var kørslen, der bærer ændringen, valgt
  som reference (vejen fra kandidatlisten på referencens side), sagde teksten "dyrere" og nøgletallene "mindre end
  referencen" på samme side. På scenariets side kunne referencen blive fortalt som scenariet.
- **En knaps skabelon kunne vende brugerens reference og fortegnet** (kodegennemgangen af runde 15). I et værk med
  tanken slået fra blev scenariet "slå tanken til" læst som *Hvad er tanken værd?* vendt om: kørslen med ændringen
  blev reference, og ΔRef fik modsat fortegn. Rollerne fastlægges nu af parret (scenariets egen reference), ellers af
  den kørsel, der alene bærer ændringen, ellers af valgets rækkefølge; en skabelon genkendes kun i den retning.
  Kan den ikke genkendes, gives ingen anbefaling, men tal og fortegn følger det valgte par. På scenariets side
  fortælles historien i sidens roller, også når det er referencen, der bærer ændringen.
- ***Information › Referencetal* kunne dømme et ændret grundlag mod README-tallet** (kodegennemgangen af runde 15).
  Siden læste scenariet, som det så ud nu, og dets nuværende antal ændringer, og så hverken på værket eller på
  df-data: en kørsel af en rettet Spor A-case (værk i revision 2) stod som "uden for tolerancen" mod 5.204.555 kr., og
  en kørsel bestilt med en ændring fremstod som ren, når ændringen siden var fjernet fra scenariet. Nu er der én
  kvalifikation pr. README-reference, på kørslens frosne felter, og både *Referencetal* og mærket *README-reference*
  i Analysers kørselsliste bruger den. En uændret kørsel på et grundlag, der ikke er bekræftet som README's, står som
  *kørt på et andet grundlag* uden afvigelse.
- **En afvist bestilling efterlod `Scenarie` og `Bestilling`.** Solprofilens dækning tjekkes nu, før noget oprettes
  (med backendens regel). Bliver en bestilling alligevel afvist, afhænger resten af udgaven:
  - *Lokal udgave:* den betroede logik sletter bestillingen i den samme transaktion, som afviser den — under en lås
    pr. bestilling, kun når kalderen (sessionens bruger) er bestillingens ejer, og kun hvis ingen kørsel peger på
    den — og svarer `ryddet`. Først da arkiverer parflowet de scenarier, det selv nåede at oprette.
  - *Fabric-udgaven:* funktionen kender ikke kalderen (tokenet bærer ingen e-mail) og sletter derfor ikke.
    Bestillingen og scenariet bliver stående.
  - *Begge:* *Prøv igen* genoptager den eksisterende bestilling (før spærrede dens unikke klientnøgle med
    "Bestillingen er allerede sendt"). En teknisk fejl svares som `teknisk` og arkiverer aldrig noget; før blev
    scenariet arkiveret på enhver fejl, og genforsøget efterlod et nyt, tomt scenarie.
- Den skjulte datatabel bag *Δ driftsomkostning pr. par* viste "Scen 0,0 · Ref 0,0" for hvert par; grafen var rigtig.
- **To egne valg stod uklart** (kodegennemgangen af runde 15). Lagerkortene sagde, at fordelingen mellem flere lagre
  "følger casefilens skrivemåde"; det er ikke målt, og de siger nu, at årsagen ikke er fundet (som
  `doc/TROFASTHED.md` §4b). *Tilføj enhed* og guiden *Nyt værk* mærker skabelonens tal som appens egne forslag
  (*egen antagelse*): for oliekedlen 15 MW, virkningsgrad 0,95, D&V 30 kr./MWh og startomkostning 500 kr.; kun
  CO₂-faktoren er modelrepoets. Tallene står i `doc/TROFASTHED.md` §5.
- `doc/TROFASTHED.md`: "samme timefil" gælder mod appens egen casefil; solprofilens kolonnenavn `mw` (modellens
  `power_mw`) og den ændrede sha256 står som *egen antagelse*.
- **En applås uden svar kunne tælle som tildelt** (efterprøvningen af rettelserne i runde 15, fund I). Den lokale
  udgaves kvotelås kaldte `sp_getapplock` uden at læse returværdien: ved en timeout på SQL Server kunne to
  bestillinger fra samme bruger begge tælle køen. Fabric-udgaven læste en manglende svarrække som tildelt. Begge
  udgaver har nu ét tjek for alle tre låse (kvote, bestilling, arkivets kørselslås): kun et gyldigt, ikke-negativt
  svar er en lås. Kun relevant på SQL Server; sqlite og PostgreSQL er uændrede. Ikke kørt mod en SQL Server.
- **Arkivimporten kunne efterlade en kørsel uden sin `Bestilling`** (efterprøvningen af rettelserne, fund A; kun lokal
  udgave på en delt PostgreSQL- eller SQL Server-database). Importen læste den importerede bestilling og indsatte
  derefter den historiske kørsel; imellem de to kunne ejerens afviste bestilling blive ryddet. Kørselsdelen tager nu
  bestillingens lås — den samme, som bestillingsvejen tager — før bestillingen læses, i sorteret orden ved flere
  bestillinger. Ingen fremmednøgle i denne runde. sqlite kan ikke genskabe kapløbet (én skriver ad gangen); det er
  afprøvet mod en model med READ COMMITTED og ventende låse, ikke mod en rigtig PostgreSQL eller SQL Server.
- **En kollega kunne få en andens bestilling behandlet** (efterprøvningen af rettelserne, fund C). Ejerskabet var kun
  et værn mod sletning: et direkte kald til `startBestilling` med en andens bestillings-id oprettede kørslen i ejerens
  navn og brugte ejerens køkvote. *Lokal udgave:* kun bestillingens ejer (sessionens bruger) kan nu få den behandlet;
  tjekket står før opslaget af en eksisterende kørsel og før frysningen, og en anden får "Bestillingen er oprettet af
  en anden bruger …". *Fabric-udgaven:* uændret — funktionen har intet identitetsgrundlag (tokenet bærer ingen
  e-mail). Begrænsningen står i [`doc/FABRIC.md`](doc/FABRIC.md#det-der-gælder-altid).
- **Beviset sammenlignede et afrundet objektiv** (efterprøvningen af rettelserne, fund H).
  `viden/vaerktoej/bevis_app_vej.py` læste manifestets objektiv, som modellen afrunder til hele kroner, og
  sammenlignede de to filer på de første 16 hextegn af deres SHA-256. Det læser nu modellens uafrundede
  `objective_value` fra `_dispatch.nc` (begge veje skriver den) og sammenligner hele SHA-256; uden et fuldt, endeligt
  objektiv består en case ikke. Scriptet kræver derfor xarray (fra modellens pakker). Målt igen 23. november 2026:
  Andeby 5.–6. januar 2026 giver 866.567,7207319243 kr. ad begge veje, begge filer byte-ens; de 7 cases
  10.–11. marts 2026 er stadig 7 af 7.
- **Et mistet svar kunne give en ekstra kørsel** (efterprøvningen af rettelserne, fund B). Committede serveren en
  kørsel, og svaret gik tabt, glemte *Kør scenariet* sin klientnøgle, og næste klik bestilte en kørsel mere; *Bestil
  en prøvekørsel* oprettede desuden et nyt scenarie pr. klik. Alle tre indgange (også parflowet) beholder nu
  klientnøgle og scenarie, til udfaldet er kendt: et nyt klik sender samme bestilling, og der kommer højst én kørsel.
  Et svar, hvor ingen ved, om kørslen blev bestilt (et afbrudt kald eller en teknisk fejl), siger det — "Vi ved ikke,
  om kørslen blev bestilt — prøv igen" — i stedet for "blev ikke bestilt", og knappen hedder *Prøv igen*. En afvisning,
  hvor bestillingen blev stående (Fabric-udgaven), genoptages ligeledes med samme nøgle. Nøglen huskes i fanen, også
  hen over en genindlæsning af siden (se næste punkt).
- **En redigering kunne kvitteres som en kørsel med de gamle input** (tredje rettelsesrunde, P2-1). Var første forsøg
  nået frem til serveren, uden at svaret kom hjem, og rettede man derefter scenariet, sendte næste klik samme
  bestilling og kvitterede "Kørslen er bestilt" — for kørslen af det gamle indhold. Et forsøg hører nu til brugeren
  og til det indhold, der blev bestilt (et fingeraftryk af det gemte scenarie og værkets revision). Uændret indhold:
  *Prøv igen* genoptager som før, og knappen viser den åbne tilstand, også når siden åbnes igen. Ændret indhold:
  der bestilles en ny kørsel, og blev det gamle forsøg til en kørsel, står det i kvitteringen med kørslens id. Kan
  det gamle forsøg ikke slås op, bestilles intet nyt, før det kan. Forsøget gemmes i fanens `sessionStorage`, så en
  genindlæsning efter et tabt svar ikke længere giver en ekstra kørsel; en anden fane kender det ikke.
- **Et sent svar kunne slette et nyere bestillingsforsøg** (fjerde rettelsesrunde, punkt 1). Var svaret på en
  bestilling stadig undervejs, da man rettede scenariet og bestilte igen (ny nøgle), slettede det sene svar det nyere
  forsøg — også det gemte. Gik svaret på den nye bestilling så tabt, gav næste klik efter en genindlæsning en tredje
  kørsel. Et svar afslutter nu kun det forsøg, der bærer samme klientnøgle som kaldet.
- **Et forældet fingeraftryk kunne give to kørsler af samme indhold** (fjerde rettelsesrunde, punkt 2).
  Fingeraftrykket er det, fanen viste ved klikket; serveren fryser det, der er gemt. Var scenariet gemt i en anden
  fane inden klikket, og gik svaret tabt, så næste klik efter en genindlæsning en "ændring", bestilte en kørsel mere
  med samme indhold og skrev, at den første var regnet med det tidligere indhold. Blev det forrige forsøg til en
  kørsel, sammenlignes det, der nu skal bestilles, med kørslens frosne input (som ved genbrug af en reference: de
  frosne rækker uden pins, og værkets revision). Er det ens, er den gamle kørsel svaret — "Kørslen er allerede
  bestilt" — og intet nyt bestilles. Kun når det frosne input faktisk afviger, bestilles nyt, og kun da nævnes "det
  tidligere indhold". Kan det frosne input ikke hentes, bestilles intet. Er det forrige forsøg endnu ikke en kørsel,
  men uafklaret (kaldet kan stadig nå frem), bestilles heller intet nyt, før udfaldet er kendt — eller man
  udtrykkeligt vælger den nye knap *Bestil ny kørsel*. En endelig afvisning, hvor bestillingen blev stående, er ikke
  undervejs og giver som før en ny bestilling. Gælder *Kør scenariet* og *Bestil en prøvekørsel*.
- **PostgreSQL brugte samme 32-bit låsenøgler på tværs af tre låsetyper** (tredje rettelsesrunde, P3-6; kun den
  lokale udgave på PostgreSQL). Kvotelåsen, bestillingens lås og arkivets kørselslås blev alle taget som
  `pg_advisory_xact_lock(hashtext(navn))` — ét fælles rum, hvor præfikset ikke skiller typerne efter hashing. Ramte
  en brugers kvotenøgle en kørsels nøgle, kunne en arkivimport og en bestilling låse hinanden fast (statisk fundet;
  sjældent). Hver låsetype har nu sit eget låserum (to-nøgle-formen), og hvor flere låse tages på én gang, tages de
  faktiske nøgler sorteret og uden dubletter. Ikke kørt mod en PostgreSQL-server: prøvet mod en optagende forbindelse.
  SQL Server (hele ressourcenavne) og SQLite (`BEGIN IMMEDIATE`) er uændrede.
- **Trofasthedstabellen kaldte værksrevisionen et ubetinget krav** (tredje rettelsesrunde, P3-5). Rækken *Hvornår en
  differens er et resultat* i `doc/TROFASTHED.md` §5 sagde "samme værk og værksrevision" og senere, at en ukendt
  revision kun er en note. Koden følger det sidste. Kravsætningen siger nu, at to forskellige **kendte**
  værksrevisioner spærrer, og at en manglende revision (ældre data) er en oplyst undtagelse — appens egen antagelse.
  Kun ordlyden er ændret; reglen er den samme, og en test binder de to.
- **Fabric og den lokale udgave tolkede en uventet låsekode forskelligt** (tredje rettelsesrunde, P3-4). Svarede
  `sp_getapplock` med en positiv kode ud over de dokumenterede (fx 2), tog Fabric-udgaven det som en tildelt lås
  ("helt og ikke-negativt"), mens den lokale udgave kastede. Begge kræver nu netop 0 (tildelt) eller 1 (tildelt efter
  ventetid); alt andet — også en manglende række — ruller transaktionen tilbage. Ingen kendt vej giver koden 2.
- **Lagerdiagnosen kunne afbryde hele bevisrapporten** (tredje rettelsesrunde, P3-3). Afveg to timefiler, læste
  `bevis_app_vej.py` dem som tekst for at diagnosticere forskellen — uden for fejlgrenen. En timefil med en ugyldig
  UTF-8-byte stoppede derfor programmet før de næste cases og før `resultat.json`. Diagnosen kaster ikke længere:
  casen står som *FORSKEL* (det var den allerede), og rækken får `diagnose.fejl` med navnet på den side, hvis fil
  ikke kunne læses. En fejlet diagnose tæller aldrig som "kun fordelingen mellem lagre".
- **Sammenligningssiden fortalte stadig om en differens ved ukendt dom** (tredje rettelsesrunde, P3-2). Tre steder
  spurgte ikke dommen: rollekortet *Reference og scenarie* viste formlen "ΔRef = scenarie − reference", selv om siden
  intet ΔRef viste; *Sammensætning måned for måned* udpegede den største forskydning i andele ("går fra 40 % til
  60 %") eller erklærede andelene ens; og *Varmeproduktion*, *Balancemarked* og *Lager* havde kolonnerne *Ref* og
  *Scen* uden kørslens egen periode. Ved en ukendt dom er formlen nu væk, sammensætningskortet beskriver de to
  niveauer side om side uden at udpege en ændring, og niveaukolonnerne og de to paneler bærer hver sin periode.
- **Sammenligningen læste værkets tid med en anden grammatik end arbejderen** (tredje rettelsesrunde, P3-1). Står
  værkets `time.start` som `2026-01-05T00:00:00+00` (kort nul-offset), læser arbejderen og modellen det som midnat
  UTC; browseren kunne ikke, så to kørsler på værkets egen tidsblok — en manuel kørsel, et importeret arkiv — fik
  dommen *ukendt* og mistede ΔRef. Omvendt blev 30. februar til 2. marts, hvor arbejderen afviser datoen. Den
  effektive periode udledes nu med arbejderens grammatik; formerne er målt på arbejderen i de fælles vektorer
  (`skema/vektorer/modeltid/former.json`), og browseren prøves mod dem. Bestillingens egen kontrol er uændret.
- **En tidsstoppet kørsel kunne få en fejldom mod README** (tredje rettelsesrunde, P2-6). Om en kørsel var en måling
  af et README-tal, blev afgjort på det ØNSKEDE gab. En Spor A-kørsel bestilt med casens gab, men stoppet på
  tidsgrænsen med et opnået gab på 33 %, stod derfor som *uden for tolerancen* under *Information › Referencetal* og
  som *README-reference* i Analyser. En måling kræver nu en afsluttet løsning inden for casens gab: solveren meldte
  optimal, og det opnåede gab er kendt og inden for casens relative eller absolutte gab. Ellers vises kørslen ved
  siden af README-tallet som *ikke løst til casens gab* med sin solverstatus ("stoppet ved tidsgrænsen; opnået gab
  33 %") — uden afvigelse og uden dom — og den får ikke README-mærket i Analyser. **Følge, man skal kende:** en ældre
  kørsel uden gemt opnået gab eller solverstatus er ikke længere en måling, også når den var optimal. En kørsel med
  et teknisk testnavn (`probe-…`), der er en måling, viser nu *Røgtest* ved siden af *README-reference*.
- **Historien og anbefalingen kunne sige hver sin retning om varmelasten** (tredje rettelsesrunde, P2-5). *Scenariet
  fortalt* kendte alle retninger, men anbefalingen brugte knappens ene sætning — "Målt varmelast i stedet for syntesen
  flytter … et mål for syntesens fejl" — for enhver forskel i varmelast: også med målt reference og syntetisk
  scenarie, og mellem to målte filer, hvor ingen side brugte syntesen. Den effektive varmelast klassificeres nu ét
  sted (syntese → måling, måling → syntese, måling → måling), og historien, anbefalingens sætning og valget af
  knappens skabelon læser alle den. De to nye sætninger er appens egne formuleringer. Parentesen i sætningen er
  forskellen i procent af referencens driftsomkostning (før stod den tom). Faglig lighed afgøres på indholdet: to
  uploads med hver sit id og samme sha256 er samme varmelast og fortælles ikke længere som et skift med en virkning;
  id'erne står fortsat i den tekniske inputvisning.
- **Ubrugte solprofiler kunne gøre et gyldigt par ukendt** (tredje rettelsesrunde, P2-4). To kørsler med samme værk,
  revision, pins, gab og periode kunne have hver sin frosne solprofil, selv om ingen af dem brugte en (værkets aktive
  profilfil var skiftet, og værket har ingen aktiv solvarmeenhed) — og dommen blev *kan ikke afgøres*. En serie, som
  begge kørslers manifest dokumenterer som ubrugt (regnemotorens registrering), indgår ikke længere i dommen;
  tabellen skriver "(bruges ikke)". Kun på begge sider: er serien brugt eller udokumenteret på den ene, er dommen som
  før. Desuden er modelrepoets egen profilfil og den samme fil frosset som tidsserie nu samme kilde, når den frosne
  profilsti og modelversionen beviser det — i dag Andebys `data/solar_andeby_dmi_karup.csv` ved `eef950a`, `90fb16e`
  og `939228a` (`viden/referencetal.json` › `solprofil_sti`, `solprofil_model_commits`). Den korte frosne profil,
  oversigten og kandidatlisten henter, tager derfor også enhedernes profilsti med (filter `endsWith`; ikke kørt mod
  DAB i Fabric). Sammenligningskortet siger nu, HVORFOR en forskel ikke spærrer: valgt i scenariet, ubrugt i begge,
  eller samme fil — før hed alle tre "valgt i scenariet".
- **Samme solprofil på en anden enhed blev dømt som samme kilde** (fjerde rettelsesrunde, punkt 3). Reglen ovenfor
  spurgte kun til hashen. Stod modelrepoets profilfil på én enhed (fx en elkedel), og blev samme fil som værkets
  tidsserie lagt på solvarmeenheden, var dommen *direkte sammenlignelige*, selv om de to kørsler har forskellige
  produktionslofter. De to formater er nu kun samme kilde, når profilen bruges af samme aktive enhed(er) på begge
  sider: de aktive enheder med profilstien i det frosne input over for de enheder, regnemotoren lagde serien på
  (`manifest_json.tidsserier.anvendt.solprofil.enheder`) plus dem, der stadig læser filen. Kan det ikke bevises —
  også for en kørsel uden manifestets registrering — er dommen *kan ikke afgøres*, og kortet siger hvorfor. Den
  korte frosne profil henter derfor også enhedernes `enabled` (filter `endsWith`; ikke kørt mod DAB i Fabric).
- **Analysers kopi af README-referencerne var forældet** (fundet i tredje rettelsesrunde). De to Andeby-referencer
  fik i anden rettelsesrunde deres egen solprofil (`solprofil_sha256`), men den genererede kopi, Analysers
  kørselsliste læser (`sammensaetning.data.ts`), blev ikke bygget igen. En Andeby-kørsel med casens egen solprofil
  frosset som tidsserie var derfor en måling under *Information › Referencetal* og "kørt på et andet grundlag" i
  Analyser. Kopien er bygget igen, og en test binder den til `viden/referencetal.json`.
- ***Målt varmelast* mistede resultatet for værkets egne tidsserier** (tredje rettelsesrunde, P2-3). Parret er en
  syntetisk reference mod et målt scenarie. Referencens udtrykkelige valg af syntesen frøs ingen række, så det frosne
  input ikke kunne bevise valget, og over for en af værkets egne serier blev dommen *kan ikke afgøres* — uden ΔRef og
  anbefaling. Valget fryses nu som `_koersel.tidsserie.varmelast = "syntetisk"` i begge udgaver: samme række, som den
  manuelle vej altid har skrevet, og som arbejderen læser som "ingen tidsserie" — intet nyt rækkeskema og intet nyt
  format hos arbejderen. Ikke sammen med en af modelrepoets varmelastfiler (dér bruger arbejderen filen, og filen er
  beviset). Arkivets tjek og visningerne læser rækken som "ingen tidsserie"; før afviste arkivimporten en kørsel med
  den række ("mangler id eller sha256"), og kørselslisten skrev "Målt · tidsserie ukendt" for den.
  **Følger, man skal kende:** ældre kørsler uden rækken forbliver *kan ikke afgøres* over for en serie, og en ældre
  syntetisk reference genbruges ikke til et nyt par — der bestilles en ny, som bærer beviset. To forskellige af
  værkets egne serier over for hinanden er fortsat *kan ikke afgøres*. I Fabric virker det først, når Functions er
  udrullet; et arkiv med rækken afvises af en ældre Functions-udgave med en læselig besked.
- **Et kort opslagssvigt kunne udløse en ekstra kørsel** (tredje rettelsesrunde, P2-2). Et genforsøg slår den
  eksisterende bestilling op på klientnøglen. Fejlede netop det opslag et øjeblik, blev svaret til "Bestillingen er
  allerede sendt", nøglen blev skiftet, og næste klik bestilte en kørsel mere; parflowet arkiverede desuden det
  scenarie, det selv havde oprettet. Et opslag, der fejler teknisk — eller svarer tomt i modstrid med databasens
  unikhedsfejl — er nu *uafklaret*: samme nøgle næste gang, og intet arkiveres. Det samme gælder et kald til
  `startBestilling`, der afvises, efter at bestillingen er oprettet. Kun bekræftet fravær (rækken blev aldrig oprettet,
  eller nøglen er en andens) og serverens udtrykkelige `ryddet` giver en ny nøgle.
- ***Scenariet fortalt* kunne sige det modsatte om varmelasten** (efterprøvningen af rettelserne, fund G). En
  reference med målt varmelast og et scenarie med syntesen blev fortalt som "bruger vi målt varmelast (–) i stedet for
  syntesen", og to tidsserier med samme navn som "samme input". Historien bærer nu seriens id og sha256 frem til
  teksten, som formulerer alle retninger: syntese → måling, måling → syntese og serie → anden serie, med seriernes
  navne (og deres sha256, når navnene er ens eller ukendte). Det samme gælder modelrepoets varmelastfiler.
- **Periode og datagrundlag kunne give en fejlagtig grøn dom** (efterprøvningen af rettelserne, fund D).
  - *Perioden.* Modellen har to regler: scenariets slutdato er hele døgnet (til kl. 23 UTC), værkets egen `time.end`
    som bar dato er midnat. Sammenligningen udvidede begge til kl. 23, så et værk med `time.end: 2026-01-06` og et
    scenarie med slutdato 6. januar (25 mod 48 timer) stod som samme periode. Perioden udledes nu af kørslens frosne
    input med arbejderens egen regel, ens i Scenarier og Analyser; modellens manifest bærer kun datoer og er kontrollen.
    Kan perioden ikke udledes af det frosne, er dommen *kan ikke afgøres*.
  - *Varmelast og solprofil.* Blev en anden tidsserie gjort aktiv på værket mellem to kørsler, skiftede den frosne
    seriehash uden at værksrevisionen gjorde det, og parret fik grønt mærke og ΔRef. De to kørslers frosne varmelast og
    solprofil holdes nu op mod hinanden. Et udtrykkeligt scenarievalg, som det frosne input kan bevise (en af
    modelrepoets varmelastfiler), er parrets ændring og spærrer ikke; ellers er dommen *kan ikke afgøres*.
    **Følge, man skal kende:** det frosne input viser i dag ikke, om en af værkets egne tidsserier er valgt i scenariet
    eller arvet fra værket. Et par, hvor scenariet bevidst bruger en anden af værkets egne serier (fx *målt mod
    syntetisk varmelast* på et værk med uploadet varmelast), står derfor som *kan ikke afgøres* uden ΔRef, indtil
    frysningen bærer valgets oprindelse. Par med modelrepoets varmelastfiler (Billund) er uændrede.
  - *Scenarier* dømmer på de frosne input: scenariets side bruger dem, den allerede henter, og oversigten og
    kandidatlisten henter en kort frossen profil (kørslens egne rækker og værkets tidsblok). Oversigtens fodtekst
    kalder ikke længere en ukendt værksrevision et krav.
- **Sammenligningssiden viste differenser og farver ved en ukendt dom** (efterprøvningen af rettelserne, fund E).
  *Δ driftsomkostning* viste stadig et tal under mærket "Kan ikke afgøres"; vandfaldets fodnote sagde "op = dyrere";
  *Varmeproduktion pr. enhed*, *Måned for måned* og *Lager* spurgte slet ikke dommen, så farvevalget (Retning eller
  Heatmap med rød/grøn) kunne farve et ΔRef efter fortegn; og balancekortet sagde, at kørslerne "afviger" i en
  modelversion, der blot ikke kendes. Alle kort spørger nu samme dom. Ved *kan ikke afgøres* står de to kørslers tal
  side om side med hver sin periode — uden afledt Δ, uden retningsfarve, uden prisord og uden vandfald — og
  balancekortet siger, hvad der mangler. Ved *ikke direkte sammenlignelige* er ΔRef neutralt, og farvevalget er slået
  fra. Kortet *Kan de to kørsler sammenlignes?* viser også varmelast og solprofil.
- **En kørsel på en anden varmelast kunne blive målt mod README-tallet** (efterprøvningen af rettelserne, fund F).
  En af værkets tidsserier gjort aktiv fryses i kørslen uden at stå som en scenarieændring, og README-kvalifikationen
  læste kun scenariets varmelastfil: en Spor A-kørsel på en anden varmelast stod som "uden for tolerancen" under
  *Information › Referencetal* og med mærket *README-reference* i Analyser. Kvalifikationen holder nu kørslens frosne
  varmelast og solprofil op mod referencens grundlag, før en afvigelse regnes; ellers står kørslen som *kørt på et
  andet grundlag* med grunden. De to Andeby-referencer bærer den målte hash af casens egen solprofil
  (`viden/referencetal.json`). Målingen går desuden forud for navnereglen for røgtests, og kun en færdig kørsel kan
  være en måling — så *Referencetal* og kørselslisten altid placerer samme kørsel ens.

## [Ikke udgivet] — 0.4.0

Model **`90fb16e`** (før `eef950a`), df-data **`106b9fc`** (uændret). **Tallene kan ikke sammenlignes med før:** modellen
regner nu spotprisen som middel af timens fire kvarterer, hvor den før tog timens første kvarter (modelrepoets `5021a5e`).
Det ændrer alle kørsler, der omfatter perioden fra 1. oktober 2025; perioder før er uændrede (målt: Andeby 4.–5. august
2025 giver 7.688,88 kr. ved begge versioner). Andeby 5.–6. januar 2026 uden balancemarked: **866.567,72 kr.** (før
867.031,23). Fabric for modelskiftet: `deploy.py kode` og `deploy.py koer fjv_importer_vaerker`
([`doc/FABRIC.md`](doc/FABRIC.md#opdatér-en-eksisterende-installation)); versionens øvrige trin står under punkterne.

**Skemaversion 2 — kræver migrering** (runde 14b). Et værk med mange enheder og balancemarked kunne regnes, men ikke
gemmes: én time fyldte mere end databasens 4.000 tegn (målt i Fabric: 17 enheder 4.002 tegn; 40 elenheder ca. 21.000).
Resten af timen står nu i den nye tabel `KoerselTimeDel`, og intet tal ændres eller afrundes. Ingen kodning inden for
4.000 tegn kunne bære 40 enheder, og `NVARCHAR(MAX)` kan DAB ikke bruge (`noter/maaling_timebredde_r14b.md`). Kørsler og
arkiver fra før læses uændret. **Lokal udgave:** `python -m fjernvarme_app migrer --data <mappe>` én gang (SQLite-filen
kopieres først). **Fabric:** `rayfin-db-apply`. I en installation med skemaafvigelsen (409) virker det først, når
afvigelsen er løst (fremgangsmåden står i [`doc/FABRIC.md`](doc/FABRIC.md#skemaafvigelse-409-schema-drift-detected));
indtil da kan koden udrulles med deltrinene. Så afvises kun brede værker, og beskeden siger
hvorfor ([`doc/FABRIC.md`](doc/FABRIC.md#opdatér-en-eksisterende-installation)).

### Tilføjet
- Farvestyring i tabellerne med Δ-tal (kørsel og sammenligning): *Ingen*, *Retning* og *Heatmap*, med farver efter
  IBCS-polaritet og WCAG AA-kontrast. Arbejdet foregår på grenen `runde9/heatmap`.
- Sammenligningen har kortet **Sammensætning måned for måned**: Ref og Scen som små multipler på samme skala med
  enhedskulører og varmebehov, og en tabel med rækkegrupperne Reference og Scenarie (runde 11). Det står før
  ΔRef-kortet *Måned for måned*, som er uændret bortset fra afgrænsningen "ΔRef = Scen − Ref".
- Vælgeren **MWh · % af total** på sammensætningen (kørsel og sammenligning): under % af total er hver søjle 100 % —
  enhedens andel af månedens (eller hele periodens) produktion; tooltip viser både energi og andel. Huskes pr. bruger.
- Farvevalget i et kort gælder nu også kortets variansgraf (ΔRef-søjler og ΔRef%-nåle): Retning og Heatmap tegner dem i
  farvesættets farver; `Ingen` er uændret IBCS (`app/IBCS.md` AF7).

- **Eksportér værksark (.xlsx)** (runde 12): et værk som modelrepoets egen `vaerksdata_skabelon.xlsx` udfyldt i
  browseren (begge udgaver; fflate 0.8.3, MIT). Listen "ikke med i arket" vises før download. Genupload af arket
  genkendes (skjult ark `_app`): diff før bekræftelse, og arket gemmes som **ny revision af samme værk** — kun
  forskellen mellem modelscriptets læsning af appens nye eksport og af arket. Konflikt ved en nyere revision; intet
  gemmes uden ændringer. Gaten har trinnet *eksport rundtur* (`viden/vaerktoej/tjek_eksport_rundtur.py`).
- Rettet efter Codex' review K11 (runde 12b), før udgivelse:
  - Importen binder selv arket til værket i sin transaktion: markeringen (format 2) bærer værkets *grundlag* og de
    erklærede afvigelser, og basis skal være værkets eksport. Et ark fra et andet værk eller en forfalsket basis afvises.
  - Objektnavne, modelscriptet normaliserer (`halm__kedel` -> `halm_kedel`), føres tilbage til værkets objekt;
    sammenfald nægtes ved eksport og afvises ved import. Nye enheds- og tanknavne skal være slug-faste.
  - En tidsserierettelse via genupload er en revision (Aendringslog `tidsserie.<rolle>`, `forventet_revision`).
  - Upload-kortet binder fil, bytes og analyse med et valg-id; et sent analysesvar ignoreres.
  - Felter, genupload ikke gemmer (årsproduktionen i Timedata!B3, værkets navn …), markeres før bekræftelse.
  - Eksporten oplyser timer, modelscriptet selv udfylder i solprofilen, og nægter kontroltegn og `_xHHHH_`-tekst.
- **Udvidet værksark** (runde 14): det eksporterede ark har tre faner mere, som er **appens egne** — *Start og drift*
  (i drift, tændt ved start, start/stop-logik, CO₂-faktor, idriftsættelsesår og noter pr. enhed; indhold ved start,
  varmetab og slut-som-start pr. tank), *Balancemarked* (hele `balancing`-blokken og enhedernes budfelter) og *Øvrige
  felter* (hvert resterende felt med sti, værdi og forklaring fra feltkataloget). Modelrepoets skabelon og
  `scripts/vaerksark_til_yaml.py` bruges uændret og læser ikke fanerne; importen lægger deres værdier oven på
  scriptets læsning (`fabric/fjv/arklag.py`) — ved upload som nyt værk og ved genupload som revision — og validerer
  hver værdi som en redigering i appen (feltkataloget, typen, modellens minimumskrav). Egen antagelse:
  [`doc/TROFASTHED.md`](doc/TROFASTHED.md#5-egen-antagelse--hvor-appen-bevidst-afviger-eller-tilføjer).
  - Listen "ikke med i arket" er målt gået fra 71–106 felter pr. katalogværk til 0 (Billund-værkerne) og 1 (Andeby:
    solprofilens sti). Slåede-fra enheder og tanke står nu i Anlaeg med "i drift: nej".
  - En række i *Øvrige felter* kan være betinget (*kun hvis modelscriptet giver*): den viger for en rettelse i
    modelrepoets faner, og importens log siger det. Appens faner kan ikke tavst skjule en celle.
  - Revisionssporet: et nyt værk fra et ark med appens faner er **revision 2** (revision 1 er modelscriptets læsning),
    og hvert felt fra fanerne bærer kilden som kommentar. Markeringen `_app` er format 3 og bærer tallenes skrivemåde
    (96 mod 96,0); et ark i format 2 afvises som revision med en klar besked og importeres som nyt værk som før.
  - Gaten (`tjek_eksport_rundtur.py`) uploader hver eksport som nyt værk gennem importens egen kode og kræver det
    oprindelige værk blad for blad (bortset fra en eksplicit, begrundet liste) og samme `run_case`-objektiv, også med
    balancemarked. Nye fælles vektorer: `skema/vektorer/arklag/celler.json` (en celle som `vaerdi_json`).
  - Ingen skemaændring. Fabric: `deploy.py kode` (nye motormoduler og `felt_katalog.json` ved motoren), `deploy.py
    notebook` (kun dokumentationscellen i `fjv_importer_vaerksark` er ændret) og frontend (`rayfin up`); ingen `db apply`.
- **Værksarket efter brugertest og review** (runde 14, rettelser): en tom celle i appens faner betyder nu, at appen ikke
  rører feltet (modelscriptets værdi); `(findes ikke)` betyder, at feltet ikke sættes. Ny forreste fane *Læs først* med
  værkets identitet og stederne, hvor modellens faner ikke viser det, modellen bruger. Nettilslutning og modelperiode i
  blokken *Værket* i *Start og drift*; danske lister med koden i parentes; stien til højre i *Øvrige felter*; advarsel
  ved start/stop-logik nej med startomkostning; *Opret som nyt værk i stedet* ved upload og en tom skabelon med appens
  faner. Importen afviser en formel uden gemt resultat og en celle uden for regnearkets grænser, læser kun eksisterende
  rækker og har egne ressourcegrænser (Codex' review, fund 1–2), og kontrollen af basis dækker de felter, appens faner
  kan gemme (fund 3).
- **Højlydt import af værksarket** (runde 14, gælder også ark uden appens faner): en række i Anlaeg med navn, men uden
  type (eller omvendt, eller kun tal), en tank uden volumen eller under de seks tankrækker og et målepunkt under
  varmepumpens tabel afviser importen med rækkenummer — modelscriptet springer dem over uden besked (målt: otte af et
  værks 17 enheder forsvandt). Importens log advarer, når hver styrbar enhed står til slukket ved start: uden tank kan
  værket ikke dække den første time (scriptet skriver `initial_status: 0`).
- **Backup og flytning** (runde 13, `#/scenarier/arkiv`): scenarier og kørsler eksporteres til Excel og genimporteres
  tabsfrit — som backup og som vejen fra en testinstallation til produktion. Én .xlsx pr. scenariefamilie (et
  scenarie og dets reference) eller alt som .zip med manifest; ark *Læs mig*, ét ark pr. tabel med danske
  overskrifter, tid i dansk tid og UTC, skjult `_manifest` med rækketal og sha256 pr. tabel. Genimporten viser en
  forhåndsvisning, er idempotent på id, viser konflikter uden at overskrive, afviser et rettet arkiv og skriver en
  kørsel som historisk kørsel (markeret *importeret fra arkiv*). Ny Function `importerArkiv` (Fabric) og samme forløb
  i den lokale server (`logik/arkiv.py`, bundet af `skema/vektorer/arkiv/`). Ingen skemaændring.
  Fabric: deploy Functions og frontend (`rayfin up`); ingen `db apply`.
- Arkivet rettet efter Codex' review K10 (runde 13b, formatversion 2 — arkiver fra før kan ikke læses): et scenarie skrives
  sammen med sine ændringer; en kørsel skrives først, når dens rækker har arkivets antal og indhold (sha256 pr. undertabel)
  under en lås pr. kørsel, og en eksisterende kørsel er kun "findes", hvis dens rækker også passer; eksporten tæller hver
  tabel i databasen (ny Function `arkivTal`) og tjekker `input_hash`; tidsserier matches på rolle og sha256; delene deles
  efter bytes; afledte kolonner er entydigt kodet. Tal arkiveres med dobbelt præcision (ca. 15–17 betydende cifre), som
  appen læser dem; har en databaseværdi flere cifre (skrevet udefra med SQL), arkiveres den afrundede værdi (runde 13c).
  Function'en sender decimaler som ren decimaltekst uden eksponent (`1e-7` -> `0.0000001`), og den lokale udgave stopper
  ved en fejlet `sp_getapplock` (returkode < 0).

### Ændret
- **Modelversion `90fb16e`** (spot midles over timens kvarterer). En time, der kun har to eller tre kvarterpriser, stopper
  kørslen med en dækningsfejl; arbejderens hjælpetekst og appens råd siger det. Information › Data og fodnoten i *Data i
  denne kørsel* følger kørslens modelversion: kørsler ved `eef950a`/`b49aeb0` beholder "timens første kvarter".
- Modelrepoets README-tabel, `doc/` og rapport v4 er ved `90fb16e` stadig regnet før spotrettelsen (modelrepoets
  README.md:20-27). Information › Referencetal, Budstrategi og METODE §7 viser dem som det og sætter vores egne målinger
  ved `90fb16e` ved siden af. Sammenligningen *README mod Fabric* tæller fortsat kun kørsler ved `eef950a`, den version
  README-tallene er regnet ved (`viden/referencetal.json` › `model_commit`, `regnet_ved`). Billunds rullende år og Andeby
  helår med balancering nåede ikke optimum lokalt (gab 2,59 % og 0,13 %) og er ikke nye referencetal.
- Demo-scenarierne (`viden/demo_scenarier.json`) har objektiver og differenser ved `90fb16e`; tallene ved `eef950a` står
  under `koersel_status_eef950a`. Mængder (MWh, CO₂, balanceindtægter) er ikke målt igen.
- Scenarielisten (`#/scenarier`) har ikke længere farvevalg eller heatmap: ΔRef står som almindeligt tal med fortegn.
- Navnet på en kørsels tidsserie slås op på sha256, når id'et ikke findes i installationen (importerede kørsler).
- `uploadVaerksark` tager en valgfri tredje parameter `basisBase64`, og `upload_vaerksark`-anmodningen et valgfrit
  `basis_sha256` (KONTRAKT §6d). Intet skemaskift. Fabric: `deploy.py kode` (fjv), `deploy.py notebook`
  (fjv_importer_vaerksark) og `rayfin-up` (Functions + frontend).

## [0.3.1] — 2026-10-27 — oprydning og dokumentation før offentliggørelse

Ingen ændring i beregninger, skema eller pins. Fabric: intet at gøre.

### Tilføjet
- [`doc/TROFASTHED.md`](doc/TROFASTHED.md): til modellens forfatter — pinnen, modelspejlet, trofasthedstesten, beviset
  og listen over appens egne antagelser.
- `viden/vaerktoej/bevis_app_vej.py`: gentag beviset *appens vej = `run_case.py`* for alle cases med én kommando.
- [`doc/EGNE_DATA.md`](doc/EGNE_DATA.md) (værksark, i appen, SQL, CSV), `CLAUDE.md`, `CONTRIBUTING.md`, denne fil,
  skærmbilleder i README og `noter/` til udviklingsnoter.

### Ændret
- README omskrevet i modelrepoets form med kom-i-gang for den lokale udgave.
- `FABRIC.md` og `SYNKRONISERING.md` flyttet til `doc/`; `doc/FABRIC.md` gennemgået mod den seneste udrulning
  (logins, `fab` ≥ 1.7.0, `az` + `sqlcmd`, opdatering af en eksisterende installation).
- `LICENSE` nævner IBCS-komponenternes licens og varemærket IBCS®.
- `app/scripts/k2_live.mjs` hedder nu `bestilling_live.mjs`.

### Fjernet
- `app/scripts/tjek_hash.py` og `probe.mjs e2e`: brugte Functions, der er fjernet; hash-definitionen er
  `fabric/fjv/byg_case.py`.
- `app/docs/db_skema.md` (en måling fra første udrulning) er flyttet til `noter/`.

## [0.3.0] — 2026-10-27 — trofasthed mod modelrepoet

Model `eef950a`, df-data `106b9fc` (uændret). Fabric: `deploy.py kode`, `deploy.py notebook`, `rayfin-up`,
**`deploy.py koer fjv_importer_vaerker`** (repoværkerne stod ved `b49aeb0`).

### Tilføjet
- Modelspejlet (`viden/modelspejl.json`, genereret af `byg_modelspejl.py` fra modelrepoet ved pinnen) og
  trofasthedstesten i gaten (11 kategorier) med 10 modprøver, der skal gøre gaten rød.
- Konfiguration › værk: kortet *Modelrepoet* med afdrift felt for felt; kilden står under hvert felt.
- `deploy.py pins`: udrulningen skriver motorens pins i `dbo.Motors` og læser dem tilbage.

### Ændret
- En ny kørsel af et repoværk bruger casens egen kommando som standard (balancemarked og målt varmelast som i
  README); afvigelser står som *egen antagelse*.
- "Nyt værk" skalerer varmelasten med modelrepoets regel `f = round(G/100, 4)` med Pythons afrunding (før G/105,52).
- Den registrerede varmelastfil pr. case følger modelrepoets kommando for netop casen.
- Community `--demo` bringer et uændret repoværk op til casefilen ved pinnen.

### Rettet
- Arbejderen afviser en kørsel, hvis de frosne pins ikke er den motor, der regner den (første bestilling efter en
  motoropgradering kunne regne med det forrige mærke).
- `installation.py rayfin-up` slutter med exitkode 1, når Rayfin melder en fejl og selv slutter med 0.
- `app/rayfin/functions/host.json` er committet (en frisk klon kunne ikke udrulle Functions).

## [0.2.0] — 2026-10-27 — modellen til eef950a og IBCS

Model **`eef950a`** (før `b49aeb0`), df-data **`106b9fc`** (før `392992c`). **Tallene ændrer sig:** lagerets første
time følger nu lagerbalancen, og en aktiveret MWh værdisættes uden spotprisen. Andeby 5.–6. januar 2026:
**867.031,23 kr.** (før 844.727,28).

### Ændret
- Analyser og Scenarier følger IBCS® Standards: scenarie massivt, reference omridset, ΔRef = scenarie − reference,
  fælles skala pr. enhed på en side (`app/IBCS.md`).
- Referencetal, dokumentation og kredit følger modelrepoets nye README ("Billund Varme").

## [0.1.0] — 2026-10-19 — første version

Model `b49aeb0`, df-data `392992c`.

- Én kerne og to udgaver: **Fabric** (Fabric App med SQL-database og en Python-notebook som regnemotor) og **lokal**
  (Python-server med SQLite eller egen database). Samme sider, skema og regnemotor.
- Dokumentation, information, konfiguration af værker med revisionsspor, analyser, scenarier med bestilling og
  sammenligning, værksark- og CSV-upload, værkspakker.
- Kredit til modellen og datarepoet i begge udgaver; gaten (`scripts/tjek.py`) stopper organisationsspecifikke værdier.

[Ikke udgivet]: https://github.com/DinSHS/fjernvarme-businesscase-app/compare/v0.3-trofast...HEAD
[0.3.1]: https://github.com/DinSHS/fjernvarme-businesscase-app/compare/v0.3-trofast...HEAD
[0.3.0]: https://github.com/DinSHS/fjernvarme-businesscase-app/compare/v0.2-ibcs-eef950a...v0.3-trofast
[0.2.0]: https://github.com/DinSHS/fjernvarme-businesscase-app/compare/v0.1-foer-ibcs...v0.2-ibcs-eef950a
[0.1.0]: https://github.com/DinSHS/fjernvarme-businesscase-app/releases/tag/v0.1-foer-ibcs
