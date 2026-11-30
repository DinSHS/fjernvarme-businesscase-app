//-----------------------------------------------------------------------
// Fabric-udgaven: installationens egne oplysninger til brugerfladen. TOMME i repoet.
//
// `python scripts/installation.py paafoer` skriver værdierne fra config/installation.json (git-ignoreret) ind i denne
// fil LOKALT og sætter git `skip-worktree`, så de ikke kan committes ved en fejl; `fjern` ruller tilbage, og
// scripts/tjek.py er bagstopperen. En tom streng betyder "ikke oplyst": brugerfladen tier da om emnet.
//
// Runde 16: kapacitetens udløb er én installations forhold (en prøvekapacitet udløber; en betalt gør ikke) og stod
// før som en fast dato i koden og dokumentationen. Hold formen `export const NAVN = "…";` — scriptet retter på den.
//-----------------------------------------------------------------------

/** Kapacitetens navn, som installationen kalder den (config/installation.json › kapacitet.navn). Valgfrit. */
export const KAPACITET_NAVN = "";

/** Dagen, kapaciteten udløber, som ÅÅÅÅ-MM-DD (config/installation.json › kapacitet.udloeb). Tom = intet udløb at vise. */
export const KAPACITET_UDLOEB = "";
