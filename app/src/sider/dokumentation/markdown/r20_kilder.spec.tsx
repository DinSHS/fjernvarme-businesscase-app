// Runde 20, tekst 3.3.2: "(Kilde: README.md:157-169)" stod midt i brødteksten. Visningen trækker henvisningerne ud af
// afsnittene og samler dem i kortets fod ("Kilder: README 10-11, 157-169; rapport v4 §1."). Markdown-kilderne er urørte.
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Kildelinje } from "./Markdown";
import { linkOmskriver } from "./links";
import { inlineTekst, parsMarkdown, udenKilder, type Blok } from "./parse";

const tekst = (b: readonly Blok[]) => b.map((x) => (x.t === "afsnit" ? inlineTekst(x.b) : x.t)).join(" | ");

describe("udenKilder", () => {
    it("fjerner henvisningen fra afsnittet og samler linjerne pr. fil i stigende orden", () => {
        const { blokke, kilder } = udenKilder(parsMarkdown(
            "Første afsnit. (Kilde: rapport v4 §1; README.md:157-169)\n\nAndet afsnit (Kilde: README.md:10-11), med mere.\n\n(Kilde: README.md:157-169)",
        ));
        expect(tekst(blokke)).toBe("Første afsnit. | Andet afsnit, med mere.");
        expect(kilder).toEqual([
            { navn: "rapport v4 §1", linjer: [] },
            { navn: "README", sti: "README.md", linjer: ["10-11", "157-169"] },
        ]);
    });

    it("tæller indlejrede parenteser med og deler kun ved ';' uden for dem", () => {
        const { blokke, kilder } = udenKilder(parsMarkdown("Målt. (Kilde: egen måling (appens udvikling, 16.10.2026; står ikke i modelrepoet))"));
        expect(tekst(blokke)).toBe("Målt.");
        expect(kilder).toEqual([{ navn: "egen måling (appens udvikling, 16.10.2026; står ikke i modelrepoet)", linjer: [] }]);
    });

    it("en henvisning først i afsnittet efterlader ikke et mellemrum, og fed tekst bevares", () => {
        const { blokke, kilder } = udenKilder(parsMarkdown("(Kilde: doc/KOERSEL.md:109-110) Tryk **Regn begge**."));
        expect(tekst(blokke)).toBe("Tryk Regn begge.");
        expect(kilder).toEqual([{ navn: "KOERSEL", sti: "doc/KOERSEL.md", linjer: ["109-110"] }]);
    });

    it("henvisninger i lister og over flere linjer flyttes også; mærkat foran en sti falder væk", () => {
        const { blokke, kilder } = udenKilder(parsMarkdown("- Et punkt. (Kilde: src/model.py:267-271;\n  oliekedlen: doc/EGET_VAERK.md:31-36)"));
        expect(blokke[0].t === "liste" && tekst(blokke[0].punkter[0])).toBe("Et punkt.");
        expect(kilder.map((k) => [k.navn, k.linjer.join()])).toEqual([["src/model.py", "267-271"], ["EGET_VAERK", "31-36"]]);
    });

    it("rører ikke tekst uden henvisning", () => {
        const md = parsMarkdown("Ingen kilde her (men en parentes).");
        expect(udenKilder(md)).toEqual({ blokke: md, kilder: [] });
    });
});

describe("Kildelinje", () => {
    const link = linkOmskriver({ rute: "information/x", mappe: "" });

    it("linker kun til dokumenter med en intern side; kode og rapport er ren tekst", () => {
        const { container } = render(<Kildelinje link={link} kilder={[
            { navn: "README", sti: "README.md", linjer: ["10-11", "157-169"] },
            { navn: "rapport v4 §1", linjer: [] },
            { navn: "src/model.py", sti: "src/model.py", linjer: ["31-110"] },
        ]} />);
        expect(container.textContent).toBe("Kilder: README 10-11, 157-169; rapport v4 §1; src/model.py 31-110.");
        expect(screen.getByRole("link", { name: "README" }).getAttribute("href")).toBe("#/dokumentation/readme");
        expect(screen.getAllByRole("link")).toHaveLength(1);
    });

    it("ental ved én kilde, og intet uden kilder", () => {
        const { container, rerender } = render(<Kildelinje link={link} kilder={[{ navn: "KONTRAKT §6d", linjer: [] }]} />);
        expect(container.textContent).toBe("Kilde: KONTRAKT §6d.");
        rerender(<Kildelinje link={link} kilder={[]} />);
        expect(container.textContent).toBe("");
    });
});

describe("appens tekster i visningen", () => {
    const tekster = import.meta.glob("../indhold/viden/**/*.md", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
    it("ingen '(Kilde:' står tilbage i brødteksten efter udtrækket", () => {
        const rest: string[] = [];
        for (const [sti, md] of Object.entries(tekster)) {
            if (/ordliste\.md$/.test(sti)) continue;                                   // ordlisten vises pr. opslag, ikke som tekst
            const { blokke } = udenKilder(parsMarkdown(md));
            const alt = JSON.stringify(blokke);
            if (/\(Kilder?:/.test(alt)) rest.push(sti);
        }
        expect(rest).toEqual([]);
    });
});
