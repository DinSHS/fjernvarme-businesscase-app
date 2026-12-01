// Runde 19, hurtige gevinster på Konfiguration (designplanen, afsnit 2 punkt 1-3, 7, 9, 11 og 12; afsnit 4).
//
//   [BEKRÆFT]    stod som mærke i hver række (24 ens mærker under hinanden). Er en hel gruppe markeret, står mærket nu
//                én gang i gruppens række som "(3 af 3 [BEKRÆFT])"; rækkerne beholder ordet som dæmpet tekst.
//   Priser       stod to gange (tabel til venstre, feltkort til højre). Nu kun feltkortet, med tabellens budskab og fod.
//   El           tarifprofilens tidsintervaller stod åbne under ugeskemaet med de samme værdier; nu i en lukket fold.
//   Mærker       kun til status: Til/Fra, "beregnet" og "andeby · revision 1" er tekst.
//   Fanetal      "Enheder 132" talte felter under en side om 8 enheder; fanerne bærer ikke tal.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MODELSPEJL } from "@/lib/modelspejl.data";
import type { Parameterændring } from "@/lib/data/skriv";
import { Enheder } from "./Enheder";
import { VaerkSide } from "./VaerkSide";
import { ElTarif, Lagre, Priser } from "./Afsnit";
import { FeltListe } from "./FeltListe";
import { grupper, type Blad, type VistBlad } from "./gruppering";
import type { RedigeringsTilstand } from "./useRedigering";
import { validerVaerk } from "./validering";

const hentet = <T,>(data: T) => ({ data, fejl: undefined, indlæser: false, genindlæs: () => {} });
vi.mock("@/lib/data/hooks", async (original) => ({
    ...(await original<typeof import("@/lib/data/hooks")>()),
    useVaerker: () => hentet([{ id: "v1", kode: "andeby", navn: "Andeby", revision: 3, kopieret_fra_id: null, arkiveret: false }]),
    useVaerkParametre: (id: string | undefined) => hentet(id ? Object.entries(MODELSPEJL.cases.andeby.blade).map(([sti, [v]]) => ({ sti, vaerdi_json: v, sektion: sti.split(".")[0] })) : undefined),
    useScenarieAendringerForVaerk: () => hentet([]),
    useAendringslog: () => hentet([]),
    useAendringsanmodninger: () => hentet([]),
    useTidsserier: () => hentet([]),
    useKoersler: () => hentet([]),
    useKildeYaml: () => hentet(null),
}));
afterEach(cleanup);
vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });

