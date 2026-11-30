"""Runde 17, del L (Codex gennemgang 6, P3 · J5): arbejderen bruger kun den ønskede kode fra en GYLDIG appmarkering.

Før godtog ``bekraeft_oensket_kode`` enhver markering med den ønskede ``vaerk_kode``: et ``_app``-ark med
``format=other-application``, ``revision=1`` og koden, men uden værks-id og hashfelter, fik koden tildelt. Uploadkortet
(``eksporter.ts`` › ``læsMarkering``) ville ikke have godtaget det som appens markering. Nu samme krav som kortet: et af
appens formater (2 eller 3), et værks-id, en heltallig revision, sha256 og grundlag.
"""

from __future__ import annotations

import unittest

from fjv import revision as REV

from tests.test_r17j_kode import koer

GYLDIG = [("format", REV.FORMAT), ("vaerk_id", "6E84C3A2-0000-4000-8000-000000000001"), ("vaerk_kode", "andeby"),
          ("revision", "1"), ("sha256", "1" * 64), ("grundlag", "2" * 64), ("afvigelser", "[]")]


def uden(*navne: str) -> list:
    return [r for r in GYLDIG if r[0] not in navne]


class GyldigMarkering(unittest.TestCase):
    def test_ukendt_format_uden_id_og_hash_faar_ikke_koden(self):
        kode, adv = koer("andeby", None, [("format", "other-application"), ("vaerk_kode", "andeby"), ("revision", "1")])
        self.assertEqual(kode, "andeby_fiktivt_referencevaerk")              # før: andeby
        self.assertTrue(any("ignoreres" in a and "gyldig" in a for a in adv), adv)

    def test_hvert_obligatorisk_felt_kraeves(self):
        for felt in ("vaerk_id", "sha256", "grundlag"):
            kode, _ = koer("andeby", None, uden(felt))
            self.assertEqual(kode, "andeby_fiktivt_referencevaerk", felt)
        kode, _ = koer("andeby", None, [*uden("format"), ("format", "fjv-vaerksark-eksport/9")])
        self.assertEqual(kode, "andeby_fiktivt_referencevaerk")

    def test_kontrol_gyldig_markering_format_2_og_3(self):
        self.assertEqual(koer("andeby", None, GYLDIG)[0], "andeby")
        self.assertEqual(koer("andeby", None, [*uden("format"), ("format", REV.FORMAT_FOER)])[0], "andeby")


class LoggenBevarerGrunden(unittest.TestCase):
    """Del L (Codex 6, P3 · J5): med seks advarsler i forvejen nåede linjen om koden aldrig importens fælles log
    (``oprettet_log`` tager de seks første advarsler)."""
    SEKS = [f"Advarsel nr. {i}" for i in range(1, 7)]

    def test_ignoreret_kode_staar_i_loggen_trods_seks_advarsler(self):
        kode, log = koer("andeby", "gaesby_test", advarsler=self.SEKS)
        self.assertEqual(kode, "andeby_fiktivt_referencevaerk")
        self.assertTrue(any("ignoreres" in a and "gaesby_test" in a for a in log), log)       # før: afkortet væk

    def test_brugt_kode_staar_i_loggen_trods_seks_advarsler(self):
        kode, log = koer("andeby", "andeby", advarsler=self.SEKS)
        self.assertEqual(kode, "andeby")
        self.assertTrue(any("arkets egen kode" in a for a in log), log)

    def test_de_seks_advarsler_staar_der_stadig(self):
        _, log = koer("andeby", "gaesby_test", advarsler=self.SEKS)
        for a in self.SEKS:
            self.assertIn(f"Advarsel - {a}", log)


if __name__ == "__main__":
    unittest.main()
