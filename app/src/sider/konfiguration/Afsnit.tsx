//-----------------------------------------------------------------------
// Fanerne uden for "Enheder": Lagre, Priser, El og tarif, Balancering,
// Varmelast, Tid/data/solver, Meta, Øvrige. Hver fane: et kort med en
// visualisering regnet af data + afsnittets felter (redigérbare).
//-----------------------------------------------------------------------

import { useMemo, type ReactNode } from "react";
import { Gitter, Kort, Maerke, Tabel } from "@/components/layout";
import { tidspunkt } from "@/lib/format";
import { BRAENDSEL, findFelt, type AfsnitId } from "./katalog";
import { LAGER_KAPACITET_FOD, feltnavn, lager, tal, type Afsnit, type Gruppering, type VistBlad } from "./gruppering";
import { balanceringBudskab, elBudskab, lagreBudskab, priserBudskab, tidBudskab, varmelastBudskab } from "./budskaber";
import { DAGTYPE_NAVN, ELAFGIFT_NET, baandNavn, laesTarif, type Tarif } from "./tarif";
import { FeltListe, type FeltFold } from "./FeltListe";
import { ProfilGraf } from "./Grafer";
import type { RedigeringsTilstand } from "./useRedigering";
import { RedigerKnapper, RedigerSvar } from "./RedigerKnapper";
import { dk, dkFri, pctTekst } from "./vis";
import { TilfoejFelt } from "./TilfoejFelt";

interface Fælles { g: Gruppering; rt: RedigeringsTilstand; visAlle: boolean }

/** Afsnittets blade inkl. objekternes, i visningsrækkefølge. */
const afsnitsBlade = (a: Afsnit): VistBlad[] => [...a.blade, ...a.objekter.flatMap((o) => o.blade)];

/** Feltkortet alle faner deler: titel, budskab, Redigér/Gem, felterne. */
function Feltkort({ a, rt, visAlle, budskab, gruppe, valg, fod, skjulEnkeltGrupper, navn, fold }: Fælles & {
    a: Afsnit; budskab: string; gruppe?: (b: VistBlad) => string; valg?: (b: VistBlad) => readonly string[] | undefined;
    fod?: ReactNode; skjulEnkeltGrupper?: (b: VistBlad) => boolean; navn?: (b: VistBlad) => string; fold?: FeltFold;
}) {
    const blade = afsnitsBlade(a);
    const skjulte = blade.filter((b) => b.skjult).length;
    const markeret = blade.filter((b) => b.bekraeft).length;
    // Er alle felter markeret, siger budskabet det én gang; mærket står så pr. gruppe i listen (FeltListe).
    const fuldtBudskab = blade.length > 1 && markeret === blade.length ? `${budskab} ${markeret} af ${blade.length} felter er markeret [BEKRÆFT].` : budskab;
    return (
        <Kort titel={a.def.navn} afgraensning={`${blade.length} felter${!visAlle && skjulte ? `, ${skjulte} skjult` : ""}`} budskab={fuldtBudskab}
            handling={<RedigerKnapper rt={rt} />} fod={fod ? <>{fod} <RedigerSvar rt={rt} /></> : <RedigerSvar rt={rt} />}>
            {/* En fold (El: tidsintervallerne) står i samme tabel som de øvrige felter; se FeltListe. */}
            <FeltListe blade={blade} visAlle={visAlle} red={rt.red} fund={rt.fund} gruppe={gruppe} valg={valg} skjulEnkeltGrupper={skjulEnkeltGrupper}
                navn={navn} fold={fold} />
            <TilfoejFelt rt={rt} sektioner={a.def.sektioner} />
        </Kort>
    );
}

/** Første del af stien under sektionen som gruppeoverskrift (`bid_strategy`, `nettab`, objektets navn). */
const underblok = (b: VistBlad) => {
    const d = b.sti.split(".");
    return d.length > 2 ? d[1] : "Generelt";
};

// ------------------------------------------------------------------ Lagre

