// Runde 17, review (Codex P3): "Nye offentlige tema-id'er kan tilsidesætte et eksisterende installationstema."
// Registret tog det FØRSTE tema med et givet id, og de offentlige filer kom først. En installation, der i forvejen havde
// sit eget tema med id "arbejdsbord" (bundtet i Fabric-udgaven eller i den lokale udgaves temaer.json) — og brugere,
// der havde gemt det som deres valg — fik derfor andre farver under samme id, da runde 17 gav et offentligt tema det id.
// Nu vinder installationens eget tema over et offentligt med samme id. Basistemaet er undtaget: alle temaer arver fra
// det, og det har altid været det offentlige.
import { describe, expect, it } from "vitest";
import { bygTemaer } from "./tema";
import { BASISTEMA, type TemaFil } from "./tema-kerne";

const OFFENTLIGE = Object.values(import.meta.glob<TemaFil>("./temaer/*.json", { eager: true, import: "default" }));
const offentlig = (id: string) => OFFENTLIGE.find((f) => f.id === id)!;
/** Installationens eget tema med et id, et offentligt tema nu også har. */
const eget = (id: string, navn: string, primaer: string): TemaFil => ({ ...structuredClone(offentlig(id)), navn, lys: { ...offentlig(id).lys, primaer } });

describe("installationens eget tema vinder over et offentligt med samme id", () => {
    it("samme id: installationens farver og navn — og kun ét tema med det id", () => {
        const temaer = bygTemaer(OFFENTLIGE, [eget("arbejdsbord", "Vores arbejdsbord", "#123456")]);
        const fundne = temaer.filter((t) => t.id === "arbejdsbord");
        expect(fundne.length).toBe(1);
        expect(fundne[0].navn).toBe("Vores arbejdsbord");                // før: "Arbejdsbord" (det offentlige)
        expect(fundne[0].lys.primaer).toBe("#123456");                   // før: det offentlige temas primærfarve
        // De øvrige offentlige temaer er der stadig.
        for (const f of OFFENTLIGE) expect(temaer.some((t) => t.id === f.id)).toBe(true);
    });

    it("basistemaet er det offentlige, også når installationen har et tema med samme id", () => {
        const temaer = bygTemaer(OFFENTLIGE, [eget(BASISTEMA, "Vores basis", "#123456")]);
        const basis = temaer.filter((t) => t.id === BASISTEMA);
        expect(basis.length).toBe(1);
        expect(basis[0].navn).toBe(offentlig(BASISTEMA).navn);
        expect(basis[0].lys.primaer).toBe(offentlig(BASISTEMA).lys!.primaer);
    });

    it("to egne temaer med samme id: det første vinder (udgavens bundtede før temaer.json), som før", () => {
        const temaer = bygTemaer(OFFENTLIGE, [eget("kontrolrum", "Første", "#111111"), eget("kontrolrum", "Anden", "#222222")]);
        expect(temaer.filter((t) => t.id === "kontrolrum").map((t) => t.navn)).toEqual(["Første"]);
    });

    it("uden egne temaer er registret de offentlige, uændret", () => {
        const temaer = bygTemaer(OFFENTLIGE, []);
        expect(temaer.map((t) => t.id).sort()).toEqual(OFFENTLIGE.map((f) => f.id).sort());
        expect(temaer.find((t) => t.id === "arbejdsbord")!.navn).toBe(offentlig("arbejdsbord").navn);
    });
});
