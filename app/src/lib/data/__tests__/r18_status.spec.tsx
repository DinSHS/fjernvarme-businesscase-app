// Runde 18, spor logik (frontend-review fund 8): useKoerselStatus foretrak sin gamle afstemte kopi af en kørsel for den
// friske række, siden lige havde genhentet (Annullér/Opdatér), i op til POLL_MS — og en fane, der blev synlig igen,
// ventede et helt interval, før den spurgte. Nu vinder en ny liste over de gamle kopier, og en genvist fane spørger med
// det samme, når der er gået mindst POLL_MS siden sidst (samme loft som skalPolle).
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const læs = vi.fn();
vi.mock("../laes", () => ({ læs: (...a: unknown[]) => læs(...a), læsÉn: vi.fn() }));
import { useKoerselStatus } from "../hooks";
import { POLL_MS } from "../koersel-status";

type K = { id: string; status: string; annullering_anmodet?: boolean };
const række = (status: string, ekstra: Partial<K> = {}) => ({ id: "k1", status, ...ekstra }) as never;

let synlig: DocumentVisibilityState = "visible";
const sætSynlig = (v: DocumentVisibilityState) => { synlig = v; document.dispatchEvent(new Event("visibilitychange")); };

beforeEach(() => {
    vi.useFakeTimers();
    synlig = "visible";
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => synlig });
    læs.mockReset();
});
afterEach(() => vi.useRealTimers());

describe("useKoerselStatus (r18 fund 8)", () => {
    it("en genhentet liste vinder over den gamle afstemte kopi", async () => {
        læs.mockResolvedValue([række("koerer")]);
        const { result, rerender } = renderHook(({ k }) => useKoerselStatus(k), { initialProps: { k: [række("koe")] } });
        await act(async () => { await vi.advanceTimersByTimeAsync(POLL_MS); });
        expect((result.current[0] as unknown as K).status).toBe("koerer");
        // Brugeren klikker Annullér; siden genhenter og får rækken med anmodningen.
        rerender({ k: [række("koerer", { annullering_anmodet: true })] });
        expect((result.current[0] as unknown as K).annullering_anmodet).toBe(true);
    });
    it("et svar på en poll, sendt FØR siden genhentede rækken, vinder ikke over den nye række", async () => {
        let svar: (v: unknown) => void = () => {};
        læs.mockImplementation(() => new Promise((r) => { svar = r; }));
        const { result, rerender } = renderHook(({ k }) => useKoerselStatus(k), { initialProps: { k: [række("koerer")] } });
        await act(async () => { await vi.advanceTimersByTimeAsync(POLL_MS); });
        expect(læs).toHaveBeenCalledTimes(1);                 // pollen er sendt, svaret er undervejs
        rerender({ k: [række("koerer", { annullering_anmodet: true })] });
        await act(async () => { svar([række("koerer")]); });  // det ældre svar lander efter genhentningen
        expect((result.current[0] as unknown as K).annullering_anmodet).toBe(true);
    });
    it("en fane, der bliver synlig igen efter mere end POLL_MS, spørger med det samme", async () => {
        læs.mockResolvedValue([række("koerer")]);
        renderHook(() => useKoerselStatus([række("koerer")]));
        act(() => sætSynlig("hidden"));
        await act(async () => { await vi.advanceTimersByTimeAsync(3 * POLL_MS); });
        expect(læs).not.toHaveBeenCalled();
        act(() => sætSynlig("visible"));
        await act(async () => { await vi.advanceTimersByTimeAsync(10); });
        expect(læs).toHaveBeenCalledTimes(1);
    });
    it("kontrol: ved montering spørges der ikke straks (listen er lige hentet), og loftet holder", async () => {
        læs.mockResolvedValue([række("koerer")]);
        renderHook(() => useKoerselStatus([række("koerer")]));
        await act(async () => { await vi.advanceTimersByTimeAsync(POLL_MS - 10); });
        expect(læs).not.toHaveBeenCalled();
        await act(async () => { await vi.advanceTimersByTimeAsync(10); });
        expect(læs).toHaveBeenCalledTimes(1);
    });
});