export function Lagre({ g, rt, visAlle }: Fælles) {
    const a = g.efterId("lagre");
    const lagre = useMemo(() => a.objekter.map(lager), [a]);
    return (
        <>
            <Gitter>
                <Kort titel="Lagre" afgraensning={`${lagre.length} i værket`} budskab={lagreBudskab(lagre)}
                    fod={LAGER_KAPACITET_FOD}>
                    <Tabel rækker={lagre} nøgle={(l) => l.navn} tom="Værket har intet varmelager."
                        kolonner={[
                            { navn: "Lager", vis: (l) => <span className="fjv-mono">{l.navn}</span> },
                            { navn: "Til", vis: (l) => <span className={l.til ? "kf-til" : "kf-fra"}>{l.til ? "Til" : "Fra"}</span> },
                            { navn: "Volumen m³", vis: (l) => dkFri(l.volumen, 0), tal: true },
                            { navn: "ΔT K", vis: (l) => dkFri(l.deltaT, 1), tal: true },
                            { navn: "Kapacitet MWh", vis: (l) => <>{dk(l.kapacitet, 1)}{l.kapacitetBeregnet && <> <span className="kf-note">beregnet</span></>}</>, tal: true },
                            { navn: "Start MWh", vis: (l) => dkFri(l.eStart, 1), tal: true },
                            { navn: "Lade/aflade MW", vis: (l) => `${dkFri(l.pLad, 1)}/${dkFri(l.pAflad, 1)}`, tal: true },
                            { navn: "Tab pr. time", vis: (l) => pctTekst(l.tab, 3), tal: true },
                        ]} />
                </Kort>
            </Gitter>
            <Gitter>
                <Feltkort a={a} g={g} rt={rt} visAlle={visAlle} budskab="Alle lagrenes felter; kun de markerede er påkrævet af modellen." gruppe={underblok} />
            </Gitter>
        </>
    );
}

// ------------------------------------------------------------------ Priser

/** Feltet har en post for netop dette brændsel (prices.straw.value: "Halmpris"), så navnet bærer brændslet. */
const egenPrispost = (b: VistBlad) => !b.ukendt && !!b.post && !b.post.sti.includes("*");

export function Priser({ g, rt, visAlle }: Fælles) {
    const a = g.efterId("priser");
    const v = rt.nu;
    // Runde 19: priserne stod to gange, i en tabel til venstre og i feltkortet ved siden af. Nu står de kun i
    // feltkortet, som har tabellens budskab og fodnote. En gruppeoverskrift over et enkelt felt skjules, når feltet har sin
    // egen post i kataloget ("Halmpris"); et brændsel uden for kataloget hedder kun "value" og beholder overskriften.
    return (
        <Gitter>
            <Feltkort a={a} g={g} rt={rt} visAlle={visAlle} budskab={priserBudskab(v)}
                fod="Priserne er ekskl. moms. Brændselspriser er pr. MWh brændsel; 'unit' er dokumentation og læses ikke af modellen."
                gruppe={(b) => BRAENDSEL[b.sti.split(".")[1]] ?? b.sti.split(".")[1]} skjulEnkeltGrupper={egenPrispost} />
        </Gitter>
    );
}

// ------------------------------------------------------------------ El og tarif

function Ugeskema({ t }: { t: Tarif }) {
    const trin = new Map(t.baand.map((b, i) => [b.navn, String(Math.min(i, 3))]));
    return (
        <div className="kf-uge-ramme">
            <div className="kf-uge" role="table" aria-label="Nettarif pr. time">
                <div />
                {Array.from({ length: 24 }, (_, i) => <div key={i} className="kf-uge-time">{i % 3 === 0 ? String(i).padStart(2, "0") : ""}</div>)}
                {t.saesoner.flatMap((s) => (["weekday", "weekend"] as const).map((dag) => [
                    <div key={`${s.navn}${dag}`} className="kf-uge-etiket" title={`${s.navn}, måneder ${s.maaneder.join(", ")}`}>{s.navn} · {DAGTYPE_NAVN[dag].toLowerCase()}</div>,
                    ...s.timer[dag].map((b, i) => (
                        <div key={`${s.navn}${dag}${i}`} className="kf-uge-celle" data-trin={b ? trin.get(b) ?? "x" : "x"}
                            title={`${s.navn}, ${DAGTYPE_NAVN[dag].toLowerCase()} kl. ${String(i).padStart(2, "0")}: ${b ? baandNavn(b) : "ikke dækket"}`} />
                    )),
                ]))}
            </div>
            <div className="kf-forklaring-raekke">
                {t.baand.map((b) => (
                    <span key={b.navn}><i className="kf-uge-celle" data-trin={trin.get(b.navn)} />{baandNavn(b.navn)}: {dkFri(b.pris, 2)} kr./MWh</span>
                ))}
                {t.saesoner.map((s) => <span key={s.navn}>{s.navn}: måned {s.maaneder.join(", ")}</span>)}
            </div>
        </div>
    );
}

