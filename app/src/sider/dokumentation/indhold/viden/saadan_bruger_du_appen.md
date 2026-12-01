# Sådan bruger du appen

Arbejdet går i tre trin: find et værk under **Konfiguration**, stil et spørgsmål under **Scenarier**, og
læs svaret under **Analyser**. **Information** og **Dokumentation** er opslag.

## 1. Konfiguration og værkerne

**Konfiguration** viser alle værker: Andeby (et fiktivt referenceværk) og Billund-værkerne fra
rapport v4. Værkets kode er skrevet med små bogstaver, fx `billund_spora` for casefilen
`billund_sporA.yaml`. (Kilde: KONTRAKT §3.1)

Et værk har faner: Enheder, Lagre, Priser og afgifter, El og tarif, Balancering, Varmelast,
Tid, data og solver, Meta, samt Revisionslog, Ændringer siden kørsel og Kildefil. Ved hvert
felt står en dansk forklaring og enheden. Felter markeret **[BEKRÆFT]** er antagelser, som ingen
har besluttet; de skal erstattes med jeres egne tal. (Kilde: cases/andeby.yaml:43-46)

### Ret et værk

Tryk "Redigér", ret felterne på tværs af faner, og tryk "Gem". Ændringerne gemmes samlet med revisionsspor: hvem,
hvornår, gammel og ny værdi. Har en anden gemt imens, afvises din ændring, og dit udkast bevares.
(Kilde: KONTRAKT §3.3b)

### Jeres eget værk

Tryk "Kopiér værk" på Andeby og ret kopien. Gå felterne igennem i den rækkefølge, Andeby selv anbefaler: data
(klimaområde og priszone), tid, varmelast, enheder, lagre, priser, el og tarif, og til sidst balancemarkedet.
(Kilde: cases/andeby.yaml:16-40)

### Værkets egne data

Under fanen **Tidsserier** ligger værkets egne tidsserier, fx målt varmelast og målt solvarme. Træk en CSV-fil ind,
vælg rolle og om tidsstemplet er timens *start* eller *slut*, se de første rækker og tryk upload. Filen tjekkes straks
(kolonner, enhed, opløsning, dækning, huller, plausibilitet), og den får status *gyldig* eller *afvist* med en
forklaring. Højst én tidsserie er **aktiv** pr. værk og rolle. Det er den, scenarier bruger, medmindre de vælger en
anden. Fanen viser også serien: profil over tid, varighedskurve, måneds- og årssummer, huller og, for varmelast, målt
mod den syntetiske. Markeds- og vejrdata (spotpris, aFRR, mFRR, DMI) kommer fra datarepoet og uploades aldrig.
(Kilde: KONTRAKT §6d)

### Nyt værk fra regneark

Under *Upload værksark* kan du i stedet uploade modellens regneark `vaerksdata_skabelon.xlsx`. Et værk og en
tidsserie oprettes af arket, og importen viser sin status og log. Hvad der skal stå hvor, står i
*Information → Hvilke data skal med?*. (Kilde: KONTRAKT §6d)

### Ret et værk i Excel

1. **Hent arket.** Tryk **Åbn værksark** på værkets side (eller i værkslisten). Appen udfylder modellens egen skabelon
   med værket og tilføjer fire faner, som er appens egne: **Læs først** (forrest: hvilket værk arket hører til, hvad
   fanerne og farverne betyder, og hvor modellens faner ikke viser det, modellen bruger), **Start og drift** (værkets
   nettilslutning og modelperiode, og pr. enhed i drift, tændt ved start, start/stop-logik, CO₂-faktor og
   idriftsættelsesår; indhold ved start og varmetab pr. tank), **Balancemarked** (metode, budstrategi, lofter og
   reservationsregler) og **Øvrige felter** (resten, med sti, værdi og forklaring).
2. **Se listen over det, arket ikke kan bære.** Appen viser den, før du henter arket. For de fleste værker er den tom.
3. **Ret arket i Excel.** Kun det, du ændrer, ændres; felterne på listen røres ikke. En rettet time i timedata eller
   solvarme er også en ny revision.
4. **Upload det under *Upload værksark*.** Appen genkender arket, viser hvert ændret felt (gammel → ny) og timedata
   som en opsummering, og gemmer det som **næste revision af samme værk**.

Modellens script læser ikke appens faner. Appen læser dem ved upload og lægger værdierne oven på det, scriptet læser.
Det står øverst i hver fane, i importens log og i værkets revisionsspor. Ved upload gælder også disse regler:

- I appens faner betyder en tom celle, at appen ikke rører feltet; *(findes ikke)* betyder, at feltet ikke sættes.
- Felter, der ikke gemmes ved genupload (fx årsproduktionen i Timedata og værkets navn), markeres *gemmes ikke*, før
  du bekræfter.
