// Runde 17, review (Codex P3): "En ufuldstændig sammenligningsadresse viser kørselslisten."
// Et afkortet link som #/analyser/sammenlign/abc blev accepteret af skallen (området findes), og Analyser faldt stille
// tilbage til listen: brugeren så hverken en sammenligning eller "Adressen findes ikke". Skallens test prøvede kun et
// ukendt OMRÅDE. Nu siger området det selv, med vejen videre.
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import Analyser from "./index";

vi.mock("./liste", () => ({ default: () => <p>KØRSELSLISTEN</p> }));
vi.mock("./sammenlign", () => ({ default: ({ a, b }: { a: string; b: string }) => <p>SAMMENLIGNING {a} {b}</p> }));
afterEach(cleanup);

const vis = (sti: string[]) => render(<Analyser sti={sti} gåTil={() => {}} bruger="a@example.org" />);

describe("en ufuldstændig sammenligningsadresse er sin egen tilstand", () => {
    it.each([[["sammenlign", "abc"], "#/analyser/sammenlign/abc"], [["sammenlign"], "#/analyser/sammenlign"]])("%j: 'Adressen findes ikke' — ikke kørselslisten", (sti, adresse) => {
        vis(sti);
        expect(screen.queryByText("KØRSELSLISTEN")).toBeNull();                     // før: listen, uden et ord om adressen
        const kort = document.querySelector("[data-fejl='ukendt-rute']")!;
        expect(kort).not.toBeNull();
        expect(kort.getAttribute("role")).toBe("status");
        expect(kort.querySelector("h1")?.textContent).toBe("Adressen findes ikke");
        expect(kort.textContent).toContain(adresse);
        expect(kort.textContent).toMatch(/to kørsler/);                               // hvad der mangler
        expect(screen.getByRole("link", { name: "Til kørselslisten" })).toHaveAttribute("href", "#/analyser");
    });

    it("en fuld sammenligningsadresse og den tomme adresse er uændrede", () => {
        vis(["sammenlign", "A1", "B2"]);
        expect(screen.getByText("SAMMENLIGNING a1 b2")).toBeInTheDocument();
        cleanup();
        vis([]);
        expect(screen.getByText("KØRSELSLISTEN")).toBeInTheDocument();
        expect(document.querySelector("[data-fejl='ukendt-rute']")).toBeNull();
    });
});