/** Et tidsinterval i tarifprofilens sæsoner (hverdag/weekend); de står også i ugeskemaet ovenfor. */
const erInterval = (b: VistBlad) => /\.seasons\.[^.]+\.(weekday|weekend)\./.test(b.sti);

/** Feltets navn på El-fanen. Et tidsinterval hedder kun sit interval ("kl. 06-21"): sæson og dagtype står i gruppens
 *  overskrift, og det fulde navn ("Bånd for tidsinterval (hverdag) · vinter 06-21") gjorde første kolonne dobbelt så bred.
 *  Et tarifbånd står med sit danske navn ("høj", ikke "hoej"). */
function elFeltnavn(b: VistBlad): string {
    const d = b.sti.split(".");
    if (erInterval(b)) return `kl. ${d[d.length - 1]}`;
    if (d[2] === "net_tariff" && d[3] === "bands" && d.length === 5 && b.post) return `${b.post.etiket} · ${baandNavn(d[4])}`;
    return feltnavn(b);
}

function elGruppe(b: VistBlad): string {
    const d = b.sti.split(".");
    if (d[0] === "grid") return "Nettilslutning";
    if (d[1] !== "tariff_consumption") return "Spotområde, flade satser og elafgift";
    if (d[2] === "fixed_components") return "Tarifprofil · faste tillæg";
    if (d[2] === "net_tariff" && d[3] === "bands") return "Tarifprofil · bånd";
    // Sæsonens måneder og dens to dagtyper er hver sin gruppe; dagtypen står i overskriften, så folden ikke viser
    // "Tarifprofil · sæson vinter" to gange uden at sige, om det er hverdag eller weekend.
    if (d[2] === "net_tariff" && d[3] === "seasons") {
        const dag = d[5] === "weekday" ? " · hverdag" : d[5] === "weekend" ? " · weekend og helligdag" : "";
        return `Tarifprofil · sæson ${d[4]}${dag}`;
    }
    return "Tarifprofil";
}

