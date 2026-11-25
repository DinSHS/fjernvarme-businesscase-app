// Runde 17, del E (Codex' anden gennemgang, P3.3): "Indholdsfortegnelsen markerer det forkerte afsnit nær dokumentets bund."
//
// Det aktuelle afsnit var det sidste, hvis overskrift havde nået 76 px fra vinduets top. De sidste overskrifter i et
// dokument kan aldrig nå dertil: der er ikke mere side at rulle. Målt i »Kørsel, scenarier og output« ved 1440 × 900: et
// klik på »Output« rullede til bunden (3.596 px), overskriften stod synligt ved y = 258 — og »Solver og output« var
// stadig markeret. I arkitektur stod »Én kørsel ad gangen« som aktuel ved bunden med to senere overskrifter synlige.
//
// Reglen nær bunden: i den sidste skærmfuld flytter grænsen sig gradvist fra 76 px til vinduets bund, så hvert afsnit får
// sin tur; og står man helt i bund, vinder det afsnit, adressen peger på, hvis dets overskrift er synlig.
import { describe, expect, it } from "vitest";
import { aktivtAfsnit } from "./hjaelp";

// Vinduet er 900 px højt, og dokumentet er rullet helt i bund: de tre sidste overskrifter er synlige.
const BUND = [{ id: "indledning", top: -2600 }, { id: "solver", top: 40 }, { id: "output", top: 258 }, { id: "filer", top: 520 }, { id: "sidst", top: 760 }];

describe("det aktuelle afsnit nær dokumentets bund", () => {
    it("langt fra bunden er reglen den gamle: sidste overskrift over grænsen", () => {
        expect(aktivtAfsnit(BUND, 76)).toBe("solver");
        expect(aktivtAfsnit(BUND, 76, { vindue: 900, rest: 2400 })).toBe("solver");
    });
    it("helt i bund vinder det afsnit, adressen peger på, når dets overskrift er synlig", () => {
        expect(aktivtAfsnit(BUND, 76, { vindue: 900, rest: 0, valgt: "output" })).toBe("output");   // før: "solver"
        expect(aktivtAfsnit(BUND, 76, { vindue: 900, rest: 0, valgt: "filer" })).toBe("filer");
    });
    // Målt i Chrome efter første udgave: et tryk på »Enheder og parametre« (282 px fra bunden) markerede »Output«.
    it("i den sidste skærmfuld vinder det valgte afsnit, så længe dets overskrift er synlig", () => {
        const naerBund = BUND.map((t) => ({ ...t, top: t.top + 20 }));        // 282 px tilbage; »solver« står ved 60 px
        expect(aktivtAfsnit(naerBund, 76, { vindue: 900, rest: 282, valgt: "solver" })).toBe("solver");   // før: "sidst"
        expect(aktivtAfsnit(naerBund, 76, { vindue: 900, rest: 282, valgt: "indledning" })).toBe("filer");   // rullet forbi: grænsen gælder
    });
    it("helt i bund uden et valgt afsnit er det sidste synlige det aktuelle", () => {
        expect(aktivtAfsnit(BUND, 76, { vindue: 900, rest: 0 })).toBe("sidst");                      // før: "solver"
        // Et valgt afsnit, der er rullet forbi (ikke synligt under grænsen), vinder ikke.
        expect(aktivtAfsnit(BUND, 76, { vindue: 900, rest: 0, valgt: "indledning" })).toBe("sidst");
    });
    it("i den sidste skærmfuld flytter grænsen sig gradvist, så hvert afsnit får sin tur", () => {
        // Halvvejs gennem den sidste skærmfuld står grænsen ved 76 + (900 − 76) / 2 = 488 px.
        const halvvejs = BUND.map((t) => ({ ...t, top: t.top + 450 }));       // 450 px tilbage at rulle
        expect(aktivtAfsnit(halvvejs, 76, { vindue: 900, rest: 450 })).toBe("indledning");           // »solver« ved 490 px: 2 px før grænsen
        const lidtEfter = BUND.map((t) => ({ ...t, top: t.top + 440 }));      // 440 px tilbage: grænsen ved 497 px
        expect(aktivtAfsnit(lidtEfter, 76, { vindue: 900, rest: 440 })).toBe("solver");              // 480 px (før: "indledning", til den nåede 76 px)
        const lidtLaengere = BUND.map((t) => ({ ...t, top: t.top + 200 }));   // 200 px tilbage: grænsen ved 717 px
        expect(aktivtAfsnit(lidtLaengere, 76, { vindue: 900, rest: 200 })).toBe("output");           // 458 px
    });
    it("et dokument, der er kortere end vinduet, kan ikke rulles: det sidste synlige er det aktuelle", () => {
        expect(aktivtAfsnit([{ id: "a", top: 120 }, { id: "b", top: 400 }], 76, { vindue: 900, rest: 0 })).toBe("b");
    });
});
