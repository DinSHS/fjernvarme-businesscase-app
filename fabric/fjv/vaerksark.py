"""Værksark → værk + tidsserier (KONTRAKT v2.3 §6d, notebook ``fjv_importer_vaerksark``).

Modelrepoets ``scripts/vaerksark_til_yaml.py`` køres **uændret** i kørselsmiljøet (samme
venv som solveren: pandas + openpyxl fra modelrepoets ``requirements.txt``) med
output i en midlertidig mappe uden for kodekopien. Bagefter:

* casefilen flades som en import (``flad``), og hver ``units.<sol>.production_profile_path``
  (en sti i den midlertidige mappe) erstattes af markøren ``"tidsserie:solprofil"``;
* varmelasten (``<slug>_abvaerk_hourly.csv``) og solprofilen (målt eller syntetisk)
  normaliseres og gemmes som uforanderlige filer + ``Tidsserie``-rækker (kilde
  ``vaerksark``, **aktive**: det er værkets egne data);
* værk, parametre, revisionsspor (revision 1, kilde ``app``, samme form som appens
  ``opret_vaerk``), tidsserier og importens status skrives i **én** transaktion.

Importen bruger IKKE solver-låsen. Status skifter med betingede UPDATEs
(``koe → koerer → faerdig|fejl``), så to importjobs aldrig tager samme række.

**Appens egne faner (runde 14).** Arket kan bære tre faner, som modelscriptet ikke læser: *Start og drift*,
*Balancemarked* og *Øvrige felter* (``fjv.arklag``). Efter scriptets konvertering lægges deres værdier oven på
bladene — ens for arket og for basis — og hver værdi valideres som en redigering i appen. Et nyt værk får
scriptets læsning som revision 1 og lagets ændringer som revision 2 (med scriptets værdi som ``gammel_json``), så
revisionssporet viser, hvad der kom fra appens faner. Et ark uden fanerne importeres præcis som før. Før scriptet
kører, afvises rækker, det ville springe over uden besked (``arklag.tjek_tavse_raekker``).

**Revision (runde 12).** Bærer anmodningen en ``basis_sha256`` (genupload af et ark, appen har eksporteret), er
importen en ny revision af ``Aendringsanmodning.vaerk_id``: scriptet køres på både arket og basis (en ny eksport af
værkets revision, ``<id>_basis.xlsx``), og kun forskellen lægges på værket (``fjv.revision``) — i én transaktion
med samme kontrol af ``forventet_revision`` som ``udfoerAendring``. Ingen forskel = intet gemt.
"""

from __future__ import annotations

import json
import re
import shutil
import subprocess
import tempfile
import time
from dataclasses import dataclass, field
from pathlib import Path

import yaml

from . import datakrav as DK
from . import konstanter as K
from . import runtime as R
from . import tidsserie as TS
from .flad import FladFejl, flad

_KODE = re.compile(r"^[a-z0-9_]{1,60}$")
#: Appens egne ruter (``RESERVEREDE_KODER`` i appens logik.ts) - et værk må ikke hedde sådan.
RESERVEREDE_KODER = {"nyt"}
MAKS_LOG = 4000
DOED_EFTER_MIN = 120             # en import i koerer så længe efter upload er død (en import tager minutter)


class ArkFejl(ValueError):
    """Arket kan ikke blive til et værk. Beskeden er til brugeren."""


@dataclass
class Konvertering:
    kode: str
    navn: str
    beskrivelse: str | None
    tekst: str                                   # casefilens YAML (til kilde.yaml)
    params: list                                 # flad()-blade, markør indsat
    tidsserier: list = field(default_factory=list)   # [{rolle, navn, filnavn, res, ...}]
    advarsler: list = field(default_factory=list)
    #: Runde 14: appens egne faner lagt på scriptets læsning (``arklag.Lag``), eller None (arket har ingen).
    lag: object = None
    #: Scriptets egen læsning (før laget) — revision 1 i revisionssporet, når laget ændrer noget.
    script_params: list = field(default_factory=list)
    #: Runde 17, del L: hvordan værkets kode blev valgt, når appen bad om arkets egen (brugt eller ignoreret, med grund).
    #: En egen linje i importens log — ikke en advarsel, som loggen afkorter til seks.
    kodenote: str | None = None


# ------------------------------------------------------------------ ressourcegrænser (K5-F3)
#
# En xlsx er en ZIP: Functionens grænse på den KOMPRIMEREDE størrelse (2,5 MB) siger intet
# om, hvad openpyxl/pandas skal folde ud (K5 målte 29 KB -> 8 MiB XML -> 50 MB Python-
# hukommelse). Derfor kontrolleres medlemmerne, før modelscriptet starter, og scriptet
# køres med et hukommelsesloft. Et udfyldt år (Timedata + Solvarme, 8.760 rækker hver)
# fylder målt ~1 MB udpakket med kompressionsforhold ~7 - grænserne giver 16-32 gange luft.
MAKS_MEDLEMMER = 200
MAKS_MEDLEM_BYTES = 16 * 2 ** 20
MAKS_UDPAKKET_BYTES = 32 * 2 ** 20
MAKS_FORHOLD = 100                   # kun for medlemmer over 1 MiB (små filer komprimerer vildt)
HUKOMMELSE_BYTES = 4 * 2 ** 30       # RLIMIT_AS for scriptet (Linux); kernen har 16 GB


def tjek_zip(ark: Path) -> dict:
    """Afvis et værksark, hvis udpakkede størrelse er urimelig - FØR noget læser det.

    Bruger kun ZIP-katalogets oplyste størrelser (intet pakkes ud her). Et katalog, der
    lyver om størrelsen, fanges af hukommelsesloftet på scriptet (``begraens_proces``)."""
    import zipfile
    try:
        with zipfile.ZipFile(ark) as z:
            info = z.infolist()
    except zipfile.BadZipFile as e:
        raise ArkFejl("filen er ikke et Excel-ark (xlsx) - gem arket som .xlsx og upload igen") from e
    if len(info) > MAKS_MEDLEMMER:
        raise ArkFejl(f"arket indeholder {len(info)} interne dele (højst {MAKS_MEDLEMMER}) - "
                      "gem skabelonen igen uden ekstra indhold")
    total = sum(i.file_size for i in info)
    stoerst = max(info, key=lambda i: i.file_size, default=None)
    if stoerst is not None and stoerst.file_size > MAKS_MEDLEM_BYTES:
        raise ArkFejl(f"en del af arket ({stoerst.filename}) fylder {stoerst.file_size / 2**20:.1f} MiB "
                      f"udpakket (højst {MAKS_MEDLEM_BYTES // 2**20} MiB) - arket indeholder mere end "
                      "skabelonens data")
    if total > MAKS_UDPAKKET_BYTES:
        raise ArkFejl(f"arket fylder {total / 2**20:.1f} MiB udpakket (højst "
                      f"{MAKS_UDPAKKET_BYTES // 2**20} MiB)")
    for i in info:
        if i.file_size > 2 ** 20 and i.file_size > MAKS_FORHOLD * max(i.compress_size, 1):
            raise ArkFejl(f"en del af arket ({i.filename}) pakker sig {i.file_size // max(i.compress_size, 1)} "
                          f"gange ud (højst {MAKS_FORHOLD}) - det ligner ikke regnearksdata")
    return {"medlemmer": len(info), "udpakket_bytes": total,
            "stoerste": stoerst.filename if stoerst else None,
            "stoerste_bytes": stoerst.file_size if stoerst else 0}


def begraens_proces():
    """preexec_fn: hukommelsesloft + barnet dør med notebookprocessen (Linux). Ellers None."""
    import sys
    if not sys.platform.startswith("linux"):
        return None
    doed = R.doed_med_foraelder()

    def _saet():
        import resource
        resource.setrlimit(resource.RLIMIT_AS, (HUKOMMELSE_BYTES, HUKOMMELSE_BYTES))
        if doed is not None:
            doed()
    return _saet