export function ElTarif({ g, rt, visAlle }: Fælles) {
    const a = g.efterId("el");
    const t = useMemo(() => laesTarif(rt.nu), [rt.nu]);
    const båndNavne = t.baand.map((b) => b.navn);
    const paritetOk = t.elafgiftNet === null || t.elafgift === t.elafgiftNet;
    return (
        <>
            {/* Egen højde (designplanen afsnit 5, slutgennemgangen): strakt til Elafgift-kortets højde stod Nettarif med ca.
                300 px tom flade under gitteret. */}
            <Gitter form="8-4" hoejde="egen">
                <Kort titel="Nettarif" afgraensning="bånd × sæson × hverdag/weekend" budskab={elBudskab(t, rt.nu)}
                    fod="Timerne er lokal tid; intervaller er halvåbne ('06-21' = time 6 til og med 20). Kilde: src/tariff.py.">
                    {!t.findes ? (
                        <p className="fjv-tilstand">Værket har ingen tarifprofil, så modellen bruger den flade forbrugstarif ({dkFri(tal(rt.nu.get("electricity.tariff_consumption_flat")))} kr./MWh) hele året.</p>
                    ) : (
                        <>
                            {/* En ufuldstændig profil vises som det, den er — ikke som "ingen profil" (Codex K3-N7). */}
                            {t.saesoner.length > 0 && <Ugeskema t={t} />}
                            {t.fejl.length > 0 && (
                                <ul className="kf-fund">
                                    {t.fejl.map((f) => <li key={`${f.sti}|${f.besked}`}><Maerke tone="fejl">fejl</Maerke><span>{f.besked}</span></li>)}
                                </ul>
                            )}
                        </>
                    )}
                </Kort>
                <Kort titel="Elafgift" afgraensning="paritetsreglen"
                    budskab={paritetOk ? "electricity_tax og elafgift_net er ens, så casen accepteres." : "electricity_tax og elafgift_net afviger, så modellen afviser casen."}
                    fod="src/tariff.py:165-184: elafgift_net er dokumentation og indgår ikke i tariffen; electricity_tax lægges til separat. Findes elafgift_net, skal den være lig electricity_tax, ellers afvises casen.">
                    <div className="kf-tal-raekke">
                        <div><strong>{dkFri(t.elafgift, 2)}</strong><span>Elafgift (electricity_tax) · kr./MWh</span></div>
                        <div><strong>{t.elafgiftNet === null ? "–" : dkFri(t.elafgiftNet, 2)}</strong><span>Elafgift, dokumentation (elafgift_net) · kr./MWh</span></div>
                    </div>
                    <Maerke tone={paritetOk ? "ok" : "fejl"}>{paritetOk ? "Paritet overholdt" : "Paritet brudt"}</Maerke>
                    {t.faste.length > 0 && (
                        <Tabel rækker={[...t.faste.map((f) => ({ ...f, sum: false })), { navn: "I alt i tariffen", pris: t.fastSum, sum: true }]} nøgle={(f) => f.navn}
                            kolonner={[
                                { navn: "Fast tillæg", vis: (f) => (f.sum ? <strong>{f.navn}</strong>
                                    : f.navn === ELAFGIFT_NET ? <>{f.navn} <span className="fjv-hjaelpetekst">dokumentation, ikke i summen</span></> : f.navn) },
                                { navn: "kr./MWh", vis: (f) => (f.sum ? <strong>{dkFri(f.pris, 2)}</strong>
                                    : <span className={f.navn === ELAFGIFT_NET ? "kf-uden-virkning" : undefined}>{dkFri(f.pris, 2)}</span>), tal: true },
                            ]} />
                    )}
                    {t.billigsteTime !== null && (
                        <p className="fjv-brod">Profilens billigste time: {dk(t.billigsteTime, 1)} kr./MWh i tariffen + {dkFri(t.elafgift, 2)} kr./MWh elafgift = <strong>{dk(t.billigsteTime + (t.elafgift ?? 0), 1)} kr./MWh</strong>.</p>
                    )}
                </Kort>
            </Gitter>
            <Gitter>
                <Feltkort a={a} g={g} rt={rt} visAlle={visAlle} budskab="Spotområde, flade satser, elafgift og tarifprofilens bånd og tidsintervaller."
                    gruppe={elGruppe} navn={elFeltnavn}
                    valg={(b) => (erInterval(b) ? båndNavne : undefined)}
                    fold={{ med: erInterval, titel: (n, m) => `Tidsintervaller (${n}${m ? `, heraf ${m} til bekræftelse` : ""}). Samme værdier som gitteret ovenfor.` }} />
            </Gitter>
        </>
    );
}

// ------------------------------------------------------------------ Varmelast

export function Varmelast({ g, rt, visAlle }: Fælles) {
    const a = g.efterId("varmelast");
    const prof = useMemo(() => {
        try {
            const v = JSON.parse(rt.nu.get("heat_load_params.baseline_profile_mw") ?? "[]") as unknown[];
            return v.filter((x): x is number => typeof x === "number");
        } catch { return []; }
    }, [rt.nu]);
    return (
        <>
            <Gitter form="8-4">
                <Kort titel="Grundprofil" afgraensning="MW pr. time (UTC), uden rumvarme" budskab={varmelastBudskab(rt.nu)}
                    fod={`${findFelt("heat_load_params.baseline_profile_mw")?.forklaring ?? ""} Rumvarmen lægges oven i ud fra udetemperaturen.`}>
                    <ProfilGraf værdier={prof} enhed="MW" />
                </Kort>
                <Kort titel="Temperaturafhængighed" afgraensning="graddøgnsmodellen"
                    budskab={`Under ${dkFri(tal(rt.nu.get("heat_load_params.t_ref")) ?? 15)} °C stiger lasten ${dkFri(tal(rt.nu.get("heat_load_params.gaf_mw_per_k")), 3)} MW pr. grad.`}
                    fod="Kilde: appens feltkatalog (modellens felter med forklaring); felterne kan rettes nedenfor.">
                    <div className="kf-tal-raekke">
                        <div><strong>{dkFri(tal(rt.nu.get("heat_load_params.gaf_mw_per_k")), 3)}</strong><span>GAF · MW/K</span></div>
                        <div><strong>{dkFri(tal(rt.nu.get("heat_load_params.t_ref")), 1)}</strong><span>t_ref · °C</span></div>
                        <div><strong>{dkFri(tal(rt.nu.get("heat_load_params.thermal_inertia_hours")), 0)}</strong><span>træghed · timer</span></div>
                    </div>
                    <div className="fjv-brod">
                        {["heat_load_params.gaf_mw_per_k", "heat_load_params.t_ref", "heat_load_params.thermal_inertia_hours"].map((s) => {
                            const p = findFelt(s);
                            return p ? <p key={s}><strong>{p.etiket}:</strong> {p.forklaring}</p> : null;
                        })}
                    </div>
                </Kort>
            </Gitter>
            <Gitter>
                <Feltkort a={a} g={g} rt={rt} visAlle={visAlle} budskab="Varmelastens parametre; avancerede nettabsfelter er skjult." gruppe={underblok} />
            </Gitter>
        </>
    );
}

