//-----------------------------------------------------------------------
// Kvitteringernes plads i skallen. Tegner INTET og henter intet, før den første kvittering er sendt; så hentes
// visningen (Sonner) som sin egen fil. Skallen betaler derfor ikke for biblioteket ved start (målt: 0 kB i startfilen).
//-----------------------------------------------------------------------

import { lazy, Suspense, useState, useSyncExternalStore } from "react";
import { abonnerKvitteringer, antalSendt } from "@/lib/kvittering";

const Visning = lazy(() => import("./KvitteringsVisning"));

export function Kvitteringer() {
    const sendt = useSyncExternalStore(abonnerKvitteringer, antalSendt, () => 0);
    // Når den første er sendt, bliver visningen stående (dens liste over viste kvitteringer lever i Sonner).
    const [brugt, setBrugt] = useState(false);
    if (sendt > 0 && !brugt) setBrugt(true);
    return brugt ? <Suspense fallback={null}><Visning /></Suspense> : null;
}
