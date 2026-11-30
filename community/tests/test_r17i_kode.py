"""Runde 17, del I, I7 i den lokale udgave: anmodningens ønskede kode (arkets egen) når frem til importen.

``uploadVaerksark`` kaldes som fra browseren med en anmodning, der bærer ``kode``; den betroede logik tager imod den
uændret (ukendte nøgler i anmodningen ignoreres), og ``LokalImportLager.oensket_kode`` læser den til arbejderen
(``fjv.vaerksark.importer_et`` › ``anvend_oensket_kode``, prøvet i fabric/tests/test_r17i_kode.py).
"""

from __future__ import annotations

import base64
import hashlib
import json
import unittest

import hjaelp as H  # noqa: F401  (sætter miljøet op før fjv importeres)
from fjernvarme_app import funktioner as F
from fjernvarme_app import lokal_lager as LL
from fjernvarme_app.typer import nu, ny_uuid

SKABELON = H.HER.parent.parent / "app" / "src" / "sider" / "konfiguration" / "eksport" / "vaerksdata_skabelon.xlsx"
INGEN_VAERK = "00000000-0000-0000-0000-000000000000"


class TestOensketKode(unittest.TestCase):
    def setUp(self):
        self.app = H.ny_app()
        self.ark = base64.b64encode(SKABELON.read_bytes()).decode()

    def anmod(self, **ekstra) -> str:
        aid = ny_uuid()
        with self.app.db.skriv() as cn:
            cn.execute(self.app.db.t("Aendringsanmodning").insert().values(
                id=aid, vaerk_id=INGEN_VAERK, forventet_revision=0, anmodet_af="test@lokal", anmodet=nu(), status="ny",
                aendringer_json=json.dumps([{"handling": "upload_vaerksark", "filnavn": "andeby_rev2.xlsx", "timeslut": None,
                                             "sha256": hashlib.sha256(self.ark.encode()).hexdigest(), **ekstra}])))
        return aid

    def test_koden_naar_importen(self):
        aid = self.anmod(kode="andeby")
        svar = F.kald(self.app, "uploadVaerksark", {"anmodningId": aid, "indholdBase64": self.ark, "basisBase64": ""}, "test@lokal")
        self.assertEqual(svar["status"], "koe", svar)
        self.assertEqual(LL.LokalImportLager(self.app.db).oensket_kode(aid), "andeby")

    def test_uden_kode_som_foer(self):
        aid = self.anmod()
        F.kald(self.app, "uploadVaerksark", {"anmodningId": aid, "indholdBase64": self.ark, "basisBase64": ""}, "test@lokal")
        self.assertIsNone(LL.LokalImportLager(self.app.db).oensket_kode(aid))


if __name__ == "__main__":
    unittest.main()
