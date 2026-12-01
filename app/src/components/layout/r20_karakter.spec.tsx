// Runde 20 (designplanen 3.2, visuel karakter): pynt, der ikke bærer information, er taget ud, og samme rolle har ét udtryk.
//   Tom          en linje tekst, intet indbakke-ikon i en grå boks
//   .fjv-nr      ét nummer: en ring; kun data-tilstand fylder den. Skinnens trin er tal uden cirkel
//   .fjv-fold    én foldestil i layout.css; ingen side har sin egen linkblå summary
//   Side meta    modelrepoets linje under budskabet, ikke et kort med én sætning
//   Proces       analysens syv trin på én linje; teksten bag ⓘ; åben uden kørsler, ellers lukket
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Side, Tom } from "@/components/layout";
import { SammensaetningForklaring } from "@/sider/analyser/forklaring";
import { ModelrepoLinje } from "@/sider/konfiguration/Modelrepo";
import { spejlcase } from "@/lib/modelspejl";

afterEach(() => { cleanup(); try { window.localStorage.clear(); } catch { /* intet lager */ } });
const SRC = resolve(__dirname, "../..");
const laes = (sti: string) => readFileSync(resolve(SRC, sti), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const layout = laes("styles/layout.css");
const regel = (css: string, v: string) => [...css.matchAll(/([^{}@]+)\{([^{}]*)\}/g)].filter((m) => m[1].trim().split(/\s*,\s*/).includes(v)).map((m) => m[2]).join(" ");
function filer(mappe: string, endelse: RegExp): string[] {
    return readdirSync(mappe).flatMap((n) => {
        const sti = join(mappe, n);
        return statSync(sti).isDirectory() ? filer(sti, endelse) : endelse.test(n) ? [sti] : [];
    });
}

describe("tom tilstand", () => {
    it("er tekst uden ikon og uden boks", () => {
        const { container } = render(<Tom>Ingen kørsler endnu.</Tom>);
        expect(container.querySelector(".fjv-tom svg")).toBeNull();
        expect(container.textContent).toBe("Ingen kørsler endnu.");
        expect(regel(layout, ".fjv-tom")).toMatch(/border:\s*0/);
        expect(regel(layout, ".fjv-tom")).toMatch(/background:\s*none/);
    });
});

describe("ét nummer", () => {
    it("er en ring, og kun en tilstand fylder den", () => {
        expect(regel(layout, ".fjv-nr")).toMatch(/border:\s*1px solid var\(--fjv-streg-felt\)/);
        expect(regel(layout, ".fjv-nr")).not.toMatch(/background/);
        expect(layout).toMatch(/\.fjv-nr:is\(\[data-tilstand="aktiv"\], \[data-tilstand="klaret"\]\)\s*\{[^}]*background:\s*var\(--dash-navy\)/);
    });
    it("skinnens trin er tal uden cirkel; det aktive står i tekstfarven", () => {
        expect(regel(layout, ".fjv-skinne-nr")).not.toMatch(/border|background/);
        expect(regel(layout, ".fjv-skinne-nr")).toMatch(/color:\s*var\(--dash-ink-3\)/);
        expect(regel(layout, '.fjv-skinne nav a[aria-current="page"] .fjv-skinne-nr')).toMatch(/color:\s*var\(--dash-ink\)/);
    });
    it("guiden og analysen bruger .fjv-nr; de gamle cirkler er væk", () => {
        expect(readFileSync(resolve(SRC, "sider/konfiguration/NytVaerk.tsx"), "utf8")).toMatch(/className="fjv-nr" data-tilstand=\{ok \? "klaret" : undefined\}/);
        const css = filer(resolve(SRC, "sider"), /\.css$/).map((f) => readFileSync(f, "utf8")).join("\n");
        expect(css).not.toMatch(/\.kf-trinnr|\.fjv-a-trin-nr/);
    });
});

describe("én foldestil", () => {
    it("står i layout.css med pil, klikmål og en let variant", () => {
        expect(regel(layout, ".fjv-fold > summary")).toMatch(/min-height:\s*28px/);
        expect(regel(layout, ".fjv-fold > summary::before")).toMatch(/content:\s*"›"/);
        expect(regel(layout, '.fjv-fold[data-vaegt="let"] > summary')).toMatch(/font-weight:\s*400/);
    });
    it("ingen side har sin egen summary-stil eller en linkblå summary", () => {
        const egne = filer(resolve(SRC, "sider"), /\.css$/).flatMap((f) => [...readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g)]
            .filter((m) => /summary/.test(m[1])).map((m) => m[1].trim()));
        expect(egne).toEqual([]);
    });
    it("hver <details> i appen er en .fjv-fold", () => {
        const uden = filer(SRC, /\.tsx$/).filter((f) => !/\.spec\.tsx$/.test(f))
            .flatMap((f) => [...readFileSync(f, "utf8").matchAll(/<details\b[^>]*>/g)].map((m) => m[0]).filter((t) => !/fjv-fold/.test(t)));
        expect(uden).toEqual([]);
    });
});

