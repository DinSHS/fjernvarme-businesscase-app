// Lille CDP-klient til headless Chrome (ingen npm-pakker; Node >= 22 har WebSocket indbygget). Bruges af maal.mjs og
// tag_lokal.mjs, som måler og fotograferer en KØRENDE app (FJV_URL) uden harness.
//   FJV_CHROME=<sti>  en anden Chrome/Chromium end standardstien på Windows.
// Hver kørsel får sin egen Chrome-profil i systemets midlertidige mappe (to kørsler på samme maskine må ikke dele profil).
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, existsSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";

const CHROME = process.env.FJV_CHROME ?? "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const vent = (ms) => new Promise((r) => setTimeout(r, ms));

export async function start() {
    if (!existsSync(CHROME)) throw new Error(`Chrome findes ikke: ${CHROME} (sæt FJV_CHROME)`);
    const profil = mkdtempSync(join(tmpdir(), "fjv-cdp-"));
    const p = spawn(CHROME, ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--no-first-run", "--no-default-browser-check",
        "--remote-debugging-port=0", "--window-size=1600,1200", `--user-data-dir=${profil}`, "--force-device-scale-factor=1", "about:blank"], { stdio: "ignore" });
    const portfil = join(profil, "DevToolsActivePort");
    for (let i = 0; i < 150 && !existsSync(portfil); i++) await vent(100);
    if (!existsSync(portfil)) { p.kill(); throw new Error("Chrome startede ikke (ingen DevToolsActivePort efter 15 s)"); }
    const [port, sti] = readFileSync(portfil, "utf8").trim().split(/\r?\n/);
    const ws = new WebSocket(`ws://127.0.0.1:${port}${sti}`);
    await new Promise((ok, fejl) => { ws.onopen = ok; ws.onerror = fejl; });
    let n = 0;
    const venter = new Map();
    const lyttere = [];
    ws.onmessage = (e) => {
        const m = JSON.parse(e.data);
        if (m.id && venter.has(m.id)) {
            const { ok, fejl } = venter.get(m.id); venter.delete(m.id);
            if (m.error) fejl(new Error(m.error.message)); else ok(m.result);
        } else for (const l of lyttere) l(m);
    };
    const send = (method, params = {}, sessionId) => new Promise((ok, fejl) => {
        const id = ++n; venter.set(id, { ok, fejl });
        ws.send(JSON.stringify({ id, method, params, sessionId }));
    });
    const luk = async () => {
        try { await send("Browser.close"); } catch { /* lukket */ }
        await vent(400);
        try { p.kill(); } catch { /* væk */ }
        try { rmSync(profil, { recursive: true, force: true }); } catch { /* Chrome kan stadig holde filer */ }
    };
    return { send, lyttere, luk };
}

