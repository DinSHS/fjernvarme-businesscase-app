// Runde 17, del J, J1 (Codex gennemgang 5, P2.1): varmelastens dækning regnes på kørslens EFFEKTIVE akse ved alle
// periodevalg — også *Værkets egen* med værkets præcise klokkeslæt, som solprofilen og backendens effektivAkse.
//
//   Før   Ved *Værkets egen* gav `værksperiode` kun datoerne, og `tjekVarmelast` regnede dem som hele UTC-døgn (00–23).
//         Codex' modprøve: en serie, der dækker alle 24 timer fra 28. marts 2026 kl. 23 til 29. marts kl. 22 UTC (døgnet med
//         sommertidsskiftet), accepteres af backenden; klienten meldte 24 af 48 timer manglende og spærrede knappen.
//   Nu    Samme akse som backenden: scenariets datoer som hele døgn, ellers værkets time.start/time.end præcist.
import { describe, expect, it } from "vitest";
import { Afvisning, bygFrossetInput, type TidsserieRad } from "../../../../rayfin/functions/src/logik";
import type { Blade, Scenariefelter } from "../logik";
import { tjekVarmelast, type TidsserieInfo } from "../varmelast";
import { PARAMETRE } from "./regnet.testdata";

// Værkets time-blok: 28. marts 2026 kl. 23 til 29. marts kl. 22 UTC — et dansk døgn hen over skiftet til sommertid.
const VAERK = PARAMETRE.map((p) => p.sti === "time.start" ? { ...p, vaerdi_json: JSON.stringify("2026-03-28T23:00:00Z") }
    : p.sti === "time.end" ? { ...p, vaerdi_json: JSON.stringify("2026-03-29T22:00:00Z") } : p);
const blade: Blade = new Map(VAERK.map((p) => [p.sti, p.vaerdi_json]));
const serie = (start: string, slut: string) => ({
    id: "66666666-6666-4666-8666-666666666666", rolle: "varmelast" as const, navn: "Målt marts", sha256: "f".repeat(64),
    sti: "Files/fjv/tidsserier/andeby/marts.csv", oploesning: "1h", start, slut, status: "gyldig", aktiv: true, antal_huller: 0,
    validering_json: JSON.stringify({ start, slut, huller: [], huller_fuld: true }),
});
const felter = (start: string | null, slut: string | null): Scenariefelter => ({
    periode_start: start, periode_slut: slut, med_balancering: false, balancing_method: null, mip_rel_gap: 0.0002, mip_abs_gap: 100,
    tidsgraense_s: null, ekstra_flag: null, heat_csv: null,
});
function backend(f: Scenariefelter, s: ReturnType<typeof serie>): string | null {
    try { bygFrossetInput(VAERK, [], f, {}, [s as TidsserieRad]); return null; } catch (e) { if (e instanceof Afvisning) return e.message; throw e; }
}
const klient = (f: Scenariefelter, s: ReturnType<typeof serie>) => tjekVarmelast({ type: "aktiv" }, [s as TidsserieInfo], { start: f.periode_start, slut: f.periode_slut }, blade);
const fejl = (x: ReturnType<typeof klient>) => x.filter((f) => f.niveau === "fejl");

describe("varmelastens akse er kørslens effektive akse (J1)", () => {
    const hel = serie("2026-03-28T23:00:00Z", "2026-03-29T22:00:00Z");
    it("Værkets egen: serien dækker værkets 24 timer — ingen fund, og backenden fryser (Codex' modprøve)", () => {
        const f = felter(null, null);
        expect(backend(f, hel)).toBeNull();
        expect(klient(f, hel)).toEqual([]);                                             // før: fejl, "24 af 48 timer"
    });
    it("Værkets egen: serien mangler værkets to første timer (22 af 24 = 91 %) — fejl begge steder", () => {
        const kort = serie("2026-03-29T01:00:00Z", "2026-03-29T22:00:00Z");
        const f = felter(null, null);
        expect(backend(f, kort)).toMatch(/dækker kun 91 %/);
        expect(fejl(klient(f, kort))[0]?.tekst).toMatch(/mangler 2 af kørslens 24 timer/);
        expect(fejl(klient(f, kort))[0]?.tekst).toMatch(/28-03-2026 kl\. 23 – 29-03-2026 kl\. 22 \(UTC\)/);
    });
    it("Egne datoer 29.–29. marts: hele UTC-døgnet 00–23 — serien til kl. 22 mangler én time (96 %), advarsel, backenden fryser", () => {
        const f = felter("2026-03-29", "2026-03-29");
        expect(backend(f, hel)).toBeNull();
        const x = klient(f, hel);
        expect(fejl(x)).toEqual([]);
        expect(x[0]?.tekst).toMatch(/mangler 1 af kørslens 24 timer/);
    });
    it("Egne datoer 28.–29. marts: 48 timer, serien dækker 24 — fejl begge steder", () => {
        const f = felter("2026-03-28", "2026-03-29");
        expect(backend(f, hel)).toMatch(/dækker kun 50 %/);
        expect(fejl(klient(f, hel))[0]?.tekst).toMatch(/mangler 24 af kørslens 48 timer/);
    });
});
