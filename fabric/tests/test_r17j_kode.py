"""Runde 17, del J, J5 (Codex gennemgang 5, P2.5): den ønskede værkskode.

1. ``_KODE.match`` med ``$`` godtog et afsluttende linjeskift: ``"nyt\\n"`` og ``"andeby\\n"`` kom igennem
   ``laes_oensket_kode`` (mængdetjekket sammenligner den fulde streng) og blev givet videre som værkskode. Nu ``fullmatch``.
2. Koden kom alene fra anmodningen: en almindelig upload kunne få en vilkårlig ledig kode, og loggen kaldte den "arkets
   egen". Nu bruges den kun, når den er lig med koden i arkets egen markering (det skjulte ark ``_app``); ellers ignoreres
   den, og det står i importens log.
"""

from __future__ import annotations

import json
import tempfile
import unittest
from pathlib import Path

from fjv import arklag as LAG
from fjv import konstanter as K
from fjv import revision as REV
from fjv import runtime as R
from fjv import vaerksark as VS
from fjv.rapport import Rapport

from tests import test_revision as TR

IID = "eeeeeeee-0000-4000-8000-0000000000cc"


def anmodning(kode) -> str:
    return json.dumps([{"handling": "upload_vaerksark", "filnavn": "a.xlsx", "sha256": "0" * 64, "kode": kode}])


class Helstreng(unittest.TestCase):
    def test_afsluttende_linjeskift_afvises(self):
        for x in ("nyt\n", "andeby\n", "andeby\r\n", "andeby ", "a" * 60 + "\n"):
            self.assertIsNone(VS.laes_oensket_kode(anmodning(x)), repr(x))

    def test_laengden_ved_graensen(self):
        self.assertEqual(VS.laes_oensket_kode(anmodning("a" * 60)), "a" * 60)
        self.assertIsNone(VS.laes_oensket_kode(anmodning("a" * 61)))


def ark(sti: Path, kode: str | None, raekker: list | None = None) -> Path:
    """Et ark med (eller uden) appens markering ``_app``; ``kode`` er markeringens vaerk_kode. ``raekker`` (del L): en
    vilkårlig markering i stedet for appens gyldige."""
    if raekker is not None:
        return TR.TestK11Binding.xlsx(sti, raekker)
    if kode is None:
        import zipfile
        with zipfile.ZipFile(sti, "w") as z:
            z.writestr("xl/workbook.xml", "<workbook/>")
        return sti
    return TR.TestK11Binding.xlsx(sti, [("format", REV.FORMAT), ("vaerk_id", "6E84C3A2-0000-4000-8000-000000000001"), ("vaerk_kode", kode),
                                     ("revision", "1"), ("sha256", "1" * 64), ("grundlag", "2" * 64), ("afvigelser", "[]")])


SIDST: dict = {}


def koer(oensket: str | None, markering: str | None, raekker: list | None = None, advarsler: list | None = None):
    """``importer_et`` med modelscriptet udskiftet; giver koden, ``gem_vaerk`` fik, og konverteringens advarsler.
    Del L: ``raekker`` = en vilkårlig markering; ``advarsler`` = konverteringens advarsler før koden afgøres. Konverteringen
    selv ligger i ``SIDST["k"]`` (til importens fælles log, ``oprettet_log``)."""
    tmp = Path(tempfile.mkdtemp())
    up = tmp / "Files" / "fjv" / "uploads"
    up.mkdir(parents=True)
    ark(up / f"{IID}.xlsx", markering, raekker)
    gemt = {}

    class Lager:
        def ryd_doede_importer(self): return 0
        def tag_import(self, i): return None
        def saet_fejl(self, i, besked): gemt["fejl"] = besked; return True
        def gem_vaerk(self, imp, k, sha, log, files=None): gemt["kode"] = k.kode; gemt["adv"] = list(k.advarsler); return {"vaerk_id": "v", "kode": k.kode, "parametre": 0, "tidsserier": []}
        def revision_for(self, i): return None
        def oensket_kode(self, i): return oensket
        def gem_revision(self, *a, **kw): raise AssertionError("ingen revision")
        def motor_pins(self): return {}

    k = VS.Konvertering(kode="andeby_fiktivt_referencevaerk", navn="Andeby", beskrivelse=None, tekst="", params=[], advarsler=list(advarsler or []))
    SIDST["k"] = k
    gl = {n: getattr(R, n) for n in ("sikr_model", "lokal_kodekopi", "byg_miljoe")}
    gl_vs = {n: getattr(VS, n) for n in ("koer_script", "kildens_tidszone", "konverter_output", "laeg_lag", "afslut_nyt_vaerk", "tjek_zip")}
    gl_lag = LAG.tjek_tavse_raekker
    try:
        R.sikr_model = lambda sha, files=None: (tmp, {})
        R.lokal_kodekopi = lambda *a, **kw: tmp
        R.byg_miljoe = lambda *a, **kw: "python"
        for n in ("koer_script",):
            setattr(VS, n, lambda *a, **kw: (0, "ok"))
        VS.kildens_tidszone = lambda *a, **kw: "UTC"
        VS.konverter_output = lambda *a, **kw: k
        VS.laeg_lag = lambda *a, **kw: None
        VS.afslut_nyt_vaerk = lambda *a, **kw: None
        VS.tjek_zip = lambda *a, **kw: {}
        LAG.tjek_tavse_raekker = lambda *a, **kw: None
        r = VS.importer_et(Lager(), {"id": IID}, K.MODEL_COMMIT, False, Rapport("t", sti=str(tmp / "r.json")), files=str(tmp / "Files"))
    finally:
        for n, f in gl.items():
            setattr(R, n, f)
        for n, f in gl_vs.items():
            setattr(VS, n, f)
        LAG.tjek_tavse_raekker = gl_lag
    assert r["status"] == "faerdig", gemt.get("fejl")
    # Del L (Codex 6, P3 · J5): det, brugeren ser, er importens FÆLLES log (oprettet_log, som alle lagre skriver) —
    # ikke konverteringens advarselsliste, der afkortes til seks linjer i loggen.
    return gemt["kode"], VS.oprettet_log(SIDST["k"], [], [])


class Markeringen(unittest.TestCase):
    def test_samme_kode_som_markeringen_bruges(self):
        kode, adv = koer("andeby", "andeby")
        self.assertEqual(kode, "andeby")
        self.assertTrue(any("arkets egen kode" in a for a in adv), adv)

    def test_anden_kode_end_markeringen_ignoreres_og_logges(self):
        kode, adv = koer("andeby", "gaesby_test")                          # før: andeby
        self.assertEqual(kode, "andeby_fiktivt_referencevaerk")
        self.assertTrue(any("ignoreres" in a and "gaesby_test" in a for a in adv), adv)

    def test_ark_uden_markering_faar_ingen_oensket_kode(self):
        kode, adv = koer("andeby", None)                                    # før: andeby
        self.assertEqual(kode, "andeby_fiktivt_referencevaerk")
        self.assertTrue(any("ignoreres" in a and "ingen markering" in a for a in adv), adv)

    def test_uden_oensket_kode_som_foer(self):
        kode, log = koer(None, "andeby")
        self.assertEqual(kode, "andeby_fiktivt_referencevaerk")
        self.assertFalse(any("ønskede kode" in a or "arkets egen kode" in a for a in log), log)


if __name__ == "__main__":
    unittest.main()
