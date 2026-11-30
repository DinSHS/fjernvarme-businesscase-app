// Runde 17, review (Codex P3): "Kontrasttjekket overser links på valgt række og på hover."
// Kørselslistens navne er links (accent), og rækken får en anden flade under musen (flade_hover) og når den er valgt
// (flade_valgt). Linkfarven blev kun målt mod baggrund, flade og hævet flade: i ét installeret lyst tema stod linket
// 4,11:1 på den valgte række og 4,38:1 under musen (krav 4,5:1), og scriptet gav nul brud.
// Leads afgørelse: kombinationen måles som ADVARSEL, og private temaer rettes ikke. De offentlige temaer skal holde den.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { loes, maal, validerFil, type TemaFil } from "./tema-kerne";

const fil = (id: string) => JSON.parse(readFileSync(resolve(__dirname, `temaer/${id}.json`), "utf8")) as TemaFil;
const basis = loes(fil("nordisk"), undefined);
const OFFENTLIGE = ["nordisk", "arbejdsbord", "kontrolrum", "papir", "hoej_kontrast", "varme"];
const linkfund = (id: string, f = fil(id)) => maal(id === "nordisk" ? basis : loes(f, basis)).filter((x) => /accent på flade_(hover|valgt)/.test(x.detalje));

describe("links på en række under musen og på en valgt række", () => {
    it("et tema, hvor linket står under 4,5:1 på den valgte række, får en advarsel — ikke et brud", () => {
        const f = fil("arbejdsbord");
        f.id = "proeve";
        f.lys = { ...f.lys, flade_valgt: "#9fb8d8" };              // linket (accent #1d4f7c) står ca. 4,1:1 på den
        expect(validerFil(f)).toEqual([]);
        const fund = linkfund("proeve", f).filter((x) => x.modus === "lys");
        expect(fund.map((x) => [x.niveau, x.krav])).toEqual([["advarsel", 4.5]]);   // før: intet fund
        expect(fund[0].detalje).toMatch(/accent på flade_valgt \(link på en valgt række\)/);
        expect(fund[0].maalt).toBeLessThan(4.5);
    });

    it("de offentlige temaer holder kombinationen i begge modi", () => {
        for (const id of OFFENTLIGE) expect(linkfund(id), id).toEqual([]);
    });
});
