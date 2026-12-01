# Differensmetoden

En businesscase er altid **to kørsler, der er ens på nær én ting**: med og uden tank, med og uden
balancemarked, halmpris 205 eller 256 kr./MWh. Differensen i samlet driftsomkostning er værdien.
(Kilde: rapport v4 §2.3)

Det har to fordele. Systematiske fejl, der rammer begge kørsler ens, går ud. Og antagelser, der
ikke er ændret, behøver ikke være rigtige for at differensen er brugbar — kun rimelige.

**Det skal være ens i de to kørsler:** værk (samme revision), periode, datakilde, opløsning,
balancering til eller fra, og solvergab. Kun knappen må være forskellig.
(Kilde: doc/KOERSEL.md:11-15)

**Én knap ad gangen.** Ændrer du flere ting på én gang, er differensen den samlede effekt, og
bidragene kan ikke skilles ad. (Kilde: doc/KOERSEL.md:43-44)

**Differens i omkostning, ikke indtægt.** Balanceindtægten er større end balancemarkedets værdi:
hos Billund var indtægten 9,1 mio. kr., men værdien i samlet omkostning 6,7 mio. kr. Forskellen er
den varme, der ikke produceres, når en enhed aktiveres, og som skal laves et andet sted.
(Kilde: rapport v4 §4.2)

**Se, hvem der overtager.** Enhedsfordelingen og månedstallene viser, hvilke enheder der tager over,
når fx tanken fjernes. Hos Billund faldt elkedlen fra 7,4 til 0,5 GWh og halmkedlen steg fra 30,5
til 45,1 GWh uden tank. (Kilde: rapport v4 §4.1)