const andeby = new Map(Object.entries(MODELSPEJL.cases.andeby.blade).map(([s, [v]]) => [s, v]));
const blade: Blad[] = [...andeby].map(([sti, vaerdi_json]) => ({ sti, vaerdi_json, sektion: sti.split(".")[0] }));
const g = grupper(blade);
const RED = (aktiv: boolean) => ({ aktiv, udkast: new Map(), sæt: () => {} });
function rt(aktiv = false) {
    const send = vi.fn<(æ: readonly Parameterændring[]) => Promise<boolean>>(async () => true);
    return { nu: andeby, grundFund: validerVaerk(andeby), fund: [], red: RED(aktiv), sender: false, svar: undefined, send, inputFejl: [], blokerende: [], ændringer: [], fortryd: () => {} } as unknown as RedigeringsTilstand;
}
const css = readFileSync(resolve(__dirname, "konfiguration.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const regel = (vaelger: string) => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => m[1].trim() === vaelger).map((m) => m[2]).join(" ");

describe("[BEKRÆFT] samlet pr. gruppe", () => {
    const vp = g.efterId("enheder").objekter.find((o) => o.navn === "vp_luft_vand")!;
    const [a, b, c] = vp.blade.slice(0, 3);
    const med = (x: VistBlad, bekraeft: boolean): VistBlad => ({ ...x, bekraeft });
    it("hel gruppe: tallet står én gang i gruppens række, og rækkerne har ordet uden mærke", () => {
        render(<FeltListe blade={[med(a, true), med(b, true)]} visAlle red={RED(false)} gruppe={() => "Enheden"} />);
        const gruppe = document.querySelector("tr.kf-gruppe")!;
        expect(gruppe.textContent).toBe("Enheden (2 af 2 [BEKRÆFT])");
        expect(document.querySelectorAll("tbody .fjv-maerke")).toHaveLength(0);
        expect(document.querySelectorAll("tbody .kf-bekraeft")).toHaveLength(2);
    });
    it("blandet gruppe: mærket står i de markerede rækker, og gruppens række har intet tal", () => {
        render(<FeltListe blade={[med(a, true), med(b, false), med(c, true)]} visAlle red={RED(false)} gruppe={() => "Enheden"} />);
        expect(document.querySelector("tr.kf-gruppe")!.textContent).toBe("Enheden");
        expect([...document.querySelectorAll("tbody .fjv-maerke")].map((m) => m.textContent)).toEqual(["[BEKRÆFT]", "[BEKRÆFT]"]);
        expect(document.querySelector("tbody .kf-bekraeft")).toBeNull();
    });
    it("to grupper tælles hver for sig (fortløbende)", () => {
        render(<FeltListe blade={[med(a, true), med(b, true), med(c, false)]} visAlle red={RED(false)} gruppe={(x) => (x.sti === c.sti ? "B" : "A")} />);
        expect([...document.querySelectorAll("tr.kf-gruppe")].map((r) => r.textContent)).toEqual(["A (2 af 2 [BEKRÆFT])", "B"]);
    });
    it("en gruppe med ét markeret felt får samme dæmpede stil som en hel gruppe (runde 20), ikke pillen i rækken", () => {
        render(<FeltListe blade={[med(a, true), med(b, true), med(c, true)]} visAlle red={RED(false)} gruppe={(x) => (x.sti === c.sti ? "B" : "A")} />);
        expect([...document.querySelectorAll("tr.kf-gruppe")].map((r) => r.textContent)).toEqual(["A (2 af 2 [BEKRÆFT])", "B ([BEKRÆFT])"]);
        expect(document.querySelectorAll("tbody .fjv-maerke")).toHaveLength(0);
        expect(document.querySelectorAll("tbody .kf-bekraeft")).toHaveLength(3);
        cleanup();
        // Er gruppens række skjult (feltet bærer selv navnet), står pillen stadig i rækken.
        render(<FeltListe blade={[med(c, true)]} visAlle red={RED(false)} gruppe={() => "B"} skjulEnkeltGrupper={() => true} />);
        expect(document.querySelector("tr.kf-gruppe")).toBeNull();
        expect([...document.querySelectorAll("tbody .fjv-maerke")].map((m) => m.textContent)).toEqual(["[BEKRÆFT]"]);
    });
    it("skjulEnkeltGrupper skjuler kun overskriften over en gruppe med ét felt, og kun når feltet selv bærer navnet", () => {
        render(<FeltListe blade={[a, b, c]} visAlle red={RED(false)} gruppe={(x) => (x.sti === c.sti ? "B" : "A")} skjulEnkeltGrupper={() => true} />);
        expect([...document.querySelectorAll("tr.kf-gruppe")].map((r) => r.textContent)).toEqual(["A"]);
        cleanup();
        render(<FeltListe blade={[a, b, c]} visAlle red={RED(false)} gruppe={(x) => (x.sti === c.sti ? "B" : "A")} skjulEnkeltGrupper={() => false} />);
        expect([...document.querySelectorAll("tr.kf-gruppe")].map((r) => r.textContent)).toEqual(["A", "B"]);
    });
});

describe("Priser står én gang", () => {
    it("kun feltkortet, med prisbudskabet og foden om moms og 'unit'", () => {
        const { container } = render(<Priser g={g} rt={rt()} visAlle={false} />);
        expect(container.querySelectorAll(".fjv-kort")).toHaveLength(1);
        expect(container.textContent).toMatch(/Priserne er ekskl\. moms\. Brændselspriser er pr\. MWh brændsel; 'unit' er dokumentation/);
    });
    it("et brændsel uden for kataloget beholder sin overskrift, også når kun 'value' er synlig", () => {
        const medBiogas = grupper([...blade, { sti: "prices.biogas.value", vaerdi_json: "410.0", sektion: "prices" }, { sti: "prices.biogas.unit", vaerdi_json: '"DKK/MWh"', sektion: "prices" }]);
        for (const visAlle of [false, true]) {
            render(<Priser g={medBiogas} rt={rt()} visAlle={visAlle} />);
            const rk = [...document.querySelectorAll("tbody tr")];
            const value = rk.findIndex((r) => r.getAttribute("data-sti") === "prices.biogas.value");
            expect(value).toBeGreaterThan(0);
            const over = rk.slice(0, value).reverse().find((r) => r.classList.contains("kf-gruppe"));
            expect(over?.textContent).toBe("biogas");
            cleanup();
        }
        // Katalogets kendte brændsler bærer navnet i feltet ("Halmpris"), så overskriften over ét felt er stadig væk.
        render(<Priser g={g} rt={rt()} visAlle={false} />);
        expect(document.querySelectorAll("tr.kf-gruppe")).toHaveLength(0);
    });
});

describe("El: tidsintervallerne i en lukket fold", () => {
    it("lukket ved læsning, med antal i titlen; åben ved Redigér", () => {
        render(<ElTarif g={g} rt={rt()} visAlle={false} />);
        // Runde 20: folden er en rækkegruppe i feltlistens egen tabel med en knap (før <details> med en tabel for sig, så
        // værdikolonnen sprang, når den blev åbnet).
        const knap = document.querySelector("button.kf-foldknap") as HTMLButtonElement;
        expect(knap).toHaveAttribute("aria-expanded", "false");
        expect(document.querySelector(".kf-foldraekker")).toBeNull();
        const titel = knap.textContent!;
        expect(titel).toMatch(/^Tidsintervaller \(\d+(, heraf \d+ til bekræftelse)?\)\. Samme værdier som gitteret ovenfor\.$/);
        const n = Number(/\((\d+)/.exec(titel)![1]);
        fireEvent.click(knap);
        expect(knap).toHaveAttribute("aria-expanded", "true");
        const fold = document.getElementById(knap.getAttribute("aria-controls")!)!;
        expect(fold.tagName).toBe("TBODY");
        expect(fold.closest("table")).toBe(knap.closest("table"));
        expect(fold.querySelectorAll("tr[data-sti]")).toHaveLength(n);
        expect([...fold.querySelectorAll("tr[data-sti]")].every((r) => /\.seasons\.[^.]+\.(weekday|weekend)\./.test(r.getAttribute("data-sti")!))).toBe(true);
        // Overskrifterne i folden siger dagtypen, så samme sæson ikke står to gange uden forskel.
        const fold_grupper = [...fold.querySelectorAll("tr.kf-gruppe")].map((r) => r.textContent!.replace(/ \(.*$/, ""));
        expect(fold_grupper.length).toBeGreaterThan(0);
        expect(fold_grupper.every((t) => / · (hverdag|weekend og helligdag)$/.test(t))).toBe(true);
        expect(new Set(fold_grupper).size).toBe(fold_grupper.length);
        cleanup();
        render(<ElTarif g={g} rt={rt(true)} visAlle={false} />);
        expect(document.querySelector("button.kf-foldknap")).toHaveAttribute("aria-expanded", "true");
        expect(document.querySelectorAll(".kf-foldraekker tr[data-sti]")).toHaveLength(n);
    });
});

describe("mærker kun til status", () => {
    it("Til/Fra i enheds- og lagertabellen er tekst, og enhedens underblokke har danske navne", () => {
        render(<Enheder g={g} rt={rt()} visAlle={false} kode="andeby" valgt="vp_luft_vand" blade={blade} scenarieAendringer={[]} scenarier={[]} gåTil={() => {}} />);
        const tabel = document.querySelector(".kf-spalte:first-child table")!;
        expect(tabel.querySelectorAll(".fjv-maerke")).toHaveLength(0);
        expect(tabel.querySelectorAll(".kf-til, .kf-fra").length).toBeGreaterThan(0);
        const navne = [...document.querySelectorAll(".kf-inspektoer tr.kf-gruppe")].map((r) => r.textContent);
        expect(navne.join(" ")).toMatch(/Ydelseskurve \(COP\)/);
        expect(navne).not.toContain("cop_curve");
        cleanup();
        render(<Lagre g={g} rt={rt()} visAlle={false} />);
        const lagre = screen.getAllByRole("table")[0];
        const tilFra = [...lagre.querySelectorAll("tbody tr")].map((r) => r.querySelectorAll("td")[1]);
        expect(tilFra.length).toBeGreaterThan(0);
        expect(tilFra.every((c) => c.querySelector(".kf-til, .kf-fra") !== null)).toBe(true);
        expect(tilFra.some((c) => c.querySelector(".fjv-maerke") !== null)).toBe(false);
    });
    it("værkets hoved: kode og revision som note, ingen fanetal, og knappen hedder 'Åbn værksark'", () => {
        render(<VaerkSide kode="andeby" fane={undefined} valg={undefined} gåTil={() => {}} bruger="a@example.org" />);
        expect(screen.getByRole("link", { name: "Åbn værksark" })).toBeInTheDocument();
        expect(screen.queryByRole("link", { name: /Eksportér værksark/ })).toBeNull();
        const note = screen.getByText("andeby · revision 3");
        expect(note.classList.contains("kf-note")).toBe(true);
        expect(note.closest(".fjv-maerke")).toBeNull();
        expect(document.querySelector(".kf-antal")).toBeNull();
        // Runde 20 (designplanen 3.5.2): værksarket er også en fane, så man kan se, hvor man står.
        const fane = screen.getByRole("navigation", { name: "Værkets afsnit" }).querySelector('a[href="#/konfiguration/andeby/eksport"]');
        expect(fane?.textContent).toBe("Værksark");
    });
    it("på fanen Værksark bærer kun fanen aria-current", () => {
        render(<VaerkSide kode="andeby" fane="eksport" valg={undefined} gåTil={() => {}} bruger="a@example.org" />);
        const aktuelle = [...document.querySelectorAll('[aria-current="page"]')];
        expect(aktuelle.map((a) => a.textContent)).toEqual(["Værksark"]);
    });
});

describe("feltlistens hierarki og ⓘ", () => {
    it("navnet står i normal vægt i feltlisten, værdien i 600, og gruppen i ink med luft over", () => {
        // Runde 20: vægtene er tokens (layout.css: --v-brod 400, --v-etiket 600).
        expect(regel(".kf-felter .kf-feltnavn")).toMatch(/font-weight:\s*var\(--v-brod\)/);
        expect(regel(".kf-felter .kf-vaerdi")).toMatch(/font-weight:\s*var\(--v-etiket\)/);
        expect(regel(".kf-gruppe td")).toMatch(/color:\s*var\(--dash-ink\);/);
        expect(regel(".kf-gruppe td")).toMatch(/padding-top:\s*18px/);
    });
    it("ⓘ er dæmpet med ringen, ikke opacity, og står fuldt frem ved fokus, åbent fold, hover og touch", () => {
        expect(regel(".kf-mere-knap > span")).toMatch(/border-color:\s*transparent/);
        expect(css).toMatch(/\.kf-felter tr:focus-within \.kf-mere-knap > span, \.kf-mere-knap\[aria-expanded="true"\] > span \{ border-color: currentColor; \}/);
        expect(css).toMatch(/@media \(hover: hover\) \{ \.kf-felter tr:hover \.kf-mere-knap > span \{ border-color: currentColor; \} \}/);
        expect(css).toMatch(/@media \(pointer: coarse\) \{ \.kf-mere-knap > span \{ border-color: currentColor; \} \}/);
        expect(css).not.toMatch(/\.kf-mere-knap[^{]*\{[^}]*opacity/);
    });
});

describe("faste decimaler pr. talkolonne", () => {
    it("Var. D&V med to decimaler og COP-tabellens varme og el med tre", () => {
        render(<Enheder g={g} rt={rt()} visAlle={false} kode="andeby" valgt="vp_luft_vand" blade={blade} scenarieAendringer={[]} scenarier={[]} gåTil={() => {}} />);
        const celler = [...document.querySelectorAll(".kf-spalte:first-child tbody tr")].map((r) => r.querySelectorAll("td")[6].textContent);
        expect(celler.every((c) => c === "–" || /^\d+(\.\d{3})*,\d{2}$/.test(c!))).toBe(true);
        const cop = [...document.querySelectorAll(".kf-inspektoer table")].at(-1)!;
        const varme = [...cop.querySelectorAll("tbody tr")].map((r) => r.querySelectorAll("td")[1].textContent);
        expect(varme.length).toBeGreaterThan(0);
        expect(varme.every((c) => /^\d+,\d{3}$/.test(c!))).toBe(true);
    });
});