def maal_loft() -> dict:
    """Mål loftet, som et barn startet med ``begraens_proces`` faktisk får (K5-F3).

    Står i hvert importjobs rapport: RLIMIT_AS findes kun på Linux, så det er det eneste
    bevis for, at loftet virker i Fabric og ikke kun er sat i koden."""
    import sys
    ud = {"platform": sys.platform, "forventet": HUKOMMELSE_BYTES, "maalt": None}
    if not sys.platform.startswith("linux"):
        return ud
    r = subprocess.run([sys.executable, "-c",
                        "import resource; print(resource.getrlimit(resource.RLIMIT_AS)[0])"],
                       capture_output=True, text=True, timeout=60, preexec_fn=begraens_proces())
    try:
        ud["maalt"] = int(r.stdout.strip())
    except ValueError:
        ud["fejl"] = (r.stderr or r.stdout or "")[-300:]
    return ud


def koer_script(kode: Path, py: str, ark: Path, ud: Path, timeslut: bool,
                timeout_s: float = 900) -> tuple[int, str]:
    """``vaerksark_til_yaml.py`` uændret, cwd = kodekopien, output i ``ud/``, med
    hukommelsesloft og tidsgrænse (K5-F3)."""
    argv = [py, str(kode / "scripts" / "vaerksark_til_yaml.py"), str(ark),
            "--cases-dir", str(ud / "cases"), "--data-dir", str(ud / "data")]
    if timeslut:
        argv.append("--timeslut")
    try:
        r = subprocess.run(argv, cwd=str(kode), env=R.underproces_miljoe(), capture_output=True,
                           text=True, encoding="utf-8", errors="replace", timeout=timeout_s,
                           preexec_fn=begraens_proces())
    except subprocess.TimeoutExpired as e:
        raise ArkFejl(f"konverteringen af arket tog over {timeout_s:.0f} s og blev stoppet") from e
    log = (r.stdout or "") + (("\n" + r.stderr) if r.stderr else "")
    if r.returncode != 0 and "MemoryError" in log:
        raise ArkFejl(f"konverteringen brugte mere end {HUKOMMELSE_BYTES // 2**30} GiB hukommelse og "
                      "blev stoppet - arket indeholder mere end skabelonens data")
    return r.returncode, log


def kildens_tidszone(kode: Path, py: str, ark: Path, fane: str = "Timedata") -> str:
    """Arkets egen erklæring (``<fane>!B2``) læst med scriptets egen funktion (``laes_tidszone(sti, ark)``).
    Solvarme-arket har sin egen B2 (scripts/vaerksark_til_yaml.py læser den for den målte solprofil);
    runde 8 rettede, at den målte solprofil fik Timedata's tidszone som metadata."""
    prog = ("import sys; from pathlib import Path; sys.path.insert(0, 'scripts'); "
            "import vaerksark_til_yaml as v; print(v.laes_tidszone(Path(sys.argv[1]), sys.argv[2]))")
    r = subprocess.run([py, "-c", prog, str(ark), fane], cwd=str(kode), env=R.underproces_miljoe(),
                       capture_output=True, text=True, encoding="utf-8", errors="replace",
                       timeout=120, preexec_fn=begraens_proces())
    linjer = (r.stdout or "").strip().splitlines()
    return linjer[-1][:40] if r.returncode == 0 and linjer else "ukendt"


def fejl_fra_log(log: str, rc: int) -> str:
    """Scriptets egen forklaring ('Arket kan ikke bruges endnu: …' / 'FEJL: …')."""
    m = re.search(r"Arket kan ikke bruges endnu:\s*\n(.+?)(?:\n\s*\n|\Z)", log, re.S)
    if m:
        return "Arket kan ikke bruges endnu: " + " ".join(m.group(1).split())
    for l in reversed([x.strip() for x in log.splitlines() if x.strip()]):
        if l.startswith("FEJL"):
            return l
    hale = [x for x in log.splitlines() if x.strip()][-3:]
    return f"Konverteringen stoppede med kode {rc}: " + " | ".join(hale)


def konverter_output(ud: Path, tidszone: str, timeslut: bool, sol_tidszone: str | None = None) -> Konvertering:
    """Scriptets output → blade (med markør) + normaliserede tidsserier. ``tidszone`` er Timedata-arkets
    erklæring, ``sol_tidszone`` Solvarme-arkets (metadata for en målt solprofil; uden den bruges ``tidszone``)."""
    cases = sorted(p for p in (ud / "cases").iterdir() if p.suffix == ".yaml") \
        if (ud / "cases").is_dir() else []
    if len(cases) != 1:
        raise ArkFejl(f"konverteringen skrev {len(cases)} casefiler (forventet 1)")
    case_fil = cases[0]
    tekst = case_fil.read_text(encoding="utf-8")
    kode = case_fil.stem.lower()
    if not _KODE.fullmatch(kode):
        raise ArkFejl(f"værkets kode {kode!r} (fra værkets navn på arket Priser) er ikke "
                      "små bogstaver, cifre og _ (højst 60 tegn)")
    if kode in RESERVEREDE_KODER:
        raise ArkFejl(f"koden {kode!r} er reserveret af appen - giv værket et andet navn på arket Priser")
    try:
        params = flad(tekst)
    except FladFejl as e:
        raise ArkFejl(f"casefilen fra arket kan ikke gemmes som værk: {e}") from e
    d = yaml.safe_load(tekst) or {}
    meta = d.get("meta") or {}
    navn = str(meta.get("titel") or kode)[:200]
    besk = meta.get("description")
    besk = str(besk).strip()[:4000] if besk else None

    k = Konvertering(kode, navn, besk, tekst, params)
    stempel = "slut" if timeslut else "start"
    # Varmelast: scriptets egen fil (findes kun, hvis arket havde timedata).
    varme = ud / "data" / f"{kode}_abvaerk_hourly.csv"
    # Scriptet har allerede omregnet til UTC og timens start (også ved --timeslut), så
    # oraklet får dets output som UTC/start; Tidsserie.tidsstempel/tidszone gemmer,
    # hvad KILDEN (arket) sagde.
    if varme.is_file():
        res = DK.valider(varme.read_text(encoding="utf-8"), "varmelast", tidszone="UTC",
                         tidsstempel="start", kolonne="heat_mw_abvaerk", vaerk=d)
        k.tidsserier.append({"rolle": "varmelast", "navn": f"Værksark: målt varmelast ({navn})"[:200],
                             "filnavn": varme.name, "res": res, "tidsstempel": stempel,
                             "tidszone": tidszone})
    # Solprofil: den sti, scriptet satte på enheden, erstattes af markøren.
    sol = [p for p in params if p.sti.startswith("units.")
           and p.sti.endswith(".production_profile_path")]
    if len(sol) > 1:
        raise ArkFejl(f"arket har {len(sol)} solvarmeenheder med profil; et værk kan i denne "
                      "version kun have én solprofil - læg dem sammen i arket Anlaeg")
    for p in sol:
        enhed = p.sti.split(".")[1]
        sti = Path(json.loads(p.vaerdi_json))
        fil = sti if sti.is_absolute() else ud.parent / sti
        if not fil.is_file():
            fil = ud / "data" / sti.name
        if not fil.is_file():
            raise ArkFejl(f"solprofilen for {enhed} ({sti.name}) blev ikke skrevet")
        res = DK.valider(fil.read_text(encoding="utf-8"), "solprofil", tidszone="UTC",
                         tidsstempel="start", vaerk=d)
        maalt = fil.name.endswith("_maalt.csv")
        k.tidsserier.append({
            "rolle": "solprofil",
            "navn": f"Værksark: {'målt' if maalt else 'syntetisk'} solprofil ({enhed})"[:200],
            "filnavn": fil.name, "res": res, "tidsstempel": stempel if maalt else "start", "maalt": maalt,
            "tidszone": (sol_tidszone or tidszone) if maalt else "UTC"})
        p.vaerdi_json = json.dumps(TS.MARKOER_SOLPROFIL)
    for t in k.tidsserier:
        if t["res"].status != "gyldig":
            raise ArkFejl(f"{t['navn']}: " + "; ".join(t["res"].validering.get("fejl") or []))
        # Runde 8 (V8): en syntetisk solprofil er MODELLENS (scripts/vaerksark_til_yaml.py), ikke brugerens data;
        # oraklets fund ("forskudt en time", "produktion om natten") må ikke lyde som en fejl i arket.
        hvis = "solprofil (modellens syntetiske profil, ikke jeres data)" if t.get("maalt") is False else t["rolle"]
        k.advarsler += [f"{hvis}: {a}" for a in t["res"].validering.get("advarsler") or []]
    return k


