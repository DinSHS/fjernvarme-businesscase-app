"""Runde 17, del I, I7 (ekstra test N1, første punkt): et nyt værk fra et ark, eksporteret fra et andet værk, får
arkets egen kode, når appen beder om den.

Før gav importen altid værket modelscriptets kode (casefilens navn = slug af 'værkets navn' i Priser): ``andeby`` blev til
``andeby_fiktivt_referencevaerk`` i en ny installation, og arkivets kørsler (de matcher på koden) kunne ikke importeres.
Nu sender appen arkets kode i anmodningen (``aendringer_json[0].kode``), når den er ledig; arbejderen bruger den, hvis den
er en gyldig, ikke-reserveret kode. En optaget kode afvises stadig i ``gem_vaerk``'s transaktion, som før.
"""

from __future__ import annotations

import json
import tempfile
import unittest
from pathlib import Path

from fjv import arklag as LAG
from fjv import konstanter as K
from fjv import lager as L
from fjv import lager_minne as LM
from fjv import runtime as R
from fjv import vaerksark as VS
from fjv.rapport import Rapport

IID = "dddddddd-0000-4000-8000-0000000000bb"


def anmodning(**felter) -> str:
    return json.dumps([{"handling": "upload_vaerksark", "filnavn": "andeby_rev2.xlsx", "sha256": "0" * 64, **felter}])


class LaesKode(unittest.TestCase):
    def test_gyldig_kode_laeses(self):
        self.assertEqual(VS.laes_oensket_kode(anmodning(kode="andeby")), "andeby")

    def test_ugyldig_reserveret_eller_manglende_kode_ignoreres(self):
        for x in (anmodning(), anmodning(kode="Andeby"), anmodning(kode="a-b"), anmodning(kode="x" * 61), anmodning(kode="nyt"),
                  anmodning(kode=7), "ikke json", None,
                  json.dumps([{"handling": "upload_tidsserie", "kode": "andeby"}])):
            self.assertIsNone(VS.laes_oensket_kode(x), x)

    def test_en_revision_faar_aldrig_en_ny_kode(self):
        self.assertIsNone(VS.laes_oensket_kode(anmodning(kode="andeby", basis_sha256="a" * 64)))


class AnvendKode(unittest.TestCase):
    def k(self):
        return VS.Konvertering(kode="andeby_fiktivt_referencevaerk", navn="Andeby — fiktivt referenceværk", beskrivelse=None,
                               tekst="meta: {}\n", params=[])

    def test_oensket_kode_erstatter_navnets_og_siges_i_loggen(self):
        k = self.k()
        VS.anvend_oensket_kode(k, "andeby")
        self.assertEqual(k.kode, "andeby")
        # Del L: en egen linje i importens log (kodenote), ikke en af de afkortede advarsler.
        self.assertIn("andeby_fiktivt_referencevaerk", k.kodenote)
        self.assertIn("arkets egen kode", k.kodenote)
        self.assertIn(k.kodenote, VS.oprettet_log(k, [], []))

    def test_uden_oensket_kode_som_foer(self):
        k = self.k()
        VS.anvend_oensket_kode(k, None)
        self.assertEqual((k.kode, k.advarsler), ("andeby_fiktivt_referencevaerk", []))


class Lagrene(unittest.TestCase):
    def test_minne_lageret_laeser_anmodningen(self):
        db = LM.MinneDb()
        lager = LM.MinneImportLager(db)
        db.anmodninger[IID] = {"vaerk_id": "00000000-0000-0000-0000-000000000000", "forventet_revision": 0,
                               "aendringer_json": anmodning(kode="andeby")}
        self.assertEqual(lager.oensket_kode(IID), "andeby")
        self.assertIsNone(lager.oensket_kode("ffffffff-0000-4000-8000-000000000000"))

    def test_lagrene_overholder_formen(self):
        for obj in (LM.MinneImportLager(LM.MinneDb()), VS.SqlImportLager(None)):
            self.assertEqual(L.mangler(obj, L.ImportLager), [], type(obj).__name__)


class ImportenBrugerKoden(unittest.TestCase):
    """``importer_et`` med modelscriptet udskiftet: koden, ``gem_vaerk`` får, er arkets, når anmodningen beder om den."""

    def koer(self, oensket):
        tmp = Path(tempfile.mkdtemp())
        up = tmp / "Files" / "fjv" / "uploads"
        up.mkdir(parents=True)
        # Del J (J5): arket bærer appens markering med koden andeby — arbejderen bruger kun en ønsket kode, der er lig med den.
        from tests import test_revision as TR
        from fjv import revision as REV
        TR.TestK11Binding.xlsx(up / f"{IID}.xlsx", [("format", REV.FORMAT), ("vaerk_id", "6E84C3A2-0000-4000-8000-000000000001"),
                                                     ("vaerk_kode", "andeby"), ("revision", "1"), ("sha256", "1" * 64),
                                                     ("grundlag", "2" * 64), ("afvigelser", "[]")])
        gemt = {}

        class Lager:
            def ryd_doede_importer(self): return 0
            def tag_import(self, i): return None
            def saet_fejl(self, i, besked): gemt["fejl"] = besked; return True
            def gem_vaerk(self, imp, k, sha, log, files=None): gemt["kode"] = k.kode; return {"vaerk_id": "v", "kode": k.kode, "parametre": 0, "tidsserier": []}
            def revision_for(self, i): return None
            def oensket_kode(self, i): return oensket
            def gem_revision(self, *a, **k): raise AssertionError("ingen revision")
            def motor_pins(self): return {}

        k = VS.Konvertering(kode="andeby_fiktivt_referencevaerk", navn="Andeby", beskrivelse=None, tekst="", params=[])
        gl = {n: getattr(R, n) for n in ("sikr_model", "lokal_kodekopi", "byg_miljoe")}
        gl_vs = {n: getattr(VS, n) for n in ("koer_script", "kildens_tidszone", "konverter_output", "laeg_lag", "afslut_nyt_vaerk")}
        gl_lag = LAG.tjek_tavse_raekker
        try:
            R.sikr_model = lambda sha, files=None: (tmp, {})
            R.lokal_kodekopi = lambda *a, **kw: tmp
            R.byg_miljoe = lambda *a, **kw: "python"
            VS.koer_script = lambda *a, **kw: (0, "ok")
            VS.kildens_tidszone = lambda *a, **kw: "UTC"
            VS.konverter_output = lambda *a, **kw: k
            VS.laeg_lag = lambda *a, **kw: None
            VS.afslut_nyt_vaerk = lambda *a, **kw: None
            LAG.tjek_tavse_raekker = lambda *a, **kw: None
            r = VS.importer_et(Lager(), {"id": IID}, K.MODEL_COMMIT, False, Rapport("t", sti=str(tmp / "r.json")),
                               files=str(tmp / "Files"))
        finally:
            for n, f in gl.items():
                setattr(R, n, f)
            for n, f in gl_vs.items():
                setattr(VS, n, f)
            LAG.tjek_tavse_raekker = gl_lag
        self.assertEqual(r["status"], "faerdig", gemt.get("fejl"))
        return gemt["kode"]

    def test_arkets_kode_naar_anmodningen_beder_om_den(self):
        self.assertEqual(self.koer("andeby"), "andeby")                       # før: andeby_fiktivt_referencevaerk

    def test_navnets_kode_uden(self):
        self.assertEqual(self.koer(None), "andeby_fiktivt_referencevaerk")


if __name__ == "__main__":
    unittest.main()