// ------------------------------------------------------------------ øvrige faner

export function GenereltAfsnit({ id, g, rt, visAlle, vaerk }: Fælles & {
    id: Exclude<AfsnitId, "enheder" | "lagre" | "priser" | "el" | "varmelast">;
    vaerk: { kode: string; kilde: string; kilde_fil?: string | null; repo_commit?: string | null; revision: number; oprettet: Date | string; oprettet_af: string; aendret: Date | string; aendret_af: string };
}) {
    const a = g.efterId(id);
    const budskab = id === "balancering" ? balanceringBudskab(rt.nu)
        : id === "tid" ? tidBudskab(rt.nu)
        : id === "meta" ? `${vaerk.kilde === "repo" ? `Importeret fra ${vaerk.kilde_fil ?? "modelrepoet"}` : "Oprettet i appen"}; revision ${vaerk.revision}, senest ændret ${tidspunkt(vaerk.aendret)} af ${vaerk.aendret_af}.`
        : a.antal === 0 ? "Ingen felter uden for de kendte afsnit." : `${a.antal} felter ligger uden for de kendte afsnit.`;
    return (
        <>
            {id === "meta" && (
                <Gitter form="6-6">
                    <Kort titel="Værket" afgraensning="i appens database" budskab={`Kode ${vaerk.kode}, revision ${vaerk.revision}.`} fod="Koden er fast; et nyt værk oprettes som kopi.">
                        <Tabel rækker={[
                            ["Kode", vaerk.kode], ["Kilde", vaerk.kilde === "repo" ? "Modelrepo" : "Appen"], ["Kildefil", vaerk.kilde_fil ?? "–"],
                            ["Modelcommit", vaerk.repo_commit ?? "–"],
                        ]} nøgle={(r) => r[0]} kolonner={[{ navn: "Felt", vis: (r) => r[0] }, { navn: "Værdi", vis: (r) => <span className="fjv-mono">{r[1]}</span> }]} />
                    </Kort>
                    <Kort titel="Historik" afgraensning="oprettet og ændret" budskab={`Oprettet ${tidspunkt(vaerk.oprettet)}; senest ændret ${tidspunkt(vaerk.aendret)}.`} fod="Hele historikken står i revisionsloggen.">
                        <Tabel rækker={[["Oprettet", tidspunkt(vaerk.oprettet), vaerk.oprettet_af], ["Senest ændret", tidspunkt(vaerk.aendret), vaerk.aendret_af]]}
                            nøgle={(r) => r[0]} kolonner={[{ navn: "Hvad", vis: (r) => r[0] }, { navn: "Hvornår", fast: true, vis: (r) => r[1] }, { navn: "Af", vis: (r) => r[2] }]} />
                    </Kort>
                </Gitter>
            )}
            <Gitter>
                <Feltkort a={a} g={g} rt={rt} visAlle={visAlle} budskab={budskab}
                    gruppe={id === "tid" || id === "meta" ? (b) => b.sti.split(".")[0] : underblok} />
            </Gitter>
        </>
    );
}