- Er værket ændret, siden du eksporterede, afvises arket. Eksportér igen.
- Uden appens markering (det skjulte ark `_app`) bliver arket et nyt værk med hele indholdet, også appens faner.
- En række i arket med et navn, men uden type eller volumen, afviser importen med rækkenummer. Modellens script ville
  springe den over uden besked.
- Står alle enheder til slukket ved start, advarer importens log: uden tank kan værket ikke dække den første time.

(Kilde: KONTRAKT §6d; doc/EGNE_DATA.md)

### Enheder

"Ny enhed" laver en enhed ud fra en skabelon for typen: varmepumpe, elkedel, biomassekedel, gaskedel, oliekedel,
gasmotor, solvarme eller overskudsvarme. Bruger enheden et brændsel, værket ikke har en pris for (fx fyringsolie til en
oliekedel), spørger formularen om prisen og gemmer den sammen med enheden; modellen kan ikke regne enheden uden.
Skabelonens tal er pladsholdere, som du retter til værkets egne. "Fjern enheden" kan kun bruges, når intet scenarie
bruger enheden. Vil du bare regne uden en enhed, så brug et scenarie i stedet. Så forbliver værket urørt.
(Kilde: doc/EGET_VAERK.md:31-36; viden/enhedstyper.json)

### Balancemarked på et værk uden

Værkets balancing-blok beskriver, *hvordan* værket byder; *om* der regnes med balancemarked, vælger du på scenariet.
Uden blok kan scenarier ikke regne med balancemarkedet. Et værk, der er oprettet af modellens egen skabelon
`vaerksdata_skabelon.xlsx`, har ingen blok, fordi modellens script ikke skriver den. Der er to veje til en blok, og de
giver de samme felter:

1. **I appen:** under fanen **Balancering** står **Tilføj balancemarked…**. Vælg et udgangspunkt (Andebys blok eller
   en af budprofilerne 1–4 i modellens `doc/BUDSTRATEGI.md`), og tag stilling til det, der er værkets eget: hvilke
   el-enheder der er prækvalificeret, loftet pr. enhed og, for budprofil 4, den enhed budprisen regnes for.
   Enhedsnavnene er værkets egne. Appen viser hele blokken felt for felt med fil og linje i modelrepoet; tallene fra
   kilden er eksempler og kan rettes, før du bekræfter. Blokken gemmes som én revision, og de valgte enheder markeres
   som prækvalificeret til både aFRR og mFRR (feltet kan rettes pr. marked bagefter under Enheder).
2. **I værksarket:** eksportér værket (*Åbn værksark*), udfyld fanen **Balancemarked**, og upload arket. En
   udfyldt fane lægger blokken ind. Hvad en tom celle i fanen betyder, står øverst i fanen.

**Fjern balancemarkedet…** sletter blokken igen (ikke mens et scenarie ændrer et felt i den); prækvalifikationen på
enhederne står urørt. (Kilde: doc/BUDSTRATEGI.md:216-305; scripts/vaerksark_til_yaml.py)

### Et felt, værket ikke har

Under hvert afsnits felter og under den valgte enhed kan **Tilføj et felt, værket ikke har** lægge et af modellens
kendte felter til (fx en enheds budfelter, idriftsættelsesår eller den flade forbrugstarif), med forklaringen og
modellens standardværdi som udgangspunkt. Med standardværdien regner modellen som før; feltet kan bagefter rettes og
bruges i scenarier. Felter i en blok, hvis blotte tilstedeværelse ændrer regningen (COP-kurven, tarifprofilen,
nettab), tilbydes ikke enkeltvis.

### Starttilstand

Står alle enheder med start/stop-logik til slukket ved start, som værksarkets script sætter dem
(scripts/vaerksark_til_yaml.py:873), viser værkets side en advarsel: uden tank, eller med tanken slået fra, kan en
kørsel så blive uløselig (målt i januar 2026 på værker fra værksarket). Sæt **Tændt ved periodens start** til tændt på
den enhed, der kører, når perioden begynder: 1 under Konfiguration › Enheder, *ja* i værksarkets fane *Start og drift*.

## 2. Scenarier og spørgsmålet

Tryk **Nyt scenarie** under Scenarier, eller **Stil et spørgsmål** på værkets side. Siden spørger "Hvad vil du vide
om <værk>?". Værket står øverst; har installationen flere værker, skiftes det dér. Så er der to ting at gøre:

