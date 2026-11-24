import { describe, expect, it } from "vitest";
import type { FjvSchema } from "../../../rayfin/data/schema";
import { koeoversigt, versioner } from "./drift";

type Koersel = FjvSchema["Koersel"];
const k = (o: Partial<Koersel>) => o as Koersel;

// Kapacitetens udløb er fra runde 16 en installationsværdi: r16_kapacitet.spec.tsx (med opdigtede datoer).

describe("versioner og kø", () => {
    it("grupperer på modelcommit + df-data-commit, nyeste først, og springer kørsler uden versioner over", () => {
        const v = versioner([
            k({ model_commit: "b49aeb0aaa", data_commit: "392992caaa", afsluttet: new Date("2026-10-16T07:00:00Z") }),
            k({ model_commit: "b49aeb0aaa", data_commit: "392992caaa", afsluttet: new Date("2026-10-16T08:00:00Z") }),
            k({ model_commit: "b49aeb0aaa", data_commit: "ffffffbbb", afsluttet: new Date("2026-10-20T08:00:00Z") }),
            k({ status: "koe" }),
        ]);
        expect(v.map((x) => [x.data, x.antal])).toEqual([["ffffffbbb", 1], ["392992caaa", 2]]);
    });
    it("én kører, resten venter — startet og indlæser tæller som kørende", () => {
        expect(koeoversigt([k({ status: "koerer" }), k({ status: "koe" }), k({ status: "koe" }), k({ status: "faerdig" }), k({ status: "indlaeser" })]))
            .toEqual({ regner: 2, venter: 2 });
    });
});
