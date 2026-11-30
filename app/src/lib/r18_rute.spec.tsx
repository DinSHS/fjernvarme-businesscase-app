// Runde 18 (ultracode-reviewet af frontend, "Øvrige bekræftede fund"): en fejlformet %-escape i adressen
// (#/konfiguration/%E0) fik `decodeURIComponent` til at kaste i skallens `useRute` — uden for områdets fejlgrænse, så
// hele appen faldt til rodgrænsen. "Prøv igen" hjalp ikke, og et klik på et andet område heller ikke: rodgrænsen
// havde ingen `resetKeys`, så den blev stående, selv om adressen var rettet.
import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { parsRute } from "./rute";
import { RodGraense } from "@/ErrorFallback";

describe("fejlformet %-escape i adressen", () => {
    it("parsRute kaster ikke; segmentet bruges, som det står", () => {
        expect(() => parsRute("#/konfiguration/%E0")).not.toThrow();
        expect(parsRute("#/konfiguration/%E0")).toEqual({ omraade: "konfiguration", sti: ["%E0"] });
        // Gyldige escapes afkodes stadig.
        expect(parsRute("#/konfiguration/%C3%A6bler")).toEqual({ omraade: "konfiguration", sti: ["æbler"] });
    });
});

describe("rodgrænsen nulstilles ved ruteskift", () => {
    afterEach(() => { window.location.hash = ""; });

    it("en side, der gik ned, vises igen, når adressen skifter", async () => {
        function Bombe() {
            if (window.location.hash === "#/boom") throw new Error("bum");
            return <p>virker</p>;
        }
        window.location.hash = "#/boom";
        const fejl = console.error;
        console.error = () => {};
        try {
            render(<RodGraense><Bombe /></RodGraense>);
            expect(screen.getByText("Noget gik galt")).toBeTruthy();
            await act(async () => {
                window.location.hash = "#/konfiguration";
                window.dispatchEvent(new HashChangeEvent("hashchange"));
            });
            expect(screen.getByText("virker")).toBeTruthy();
        } finally {
            console.error = fejl;
        }
    });
});