def laeg_lag(k: Konvertering, ark: Path) -> None:
    """Appens egne faner i ``ark`` lagt oven på scriptets læsning i ``k`` (runde 14, ``fjv.arklag``).

    ``k.params`` bliver det færdige værk (scriptets navnerum), ``k.script_params`` scriptets egen læsning og
    ``k.lag`` laget. Et blad, laget har sat eller ændret, får en kommentar om, hvor værdien kom fra. Et ark uden
    fanerne (modelrepoets rene skabelon, et ark i format 2) røres ikke: ``k.lag`` forbliver None."""
    from dataclasses import replace

    from . import arklag as LAG
    from . import revision as REV
    from .flad import OBJEKT_SEKTIONER, Parameter
    try:
        laesning = LAG.laes(ark)
        if not laesning.faner:
            return
        m = REV.laes_markering(ark)
        former = (m.get("former") or {}) if m and m.get("format") == REV.FORMAT else {}
        lag = LAG.anvend({p.sti: p.vaerdi_json for p in k.params}, laesning, former)
    except LAG.LagFejl as e:
        raise ArkFejl(str(e)) from e
    gamle = {p.sti: p for p in k.params}
    k.script_params = [replace(p, vaerdi_json=lag.script[p.sti]) for p in k.params]
    naeste = max((int(p.raekkefoelge) for p in k.params), default=0) + 1
    aendret = {a[0] for a in lag.aendringer}
    nye = []
    for sti, j in lag.blade.items():
        hvor = lag.kilder.get(sti)
        kommentar = LAG.kommentar(hvor, lag.script.get(sti)) if hvor and sti in aendret else None
        if sti in gamle:
            p = gamle[sti]
            nye.append(replace(p, vaerdi_json=j, kommentar=kommentar or p.kommentar))
        else:
            d = sti.split(".")
            nye.append(Parameter(sti, j, d[0], d[1] if d[0] in OBJEKT_SEKTIONER and len(d) > 2 else None,
                                 kommentar, False, naeste))
            naeste += 1
    k.params = nye
    k.lag = lag
    k.advarsler = lag.advarsler + k.advarsler


def revisionsspor(k: Konvertering) -> tuple[int, list]:
    """Et nyt værks revision og dets logrækker ``[(revision, [(sti, handling, gammel_json, ny_json)])]``.

    Uden appens faner (eller når de intet ændrer): revision 1, ét ``opret`` pr. blad, som altid. Ændrer laget
    noget, er revision 1 modelscriptets læsning og revision 2 lagets ændringer oven på den — ``gammel_json`` er
    scriptets værdi — så revisionssporet viser, at værdien kom fra appens fane og ikke fra modelscriptet."""
    if k.lag is not None and k.lag.aendringer:
        return 2, [(1, [(p.sti, "opret", None, p.vaerdi_json) for p in k.script_params]),
                   (2, list(k.lag.aendringer))]
    return 1, [(1, [(p.sti, "opret", None, p.vaerdi_json) for p in k.params])]


def oprettet_log(k: Konvertering, blade: list, ts_ud: list) -> list[str]:
    """Importens log for et nyt værk (fælles for lagrene): værket, appens faner, tidsserier og advarsler."""
    from . import arklag as LAG
    rev, _ = revisionsspor(k)
    linjer = [f"Værket '{k.navn}' (kode {k.kode}) er oprettet med {len(blade)} parametre "
              f"({sum(1 for b in blade if b['bekraeft'])} skal bekræftes)"
              + (f" som revision {rev}: revision 1 er modelscriptets læsning af arket, revision 2 appens egne faner."
                 if rev == 2 else ".")]
    # Del L (Codex 6, P3 · J5): koden står altid i loggen — før lå den blandt advarslerne og røg ud efter seks.
    if k.kodenote:
        linjer.append(k.kodenote)
    if k.lag is not None:
        linjer += LAG.logtekst(k.lag)
    for t in ts_ud:
        linjer.append(f"{'Varmelast' if t['rolle'] == 'varmelast' else 'Solprofil'}: "
                      f"{t['raekker']} timer, {t['start']} til {t['slut']} (aktiv).")
    if not any(t["rolle"] == "varmelast" for t in ts_ud):
        linjer.append("Ingen målt varmelast i arket: varmen syntetiseres af modellen ud fra "
                      "DMI-vejrdata og årsproduktionen.")
    linjer += [f"Advarsel - {a}" for a in k.advarsler[:6]]
    return linjer


def _log_tekst(resume: str, scriptlog: str) -> str:
    hale = scriptlog.strip()
    plads = MAKS_LOG - len(resume) - 10
    if plads <= 0:
        return resume[:MAKS_LOG]
    if len(hale) > plads:
        hale = "..." + hale[-(plads - 3):]
    return f"{resume}\n---\n{hale}"[:MAKS_LOG]


# ------------------------------------------------------------------ databasen

def ryd_doede_importer(db) -> int:
    return db.opdater(
        "UPDATE dbo.Vaerksarkimports SET status='fejl', log=LEFT(CONCAT(N'Importen stoppede uden at "
        "afslutte (jobbet blev afbrudt). Upload arket igen.', CHAR(10), ISNULL(log, N'')), 4000) "
        "WHERE status='koerer' AND uploadet < DATEADD(minute, -?, SYSUTCDATETIME())", DOED_EFTER_MIN)


def tag_import(db, import_id: str | None) -> dict | None:
    """Betinget ``koe → koerer``. ``import_id`` tom = den ældste i kø."""
    from .db import _har_kolonne
    hvor = "id=? AND " if import_id else ""
    params = [import_id] if import_id else []
    ts = (", CAST(inserted.timeslut AS int) timeslut"
          if _har_kolonne(db, "Vaerksarkimports", "timeslut") else "")
    rk = db.alle(
        f";WITH n AS (SELECT TOP 1 * FROM dbo.Vaerksarkimports WITH (UPDLOCK, READPAST, ROWLOCK) "
        f"WHERE {hvor}status='koe' ORDER BY uploadet, id) "
        "UPDATE n SET status='koerer', log=N'Importerer arket ...' "
        "OUTPUT CAST(inserted.id AS nvarchar(36)) id, inserted.filnavn, inserted.sti, "
        f"inserted.uploadet_af{ts}", *params)
    if not rk:
        return None
    r = rk[0]
    r["id"] = r["id"].lower()
    return r


def saet_fejl(db, import_id: str, besked: str) -> bool:
    return db.opdater("UPDATE dbo.Vaerksarkimports SET status='fejl', log=? "
                      "WHERE id=? AND status='koerer'", besked[:MAKS_LOG], import_id) == 1


