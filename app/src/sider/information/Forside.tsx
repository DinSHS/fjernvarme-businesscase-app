//-----------------------------------------------------------------------
// Informations forside: hvad modellen gør og ikke gør, i ét skærmbillede, med veje videre.
//-----------------------------------------------------------------------

import { useMemo } from "react";
import { DataTilstand, Gitter, Kort, Side } from "@/components/layout";
import type { Hentet } from "@/lib/data/hooks";
import { rutehref } from "@/lib/rute";
import { useMarkdown } from "../dokumentation/hjaelp";
import { LinkKnap } from "../dokumentation/komponenter";
import { Inl, Kildelinje, MarkdownBlokke } from "../dokumentation/markdown/Markdown";
import { linkOmskriver } from "../dokumentation/markdown/links";
import { udenKilder, udenTitel, type Blok } from "../dokumentation/markdown/parse";
import { begraensninger } from "./begraensninger";
import { emneHref, gruppeInddelt, type Emne } from "./emner";
import { flertal } from "./tal";

const VEJE: readonly string[] = ["Metoden", "Balancemarkedet", "Værket og tallene"];
const intetLink = (href: string) => ({ href, ekstern: /^https?:/.test(href) });
/** "4 trin fra værk til sammenligning · 3 regler for tallene" — tæller listerne i selve forsideteksten. */
function forsideBudskab(blokke: readonly Blok[] | undefined): string | undefined {
    if (!blokke) return undefined;
    const lister = blokke.filter((b): b is Extract<Blok, { t: "liste" }> => b.t === "liste");
    const trin = lister.find((l) => l.ordnet)?.punkter.length;
    const regler = lister.find((l) => !l.ordnet)?.punkter.length;
    const dele = [trin ? `${trin} trin fra værk til sammenligning` : null, regler ? `${regler} regler for tallene` : null].filter(Boolean);
    return dele.length ? dele.join(" · ") : undefined;
}

/** Hvor mange begrænsninger forsiden nævner; resten står under "Kendte begrænsninger". */
const FREMVIST = 4;

/**
 * `emner` mangler, mens emnelisten hentes (runde 20, CLS 0,11 før): sidehovedet og de to øverste kort står da allerede med
 * deres skeletter, og vejene til emnerne kommer under dem, når både emnerne og de to tekster er hentet. Så skubber de
 * voksende kort ikke en række, der allerede står.
 */
export function Forside({ emner }: { emner?: readonly Emne[] }) {
    const forside = useMarkdown("viden/forside.md");
    const begr = useMarkdown("viden/begraensninger.md");
    const link = useMemo(() => linkOmskriver({ rute: "information", mappe: "" }), []);

    const liste = begr.data ? begraensninger(begr.data.blokke) : [];
    const forsideDelt = useMemo(() => (forside.data ? udenKilder(udenTitel(forside.data.blokke)) : undefined), [forside.data]);

    const budskab = "Modellen finder den billigste drift time for time i en valgt periode. Her står metoden, begreberne og de tal, modellen er prøvet mod.";

    return (
        <Side omraade="Information" titel="Metode og begreber" budskab={budskab}
            handlinger={(
                <>
                    <LinkKnap href={emneHref("ordliste")}>Ordliste</LinkKnap>
                    <LinkKnap href={emneHref("begraensninger")}>Kendte begrænsninger</LinkKnap>
                    <LinkKnap href={rutehref("dokumentation", "appens_metode")}>Hele metoden i dybden</LinkKnap>
                </>
            )}>
            <Gitter form="8-4">
                <Kort titel="Hvad modellen gør"
                    budskab={forside.data ? forsideBudskab(forside.data.blokke) : forside.fejl ? undefined : "Henter …"}
                    fod={<>Skrevet til appen af fagsiden.{forsideDelt && <Kildelinje kilder={forsideDelt.kilder} link={link} />}</>}>
                    <DataTilstand h={forside as Hentet<{ blokke: Blok[] }>} højde={260}>
                        {/* Forsidens H2 står i et kort og må ikke være større end kortets titel (læsevisningens 18 px). */}
                        {(d) => <div data-md="i-kort"><MarkdownBlokke blokke={forsideDelt?.blokke ?? udenTitel(d.blokke)} link={link} /></div>}
                    </DataTilstand>
                </Kort>
                <Kort titel="Hvad den ikke kan" afgraensning={`de ${FREMVIST} første af ${liste.length || "…"}`}
                    fod={<a className="fjv-lnk" href={emneHref("begraensninger")}>Se alle begrænsningerne →</a>}>
                    <DataTilstand h={begr as Hentet<{ blokke: Blok[] }>} højde={200}>
                        {() => (
                            <ul className="fjv-begr">
                                {liste.slice(0, FREMVIST).map((x, i) => (
                                    <li key={i}>
                                        <strong><Inl b={x.hvad} link={intetLink} /></strong>
                                        <span><Inl b={x.betyder} link={intetLink} /></span>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </DataTilstand>
                </Kort>
            </Gitter>
            {/* Vejene videre (runde 20): én sektion i tre spalter under en hårstreg. Før tre lige høje kort, hvor det
                korteste stod med en tom flade under listen. Den tegnes først, når kortene over er hentet. */}
            {emner && !forside.indlæser && !begr.indlæser && <section className="fjv-veje-blok" aria-label="Emner">
                {gruppeInddelt(emner).filter((g) => VEJE.includes(g.gruppe)).map((g) => (
                    <div key={g.gruppe}>
                        <h2 className="fjv-veje-titel">{g.gruppe} <span>· {flertal(g.emner.length, "emne", "emner")}</span></h2>
                        <ul className="fjv-veje">
                            {g.emner.map((e) => <li key={e.id}><a href={emneHref(e.id)}>{e.titel}</a></li>)}
                        </ul>
                    </div>
                ))}
            </section>}
        </Side>
    );
}
