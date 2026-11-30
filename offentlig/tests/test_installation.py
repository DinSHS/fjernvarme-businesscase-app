"""scripts/installation.py: paafoer installationens vaerdier paa de to filer, Rayfin-bygget kraever, og fjern dem igen.

`konfig.ts` (Rayfin Functions' faste koordinater) og `rayfin.yml` (redirect-adresser) er SPORET i repoet med tomme vaerdier/pladsholdere.
`paafoer` skriver installationens vaerdier ind LOKALT og saetter git `skip-worktree`, saa de aldrig kan committes ved en fejl;
`fjern` ruller tilbage. Gaten (scripts/tjek.py) er bagstopperen, hvis nogen alligevel gaar uden om det.
"""
import importlib.util
import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROD = Path(__file__).resolve().parents[2]
SCRIPT = ROD / "scripts" / "installation.py"
GIT = subprocess.run(["git", "--version"], capture_output=True).returncode == 0
sys.path.insert(0, str(ROD))
import tjek_offentlig as T  # noqa: E402  (gaten: laeser installationens vaerdier og scanner det stagede)

WS = "abcdef12-3456-4789-8abc-" + "def012345678"
LH = "12345abc-6789-4def-8012-" + "3456789abcde"
INST = {"workspace_navn": "Testens Workspace", "workspace_id": WS, "lakehouse_navn": "fjv_lakehouse", "lakehouse_id": LH,
        "sql_server": "testserver-" + "abcdefgh12345678.database.fabric.microsoft.com", "sql_database": "testdb-" + "ab12cd34",
        "notebooks": {"koer_scenarie": "f0f0aaaa-1111-4222-8333-" + "444455556666", "importer_vaerksark": "f1f1aaaa-1111-4222-8333-" + "444455556666"},
        "app": {"redirect_uris": ["https://" + "min-test-app-b46947b23b." + "webapp.fabricapps.net"]}}
KONFIG = "app/rayfin/functions/src/konfig.ts"
YML = "app/rayfin/rayfin.yml"
HOST = "app/rayfin/functions/host.json"
#: Runde 16: brugerfladens installationsvaerdier (kapacitetens udloeb). Fabric-udgavens fil paafoeres; den lokale udgaves roeres aldrig.
FRONTEND = "app/src/backend/rayfin/installation.ts"
FRONTEND_REST = "app/src/backend/rest/installation.ts"
DATA = Path(__file__).resolve().parent / "data"


def git(rod, *a, check=True):
    r = subprocess.run(["git", "-C", str(rod), *a], capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=60)
    if check and r.returncode != 0:
        raise AssertionError(f"git {a}: {r.stderr}")
    return r.stdout.strip()


class Grundlag(unittest.TestCase):
    """En midlertidig kopi af de filer, scriptet retter i, som et git-repo. Ingen tests selv: delt af klasserne nedenfor."""

    def setUp(self):
        self._t = tempfile.TemporaryDirectory()
        self.addCleanup(self._t.cleanup)
        self.rod = Path(self._t.name) / "repo"
        for rel in (KONFIG, YML, HOST, FRONTEND, FRONTEND_REST, "config/installation.eksempel.json", "scripts/installation.py"):
            d = self.rod / rel
            d.parent.mkdir(parents=True, exist_ok=True)
            d.write_bytes((ROD / rel).read_bytes().replace(b"\r\n", b"\n"))
        (self.rod / ".gitignore").write_text("config/installation.json\n", encoding="utf-8")
        self.cfg = self.rod / "config" / "installation.json"
        self.cfg.write_text(json.dumps(INST), encoding="utf-8")
        if GIT:
            git(self.rod, "init", "-q", "-b", "main")
            git(self.rod, "add", "-A")
            git(self.rod, "-c", "user.name=t", "-c", "user.email=t@example.com", "commit", "-q", "-m", "start")

    def kor(self, *args, env=None):
        return subprocess.run([sys.executable, "-I", str(self.rod / "scripts" / "installation.py"), *args], capture_output=True,
                              text=True, encoding="utf-8", errors="replace", timeout=120, cwd=self._t.name, env=env)

    def konfig(self):
        return (self.rod / KONFIG).read_text(encoding="utf-8")