def gem_vaerk(db, imp: dict, k: Konvertering, model_sha: str, scriptlog: str,
              files: str | None = None) -> dict:
    """Værk + parametre + log + tidsserier + importens status i ÉN transaktion."""
    from .importer import _log, _skriv_params, gem_kildefil
    from .tidsserie_db import indsaet_tidsserie

    hvem = (imp.get("uploadet_af") or "fjv_importer_vaerksark")[:200]
    cn = db.forbind(autocommit=False)
    try:
        cur = cn.cursor()
        cur.execute("SELECT status FROM dbo.Vaerksarkimports WITH (UPDLOCK, HOLDLOCK) WHERE id=?",
                    imp["id"])
        r = cur.fetchone()
        if not r or r[0] != "koerer":
            raise ArkFejl(f"importen er ikke længere i gang (status {r[0] if r else None})")
        cur.execute("SELECT COUNT(*) FROM dbo.Vaerks WITH (UPDLOCK, HOLDLOCK) WHERE kode=?", k.kode)
        if cur.fetchone()[0]:
            raise ArkFejl(f"der findes allerede et værk med koden {k.kode!r} - giv værket et andet "
                          "navn på arket Priser (feltet 'værkets navn'), eller kopiér det eksisterende")
        cur.execute("SELECT CAST(NEWID() AS nvarchar(36))")
        vid = cur.fetchone()[0].lower()
        revision, spor = revisionsspor(k)
        cur.execute(
            "INSERT INTO dbo.Vaerks (id, kode, navn, beskrivelse, kilde, kilde_fil, repo_commit, "
            "revision, arkiveret, oprettet_af, aendret_af, oprettet, aendret) "
            "VALUES (?,?,?,?,'app',?,?,?,0,?,?,SYSUTCDATETIME(),SYSUTCDATETIME())",
            vid, k.kode, k.navn, k.beskrivelse, f"vaerksark:{imp.get('filnavn') or ''}"[:300],
            model_sha, revision, hvem, hvem)
        blade = [{**p.dict(), "bekraeft": bool(p.bekraeft)} for p in k.params]
        _skriv_params(cur, vid, blade, hvem)
        # Runde 14: revision 1 = modelscriptets læsning; revision 2 = appens faner oven på den (revisionsspor).
        for rev_nr, raekker in spor:
            _log(cur, vid, rev_nr, raekker, hvem)
        cur.execute("SELECT COUNT(*) FROM dbo.VaerkParameters WHERE vaerk_id=?", vid)
        if cur.fetchone()[0] != len(blade):
            raise RuntimeError("antal parametre passer ikke efter indsættelse")
        ts_ud = []
        for t in k.tidsserier:
            tid, udfald = indsaet_tidsserie(cur, vid, k.kode, t["rolle"], t["navn"], t["filnavn"],
                                            t["res"], "vaerksark", True, hvem,
                                            tidsstempel=t["tidsstempel"], tidszone=t["tidszone"],
                                            files=files)
            ts_ud.append({"rolle": t["rolle"], "id": tid, "sha256": t["res"].sha256,
                          "raekker": t["res"].antal_raekker, "start": t["res"].start,
                          "slut": t["res"].slut})
        varme = next((t["id"] for t in ts_ud if t["rolle"] == "varmelast"), None)
        sol = next((t["id"] for t in ts_ud if t["rolle"] == "solprofil"), None)
        log = _log_tekst("\n".join(oprettet_log(k, blade, ts_ud)), scriptlog)
        cur.execute("UPDATE dbo.Vaerksarkimports SET status='faerdig', vaerk_id=?, tidsserie_id=?, "
                    "log=? WHERE id=? AND status='koerer'", vid, varme or sol, log, imp["id"])
        if cur.rowcount != 1:
            raise ArkFejl("importens status blev ændret under importen")
        cn.commit()
    except Exception:
        cn.rollback()
        raise
    finally:
        cn.close()
    try:
        gem_kildefil(k.kode, k.tekst, files=files)
    except Exception as e:                     # visning; værket er gemt
        k.advarsler.append(f"kilde.yaml kunne ikke gemmes: {e}")
    return {"vaerk_id": vid, "kode": k.kode, "parametre": len(blade), "tidsserier": ts_ud,
            "log": log, "revision": revision}


def gem_revision(db, imp: dict, rev: dict, laesning: dict, serier: dict, scriptlog: str,
                 files: str | None = None) -> dict:
    """Revisionen i ÉN transaktion: importens status, værkets revision (låst), bindingen til værket (grundlag, basis),
    parametre + Aendringslog (som ``udfoerAendring``, ``anmodning_id`` = importens), nye tidsserieversioner (også en
    revision, K11 F2) og importens log. ``laesning`` = ``{"basis": blade, "arket": blade}`` (scriptets læsning)."""
    from .tidsserie_db import indsaet_tidsserie

    hvem = (imp.get("uploadet_af") or "fjv_importer_vaerksark")[:200]
    cn = db.forbind(autocommit=False)
    try:
        cur = cn.cursor()
        cur.execute("SELECT status FROM dbo.Vaerksarkimports WITH (UPDLOCK, HOLDLOCK) WHERE id=?", imp["id"])
        r = cur.fetchone()
        if not r or r[0] != "koerer":
            raise ArkFejl(f"importen er ikke længere i gang (status {r[0] if r else None})")
        cur.execute("SELECT CAST(id AS nvarchar(36)), kode, navn, revision, arkiveret FROM dbo.Vaerks "
                    "WITH (UPDLOCK, HOLDLOCK) WHERE id=?", rev["vaerk_id"])
        r = cur.fetchone()
        v = {"id": r[0].lower(), "kode": r[1], "navn": r[2], "revision": int(r[3]), "arkiveret": bool(r[4])} if r else None
        nuv, naeste = {}, 1
        if v:
            cur.execute("SELECT sti, vaerdi_json, raekkefoelge FROM dbo.VaerkParameters WHERE vaerk_id=?", v["id"])
            rk = cur.fetchall()
            nuv = {x[0]: x[1] for x in rk}
            if len(nuv) != len(rk):
                raise ArkFejl("værket har dobbelte parametre - det skal ryddes op, før det kan ændres")
            naeste = max((int(x[2] or 0) for x in rk), default=0) + 1
            cur.execute("SELECT rolle, sti, sha256, CAST(id AS nvarchar(36)) FROM dbo.Tidsseries WITH (UPDLOCK, HOLDLOCK) "
                        "WHERE vaerk_id=? AND aktiv=1 AND status='gyldig'", v["id"])
            aktive = {x[0]: {"sti": x[1], "sha256": x[2], "id": x[3].lower()} for x in cur.fetchall()}
        else:
            aktive = {}
        f = forbered_revision(v, rev, nuv, aktive, laesning, serier, files)
        plan, ny_rev = f["plan"], f["ny_rev"]

        def log(sti, handling, gammel, ny):
            cur.execute("INSERT INTO dbo.Aendringslogs (id, vaerk_id, revision, sti, handling, gammel_json, ny_json, "
                        "aendret_af, tidspunkt, anmodning_id) VALUES (NEWID(),?,?,?,?,?,?,?,SYSUTCDATETIME(),?)",
                        v["id"], ny_rev, sti, handling, gammel, ny, hvem, imp["id"])

        if ny_rev is not None:
            for x in plan["ret"]:
                cur.execute("UPDATE dbo.VaerkParameters SET vaerdi_json=?, aendret_af=?, aendret=SYSUTCDATETIME() "
                            "WHERE vaerk_id=? AND sti=?", x["ny_json"], hvem, v["id"], x["sti"])
                if cur.rowcount != 1:
                    raise RuntimeError(f"Uventet: {cur.rowcount} rækker ramt for {x['sti']}")
                log(x["sti"], "ret", x["gammel_json"], x["ny_json"])
            for x in plan["slet"]:
                cur.execute("DELETE FROM dbo.VaerkParameters WHERE vaerk_id=? AND sti=?", v["id"], x["sti"])
                log(x["sti"], "slet", x["gammel_json"], None)
            for x in plan["opret"]:
                cur.execute("INSERT INTO dbo.VaerkParameters (id, vaerk_id, sti, vaerdi_json, sektion, objekt, kommentar, "
                            "bekraeft, raekkefoelge, aendret_af, aendret) VALUES (NEWID(),?,?,?,?,?,?,0,?,?,SYSUTCDATETIME())",
                            v["id"], x["sti"], x["ny_json"], x["sektion"], x["objekt"], x.get("kommentar"), naeste, hvem)
                naeste += 1
                log(x["sti"], "opret", None, x["ny_json"])
            cur.execute("UPDATE dbo.Vaerks SET revision=?, aendret_af=?, aendret=SYSUTCDATETIME() WHERE id=? AND revision=?",
                        ny_rev, hvem, v["id"], v["revision"])
            if cur.rowcount != 1:
                raise ArkFejl("værket blev ændret samtidig af en anden - eksportér igen")
        ts_id = None
        for rolle, sr in f["serier"].items():
            cur.execute("UPDATE dbo.Tidsseries SET aktiv=0 WHERE vaerk_id=? AND rolle=? AND aktiv=1", v["id"], rolle)
            tid = None
            if sr["res"] is not None:
                tid, udfald = indsaet_tidsserie(cur, v["id"], v["kode"], rolle,
                                                f"Værksark: {'varmelast' if rolle == 'varmelast' else 'solprofil'} rettet i arket ({imp.get('filnavn') or ''})"[:200],
                                                imp.get("filnavn") or "vaerksark.xlsx", sr["res"], "vaerksark", True, hvem,
                                                tidsstempel=sr["tidsstempel"], tidszone="UTC", files=files)
                if udfald == "uaendret":
                    cur.execute("UPDATE dbo.Tidsseries SET aktiv=1 WHERE id=?", tid)
                ts_id = ts_id or tid
            log(*serielog(rolle, aktive.get(rolle), tid, sr["res"]))
        loggen = _log_tekst(f["log"], scriptlog)
        cur.execute("UPDATE dbo.Vaerksarkimports SET status='faerdig', vaerk_id=?, tidsserie_id=?, log=? "
                    "WHERE id=? AND status='koerer'", v["id"], ts_id, loggen, imp["id"])
        if cur.rowcount != 1:
            raise ArkFejl("importens status blev ændret under importen")
        cn.commit()
    except Exception:
        cn.rollback()
        raise
    finally:
        cn.close()
    return {"vaerk_id": v["id"], "kode": v["kode"], "revision": ny_rev, "log": loggen,
            "aendringer": len(plan["ret"]) + len(plan["slet"]) + len(plan["opret"]),
            "tidsserier": {r: (sr["res"].sha256 if sr["res"] else None) for r, sr in f["serier"].items()},
            "ikke_gemt": f["ikke_gemt"]}


