// Runde 17, trin 2: én linkstil, én knapfamilie, ét segment og mærkeregler (designgennemgangens fund 5: "samme udseende
// betyder forskellige ting"). Stilarkene læses som tekst (en ?raw-import af .css er tom under vitest).
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { FarveValg, Knap, MaalValg, Segment } from "@/components/layout";

const SRC = resolve(__dirname, "../..");
function filer(mappe: string, endelse: RegExp): string[] {
    return readdirSync(mappe).flatMap((n) => {
        const sti = join(mappe, n);
        return statSync(sti).isDirectory() ? filer(sti, endelse) : endelse.test(n) ? [sti] : [];
    });
}
interface Regel { vaelger: string; krop: string; medie: string }
function regler(css: string): Regel[] {
    const ud: Regel[] = [];
    const gå = (tekst: string, medie: string) => {
        let i = 0;
        while (i < tekst.length) {
            const åbn = tekst.indexOf("{", i);
            if (åbn < 0) break;
            let dybde = 1, j = åbn + 1;
            for (; j < tekst.length && dybde > 0; j++) dybde += tekst[j] === "{" ? 1 : tekst[j] === "}" ? -1 : 0;
            const vaelger = tekst.slice(i, åbn).trim().replace(/\s+/g, " "), krop = tekst.slice(åbn + 1, j - 1);
            if (/^@(media|supports|layer)/.test(vaelger)) gå(krop, vaelger); else ud.push({ vaelger, krop, medie });
            i = j;
        }
    };
    gå(css.replace(/\/\*[\s\S]*?\*\//g, ""), "");
    return ud;
}
const rel = (s: string) => relative(SRC, s).replace(/\\/g, "/");
const layout = regler(readFileSync(resolve(SRC, "styles/layout.css"), "utf8"));
const sideCss = filer(resolve(SRC, "sider"), /\.css$/).map((sti) => ({ sti: rel(sti), regler: regler(readFileSync(sti, "utf8")) }));
const tsx = filer(SRC, /\.tsx$/).filter((s) => !/\.spec\.tsx$/.test(s)).map((sti) => ({ sti: rel(sti), kode: readFileSync(sti, "utf8") }));
const iLayout = (v: RegExp, medie = /^$/) => layout.filter((r) => v.test(r.vaelger) && medie.test(r.medie));
const krop = (v: RegExp, medie = /^$/) => iLayout(v, medie).map((r) => r.krop).join(" ");

describe("én linkstil (K3, S2, A26, I20)", () => {
    it("står ét sted: linkfarve og understregning for links i indholdet", () => {
        const r = layout.find((x) => /\.fjv-lnk\b/.test(x.vaelger) && /text-decoration:\s*underline/.test(x.krop));
        expect(r, "reglen for .fjv-lnk").toBeDefined();
        // Et link uden klasse inde i indholdet får samme stil — med specificitet 0 (:where), så faner og lister beholder deres.
        expect(r!.vaelger).toContain(":where(.fjv-indhold) a:where(:not([class]))");
        expect(r!.krop).toMatch(/color:\s*var\(--dash-series\)/);
        expect(r!.krop).toMatch(/text-underline-offset:\s*2px/);
    });

    it("har ingen side med sit eget linkudseende", () => {
        // Før: fem udtryk — blå halvfed uden streg (.fs-link, .fjv-a-link), blå understreget (.fjv-lnk i dokumentation.css),
        // blå fed (.fjv-dok-titel), sort uden streg (kørselsnavne) og links uden klasse, der lignede brødtekst.
        const egne = sideCss.flatMap((f) => f.regler.filter((r) =>
            /(^|,\s*)(a?\.(fs-link|fjv-a-link|fjv-lnk)\b|\.fjv-(md|veje|nabo) a\b|a\.fjv-a-kl-titel\b)/.test(r.vaelger)
            && /(^|;|\s)(color|text-decoration|font-weight):/.test(r.krop)).map((r) => `${f.sti}: ${r.vaelger}`));
        expect(egne).toEqual([]);
    });

    it("bruger én klasse i komponenterne", () => {
        const gamle = tsx.filter((f) => /className="[^"]*\b(fs-link|fjv-a-link)\b/.test(f.kode)).map((f) => f.sti);
        expect(gamle).toEqual([]);
    });

    it("lader en fejlside føre videre med en knap, ikke med løs tekst", () => {
        // K3: "Til værksoversigten" stod som sort 16 px tekst uden understregning og var sidens eneste handling.
        const vaerk = tsx.find((f) => f.sti.endsWith("konfiguration/VaerkSide.tsx"))!.kode;
        expect(vaerk).toMatch(/<LinkKnap href=\{rutehref\("konfiguration"\)\}>Til værksoversigten<\/LinkKnap>/);
    });
});

describe("ændret er ikke et link (S2, E4)", () => {
    const scen = sideCss.find((f) => f.sti.endsWith("scenarier.css"))!.regler;
    it("markerer en ændret værdi i tekstfarven med vægt og en form — ikke i linkfarven", () => {
        const ny = scen.filter((r) => /^\.fs-ny$/.test(r.vaelger)).map((r) => r.krop).join(" ");
        expect(ny).toMatch(/color:\s*var\(--dash-ink\)/);
        // Runde 20: vægten er etikettens token (600); 650 var et fjerde trin, der runder op til 700 på statisk skrift.
        expect(ny).toMatch(/font-weight:\s*var\(--v-etiket\)/);
        expect(ny).not.toMatch(/--dash-series/);
        // Formen bærer betydningen, så den ikke kun står i vægten: en lille firkant foran værdien.
        expect(scen.some((r) => /^\.fs-ny::before$/.test(r.vaelger) && /content:/.test(r.krop))).toBe(true);
    });
});

describe("én knapfamilie", () => {
    it("har fire typede varianter", () => {
        const { container } = render(<>
            <Knap>Primær</Knap><Knap variant="sekundaer">Sekundær</Knap><Knap variant="fare">Fare</Knap><Knap variant="stille">Stille</Knap>
        </>);
        expect([...container.querySelectorAll("button")].map((b) => b.getAttribute("data-variant"))).toEqual([null, "sekundaer", "fare", "stille"]);
        for (const v of ["sekundaer", "fare", "stille"]) expect(iLayout(new RegExp(`^\\.fjv-knap\\[data-variant="${v}"\\]$`)).length, v).toBe(1);
    });

    it("viser en deaktiveret knap som neutral flade, ikke som en bleg primærknap (K10)", () => {
        const d = krop(/^\.fjv-knap:disabled/);
        expect(d).not.toMatch(/opacity/);
        expect(d).toMatch(/background:\s*var\(--dash-elevated\)/);
        expect(d).toMatch(/color:\s*var\(--dash-ink-3\)/);
    });

    it("svarer på tryk med en lille sammentrækning — kun transform, og ikke ved reduceret bevægelse", () => {
        const tryk = iLayout(/^\.fjv-knap:active:not\(:disabled\)$/, /prefers-reduced-motion:\s*no-preference/);
        expect(tryk.map((r) => r.krop).join(" ")).toMatch(/transform:\s*scale\(0\.97\)/);
        // Uden for mediereglen må trykket ikke flytte noget.
        expect(krop(/^\.fjv-knap:active:not\(:disabled\)$/)).not.toMatch(/transform/);
        expect(layout.some((r) => /transition:\s*all\b/.test(r.krop))).toBe(false);
    });

    it("faner, trinknapper, sorteringsknapper og telefonlistens linjer svarer også på tryk, uden for hover (runde 20)", () => {
        const alle = [...layout, ...sideCss.flatMap((f) => f.regler)];
        const tryk = (v: RegExp) => alle.filter((r) => v.test(r.vaelger) && !/hover/.test(r.medie)).map((r) => r.krop).join(" ");
        expect(tryk(/^\.kf-faner a:active:not\(\[aria-current="page"\]\)$/)).toMatch(/background:\s*var\(--color-hover\)/);
        expect(tryk(/^\.kf-trinknap:active:not\(:disabled\)$/)).toMatch(/background:\s*var\(--color-hover\)/);
        expect(tryk(/^button\.fjv-linje:active$/)).toMatch(/background:\s*var\(--color-hover\)/);
        expect(tryk(/^\.fjv-a-kl-sort:active$/)).toMatch(/color:\s*var\(--dash-ink\)/);
    });

    it("bruger faresignalets målte flader (ingen ny farve uden om temaet)", () => {
        const fare = layout.filter((r) => /^\.fjv-knap\[data-variant="fare"\]/.test(r.vaelger)).map((r) => r.krop).join(" ");
        expect(fare).toMatch(/color:\s*var\(--dash-neg\)/);
        // Under mus og tryk: fejlboksens og fejlmærkets flade, som kontrastscriptet allerede måler med rød tekst.
        expect(fare).toMatch(/var\(--fjv-fejl-bg\)/);
        expect(fare).toMatch(/var\(--fjv-maerke-fejl-bg\)/);
    });
});

describe("ét segment (E12, A17)", () => {
    it("er en gruppe af knapper med aria-pressed, og siger valget videre", () => {
        const vælg = vi.fn();
        render(<Segment navn="Visning" valgt="a" onVælg={vælg} valg={[{ v: "a", navn: "Grupperet" }, { v: "b", navn: "Kronologisk", title: "Alle i én liste" }]} />);
        const gruppe = screen.getByRole("group", { name: "Visning" });
        expect(gruppe.className).toBe("fjv-segment");
        expect(screen.getByRole("button", { name: "Grupperet" })).toHaveAttribute("aria-pressed", "true");
        const b = screen.getByRole("button", { name: "Kronologisk" });
        expect(b).toHaveAttribute("aria-pressed", "false");
        expect(b).toHaveAttribute("title", "Alle i én liste");
        fireEvent.click(b);
        expect(vælg).toHaveBeenCalledWith("b");
    });

    it("bruges af tabellernes farvevalg og målvalget", () => {
        const { container } = render(<><FarveValg slags="niveau" /><MaalValg /></>);
        expect([...container.querySelectorAll('[role="group"]')].map((g) => g.className)).toEqual(["fjv-segment", "fjv-segment"]);
    });

    it("har én udformning i stilarket og følger kontrolhøjden", () => {
        expect(krop(/^\.fjv-segment button$/)).toMatch(/height:\s*calc\(var\(--l-kontrol-h\) - 6px\)/);
        // De tre gamle: .fjv-segment med radioknapper (28 px), .fjv-farvevalg (24 px), to almindelige knapper i kørselslisten.
        const gamle = [...layout.map((r) => r.vaelger), ...sideCss.flatMap((f) => f.regler.map((r) => r.vaelger))]
            .filter((v) => /\.fjv-farvevalg( |$|\[)|\.fjv-segment (label|input)|\.fjv-a-kl-visning|\.kf-zoom button/.test(v));
        expect(gamle).toEqual([]);
        expect(tsx.filter((f) => /className="(fjv-farvevalg|fjv-a-kl-visning)"/.test(f.kode)).map((f) => f.sti)).toEqual([]);
    });
});

describe("her er du er ikke tryk her (I13)", () => {
    it("viser det aktive punkt som en flade, ikke i primærknappens farve", () => {
        // Trin 5: navigationen er skinnen (.fjv-skinne); i trin 2 var den topbjælkens faner (.fjv-nav).
        const nav = krop(/^\.fjv-skinne nav a\[aria-current="page"\]$/);
        expect(nav).not.toMatch(/--dash-navy|--color-primary-foreground/);
        expect(nav).toMatch(/background:\s*var\(--color-accent\)/);
        expect(nav).toMatch(/color:\s*var\(--dash-ink\)/);
        const emneliste = sideCss.find((f) => f.sti.endsWith("dokumentation/komponenter.css"))!.regler.filter((r) => /\.fjv-liste a\[aria-current="page"\]/.test(r.vaelger)).map((r) => r.krop).join(" ");
        expect(emneliste).not.toMatch(/--dash-navy\)\s*;?\s*$|background:\s*var\(--dash-navy\)|--color-primary-foreground/);
        expect(emneliste).toMatch(/background:\s*var\(--color-accent\)/);
    });
});

describe("hover kun med ægte hover (runde 19)", () => {
    // På touch bliver :hover hængende efter et tryk: en knap eller række så ud, som om musen stadig var over den.
    // Hver :hover-regel står derfor i @media (hover: hover), på sin plads i stilarket, så rækkefølgen er uændret.
    const alle = [{ sti: "styles/layout.css", regler: layout }, ...sideCss];
    it("pakker hver :hover-regel i layout.css og sidernes stilark ind i @media (hover: hover)", () => {
        const hover = alle.flatMap((f) => f.regler.filter((r) => /:hover\b/.test(r.vaelger)).map((r) => ({ ...r, sti: f.sti })));
        expect(hover.length).toBeGreaterThan(20);
        const udenfor = hover.filter((r) => !/^@media \(hover: hover\)$/.test(r.medie)).map((r) => `${r.sti}: ${r.vaelger}`);
        expect(udenfor).toEqual([]);
    });
    it("lader ⓘ's åbne tilstand stå uden for mediereglen", () => {
        expect(krop(/^\.fjv-hjaelp\[aria-expanded="true"\]$/)).toMatch(/color:\s*var\(--dash-series\)/);
    });
});