class Installation(Grundlag):
    def test_eksemplet_er_et_gyldigt_skelet_uden_rigtige_vaerdier(self):
        e = json.loads((ROD / "config/installation.eksempel.json").read_text(encoding="utf-8"))
        for nogle in ("workspace_navn", "workspace_id", "lakehouse_navn", "lakehouse_id", "sql_server", "sql_database", "notebooks", "app"):
            self.assertIn(nogle, e)
        import re
        self.assertEqual(re.findall(r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}", json.dumps(e), re.I), [])

    def test_paafoer_skriver_vaerdierne_ind_og_roerer_intet_andet(self):
        foer = self.konfig()
        r = self.kor("paafoer")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        k = self.konfig()
        self.assertIn(f'export const WORKSPACE_ID = "{WS}";', k)
        self.assertIn(f'export const LAKEHOUSE_ID = "{LH}";', k)
        self.assertIn(f'export const SQL_SERVER = "{INST["sql_server"]}";', k)
        self.assertIn(f'export const SQL_DATABASE = "{INST["sql_database"]}";', k)
        self.assertIn(f'export const ARBEJDER_NOTEBOOK_ID = "{INST["notebooks"]["koer_scenarie"]}";', k)
        self.assertIn(f'export const IMPORTER_NOTEBOOK_ID = "{INST["notebooks"]["importer_vaerksark"]}";', k)
        # det faste og de kommentarer er uaendrede
        self.assertIn('export const MOTOR_ID = "00000000-0000-4000-8000-00000000f001";', k)
        self.assertIn('export const FABRIC_API = "https://api.fabric.microsoft.com/v1";', k)
        self.assertEqual(foer.count("\n"), k.count("\n"))
        yml = (self.rod / YML).read_text(encoding="utf-8")
        self.assertIn(INST["app"]["redirect_uris"][0], yml)
        self.assertIn("http://localhost:5173", yml)

    def test_paafoer_er_idempotent(self):
        self.kor("paafoer")
        a = (self.konfig(), (self.rod / YML).read_text(encoding="utf-8"))
        r = self.kor("paafoer")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertEqual(a, (self.konfig(), (self.rod / YML).read_text(encoding="utf-8")))

    @unittest.skipUnless(GIT, "git findes ikke")
    def test_de_paafoerte_filer_staar_ikke_som_aendrede_i_git(self):
        self.kor("paafoer")
        self.assertEqual(git(self.rod, "status", "--porcelain"), "")
        self.assertIn("S ", git(self.rod, "ls-files", "-v", KONFIG))   # skip-worktree-flag

    @unittest.skipUnless(GIT, "git findes ikke")
    def test_fjern_ruller_tilbage_til_det_committede(self):
        foer = self.konfig()
        yml = (self.rod / YML).read_text(encoding="utf-8")
        self.kor("paafoer")
        r = self.kor("fjern")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertEqual(self.konfig(), foer)
        self.assertEqual((self.rod / YML).read_text(encoding="utf-8"), yml)
        self.assertNotIn(WS, self.konfig())
        self.assertIn("H ", git(self.rod, "ls-files", "-v", KONFIG))

    def test_uden_installation_stopper_paafoer_med_henvisning(self):
        self.cfg.unlink()
        r = self.kor("paafoer")
        self.assertEqual(r.returncode, 2, r.stdout + r.stderr)
        self.assertIn("doc/FABRIC.md", r.stdout + r.stderr)
        self.assertNotIn(WS, self.konfig())

    def test_paafoer_kraever_felterne_til_functions(self):
        self.cfg.write_text(json.dumps({k: v for k, v in INST.items() if k != "sql_database"}), encoding="utf-8")
        r = self.kor("paafoer")
        self.assertEqual(r.returncode, 2)
        self.assertIn("sql_database", r.stdout + r.stderr)
        self.assertNotIn(WS, self.konfig())   # alt eller intet: der skrives ikke halvt

    def test_en_pladsholder_i_et_paakraevet_felt_afvises(self):
        self.cfg.write_text(json.dumps(dict(INST, sql_server="<DIN-SQL-SERVER>.database.fabric.microsoft.com")), encoding="utf-8")
        r = self.kor("paafoer")
        self.assertEqual(r.returncode, 2)
        self.assertIn("sql_server", r.stdout + r.stderr)

    def test_vis_maskerer_id_er(self):
        r = self.kor("vis")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertNotIn(WS, r.stdout)
        self.assertIn(WS[:8], r.stdout)
        self.assertIn("Testens Workspace", r.stdout)

    def test_rayfin_up_tor_viser_kommandoen_med_workspace_fra_installationen(self):
        r = self.kor("rayfin-up", "--tor")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertIn(f"npx rayfin up --workspace-id {WS}", r.stdout)
        self.assertIn("TOER", r.stdout)

    def test_rayfin_db_apply_tor(self):
        r = self.kor("rayfin-db-apply", "--tor")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertIn("npx rayfin up db apply", r.stdout)

    def test_ukendt_kommando_er_en_brugsfejl(self):
        self.assertEqual(self.kor("noget-andet").returncode, 2)

    # ---------------------------------------------------------------- runde 7c, rettelse 3: host.json i en frisk klon

    def test_rayfin_up_uden_host_json_stopper_foer_noget_sker(self):
        (self.rod / HOST).unlink()
        r = self.kor("rayfin-up", "--tor")
        self.assertEqual(r.returncode, 2, r.stdout + r.stderr)
        self.assertIn("host.json", r.stderr)
        self.assertNotIn("npx rayfin up", r.stdout)

    # ---------------------------------------------------------------- runde 7c, rettelse 2: CLI'ens exitkode 0 er ikke nok

    def falsk_npx(self, optagelse: str, rc: int = 0) -> dict:
        """En `npx` forrest i PATH, der skriver en optaget `rayfin up`-udskrift og slutter med `rc`."""
        bin_ = Path(self._t.name) / "bin"
        bin_.mkdir(exist_ok=True)
        (bin_ / "falsk_npx.py").write_text(
            "import sys\n"
            f"sys.stdout.buffer.write(open({str(DATA / optagelse)!r}, 'rb').read())\n"
            f"sys.exit({rc})\n", encoding="utf-8")
        if os.name == "nt":
            (bin_ / "npx.cmd").write_text(f'@"{sys.executable}" "%~dp0falsk_npx.py" %*\r\n', encoding="utf-8")
        else:
            sti = bin_ / "npx"
            sti.write_text(f'#!/bin/sh\nexec "{sys.executable}" "$(dirname "$0")/falsk_npx.py" "$@"\n', encoding="utf-8")
            sti.chmod(0o755)
        env = dict(os.environ)
        env["PATH"] = str(bin_) + os.pathsep + env.get("PATH", "")
        env["PYTHONUTF8"] = "1"
        return env

    def test_deployment_failed_med_exitkode_0_giver_fejl(self):
        r = self.kor("rayfin-db-apply", env=self.falsk_npx("rayfin_up_functions_fejl.txt"))
        self.assertNotEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertIn("Deployment failed", r.stderr)
        self.assertIn("Found Rayfin project root", r.stdout, "outputtet skal stadig vises")

    def test_fejlet_dab_apply_med_exitkode_0_giver_fejl(self):
        r = self.kor("rayfin-db-apply", env=self.falsk_npx("rayfin_up_dab_fejl.txt"))
        self.assertNotEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertIn("Database apply failed", r.stderr)

    def test_fuldfoert_deploy_giver_0(self):
        r = self.kor("rayfin-db-apply", env=self.falsk_npx("rayfin_up_ok.txt"))
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)

    def test_cli_ens_egen_fejlkode_bevares(self):
        self.assertEqual(self.kor("rayfin-db-apply", env=self.falsk_npx("rayfin_up_ok.txt", rc=3)).returncode, 3)