def revision_for(db, import_id: str) -> dict | None:
    """Anmodningen bag importen (samme id): revision, hvis den bærer ``basis_sha256``."""
    rk = db.alle("SELECT CAST(vaerk_id AS nvarchar(36)) vaerk_id, forventet_revision, aendringer_json "
                 "FROM dbo.Aendringsanmodnings WHERE id=?", import_id)
    if not rk:
        return None
    b = laes_revision(rk[0]["aendringer_json"])
    if not b:
        return None
    return {"vaerk_id": rk[0]["vaerk_id"].lower(), "forventet_revision": int(rk[0]["forventet_revision"]),
            "basis_sha256": b}


class SqlImportLager:
    """``lager.ImportLager`` mod appens Fabric SQL-database.

    Kalder modulets funktioner ved navn på kaldstidspunktet, så Fabric-adfærden er den
    samme som før lager-grænsefladen (og testenes udskiftninger stadig virker)."""

    def __init__(self, db):
        self.db = db

    def ryd_doede_importer(self) -> int:
        return ryd_doede_importer(self.db)

    def tag_import(self, import_id: str | None) -> dict | None:
        return tag_import(self.db, import_id)

    def saet_fejl(self, import_id: str, besked: str) -> bool:
        return saet_fejl(self.db, import_id, besked)

    def gem_vaerk(self, imp: dict, k, model_sha: str, scriptlog: str,
                  files: str | None = None) -> dict:
        return gem_vaerk(self.db, imp, k, model_sha, scriptlog, files=files)

    def revision_for(self, import_id: str) -> dict | None:
        return revision_for(self.db, import_id)

    def oensket_kode(self, import_id: str) -> str | None:
        return oensket_kode_for(self.db, import_id)

    def gem_revision(self, imp: dict, rev: dict, laesning: dict, serier: dict, scriptlog: str,
                     files: str | None = None) -> dict:
        return gem_revision(self.db, imp, rev, laesning, serier, scriptlog, files=files)

    def motor_pins(self) -> dict:
        from . import db as DB
        return DB.motor_pins(self.db)


def som_import_lager(x):
    """En ``ImportLager`` som den er; alt andet (en ``db.Db``) pakkes i ``SqlImportLager``."""
    return x if hasattr(x, "gem_vaerk") and hasattr(x, "tag_import") else SqlImportLager(x)


def basis_sti(sti: str) -> str:
    """Basis-arkets sti ved siden af det uploadede (``…/<id>.xlsx`` -> ``…/<id>_basis.xlsx``)."""
    if not sti.endswith(".xlsx"):
        raise ArkFejl(f"uventet sti til det uploadede ark: {sti}")
    return sti[:-len(".xlsx")] + "_basis.xlsx"


def laes_oensket_kode(aendringer_json: str | None) -> str | None:
    """Runde 17, del I (I7): koden, appen beder et NYT værk om (``kode`` i en upload_vaerksark-anmodning uden basis), eller
    None. Appen sender arkets egen kode, når arket er eksporteret fra et værk, der ikke findes her, og koden er ledig;
    kun en gyldig, ikke-reserveret kode bruges. En revision (``basis_sha256``) får aldrig en ny kode."""
    try:
        v = json.loads(aendringer_json or "[]")
    except (TypeError, ValueError):
        return None
    if not (isinstance(v, list) and v and isinstance(v[0], dict) and v[0].get("handling") == "upload_vaerksark"):
        return None
    kode = v[0].get("kode")
    if v[0].get("basis_sha256") or not isinstance(kode, str) or not _KODE.fullmatch(kode) or kode in RESERVEREDE_KODER:
        return None
    return kode


def anvend_oensket_kode(k: Konvertering, kode: str | None) -> None:
    """Giv det nye værk den ønskede kode i stedet for modelscriptets (slug af værkets navn), og sig det i loggen.
    Findes koden allerede, afviser ``gem_vaerk`` i sin transaktion som før."""
    if kode and kode != k.kode:
        k.kodenote = (f"Værket får arkets egen kode {kode!r} (værket, arket er eksporteret fra); af navnet på arket "
                      f"Priser ville koden være {k.kode!r}.")
        k.kode = kode


def bekraeft_oensket_kode(k: Konvertering, kode: str | None, ark: Path) -> str | None:
    """Den ønskede kode, hvis arkets egen markering (``_app``) bærer netop den; ellers None og en linje i loggen."""
    if not kode:
        return None
    from . import revision as REV
    m = REV.laes_markering(ark)
    # Del L (Codex 6, P3 · J5): kun en GYLDIG appmarkering — samme krav som uploadkortet (eksporter.ts › læsMarkering):
    # et af appens formater, et værks-id, en heltallig revision, sha256 og grundlag. Før fik et _app-ark med
    # format=other-application og koden, men uden id og hashfelter, koden tildelt.
    gyldig = bool(m) and m.get("format") in (REV.FORMAT, REV.FORMAT_FOER) \
        and bool(re.fullmatch(r"[0-9a-f-]{36}", m.get("vaerk_id") or "")) and isinstance(m.get("revision"), int) \
        and bool(re.fullmatch(r"[0-9a-f]{64}", m.get("sha256") or "")) and bool(re.fullmatch(r"[0-9a-f]{64}", m.get("grundlag") or ""))
    egen = (m or {}).get("vaerk_kode") or "" if gyldig else ""
    if egen == kode:
        return kode
    k.kodenote = (f"Den ønskede kode {kode!r} ignoreres: "
                  + (f"arkets markering bærer koden {egen!r}" if egen
                     else "arket har ingen gyldig appmarkering med en værkskode" if m else "arket har ingen markering med en værkskode")
                  + f"; værket får koden {k.kode!r} af navnet på arket Priser.")
    return None


