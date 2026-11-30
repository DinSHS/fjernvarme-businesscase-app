# Målte tal ved df-data-pin 1e9a595 (runde 17, del K)

Målt 30. november 2026 på grenen `runde17/dfdata`. Model `939228a` (`939228aa048563c8498382a79d207c8b03fbda57`, uændret),
df-data `1e9a595` (`1e9a5953061b0ae5b749e99ccccaaa2223e81adb`, "Automatisk dataopdatering 2026-11-23", commit-dato
2026-11-23T04:10:16Z) mod den hidtidige pin `106b9fc` (2026-10-26). Alle kørsler med `run_case.py` uændret i en klon af
modelrepoet ved pinnen (`C:\fjv17\k\model`), df-data som git-klon i `data/df-data`, linopy 0.10.0 / highspy 1.15.1,
8 kerner. Maskinen var under hele målingen fuldt belastet af en anden proces (CPU 95–100 %): løsetiderne er ikke rene.

## 1. Hvad skiftet ændrer i df-data

`git diff --stat 106b9fc 1e9a595`: kun `DATA_VERSION.md` og 13 CSV'er for 2026 (spot ×2, dmi ×4, aFRR DK1, mFRR-kapacitet ×2,
mFRR-aktivering ×2, ubalance ×2). Ingen 2025-fil, `LICENSE` eller `README.md` er ændret (kreditten er byte-ens).

Række for række (`C:\fjv17\k\sammenlign_dfdata.py`, nøgle = tidsstempel/id):

| Datasæt | Nye rækker | Ændrede rækker |
|---|---|---|
| spot DK1/DK2 | 2.688 hver (26. okt.–22. nov. 2026) | 288 hver (23.–25. okt.): kun `updated_at`, undtagen fire kvarterer 25. okt. kl. 23–23:45 UTC, hvor `spot_price_dkk` flytter sig på 6. ciffer (fx 136,863581 → 136,86175; EUR-prisen er den samme) |
| dmi ×4 | 672 hver | 0 |
| aFRR DK1, mFRR-kapacitet DK1/DK2 | 672 hver | 1 hver (25. okt. kl. 23 UTC, 6. ciffer) |
| mFRR-aktivering, ubalance DK1/DK2 | 2.688 hver | 1 hver (25. okt. kl. 01 UTC: tomme felter udfyldt) |

**Ingen række før 23. oktober 2026 er ændret.** Alle referencevinduer slutter senest 30. juni 2026.

## 2. Modellens indlæste input ved de to SHA'er

`C:\fjv17\k\fang_input.py` kører `run_case.py`'s `main()` uændret til `_load_data` og gemmer datasættet (uden at løse);
`sammenlign_input.py` sammenligner hver variabel og akse eksakt (NaN = NaN). Samme argv som referencens kommando, med
`--df-data-cache` på en klon ved hver SHA:

| Vindue | Variable × timer | Ens? |
|---|---|---|
| Andeby 5.–6. jan. 2026, uden balancering | 7 × 48 | ens |
| Andeby 5.–16. jan. 2026, med balancering | 35 × 288 | ens |
| Andeby 8.–19. juni 2026, med balancering | 35 × 288 | ens |
| Andeby helår (jul. 2025–jun. 2026), med balancering | 35 × 8.760 | ens |
| Billund Spor A-anker, med balancering | 28 × 2.736 | ens |
| Billund Spor B, med balancering, splejset varmelast | 34 × 2.904 | ens |
| Billund rullende år, med balancering, splejset varmelast | 28 × 8.760 | ens |
| Billund i dag, med balancering, splejset varmelast | 28 × 8.760 | ens |
| Billund rullende bud / Spor B rullende (casens egen kommando) | 6 × 8.760 | ens |

Kontrol af metoden: Billund Spor A 24.–25. oktober 2026 med balancering giver *forskel* i `spot_price`, `afrr_*` og
`mfrr_cap_up_dkk` — sammenligningen ser altså en ændring, hvor der er en.

## 3. Regnet igen ved 1e9a595