class KapacitetensUdloeb(Grundlag):
    """Runde 16, punkt 3: kapacitetens udloeb er en VALGFRI installationsvaerdi. Datoerne her er opdigtede (2031)."""

    def frontend(self, rel=FRONTEND):
        return (self.rod / rel).read_text(encoding="utf-8")

    def saet(self, **kapacitet):
        self.cfg.write_text(json.dumps(dict(INST, kapacitet=kapacitet)), encoding="utf-8")

    def test_repoets_filer_er_tomme_i_begge_udgaver(self):
        for rel in (FRONTEND, FRONTEND_REST):
            # Det, der KAN committes, er indekset: i en arbejdskopi med paafoerte vaerdier (skip-worktree) er filen paa disken lokal.
            i = subprocess.run(["git", "-C", str(ROD), "show", ":" + rel], capture_output=True) if GIT and (ROD / ".git").exists() else None
            t = i.stdout.decode("utf-8") if i is not None and i.returncode == 0 else (ROD / rel).read_text(encoding="utf-8")
            self.assertIn('export const KAPACITET_NAVN = "";', t, rel)
            self.assertIn('export const KAPACITET_UDLOEB = "";', t, rel)

    def test_eksemplet_har_noeglerne_tomme(self):
        e = json.loads((ROD / "config/installation.eksempel.json").read_text(encoding="utf-8"))
        self.assertEqual({k: v for k, v in e["kapacitet"].items() if not k.startswith("_")}, {"navn": "", "udloeb": ""})

    def test_uden_noeglen_forbliver_frontenden_tom(self):
        foer = self.frontend()
        r = self.kor("paafoer")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertEqual(self.frontend(), foer)
        self.assertIn('export const KAPACITET_UDLOEB = "";', self.frontend())

    def test_paafoer_skriver_dato_og_navn_i_fabric_udgavens_fil_og_kun_der(self):
        rest = self.frontend(FRONTEND_REST)
        self.saet(navn="Proeve 64", udloeb="2031-03-15")
        r = self.kor("paafoer")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertIn('export const KAPACITET_NAVN = "Proeve 64";', self.frontend())
        self.assertIn('export const KAPACITET_UDLOEB = "2031-03-15";', self.frontend())
        self.assertEqual(self.frontend(FRONTEND_REST), rest)          # den lokale udgave baerer aldrig installationens vaerdier
        self.assertIn(f'export const WORKSPACE_ID = "{WS}";', self.konfig())

    def test_kun_datoen_er_nok(self):
        self.saet(udloeb="2031-03-15")
        self.assertEqual(self.kor("paafoer").returncode, 0)
        self.assertIn('export const KAPACITET_NAVN = "";', self.frontend())
        self.assertIn('export const KAPACITET_UDLOEB = "2031-03-15";', self.frontend())

    def test_en_ugyldig_dato_afvises_og_intet_skrives(self):
        for v in ("15-03-2031", "2031-02-30", "snart", "2031-3-5"):
            self.saet(udloeb=v)
            r = self.kor("paafoer")
            self.assertEqual(r.returncode, 2, v + r.stdout + r.stderr)
            self.assertIn("kapacitet.udloeb", r.stdout + r.stderr)
            self.assertIn('export const KAPACITET_UDLOEB = "";', self.frontend())
            self.assertNotIn(WS, self.konfig())                        # alt eller intet

    @unittest.skipUnless(GIT, "git findes ikke")
    def test_den_paafoerte_fil_kan_ikke_committes_og_fjern_ruller_tilbage(self):
        foer = self.frontend()
        self.saet(udloeb="2031-03-15")
        self.kor("paafoer")
        self.assertEqual(git(self.rod, "status", "--porcelain"), "")
        self.assertIn("S ", git(self.rod, "ls-files", "-v", FRONTEND))
        self.assertEqual(self.kor("fjern").returncode, 0)
        self.assertEqual(self.frontend(), foer)
        self.assertIn("H ", git(self.rod, "ls-files", "-v", FRONTEND))

    def test_fjernes_noeglen_igen_toemmes_filen_ved_naeste_paafoer(self):
        self.saet(navn="Proeve 64", udloeb="2031-03-15")
        self.kor("paafoer")
        self.cfg.write_text(json.dumps(INST), encoding="utf-8")
        self.assertEqual(self.kor("paafoer").returncode, 0)
        self.assertIn('export const KAPACITET_NAVN = "";', self.frontend())
        self.assertIn('export const KAPACITET_UDLOEB = "";', self.frontend())