1. **Vælg et spørgsmål.** *Mest brugt* står øverst: tanken, balancemarkedet og en enhed. De øvrige spørgsmål ligger i
   grupper, der foldes ud med et tryk, fx *Priser og afgifter*. Spørgsmål, værket mangler noget til, står i folden
   *Kan ikke stilles til <værk>* med grunden. *Mest brugt* og de korte forklaringer er appens egne; modelrepoets
   forklaring står i forslaget under *Grundlag og antagelser*.
2. **Læs forslaget, og kør.** Forslaget står lige under spørgsmålet (på en bred skærm ved siden af). Appen regner
   værket to gange med samme periode og data: **Som i dag** (referencen) og **Ændret** (scenariet), så kun spørgsmålet
   er forskelligt. Start med et kort vindue: vinter 5.–16. januar 2026 eller sommer 8.–19. juni 2026. Periode,
   balancemarked og varmelast ændres under *Justér*. (Kilde: doc/KOERSEL.md:109-110) Tryk **Regn begge**:
   referencen bestilles først. Er referencen regnet før med samme input, genbruges den, og kun scenariet bestilles.

**Regnet før.** Er netop det par regnet før — begge kørsler færdige med præcis samme input, data og modelversion — viser
forslaget modellens svar, og **Se svaret** fører til sammenligningen under Analyser. *Regn igen* bestiller parret på ny.

**Ét spørgsmål ad gangen.** Ændrer du flere ting på én gang, kan du ikke se, hvad der gjorde forskellen.
(Kilde: doc/KOERSEL.md:43-44)

**Varmelast.** Scenariet vælger, hvilken varmelast der regnes på: den **syntetiske** (af udetemperaturen), værkets
**aktive tidsserie**, en **anden af værkets gyldige tidsserier**, eller en af modelrepoets egne filer. Dækker
tidsseriens periode ikke scenariets, advarer appen. En kørsel gemmer, hvilken tidsserie den brugte — med
kontrolsum — så to kørsler altid kan sammenlignes på samme data. (Kilde: KONTRAKT §6d)

Et scenarie kan kun ændre felter, der allerede findes i værket. Periode, solvergab og tidsgrænse har
egne felter på scenariet. Skal der en ny enhed, et nyt felt eller en blok til, er det en ændring af værket
(Konfiguration: Ny enhed, Tilføj et felt, Tilføj balancemarked).
(Kilde: KONTRAKT §3.5; KONTRAKT §6c)

Til differenser: brug gabet 0,0002 og det absolutte gab 100 kr. i både reference og scenarie; det
absolutte gab må ikke binde før det relative. (Kilde: doc/KOERSEL.md:57-60; src/config.py:744-753; knapper.json)

## 3. Kø og status for kørslen

Kørslen fryses med de værdier, der gælder, når du trykker. Retter nogen værket bagefter, påvirker
det ikke din kørsel. Kørsler regnes én ad gangen i den rækkefølge, de er modtaget; hver bruger kan
have højst 3 ventende. Status går *i kø → kører → indlæser → færdig* (eller *fejl* med en
forklaring). En kørsel i kø kan annulleres; en kørsel, der regner, stopper ved næste kontrol.
(Kilde: KONTRAKT §3.0; KONTRAKT §3.6; KONTRAKT §6c)

Typiske regnetider målt i Fabric: et vindue på 12 døgn ca. 10 sekunder; Billund Spor B (4 måneder)
1½ minut uden og knap 3 minutter med balancemarked; Andeby et helt år uden balancemarked knap 5
minutter og med balancemarked op til en time. (Kilde: README.md:157-160; demo_scenarier.json)

Status opdateres, mens fanen er åben og du har en kørsel i gang. Tryk **Hent data igen** (ved navigationen),
hvis du har været væk. (Kilde: KONTRAKT §6)

## 4. Analyser og svaret

Under **Analyser** ligger alle kørsler. Én kørsel viser samlet driftsomkostning (objektivet) med
opnået gab, produktionen pr. enhed, måned for måned, balancemarkedet pr. marked og produkt, tanken og
time-for-time-driften. Måneder er danske kalendermåneder. (Kilde: KONTRAKT §3.9)

**Data i denne kørsel.** Kørselssiden viser det fulde datagrundlag: hvilken version af df-data, hvilke datasæt der
indgik (spot altid; aFRR, mFRR og ubalance kun med balancemarked), DMI-område og priszone, varmelasten
(syntetisk med parametre, eller tidsseriens navn og kontrolsum), solprofilen og værkets revision.
(Kilde: KONTRAKT §6d)

