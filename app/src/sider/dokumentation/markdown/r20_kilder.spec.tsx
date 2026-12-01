// Runde 20, tekst 3.3.2: "(Kilde: README.md:157-169)" stod midt i brødteksten. Visningen trækker henvisningerne ud af
// afsnittene og samler dem i kortets fod ("Kilder: README 10-11, 157-169; rapport v4 §1."). Markdown-kilderne er urørte.
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Kildelinje, MarkdownAfsnit } from "./Markdown";
import { linkOmskriver } from "./links";
import { flettedeLinjer, inlineTekst, parsMarkdown, udenKilder, udenKilderPrAfsnit, type Blok } from "./parse";

const tekst = (b: readonly Blok[]) => b.map((x) => (x.t === "afsnit" ? inlineTekst(x.b) : x.t)).join(" | ");

describe("udenKilder", () => {
    it("fjerner henvisningen fra afsnittet og samler linjerne pr. fil i stigende orden", () => {
        const { blokke, kilder } = udenKilder(parsMarkdown(
            "Første afsnit. (Kilde: rapport v4 §1; README.md:157-169)\n\nAndet afsnit (Kilde: README.md:10-11), med mere.\n\n(Kilde: README.md:157-169)",
        ));
        expect(tekst(blokke)).toBe("Første afsnit. | Andet afsnit, med mere.");
        expect(kilder).toEqual([
            { navn: "rapport v4", linjer: ["§1"] },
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

    it("flettede intervaller: indeholdt eller overlappende slås sammen", () => {
        expect(flettedeLinjer(["1-11", "157-160", "157-169"])).toEqual(["1-11", "157-169"]);
        expect(flettedeLinjer(["27-34", "34", "36"])).toEqual(["27-34", "36"]);
        expect(flettedeLinjer(["16-31", "16-27"])).toEqual(["16-31"]);
        expect(flettedeLinjer(["159-160", "155-194"])).toEqual(["155-194"]);
        const { kilder } = udenKilder(parsMarkdown("A. (Kilde: README.md:157-160)\n\nB. (Kilde: README.md:1-11; README.md:157-169)"));
        expect(kilder).toEqual([{ navn: "README", sti: "README.md", linjer: ["1-11", "157-169"] }]);
    });

    it("teksthenvisninger samles på fælles forled og sorteres naturligt; bilag efter paragrafferne", () => {
        const { kilder } = udenKilder(parsMarkdown(
            "A. (Kilde: KONTRAKT §6c; KONTRAKT §3.10; rapport v4, bilag B)\n\nB. (Kilde: KONTRAKT §3.9; rapport v4 §4.3)\n\n"
            + "C. (Kilde: rapport v4 §4.3, tabel 4.3; KONTRAKT §6)",
        ));
        expect(kilder).toEqual([
            { navn: "KONTRAKT", linjer: ["§3.9", "§3.10", "§6", "§6c"] },
            { navn: "rapport v4", linjer: ["§4.3, tabel 4.3", "bilag B"] },
        ]);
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

    it("commit'en står én gang til sidst", () => {
        const { container } = render(<Kildelinje link={link} commit="939228a" kilder={[
            { navn: "cases/andeby.yaml", sti: "cases/andeby.yaml", linjer: ["228-262"] },
            { navn: "BUDSTRATEGI", sti: "doc/BUDSTRATEGI.md", linjer: ["218", "220"] },
        ]} />);
        expect(container.textContent).toBe("Kilder: cases/andeby.yaml 228-262; BUDSTRATEGI 218, 220 @ 939228a.");
    });

    it("ental ved én kilde, og intet uden kilder", () => {
        const { container, rerender } = render(<Kildelinje link={link} kilder={[{ navn: "KONTRAKT §6d", linjer: [] }]} />);
        expect(container.textContent).toBe("Kilde: KONTRAKT §6d.");
        rerender(<Kildelinje link={link} kilder={[]} />);
        expect(container.textContent).toBe("");
    });
});

describe("udenKilderPrAfsnit", () => {
    it("hvert ##-afsnit får sine egne kilder; titlen og indledningen er ét afsnit", () => {
        const a = udenKilderPrAfsnit(parsMarkdown(
            "# Titel\n\nIndledning. (Kilde: README.md:1-11)\n\n## Et\n\nRegel. (Kilde: KONTRAKT §3.3b)\n\n### Under\n\nMere. (Kilde: KONTRAKT §6d)\n\n## To\n\nIngen kilde.",
        ));
        expect(a.map((x) => x.kilder)).toEqual([
            [{ navn: "README", sti: "README.md", linjer: ["1-11"] }],
            [{ navn: "KONTRAKT", linjer: ["§3.3b", "§6d"] }],
            [],
        ]);
        expect(a.map((x) => x.blokke[0].t === "overskrift" && x.blokke[0].tekst)).toEqual(["Titel", "Et", "To"]);
    });

    it("MarkdownAfsnit sætter kildelinjen som dæmpet slutlinje under sit eget afsnit", () => {
        const a = udenKilderPrAfsnit(parsMarkdown("## Et\n\nRegel. (Kilde: KONTRAKT §3.3b)\n\n## To\n\nAnden. (Kilde: KONTRAKT §6d)"));
        const { container } = render(<MarkdownAfsnit afsnit={a} link={linkOmskriver({ rute: "dokumentation/x", mappe: "" })} />);
        const linjer = [...container.querySelectorAll(".fjv-md-afsnitkilder")];
        expect(linjer.map((l) => l.textContent)).toEqual(["Kilde: KONTRAKT §3.3b.", "Kilde: KONTRAKT §6d."]);
        expect(linjer[0].previousElementSibling?.textContent).toBe("Regel.");
        expect(linjer[1].previousElementSibling?.textContent).toBe("Anden.");
    });
});

describe("appens tekster i visningen", () => {
    const tekster = import.meta.glob("../indhold/viden/**/*.md", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
    it("Fabric-emnet: KONTRAKT står én gang med paragrafferne i orden", () => {
        const md = Object.entries(tekster).find(([sti]) => /11_fabric_og_kapacitet\.md$/.test(sti))![1];
        const { kilder } = udenKilder(parsMarkdown(md));
        expect(kilder.filter((k) => k.navn === "KONTRAKT")).toEqual([{ navn: "KONTRAKT", linjer: ["§1", "§2", "§3.0", "§5.1", "§6", "§6c"] }]);
        render(<Kildelinje link={linkOmskriver({ rute: "information/x", mappe: "" })} kilder={kilder} />);
        expect(screen.getByText(/KONTRAKT §1, §2, §3\.0, §5\.1, §6, §6c/)).toBeTruthy();
    });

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