@unittest.skipUnless(GIT, "git findes ikke")
class BeskyttelsenSkalHolde(Grundlag):
    """Codex-review af runde 16, del 1 (P2): en installationsdato kunne blive staget og passere gaten.

    `paafoer` skrev vaerdierne i de sporede filer FOER `skip-worktree` blev sat og saa ikke paa gits returkode: med en
    indekslaas under paafoerslen meldte scriptet succes uden beskyttelse, og `git add` lagde datoen i indekset. Og gaten
    kendte kun installationsfilerne i config/ (og FJV_INSTALLATION): med `--config <fil uden for repoet>` var den stagede
    dato ikke paa forbudslisten. Genskabt her FOER rettelsen. Datoerne er opdigtede (2031)."""
    DATO = "2031-03-15"
    SPOR = "config/installation.paafoert.json"
    FILER = (KONFIG, YML, FRONTEND)

    def setUp(self):
        super().setUp()
        # Repoets EGEN .gitignore, saa sporet proeves mod den regel, der faktisk gaelder; og gatens generiske liste.
        (self.rod / ".gitignore").write_bytes((ROD / ".gitignore").read_bytes())
        d = self.rod / "offentlig" / "forbud.generisk.json"
        d.parent.mkdir(parents=True, exist_ok=True)
        d.write_bytes((ROD / "offentlig" / "forbud.generisk.json").read_bytes())
        git(self.rod, "add", "-A")
        git(self.rod, "-c", "user.name=t", "-c", "user.email=t@example.com", "commit", "-q", "-m", "gitignore")
        self.gemt = os.environ.pop("FJV_INSTALLATION", None)       # gaten maa ikke kende filen ad den vej i testen
        self.addCleanup(lambda: self.gemt is not None and os.environ.__setitem__("FJV_INSTALLATION", self.gemt))

    def indhold(self):
        return {rel: (self.rod / rel).read_bytes() for rel in self.FILER}

    def med_dato(self, sti=None):
        (sti or self.cfg).write_text(json.dumps(dict(INST, kapacitet={"navn": "Proeve 64", "udloeb": self.DATO})), encoding="utf-8")

    def ekstern(self):
        """En installationsfil UDEN FOR repoet (som `--config` tillader); repoets egen findes ikke."""
        p = Path(self._t.name) / "andetsteds" / "min-installation.json"
        p.parent.mkdir()
        self.med_dato(p)
        self.cfg.unlink()
        return p

    def flag(self, rel):
        return git(self.rod, "ls-files", "-v", rel)[:1]

    # ---------------------------------------------------------------- beskyttelsen foer skrivningen

    def test_kan_skip_worktree_ikke_saettes_skrives_intet(self):
        self.med_dato()
        foer = self.indhold()
        laas = self.rod / ".git" / "index.lock"                    # Codex' forloeb: indekset er laast under paafoerslen
        laas.write_bytes(b"")
        try:
            r = self.kor("paafoer")
        finally:
            laas.unlink()
        self.assertEqual(r.returncode, 2, r.stdout + r.stderr)     # foer: 0, "paafoert"
        self.assertIn("skip-worktree", r.stdout + r.stderr)
        self.assertEqual(self.indhold(), foer)                     # intet skrevet
        git(self.rod, "add", "-A")                                 # ... saa der er intet at stage, naar laasen er vaek
        self.assertEqual(git(self.rod, "diff", "--cached", "--name-only"), "")

    def test_fejler_beskyttelsen_for_een_fil_er_intet_skrevet_og_intet_flag_tilbage(self):
        self.med_dato()
        foer = self.indhold()
        spec = importlib.util.spec_from_file_location("installation_r16", self.rod / "scripts" / "installation.py")
        m = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(m)
        aegte = m.git

        def git_der_fejler(*a, **kw):                              # den TREDJE fil kan ikke beskyttes
            if a[:2] == ("update-index", "--skip-worktree") and a[2] == FRONTEND:
                return subprocess.CompletedProcess(a, 128, "", "fatal: Unable to create index.lock")
            return aegte(*a, **kw)
        m.git = git_der_fejler
        with self.assertRaises(m.Stop) as e:
            m.paafoer(self.cfg)
        self.assertIn(FRONTEND, str(e.exception))
        self.assertEqual(self.indhold(), foer)
        self.assertEqual([self.flag(rel) for rel in self.FILER], ["H", "H", "H"])   # de to, der blev sat, er taget af igen

    def test_naar_alt_gaar_godt_er_hver_fil_beskyttet(self):
        self.med_dato()
        self.assertEqual(self.kor("paafoer").returncode, 0)
        self.assertEqual([self.flag(rel) for rel in self.FILER], ["S", "S", "S"])
        self.assertIn(self.DATO, (self.rod / FRONTEND).read_text(encoding="utf-8"))
        self.assertEqual(git(self.rod, "status", "--porcelain"), "")

    # ---------------------------------------------------------------- gaten kender en fil givet med --config

    def test_en_ekstern_config_efterlader_et_spor_som_gaten_laeser(self):
        p = self.ekstern()
        self.assertEqual(T.installation_vaerdier(self.rod), set())  # udgangspunktet: gaten kender intet
        r = self.kor("--config", str(p), "paafoer")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        v = T.installation_vaerdier(self.rod)
        for vaerdi in (self.DATO, "Proeve 64", WS, LH, INST["sql_server"], INST["sql_database"], INST["app"]["redirect_uris"][0]):
            self.assertIn(vaerdi, v)                                # foer: set() - gaten kendte ikke filen
        self.assertNotIn("fjv_lakehouse", v)                       # en offentlig standard er stadig ikke forbudt
        self.assertTrue((self.rod / self.SPOR).is_file())
        self.assertEqual(git(self.rod, "status", "--porcelain"), "")   # sporet er git-ignoreret (repoets egen .gitignore)

    def test_gaten_finder_datoen_hvis_den_alligevel_bliver_staget(self):
        p = self.ekstern()
        self.assertEqual(self.kor("--config", str(p), "paafoer").returncode, 0)
        git(self.rod, "update-index", "--no-skip-worktree", FRONTEND)   # beskyttelsen er vaek (Codex: den blev aldrig sat)
        git(self.rod, "add", FRONTEND)
        self.assertIn(self.DATO, git(self.rod, "show", ":" + FRONTEND))
        regler = json.loads((ROD / "offentlig" / "regler.json").read_text(encoding="utf-8"))
        kredit = json.loads((ROD / "offentlig" / "kredit.json").read_text(encoding="utf-8"))
        fund = [(f.regel, f.fil) for f in T.koer_repo(self.rod, regler, kredit, staged=True).funde if f.niveau == "fejl"]
        self.assertIn(("installation", FRONTEND), fund)            # foer: nul fund

    def test_repoets_egen_installationsfil_behoever_intet_spor(self):
        self.med_dato()
        self.assertEqual(self.kor("paafoer").returncode, 0)
        self.assertFalse((self.rod / self.SPOR).exists())          # gaten laeser config/installation.json selv
        self.assertIn(self.DATO, T.installation_vaerdier(self.rod))

    def test_fjern_fjerner_sporet(self):
        p = self.ekstern()
        self.kor("--config", str(p), "paafoer")
        self.assertEqual(self.kor("fjern").returncode, 0)
        self.assertFalse((self.rod / self.SPOR).exists())
        self.assertEqual(T.installation_vaerdier(self.rod), set())

    def test_sporet_er_git_ignoreret_i_repoet(self):
        if not (ROD / ".git").exists():
            self.skipTest("kraever git-arbejdskopien")
        self.assertEqual(subprocess.run(["git", "-C", str(ROD), "check-ignore", "-q", self.SPOR]).returncode, 0)