describe("Side meta", () => {
    it("står som en linje under budskabet", () => {
        const { container } = render(<Side omraade="Konfiguration" titel="Andeby" budskab="Otte enheder." meta="cases/andeby.yaml @ 939228a">x</Side>);
        const budskab = container.querySelector(".fjv-side-budskab")!;
        expect(budskab.nextElementSibling).toHaveClass("fjv-side-meta");
        expect(budskab.nextElementSibling!.textContent).toBe("cases/andeby.yaml @ 939228a");
    });
});

describe("analysens proceslinje", () => {
    it("er åben uden kørsler og viser trinene på én linje med ⓘ", () => {
        render(<SammensaetningForklaring eksempel={null} ingenKoersler />);
        const liste = screen.getByRole("list", { name: "Trinene i en analyse" });
        expect(liste).toHaveClass("fjv-a-proces");
        expect(liste.querySelectorAll("li")).toHaveLength(7);
        expect(screen.getByRole("button", { name: "Forklaring: Periode" })).toBeInTheDocument();
    });
    it("er lukket som standard, når der er kørsler, og brugerens valg huskes", () => {
        const { container } = render(<SammensaetningForklaring eksempel={null} ingenKoersler={false} />);
        const fold = container.querySelector("details.fjv-fold") as HTMLDetailsElement;
        expect(fold.open).toBe(false);
        fold.open = true;
        fireEvent(fold, new Event("toggle"));
        cleanup();
        const igen = render(<SammensaetningForklaring eksempel={null} ingenKoersler={false} />);
        expect((igen.container.querySelector("details.fjv-fold") as HTMLDetailsElement).open).toBe(true);
    });
    it("står som en lukket fold på én linje fra første billede og åbner kun, når listen kommer tilbage tom", () => {
        const { container, rerender } = render(<SammensaetningForklaring eksempel={null} ingenKoersler={undefined} />);
        const fold = container.querySelector("details.fjv-fold") as HTMLDetailsElement;
        expect(fold).toHaveAttribute("data-vaegt", "let");
        expect(fold.open).toBe(false);
        expect(container.querySelector(".fjv-kort")).toBeNull();
        expect(fold.querySelector("summary")!.textContent).toMatch(/En kørsel er et værk med scenariets ændringer/);
        rerender(<SammensaetningForklaring eksempel={null} ingenKoersler={false} />);
        expect(fold.open).toBe(false);
        rerender(<SammensaetningForklaring eksempel={null} ingenKoersler />);
        expect(fold.open).toBe(true);
    });
    it("alle syv titler har samme udtryk; linket til ordlisten står i ⓘ, ikke ved siden af", () => {
        render(<SammensaetningForklaring eksempel={null} ingenKoersler />);
        const liste = screen.getByRole("list", { name: "Trinene i en analyse" });
        expect(liste.querySelectorAll(".fjv-a-proces-titel")).toHaveLength(7);
        expect(liste.querySelectorAll("a")).toHaveLength(0);
        fireEvent.click(screen.getByRole("button", { name: "Forklaring: Sammenligning" }));
        expect(screen.getByRole("link", { name: "Læs mere om differensmetoden" })).toBeInTheDocument();
    });
});

describe("modelrepoets metalinje", () => {
    const tekst = (vaerk: { kode: string; kilde: string; revision: number }, rod: string, blade?: Map<string, string>) => {
        const { container } = render(<ModelrepoLinje vaerk={vaerk} rod={rod} blade={blade} />);
        const t = container.textContent ?? "";
        cleanup();
        return t;
    };
    const antal = (t: string, s: RegExp) => [...t.matchAll(s)].length;
    const andeby = () => new Map(Object.entries(spejlcase("andeby")!.blade).map(([sti, [v]]) => [sti, v]));
    it("siger casefilen og \"egen antagelse\" højst én gang", () => {
        const linjer = [
            tekst({ kode: "vesterby", kilde: "app", revision: 1 }, "vesterby"),
            tekst({ kode: "andeby", kilde: "repo", revision: 1 }, "andeby", andeby()),
            tekst({ kode: "andeby", kilde: "repo", revision: 1 }, "andeby"),
            tekst({ kode: "andeby", kilde: "repo", revision: 2 }, "andeby", andeby()),
            tekst({ kode: "kopi", kilde: "app", revision: 1 }, "andeby"),
            tekst({ kode: "billund_sporb_rullende", kilde: "app", revision: 1 }, "billund_sporb_rullende"),
        ];
        for (const t of linjer) {
            expect(antal(t, /cases\/[a-z_]+\.yaml/gi), t).toBeLessThanOrEqual(1);
            expect(antal(t, /egen antagelse/gi), t).toBeLessThanOrEqual(1);
        }
        expect(linjer[0]).toMatch(/^Egen antagelse: værket findes ikke i modelrepoet/);
        expect(linjer[1]).toMatch(/^Værket svarer felt for felt til cases\/andeby\.yaml @ 939228a\./);
    });
});