export async function side(browser, { bredde = 1440, hoejde = 1000, mobil = false } = {}) {
    const { targetId } = await browser.send("Target.createTarget", { url: "about:blank" });
    const { sessionId } = await browser.send("Target.attachToTarget", { targetId, flatten: true });
    const s = (m, p) => browser.send(m, p, sessionId);
    await s("Page.enable"); await s("Runtime.enable"); await s("Network.enable");
    const konsol = [];
    let aktive = 0, sidstNet = Date.now();
    browser.lyttere.push((m) => {
        if (m.sessionId !== sessionId) return;
        if (m.method === "Runtime.exceptionThrown") konsol.push("FEJL " + (m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text));
        if (m.method === "Runtime.consoleAPICalled" && (m.params.type === "error" || m.params.type === "warning"))
            konsol.push(m.params.type + " " + m.params.args.map((a) => a.value ?? a.description ?? "").join(" ").slice(0, 300));
        if (m.method === "Network.requestWillBeSent") { aktive++; sidstNet = Date.now(); }
        if (m.method === "Network.loadingFinished" || m.method === "Network.loadingFailed") { aktive = Math.max(0, aktive - 1); sidstNet = Date.now(); }
    });
    const nu = { b: bredde, h: hoejde, m: mobil, vis: hoejde };
    const api = {
        s, konsol,
        async størrelse(b, h, m = false) {
            nu.b = b; nu.h = h; nu.m = m; nu.vis = h;
            await s("Emulation.setDeviceMetricsOverride", { width: b, height: h, deviceScaleFactor: 1, mobile: m });
            // Telefon: touch slås til, så `pointer: coarse` og `hover: none` gælder som på en rigtig enhed.
            if (m) await s("Emulation.setTouchEmulationEnabled", { enabled: true });
        },
        async js(udtryk) {
            const r = await s("Runtime.evaluate", { expression: udtryk, awaitPromise: true, returnByValue: true });
            if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
            return r.result.value;
        },
        /** Vent til netværket har været stille i `stille` ms (højst `maks`). */
        async ro(stille = 600, maks = 20000) {
            const t0 = Date.now();
            while (Date.now() - t0 < maks) { if (aktive === 0 && Date.now() - sidstNet > stille) break; await vent(100); }
            await vent(150);
        },
        async gå(url) {
            sidstNet = Date.now();
            await s("Page.navigate", { url });
            await vent(300);
            await api.ro();
        },
        /** Skift kun hash (samme dokument) og vent på ro. */
        async hash(h) { sidstNet = Date.now(); await api.js(`location.hash = ${JSON.stringify(h)}; 1`); await vent(250); await api.ro(); },
        async genindlæs() { sidstNet = Date.now(); await s("Page.reload"); await vent(600); await api.ro(); },
        async ventPå(udtryk, maks = 15000) {
            const t0 = Date.now();
            while (Date.now() - t0 < maks) { if (await api.js(`!!(${udtryk})`)) return true; await vent(150); }
            return false;
        },
        /**
         * Vent til appens side er FÆRDIG: indhold i <main>, intet skelet, stille netværk og samme sidehøjde to gange i træk.
         * "Intet skelet" alene er ikke nok: lige efter navigationen er skelettet endnu ikke tegnet, og en side med flere
         * hentninger i træk har pauser i netværket (målt 2026-11-24: sammenligningssiden blev målt som 1.000 px høj med
         * 3 klikmål i stedet for 6.012 px med 22). Returnerer false, hvis siden ikke faldt til ro inden `maks`.
         */
        async færdig(maks = 25000) {
            const t0 = Date.now();
            const TILSTAND = `(() => { const m = document.querySelector("main"); return !m ? "" : [!!m.querySelector('[data-layout="kort"], .fjv-tilstand, [data-layout="side"]'), m.querySelectorAll(".fjv-skelet").length, document.documentElement.scrollHeight, m.querySelectorAll("*").length].join("|"); })()`;
            let forrige = "", ens = 0;
            while (Date.now() - t0 < maks) {
                await api.ro(400, 8000);
                const nu = await api.js(TILSTAND);
                const klar = nu.startsWith("true|0|");
                ens = klar && nu === forrige ? ens + 1 : 0;
                if (ens >= 2) return true;
                forrige = nu;
                await vent(350);
            }
            return false;
        },
        // Hele siden: IKKE captureBeyondViewport. Målt 2026-11-24: ca. hver ottende optagelse med captureBeyondViewport
        // tegnede topbjælken efter reglerne for under 900 px (navigationen efter knapperne, 16 px sideluft) på et 1440 px
        // billede — en optagefejl, ikke appen (DOM-målingen lige før viste den rigtige rækkefølge). I stedet gøres det
        // emulerede vindue lige så højt som siden, og der tages et almindeligt billede.
        async billede(fil, { hel = true } = {}) {
            mkdirSync(dirname(fil), { recursive: true });
            if (hel) {
                for (let i = 0; i < 3; i++) {
                    const h = Math.min(16000, await api.js(`Math.max(document.documentElement.scrollHeight, ${nu.h})`));
                    if (h === nu.vis) break;
                    await s("Emulation.setDeviceMetricsOverride", { width: nu.b, height: h, deviceScaleFactor: 1, mobile: nu.m });
                    nu.vis = h;
                    await api.js(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(1))))`);
                    await vent(250);
                }
            }
            const r = await s("Page.captureScreenshot", { format: "png" });
            writeFileSync(fil, Buffer.from(r.data, "base64"));
            if (hel && nu.vis !== nu.h) {
                await s("Emulation.setDeviceMetricsOverride", { width: nu.b, height: nu.h, deviceScaleFactor: 1, mobile: nu.m });
                nu.vis = nu.h;
                await vent(120);
            }
        },
    };
    await api.størrelse(bredde, hoejde, mobil);
    return api;
}
export { vent };
