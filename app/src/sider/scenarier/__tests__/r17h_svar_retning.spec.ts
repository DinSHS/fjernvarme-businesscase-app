// Runde 17, del H, H9 (brugerens ønske fra runde 16; leads afgørelse): *Regnet før* svarer på spørgsmålet, ikke "Ændret
// koster X mere". Formuleringen pr. spørgsmål er en skabelon for begge fortegn i viden/spoergsmaal_visning.json (egen
// antagelse); fortegnet er kørslernes egen differens (Δ = scenarie − reference, ikke genberegnet). Spørgsmål uden skabelon
// beholder den neutrale tekst. Samme funktion giver budskabet på Analysers sammenligning, når knappen kendes — og fordi
// Analysers roller er det oprindelige pars (H3), følger teksten samme retning som linket.
import { describe, expect, it } from "vitest";
import type { InputRække } from "@/lib/data/afflad";
import type { Scenarie } from "../../../../rayfin/data/Scenarie";
import { ordnPar, type Side } from "../../analyser/anbefaling";
import { difference } from "../../analyser/beregn";
import { parRelation } from "../../analyser/data";
import { svarTekst } from "../regnet-foer";
import { SPOERGSMAAL_VISNING } from "../viden.data";
import { andebyKoersel, frosneSider, PARAMETRE } from "./regnet.testdata";

const d = (ref: number, scen: number) => difference(andebyKoersel({ objektiv_dkk: ref, best_bound: ref }), andebyKoersel({ objektiv_dkk: scen, best_bound: scen }))!;

describe("svaret i spørgsmålets retning", () => {
    it("tanken: positiv Δ (uden tank dyrere) = tanken sparer; negativ = tanken koster ekstra; under 1 kr.", () => {
        expect(svarTekst(d(3_441_004.22, 3_464_520.18), "tankens_vaerdi")).toBe("Tanken sparer 23.516 kr.");    // før: "Ændret koster 23.516 kr. mere end som i dag"
        expect(svarTekst(d(200_000, 194_000), "tankens_vaerdi")).toBe("Tanken koster 6.000 kr. ekstra");
        expect(svarTekst(d(100_000, 100_000.42), "tankens_vaerdi")).toBe("Tanken sparer under 1 kr.");
    });
    it("balancemarkedet: negativ Δ (med marked billigere) = markedet er værd; positiv = markedet koster", () => {
        expect(svarTekst(d(1_000_000, 958_800), "balancemarkedets_vaerdi")).toBe("Balancemarkedet er 41.200 kr. værd");
        expect(svarTekst(d(1_000_000, 1_000_500), "balancemarkedets_vaerdi")).toBe("Balancemarkedet koster 500 kr.");
        expect(svarTekst(d(100_000.42, 100_000), "balancemarkedets_vaerdi")).toBe("Balancemarkedet er under 1 kr. værd");
    });
    it("en enhed: positiv Δ (uden enheden dyrere) = koster driften mere", () => {
        expect(svarTekst(d(500_000, 512_300), "enhedens_vaerdi")).toBe("Uden enheden koster driften 12.300 kr. mere");
        expect(svarTekst(d(500_000, 499_000), "enhedens_vaerdi")).toBe("Uden enheden koster driften 1.000 kr. mindre");
        expect(svarTekst(d(100_000, 100_000.42), "enhedens_vaerdi")).toBe("Uden enheden koster driften under 1 kr. mere");
    });
    it("spørgsmål uden skabelon og nul: den neutrale tekst", () => {
        expect(SPOERGSMAAL_VISNING.svar.elafgift).toBeUndefined();
        expect(svarTekst(d(100, 150), "elafgift")).toBe("Ændret koster 50 kr. mere end som i dag");
        expect(svarTekst(d(100, 150))).toBe("Ændret koster 50 kr. mere end som i dag");
        expect(svarTekst(d(100, 100), "tankens_vaerdi")).toBe("Ændret koster det samme som i dag");
    });
    it("skabelonerne er appens egne, mærket egen antagelse, og har begge fortegn", () => {
        expect(SPOERGSMAAL_VISNING.svar_betyder).toMatch(/egen antagelse/);
        for (const [, s] of Object.entries(SPOERGSMAAL_VISNING.svar)) { expect(s!.positiv).toContain("{beløb}"); expect(s!.negativ).toContain("{beløb}"); }
    });
});

describe("samme retning som Analysers sammenligning", () => {
    it("Analysers roller og knap for det oprindelige par giver samme tekst som Regnet før", () => {
        const T = frosneSider("tankens_vaerdi");
        const VR: InputRække[] = PARAMETRE.map((p) => ({ kilde: "vaerk", sti: p.sti, vaerdi_json: p.vaerdi_json }));
        const ref = andebyKoersel({ id: "kref", scenarie_id: "sref", objektiv_dkk: 3_441_004.22, best_bound: 3_441_004.22 });
        const scen = andebyKoersel({ id: "kscen", scenarie_id: "sscen", objektiv_dkk: 3_464_520.18, best_bound: 3_464_520.18 });
        const sc = (id: string, r: string | null) => ({ id, vaerk_id: "v1", navn: id, reference_scenarie_id: r }) as unknown as Scenarie;
        const side = (k: typeof ref, p: InputRække[]) => ({ k, navn: k.id, vaerkNavn: "Andeby", input: [...VR, ...p] }) as unknown as Side;
        // Linkets rækkefølge er (reference, scenarie); Analyser vælger rollerne selv.
        const p = ordnPar(side(ref, T.reference), side(scen, T.scenarie), parRelation(sc("sref", null), sc("sscen", "sref")));
        expect(p.knap).toBe("tankens_vaerdi");
        expect(svarTekst(difference(p.ref.k, p.scen.k)!, p.knap)).toBe(svarTekst(difference(ref, scen)!, "tankens_vaerdi"));
        expect(svarTekst(difference(p.ref.k, p.scen.k)!, p.knap)).toBe("Tanken sparer 23.516 kr.");
    });
});
