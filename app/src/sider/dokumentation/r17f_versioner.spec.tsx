// Runde 17, del F (Codex' tredje gennemgang, P2.2): tabellen »Pinnede versioner« på #/dokumentation/om rullede også ved
// 1280–1440 px. De fulde commit-id'er (40 tegn i monospace) stod i et kort på 4 af 12 kolonner: rammen 297/356 px ved
// 1280, 325/356 ved 1366 og 350/356 ved 1440. Siden manglede i layoutkontrollens 34 ruter, så R7 så det ikke.
//
// Nu står id'et forkortet til 7 tegn, som git selv viser det; det fulde id står i linkets title og aria-label, og
// linket går som før til commit'en.
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { DATAREPO, MODELREPO } from "./kilde";
import { OmOgKredit } from "./OmOgKredit";

afterEach(cleanup);

describe("pinnede versioner: commit-id'et står forkortet", () => {
    it("Model og Data: 7 tegn i linket, det fulde id i title og aria-label, linket til den fulde commit", () => {
        render(<OmOgKredit />);
        for (const repo of [MODELREPO, DATAREPO]) {
            const link = screen.getByRole("link", { name: new RegExp(`commit ${repo.commit}`) });
            expect(link.textContent).toBe(repo.commit.slice(0, 7));          // før: alle 40 tegn
            expect(link).toHaveAttribute("title", repo.commit);
            expect(link.getAttribute("href")).toContain(repo.commit);
        }
    });
});
