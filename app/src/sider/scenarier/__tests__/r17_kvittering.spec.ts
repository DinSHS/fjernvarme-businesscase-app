// Runde 17, review (Codex P3): "Bestillingskvitteringen siger »Parret er bestilt«, når kun scenariet bestilles."
// Med en genbrugelig reference bestilles ÉN kørsel. Det faste kort sagde det rigtigt (parTekster, runde 15 fund 3.6),
// men kvitteringen — som kan være den eneste synlige tilbagemelding på en lang side — brugte samme tekst som ved to nye
// kørsler. Kvitteringens tekst afgøres nu samme sted som kortets, af det, der FAKTISK blev bestilt (parrets tilstand).
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { parKvittering } from "../par";

describe("bestillingskvitteringen siger, hvad der blev bestilt", () => {
    it("to nye kørsler: 'Parret er bestilt'", () => {
        expect(parKvittering({ refScenarieId: "s1", refKoerselId: "k1", scenScenarieId: "s2", scenKoerselId: "k2" }, "Hvad er tanken værd?", "Andeby"))
            .toEqual({ titel: "Parret er bestilt", tekst: "Hvad er tanken værd? Andeby." });
    });
    it("genbrugt reference: 'Scenariet er bestilt' — og at referencen er genbrugt", () => {
        const k = parKvittering({ refScenarieId: "s1", refKoerselId: "k1", refGenbrugt: true, scenScenarieId: "s2", scenKoerselId: "k2" }, "Hvad er tanken værd?", "Andeby");
        expect(k.titel).toBe("Scenariet er bestilt");                     // før: "Parret er bestilt"
        expect(k.tekst).toBe("Hvad er tanken værd? Andeby. Referencen er genbrugt.");
    });
    it("genbruget blev droppet, fordi df-data skiftede: begge er bestilt", () => {
        expect(parKvittering({ refGenbrugt: false, pinsUdskiftet: true, scenScenarieId: "s2" }, "Hvad er tanken værd?", "Andeby").titel).toBe("Parret er bestilt");
    });
    it("siden bruger den (ingen fast tekst ved kvitteringen)", () => {
        const kilde = readFileSync(resolve(__dirname, "../NytScenarie.tsx"), "utf8");
        expect(kilde).toMatch(/kvitter\(\{ \.\.\.parKvittering\(svar\.tilstand, /);
        expect(kilde).not.toMatch(/titel: "Parret er bestilt"/);
    });
});