def oensket_kode_for(db, import_id: str) -> str | None:
    """Anmodningen bag importen (samme id): den ønskede kode, eller None."""
    rk = db.alle("SELECT aendringer_json FROM dbo.Aendringsanmodnings WHERE id=?", import_id)
    return laes_oensket_kode(rk[0]["aendringer_json"]) if rk else None


def laes_revision(aendringer_json: str | None) -> str | None:
    """``basis_sha256`` fra en upload_vaerksark-anmodning (revision), ellers None."""
    try:
        v = json.loads(aendringer_json or "[]")
    except ValueError:
        return None
    if isinstance(v, list) and v and isinstance(v[0], dict) and v[0].get("handling") == "upload_vaerksark":
        b = v[0].get("basis_sha256")
        return b.lower() if isinstance(b, str) and re.fullmatch(r"[0-9a-fA-F]{64}", b) else None
    return None


def _filrod(files: str | None, sti: str) -> Path:
    return Path(files or K.FILES) / (sti[len("Files/"):] if sti.startswith("Files/") else sti)


def laes_gemt_serie(files: str | None, sti: str | None) -> dict:
    """Den gemte, normaliserede serie (``time,mw``) som {tid: værditekst}."""
    from . import revision as REV
    if not sti:
        return {}
    p = _filrod(files, sti)
    if not p.is_file():
        raise ArkFejl(f"værkets aktive tidsserie ({sti}) findes ikke i lakehouset")
    return REV.punkter(p.read_bytes())


def ny_serie(rolle: str, gemt: dict, aendr: dict, vaerk: dict | None):
    """Værkets gemte serie med arkets ændrede timer, normaliseret som enhver anden tidsserie (oraklet).
    None = arket har ingen timer tilbage (serien slås fra; modellen bruger da sin syntese)."""
    from . import revision as REV
    tekst = REV.flet_serie(gemt, aendr)
    if tekst.count("\n") <= 1:
        return None
    res = DK.valider(tekst, rolle, tidszone="UTC", tidsstempel="start", vaerk=vaerk)
    if res.status != "gyldig":
        raise ArkFejl(f"{rolle}en efter arkets ændringer er ikke gyldig: " + "; ".join(res.validering.get("fejl") or []))
    return res


def serielog(rolle: str, gammel: dict | None, ny_id: str | None, res) -> tuple:
    """Revisionslogrækken for en tidsserieændring (K11 F2): sti ``tidsserie.<rolle>``, gammel/ny som id + sha256."""
    g = json.dumps({"tidsserie_id": gammel["id"], "sha256": gammel["sha256"]}) if gammel else None
    n = json.dumps({"tidsserie_id": ny_id, "sha256": res.sha256}) if res is not None else None
    return f"tidsserie.{rolle}", ("slet" if n is None else "opret" if g is None else "ret"), g, n


def revisionstekst(plan: dict, serier: dict, v: dict, ny_rev: int | None, ikke_gemt: list | None = None,
                   kilder: dict | None = None, noter: list | None = None) -> str:
    """Importens log for en revision: hvad der blev gemt (eller at intet blev) — og hvad der ikke gemmes.

    ``kilder`` (runde 14) = {sti: "Start og drift!D7"} for de felter, appens egne faner bestemmer; linjen for en
    sådan ændring siger, at den kom fra fanen og ikke fra modelscriptet. ``noter`` er lagets egne linjer."""
    n = len(plan["ret"]) + len(plan["slet"]) + len(plan["opret"])
    kilder = kilder or {}
    fra = lambda sti: f"  [appens fane {kilder[sti]}]" if sti in kilder else ""   # noqa: E731
    ikke = [f"Ikke gemt: {x}." for x in (ikke_gemt or [])] + list(noter or [])
    if not n and not serier:
        if ikke:
            return "\n".join([f"Ingen ændringer, der kan gemmes: arket ændrer kun felter, der ikke gemmes ved genupload. "
                              f"'{v['kode']}' revision {v['revision']} er uændret.", *ikke])
        return (f"Ingen ændringer: arket giver præcis det samme input til modellen som '{v['kode']}' revision "
                f"{v['revision']}. Intet er gemt.")
    linjer = [f"Revision {ny_rev} af '{v['kode']}' er gemt fra arket ({n} parameterændring(er), "
              f"{len(serier)} tidsserie(r), revision {v['revision']} -> {ny_rev})."]
    vist = 0
    for r in plan["ret"]:
        if vist < 40:
            linjer.append(f"  {r['sti']}: {r['gammel_json']} -> {r['ny_json']}{fra(r['sti'])}")
        vist += 1
    for r in plan["opret"]:
        if vist < 40:
            linjer.append(f"  {r['sti']}: (ny) {r['ny_json']}{fra(r['sti'])}")
        vist += 1
    for r in plan["slet"]:
        if vist < 40:
            linjer.append(f"  {r['sti']}: {r['gammel_json']} (fjernet){fra(r['sti'])}")
        vist += 1
    if vist > 40:
        linjer.append(f"  … og {vist - 40} flere (se værkets revisionslog)")
    for rolle, s in serier.items():
        linjer.append(f"{'Varmelast' if rolle == 'varmelast' else 'Solprofil'}: {s['opsummering']}"
                      + (" - ny version er aktiv." if s.get("res") is not None else " - serien er slået fra."))
    return "\n".join(linjer + ikke)