| Tal | Kommando | Ved 106b9fc | Ved 1e9a595 | Status, gab | Tid |
|---|---|---:|---:|---|---:|
| Andeby 5.–6. jan. 2026, uden balancering (facit) | `cases/andeby.yaml --data-source github --start 2026-01-05 --end 2026-01-06` | 866.567,72 | **866.567,7207** | optimal | 0,3 s |
| Budstrategi (1), Andeby 5.–16. jan., uden balance | referencetal.json › w1 | 3.441.004,22 | **3.441.004,2191** | optimal, 0 % | 0,6 s |
| Budstrategi (2), kender aktiveringerne | › w2 | 3.011.915,11 | **3.011.915,1074** | optimal, 0 % | 0,9 s |
| Budstrategi (3), prognose | › w3 | 3.220.386,23 | **3.220.386,2347** | optimal, 0 % | 1,7 s |
| Budstrategi (4), beregnet budpris | › w4 | 3.346.956,95 | **3.346.956,9458** | optimal, 0 % | 2,7 s |
| Spor A-anker | README.md:185, tidsgrænse 3.600 s ¹ | 5.204.555,28 | **5.204.555,2762** | optimal, 0,109 % | 280 s |
| Spor B | README.md:186, tidsgrænse 3.600 s ¹ | 4.428.863,74 | **4.428.863,7352** | optimal, 0,152 % | 488 s |
| Spor B | README.md:186 uændret (600 s) | — | 4.432.652,7909 | **tidsgrænsen ramt**, 0,238 % | 600 s |
| Andeby helår, uden balancering | README.md:189 (casens egen solver-blok) | 30.495.430,90 | **30.495.430,8977** | optimal, 0,0209 % | 1.089 s |

"Ved 106b9fc" er appens kæde ved 939228a 23. november 2026 (`noter/maaling_model_939228a.md`).

¹ I en kopi af casefilen med `solver: time_limit: 3600` (kun i klonen; gabene er kodens standard 0,5 % / 5.000 kr.).
README's kommando bruger kodens tidsgrænse på 600 s. Ved 106b9fc løste Spor B på 236 s og Spor A på 179 s, så
tidsgrænsen bandt ikke; på den belastede maskine bandt den for Spor B: HiGHS stoppede efter 600 s med en løsning
3.789 kr. højere (gab 0,238 %, inden for casens 0,5 %, men ikke det samme tal). Med den hævede grænse stopper HiGHS på
gabet, og objektivet er det samme som ved 106b9fc til øren. Forskellen kommer af maskinens belastning, ikke af data
(afsnit 2).

**Ikke regnet igen (brugerens beslutning 30. november: helåret springes over):** Billund rullende år (22.492.900,32, *intet optimum*: kodens tidsgrænse 600 s ramt med gab 2,59 %)
og Andeby helår med balancering (24.235.821,54, *intet optimum*: tidsgrænsen 3.600 s ramt med gab 0,13 %, ca. 3,5 GB).
Begge er tidsbegrænsede løsninger, ikke optima; en ny kørsel på en delt, fuldt belastet maskine ville give en anden øvre
grænse af samme grund som Spor B ovenfor, ikke af data. Deres input er målt ens ved de to SHA'er (afsnit 2). Tallene står
derfor uændret med deres egen dato og df-data 106b9fc.

## 4. Gennem fladen (frisk demo-datamappe)

`python -m fjernvarme_app --demo --data C:\fjv17\k\d --port 8040` fra kilden (`wt-r17k`, frontenden bygget med
`build:community`), modelrepo `C:\fjv17\k\model`. Datamappen var tom; df-data blev hentet som zip ved
`Files\fjv\df-data\1e9a5953…`. Spørgsmålet *Hvad er tanken værd?* på Andeby 5.–6. januar 2026 bestilt i browseren
(`C:\fjv17\k\facit_ui_k.mjs`):

- Referencen: **866.567,7207 kr.**, færdig, `data_commit` = `1e9a5953061b0ae5b749e99ccccaaa2223e81adb`.
- `miljoe_json.data_zip_sha256` = `fcafe49e6793b645604875198507abac4b9d7bbeabf72762d5d0bab1617ca973` (ny); ved
  106b9fc var den `447c552ce73f00f67dd162b3413220270517750ac05fb824ea21a3a775792c77` (`C:\fjv17\d`, runde 17).
  `model_zip_sha256` er uændret (`7e2ecd4b…`).
- Scenariet uden tanke: 867.219,55 kr. Konsollen ren.
