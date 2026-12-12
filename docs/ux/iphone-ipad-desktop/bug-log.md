# TripWeaver Norway – Avvikslogg

IBE160 · G103 · 12. desember 2026 · [Testgrunnlag](responsive-design-testing.md) · [UX-vurdering](ux-evaluation.md)

Alle funn er åpne. Prioritet er foreslått ut fra mulig konsekvens. Årsak, retting og ny test må dokumenteres med den aktuelle kodeversjonen.

| ID | Prioritet | Gjenta kontrollen | Observert | Krav for å lukke saken |
| --- | --- | --- | --- | --- |
| UX-01 | Høy | Skriv tre dager i Oslo for to personer og 8 000 kr. Sammenlign feltene før og etter innsending. | [Nettbrett](768%20%C3%97%201024/ipad-planlegging.png) og [desktop](1440%20%C3%97%20900/desktop-planlegging.png) viser «4 days» og «Budget». [Resultatet](1440%20%C3%97%20900/budsjett/paying-in-norway.png) bruker tre dager og 8 000 kr. | Brukeren kan se hvilke verdier som gjelder, eller når de tolkes. Prøv også motstridende fritekst og manuelle valg. |
| UX-02 | Middels | Åpne [Days](1440%20%C3%97%20900/start-side.png) og naviger til Hotels med mus og tastatur. | Siste fane er delvis skjult. Det er ikke fastslått at den er utilgjengelig. | Alle faner kan oppdages, nås og leses ved alle tre bredder. |
| UX-03 | Lav | Åpne [endringsdialogen](768%20%C3%97%201024/change-the-plan.png) ved 768 × 1024. Prøv Tab og Escape. | Del av «Change» vises bak dialogen. Fokusatferd er uavklart. | Ved modal dialog skal bakgrunnen være inaktiv, og fokus gå tilbake til utløseren ved lukking. |
| UX-04 | Middels | Vis [varselet om manglende middag](1440%20%C3%97%20900/start-side.png). Forsøk å beholde datoene. | Den foreslåtte handlingen legger til en dag. | Brukeren kan håndtere manglende middag uten å forlenge turen. |

## Retestlogg

| ID | Årsak | Endring og commit/PR | Resultat og bevis |
| --- | --- | --- | --- |
| UX-01 | Uavklart | Åpen | Ikke retestet |
| UX-02 | Uavklart | Åpen | Ikke retestet |
| UX-03 | Uavklart | Åpen | Ikke retestet |
| UX-04 | Uavklart | Åpen | Ikke retestet |

Ved ny test registreres dato, nettleser, visningsbredde og skjermbilde fra samme scenario. Prisforskjellen mellom mobil og desktop følges opp med identisk lagret plan før den eventuelt registreres som feil.