def forbered_revision(v: dict | None, rev: dict, nuvaerende: dict, aktive: dict, laesning: dict, serier: dict,
                      files: str | None) -> dict:
    """Fælles for alle lagre, i deres transaktion: kontrol (som ``udfoerAendring``), bindingen til værket (K11 F4),
    objektnavnene (F1), planen og de nye serier.

    ``v`` = værkets række (låst), ``nuvaerende`` = dets blade, ``aktive`` = {rolle: {id, sti, sha256}} for de aktive
    serier, ``laesning`` = scriptets læsning af basis og arket. Returnerer ``{plan, serier, ny_rev, log, ikke_gemt}``;
    ``ny_rev`` er None, når intet ændres."""
    from . import arklag as LAG
    from . import modelkrav as MK
    from . import revision as REV
    if not v:
        raise ArkFejl("værket, arket er eksporteret fra, findes ikke længere - upload arket som et nyt værk "
                      "(fjern det skjulte ark _app) eller eksportér et andet værk")
    if v.get("arkiveret"):
        raise ArkFejl(f"værket '{v['kode']}' er arkiveret og kan ikke ændres")
    if int(v["revision"]) != int(rev["forventet_revision"]):
        raise ArkFejl(f"værket '{v['kode']}' er ændret, siden arket blev eksporteret (revision "
                      f"{rev['forventet_revision']} -> {v['revision']}). Intet er gemt: eksportér værket igen og "
                      "læg dine ændringer ind i det nye ark")
    m = rev.get("markering") or {}
    nu = REV.grundlag(nuvaerende, {r: a.get("sha256") for r, a in aktive.items()})
    if m.get("grundlag") != nu:
        raise ArkFejl(f"værket '{v['kode']}' er ikke længere det, arket blev eksporteret fra (parametre eller aktive "
                      "tidsserier er ændret). Intet er gemt: eksportér værket igen")
    try:
        kort = REV.objektkort(nuvaerende, laesning["basis"], laesning["arket"])
        basis = REV.oversaet(laesning["basis"], kort)
        arket = REV.oversaet(laesning["arket"], kort)
        # Codex fund 3: de felter, appens faner bestemmer — i arket ELLER i basis — kan gemmes, også i konverteringens
        # egne sektioner (solver, meta, varmelastparametre). Basis skal da være værkets eksport på dem; ellers kunne en
        # forfalsket basis med arkets værdi gøre en ændring usynlig.
        lagstier = {REV.oversaet_sti(s, kort) for s in {**(laesning.get("kilder") or {}),
                                                         **(laesning.get("basis_kilder") or {})}}
        afvig = REV.tjek_basis(nuvaerende, basis, m.get("afvigelser") or [], lagstier)
        if afvig:
            raise REV.RevisionsFejl(
                f"basis er ikke værkets eksport af revision {v['revision']} ({len(afvig)} felt(er) afviger, fx "
                f"{', '.join(afvig[:3])}). Intet er gemt: eksportér værket igen")
        # Runde 14: felter, appens faner bestemmer i arket, er brugerens egne tal — også i konverteringens sektioner.
        kilder = {REV.oversaet_sti(s, kort): hvor for s, hvor in (laesning.get("kilder") or {}).items()}
        plan = REV.planlaeg(nuvaerende, REV.forskelle(basis, arket, set(kilder)))
    except REV.RevisionsFejl as e:
        raise ArkFejl(str(e)) from e
    for x in plan["opret"]:
        if x["sti"] in kilder:
            x["kommentar"] = LAG.kommentar(kilder[x["sti"]], None)
    efter = REV.anvend(nuvaerende, plan)
    if kilder:
        # Som et nyt værk i appen: det færdige værk skal kunne bruges af modellen. Kun NYE brud afviser — et værk,
        # der allerede manglede noget, kan stadig rettes i arket.
        foer = set(MK.fejl(nuvaerende))
        nye = [f for f in MK.fejl(efter) if f not in foer]
        if nye:
            raise ArkFejl("Arkets ændringer giver et værk, modellen ikke kan bruge: "
                          + MK.besked(nye)[len("Værket kan ikke bruges af modellen: "):] + " Intet er gemt.")
    ud_serier = {}
    for rolle, sr in serier.items():
        gemt = laes_gemt_serie(files, (aktive.get(rolle) or {}).get("sti"))
        ud_serier[rolle] = {**sr, "res": ny_serie(rolle, gemt, sr["aendringer"], None)}
    n = len(plan["ret"]) + len(plan["slet"]) + len(plan["opret"])
    # K11 F2: en tidsserieændring er også en revision (samtidighedskontrol, revisionslog i uploaderens navn).
    ny_rev = int(v["revision"]) + 1 if (n or ud_serier) else None
    # Det, scriptet selv læser forskelligt, men som aldrig gemmes (K11 F5), afgøres på scriptets egne læsninger.
    script = laesning.get("script") or laesning
    ikke = REV.ikke_gemt(script["basis"], script["arket"], tuple(ud_serier))
    noter = list(laesning.get("noter") or [])
    if ny_rev is not None:
        adv = LAG.foerste_time_advarsel(efter, True)
        noter += [f"Advarsel - {a}" for a in ([adv] if adv else []) + LAG.start_stop_advarsler(efter)]
    return {"plan": plan, "serier": ud_serier, "ny_rev": ny_rev, "ikke_gemt": ikke,
            "log": revisionstekst(plan, ud_serier, v, ny_rev, ikke, kilder, noter)}


def importer_et(db, imp: dict, model_sha: str, timeslut: bool, rap,
                files: str | None = None) -> dict:
    """Hele forløbet for én overtaget import. Rejser aldrig for en arkfejl (den bliver ``fejl``).

    ``db`` er en ``lager.ImportLager`` (eller en ``db.Db``, der pakkes)."""
    lager = som_import_lager(db)
    files = files or K.FILES
    arbejde = Path(tempfile.gettempdir()) / "fjv_vaerksark" / imp["id"]
    shutil.rmtree(arbejde, ignore_errors=True)
    arbejde.mkdir(parents=True)
    t0 = time.time()
    try:
        sti = imp.get("sti") or K.lh_sti("fjv", "uploads", f"{imp['id']}.xlsx")
        kilde = Path(files) / (sti[len("Files/"):] if sti.startswith("Files/") else sti)
        if not kilde.is_file():
            raise ArkFejl(f"den uploadede fil findes ikke i lakehouset ({sti}) - upload arket igen")
        ark = arbejde / "ark.xlsx"
        shutil.copyfile(kilde, ark)
        rap.trin("ark", {"sti": sti, "bytes": ark.stat().st_size, "zip": tjek_zip(ark)})
        kode_lh, _ = R.sikr_model(model_sha)
        kode = R.lokal_kodekopi(kode_lh, arbejde / "kode")
        miljoelog: list = []
        py = R.byg_miljoe(kode / "requirements.txt", Path(tempfile.gettempdir()) / "fjv_venv",
                          miljoelog)
        # Runde 14 (brief C): en række, scriptet ville springe over uden besked, afviser importen med rækkenummer.
        from . import arklag as LAG
        try:
            LAG.tjek_tavse_raekker(ark)
        except LAG.TavsRaekke as e:
            raise ArkFejl(str(e)) from e
        rc, log = koer_script(kode, py, ark, arbejde / "ud", timeslut)
        (arbejde / "log.txt").write_text(log, encoding="utf-8")
        rap.trin("script", {"rc": rc, "log_hale": log[-1500:]})
        if rc != 0:
            raise ArkFejl(fejl_fra_log(log, rc))
        tz = kildens_tidszone(kode, py, ark)
        k = konverter_output(arbejde / "ud", tz, timeslut, kildens_tidszone(kode, py, ark, "Solvarme"))
        laeg_lag(k, ark)
        if k.lag is not None:
            rap.trin("lag", {"faner": k.lag.antal, "aendringer": len(k.lag.aendringer), "noter": k.lag.noter[:5]})
        rev = lager.revision_for(imp["id"]) if hasattr(lager, "revision_for") else None
        if rev:
            res = importer_revision(lager, imp, rev, k, kode, py, kilde, arbejde, timeslut, log, rap, files)
            res.update(status="faerdig", sekunder=round(time.time() - t0, 1))
            rap.trin("faerdig", {x: res.get(x) for x in ("vaerk_id", "revision", "aendringer")})
            return res
        # Runde 17, del I (I7): arkets egen kode, når appen beder om den (et ark fra et værk, der ikke findes her).
        # Del J, J5 (Codex 5, P2.5): kun når den er lig med koden i arkets EGEN markering — ellers kunne en almindelig
        # upload få en vilkårlig ledig kode, og loggen kaldte den "arkets egen".
        oensket = lager.oensket_kode(imp["id"]) if hasattr(lager, "oensket_kode") else None
        anvend_oensket_kode(k, bekraeft_oensket_kode(k, oensket, ark))
        afslut_nyt_vaerk(k)
        res = lager.gem_vaerk(imp, k, model_sha, log, files=files)
        res.update(status="faerdig", sekunder=round(time.time() - t0, 1), advarsler=k.advarsler)
        rap.trin("faerdig", {x: res[x] for x in ("vaerk_id", "kode", "parametre", "tidsserier")})
        return res
    except ArkFejl as e:
        besked = str(e)
    except Exception as e:                      # motorfejl, ikke en arkfejl
        besked = f"Importen fejlede ({type(e).__name__}): {e}"
        rap.fejl(e)
    try:
        log = (arbejde / "log.txt").read_text(encoding="utf-8") if (arbejde / "log.txt").exists() else ""
    except OSError:
        log = ""
    lager.saet_fejl(imp["id"], _log_tekst(besked, log))
    rap.trin("fejl", besked)
    return {"status": "fejl", "besked": besked, "sekunder": round(time.time() - t0, 1)}