**Sammenlign to kørsler** — en reference og et scenarie. Differensen er scenarie minus reference og
er svaret på spørgsmålet. Appen viser, om kørslerne er sammenlignelige (samme værk og
værksrevision, periode, opløsning, data, modelversion og gab), og om differensen er mindre end
solverens tolerance — så kan den ikke skelnes fra nul. Er de ikke sammenlignelige, vises forskellen
uden farve og uden "billigere" eller "dyrere"; kendes et af felterne ikke for begge kørsler, står
der "kan ikke afgøres". Rollerne er parrets: er scenariet oprettet med den anden kørsels scenarie
som reference, er det referencen. Ellers er scenariet den kørsel, der alene bærer ændringen i
forhold til værket — uanset hvilken rækkefølge de blev valgt i. Peger ingen af delene en af dem
ud, gælder den rækkefølge, du valgte, og siden har knappen *Byt reference og scenarie*.
(Kilde: KONTRAKT §6b)

Tjek altid, om resultatet giver mening: kører enhederne i den rækkefølge, du kender fra driften? Er tanken tom
eller fuld hele tiden? "Det kan ikke passe" er det rigtige svar at give — find så ud af, om det
skyldes data, en antagelse eller modellen. (Kilde: doc/EGET_VAERK.md:120-123)

## 5. Information og Dokumentation

**Information** forklarer metoden emne for emne, har en ordliste og viser referencetallene ved siden
af de kørsler, der findes i appen. **Dokumentation** har modelrepoets vejledninger og rapport v4.

## 6. Kør i hånden (notebook)

Notebooken `fjv_koer_scenarie` i workspacet kan også startes direkte med et værk, ændringer og en
periode. Kørslen oprettes da selv i appen og kan ses og sammenlignes som alle andre. Se
"Kør i en notebook" under Dokumentation. (Kilde: KONTRAKT §5.1)

## 7. Backup og flytning

Under **Scenarier › Backup og flytning** gemmer du scenarier og kørsler som et Excel-arkiv og importerer
det igen — som backup, eller for at flytte historikken fra en testinstallation til produktion (en ny
Fabric-installation starter med en tom database). **Eksportér arkiv** giver en .zip med én Excel-fil pr.
scenariefamilie (et scenarie og dets reference) og et manifest; på et scenarie giver **Eksportér til Excel**
én fil med scenariet, dets reference og de kørsler, du vælger. Kun færdige, fejlede og annullerede kørsler
kommer med. (Kilde: KONTRAKT §6e)

Arket **Læs mig** forklarer indholdet: app-version, modellens pin, hvem og hvornår. Hver tabel har sit eget
ark med danske overskrifter; tal står som tal, og hver tid står to gange — som Excel-dato i dansk tid og som
UTC-tekst, der er den, genimporten læser. Arket er en backup, ikke et redigeringsformat: hver tabel har en
kontrolsum i det skjulte ark `_manifest`, og et arkiv, hvor et tal er rettet, afvises. Åbn det skrivebeskyttet.
Eksporten tæller hver tabel i databasen og stopper, hvis en række mangler. Tal bevares med dobbelt præcision
(ca. 15–17 betydende cifre) — præcis som appen og regnemotoren læser og skriver dem. (Kilde: KONTRAKT §6e)

**Importér arkiv** viser først, hvad der vil ske — oprettes, findes allerede, konflikt eller kan ikke
importeres og hvorfor — og skriver intet, før du bekræfter. En kørsel importeres som historisk kørsel med
sit frosne input, sine pins og resultater uændret; den køres ikke om og kan sammenlignes som før. Den er
markeret *importeret fra arkiv* med dato og hvem. Samme indhold to gange springes over; en række, der
findes med andet indhold, er en konflikt og overskrives aldrig — det gælder også en kørsel, hvis tal er
ændret, og et scenarie, hvis ændringer er rettet her. Afbrydes en import, så importér igen — det, der
allerede er skrevet, springes over; en kørsel bliver først synlig, når alle dens rækker er på plads og
passer med arkivet. (Kilde: KONTRAKT §6e)

Værkerne er ikke med i arkivet. Kørsler kan kun flyttes, når værket her har præcis de samme parametre,
som kørslen blev regnet med: arkivet finder værket på dets kode og tjekker parametrenes sha256. Det samme
gælder en varmelast eller solprofil, som kørslen bruger: den skal findes med samme indhold og i samme
rolle. Et værksark, der er eksporteret og uploadet igen, giver ikke altid de samme parametre (en tidsserie
kan fx få en anden sha256), så det er ikke nok at uploade værksarket. Forhåndsvisningen viser, hvad der
ikke kan komme med, og hvorfor; kan en af en families kørsler ikke komme med, springes hele familien over,
så der ikke står scenarier uden deres kørsler. Et ark fra et værk, der ikke findes her, får arkets egen kode,
når den er ledig. (Kilde: KONTRAKT §6e)