class RayfinFejlSignaturer(unittest.TestCase):
    """`installation.rayfin_fejl` på de optagede udskrifter (offentlig/tests/data/README.md)."""

    @classmethod
    def setUpClass(cls):
        spec = importlib.util.spec_from_file_location("installation_r7c", SCRIPT)
        cls.m = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(cls.m)

    def laes(self, navn):
        return (DATA / navn).read_text(encoding="utf-8")

    def test_functions_fejlen_fra_2026_10_27(self):
        f = self.m.rayfin_fejl(self.laes("rayfin_up_functions_fejl.txt"))
        self.assertEqual(len(f), 1, f)
        self.assertIn("Deployment failed", f[0])

    def test_fejlet_dab_apply(self):
        self.assertTrue(any("Database apply failed" in x for x in self.m.rayfin_fejl(self.laes("rayfin_up_dab_fejl.txt"))))

    def test_fuldfoert_deploy_har_ingen_fejl(self):
        self.assertEqual(self.m.rayfin_fejl(self.laes("rayfin_up_ok.txt")), [])


class HostJsonICommittetRepo(unittest.TestCase):
    """Runde 7c, rettelse 3: en frisk klon har host.json (git-sporet, ikke ignoreret) - og den er CLI'ens neutrale standard."""

    @unittest.skipUnless(GIT and (ROD / ".git").exists(), "kræver git-arbejdskopien")
    def test_host_json_er_sporet_og_ikke_ignoreret(self):
        self.assertEqual(git(ROD, "ls-files", HOST), HOST)
        self.assertNotEqual(subprocess.run(["git", "-C", str(ROD), "check-ignore", "-q", HOST]).returncode, 0)

    def test_host_json_indeholder_intet_organisationsspecifikt(self):
        d = json.loads((ROD / HOST).read_text(encoding="utf-8"))
        self.assertEqual(set(d), {"version", "logging", "extensionBundle", "watchDirectories"})
        self.assertEqual(d["version"], "2.0")
        self.assertTrue(d["extensionBundle"]["id"].startswith("Microsoft.Azure.Functions.ExtensionBundle"))


if __name__ == "__main__":
    unittest.main()