def afslut_nyt_vaerk(k: Konvertering) -> None:
    """Kontrollen af et NYT værk, før det gemmes (runde 14): med appens faner skal det færdige værk opfylde
    modellens minimumskrav (som ``opret_vaerk`` i appen), og står hver styrbar enhed til slukket ved start, får
    importens log en advarsel (brief C). Et ark uden appens faner kontrolleres ikke mod kravene — det er
    modelscriptets egen case, som før."""
    from . import arklag as LAG
    from . import modelkrav as MK
    blade = {p.sti: p.vaerdi_json for p in k.params}
    if k.lag is not None:
        brud = MK.fejl(blade)
        if brud:
            raise ArkFejl("Appens faner i arket giver et værk, modellen ikke kan bruge: "
                          + MK.besked(brud)[len("Værket kan ikke bruges af modellen: "):] + " Intet er gemt.")
    adv = LAG.foerste_time_advarsel(blade, k.lag is not None)
    k.advarsler[:0] = ([adv] if adv else []) + LAG.start_stop_advarsler(blade)


def laesning_af(kb: Konvertering, k: Konvertering) -> dict:
    """Det, ``forbered_revision`` får om de to læsninger: bladene efter laget, scriptets egne læsninger, de stier,
    appens faner bestemmer i arket (``kilder``) og i basis (``basis_kilder``), og lagets linjer til loggen."""
    blade = lambda ps: {p.sti: p.vaerdi_json for p in ps}   # noqa: E731
    stier = lambda x: ({**x.lag.kilder, **x.lag.fjernet} if x.lag is not None else {})   # noqa: E731
    return {"basis": blade(kb.params), "arket": blade(k.params),
            "script": {"basis": blade(kb.script_params or kb.params), "arket": blade(k.script_params or k.params)},
            "kilder": stier(k), "basis_kilder": stier(kb),
            "noter": (list(k.lag.noter) + [f"Advarsel - {a}" for a in k.lag.advarsler] if k.lag is not None else [])}


def importer_revision(lager, imp: dict, rev: dict, k, kode: Path, py: str, kilde: Path, arbejde: Path,
                      timeslut: bool, log: str, rap, files: str | None) -> dict:
    """Revision: scriptet på basis-arket også; forskellen (``fjv.revision``) gemmes af lageret i én transaktion."""
    import base64
    import hashlib

    from . import revision as REV
    bkilde = kilde.with_name(kilde.name[:-len(".xlsx")] + "_basis.xlsx")
    if not bkilde.is_file():
        raise ArkFejl("basis-arket (appens eksport af værkets revision) mangler - upload arket igen")
    basis = arbejde / "basis" / "ark.xlsx"         # samme filnavn som arket: scriptets tekster nævner filnavnet
    basis.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(bkilde, basis)
    # Anmodningen binder base64-teksten (som arkets sha256, KONTRAKT §6d).
    if hashlib.sha256(base64.b64encode(basis.read_bytes())).hexdigest() != rev["basis_sha256"]:
        raise ArkFejl("basis-arket passer ikke med anmodningens sha256 - upload arket igen")
    tjek_zip(basis)
    # K11 F4: arket og basis skal bære samme markering for netop anmodningens værk og revision; grundlaget
    # kontrolleres mod databasen i lagerets transaktion (forbered_revision).
    try:
        rev = {**rev, "markering": REV.tjek_markeringer(REV.laes_markering(kilde), REV.laes_markering(basis),
                                                         rev["vaerk_id"], rev["forventet_revision"])}
    except REV.RevisionsFejl as e:
        raise ArkFejl(str(e)) from e
    rc, blog = koer_script(kode, py, basis, arbejde / "basis" / "ud", timeslut)
    rap.trin("script_basis", {"rc": rc, "log_hale": blog[-800:]})
    if rc != 0:
        raise ArkFejl("appens eksport af værket kunne ikke læses af modelscriptet: " + fejl_fra_log(blog, rc))
    kb = konverter_output(arbejde / "basis" / "ud", kildens_tidszone(kode, py, basis), timeslut,
                          kildens_tidszone(kode, py, basis, "Solvarme"))
    # Runde 14: appens faner lægges på basis PRÆCIS som på arket, så kun brugerens ændringer er forskellen.
    laeg_lag(kb, basis)
    laesning = laesning_af(kb, k)
    serier = serieforskelle(kb, k, timeslut)
    rap.trin("revision", {"vaerk_id": rev["vaerk_id"], "forventet_revision": rev["forventet_revision"],
                          "serier": {r: s["opsummering"] for r, s in serier.items()}})
    return lager.gem_revision(imp, rev, laesning, serier, log, files=files)


def serieforskelle(kb, k, timeslut: bool) -> dict:
    """Tidsseriernes ændrede timer mellem basis (``kb``) og arket (``k``), pr. rolle."""
    from . import revision as REV
    serier = {}
    for rolle in ("varmelast", "solprofil"):
        a = next((t["res"] for t in kb.tidsserier if t["rolle"] == rolle), None)
        b = next((t["res"] for t in k.tidsserier if t["rolle"] == rolle), None)
        pa, pb = REV.punkter(a.data if a else None), REV.punkter(b.data if b else None)
        ae = REV.serieaendringer(pa, pb)
        if REV.har_aendringer(ae):
            serier[rolle] = {"aendringer": ae, "opsummering": REV.opsummer(ae, pa, pb),
                             "tidsstempel": "slut" if timeslut else "start"}
    return serier


def koer_notebook(konfig: dict, rap, *, import_id: str = "", timeslut: bool = False,
                  maks: int = 10) -> dict:
    """Notebookens indgang: tag ``import_id`` (eller alle i kø, FIFO) og importér dem."""
    from .db import Db
    return koer_importer(SqlImportLager(Db(konfig)), rap, import_id=import_id,
                         timeslut=timeslut, maks=maks)


def koer_importer(lager, rap, *, import_id: str = "", timeslut: bool = False,
                  maks: int = 10) -> dict:
    """Importjobbet mod en vilkårlig ``lager.ImportLager`` (Fabric eller lokalt)."""
    rap.trin("hukommelsesloft", maal_loft())
    doede = lager.ryd_doede_importer()
    if doede:
        rap.trin("ryddet_doede", doede)
    pins = lager.motor_pins()
    ud = {"importer": [], "ok": True, "model_commit": pins["model_commit"]}
    # Først den bestilte import (hvis angivet), derefter RESTEN af køen (K5-F4): en import,
    # hvis jobstart fejlede (fx HTTP 429), står i 'koe' uden at noget job tager den. Hvert
    # job tømmer derfor køen, så den næste upload - eller en genstart fra appen - også tager
    # de strandede. Den betingede overtagelse (koe -> koerer) sikrer, at to samtidige jobs
    # aldrig tager samme række.
    oensket = import_id.strip().lower() or None
    for _ in range(maks):
        imp = lager.tag_import(oensket)
        if imp is None and oensket:
            if not ud["importer"]:
                rap.advar(f"importen {import_id} står ikke i 'koe' (allerede taget eller kørt)")
            oensket = None
            imp = lager.tag_import(None)
        if imp is None:
            break
        oensket = None
        rap.trin("import", {"id": imp["id"], "filnavn": imp.get("filnavn")})
        # Brugerens valg på rækken (Vaerksarkimport.timeslut) eller notebookens parameter.
        r = importer_et(lager, imp, pins["model_commit"], bool(timeslut or imp.get("timeslut")), rap)
        ud["importer"].append({"id": imp["id"], **{k: r.get(k) for k in
                                                  ("status", "kode", "vaerk_id", "besked", "sekunder")}})
    # 'fejl' i en import er brugerens ark, ikke notebookens fejl: jobbet er ok, hvis
    # hver import endte i en sluttilstand med en forklaring.
    ud["ok"] = all(i["status"] in ("faerdig", "fejl") for i in ud["importer"])
    return ud
