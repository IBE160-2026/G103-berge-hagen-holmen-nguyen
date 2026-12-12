# TripWeaver Norway – Vurdering av brukeropplevelsen

IBE160 · G103 · 12. desember 2026 · [Testgrunnlag](responsive-design-testing.md) · [Avvikslogg](bug-log.md)

## Hva fungerer visuelt?

Planlegging, reiseplan og pakkeliste bruker gjenkjennelige kort og knapper. Den valgte fanen har mørk bakgrunn. Budsjettvarslet inneholder både tekst og beløp. Når appen ikke har valgt hotell, gir [hotellvisningen](1440%20%C3%97%20900/hotell.png) brukeren mulighet til å fortsette søket hos flere leverandører.

## Hva bør endres først?

### 1. Bekreft hva appen har forstått

I [planleggingsskjemaet på desktop](1440%20%C3%97%20900/desktop-planlegging.png) ber brukeren om tre dager og 8 000 kr. Kontrollene viser «4 days» og «Budget». Den ferdige planen viser tre dager og riktig budsjett. Før innsending er det derfor uklart hvilke verdier som vil bli brukt. Vis en oppsummering av tolket varighet og budsjett, eller forklar når friteksten blir lest.

### 2. Knytt hvert varsel til en relevant handling

[Reiseplanen](1440%20%C3%97%20900/start-side.png) viser «Dinner could not be scheduled» sammen med «Add one more day». Brukeren kan ønske å beholde datoene. Tilby å søke etter et annet spisested eller legge inn middagen manuelt. Behold muligheten til å endre varigheten som et separat valg.

Budsjettvarslet er mer konkret. Laveste anslag er 8 760 kr, som er 760 kr over grensen. Typisk pris er 12 810 kr, som er 4 810 kr over. Vis tydelig hvilken pris handlingene påvirker. En reduksjon på 1 900 kr alene bringer ikke typisk pris under 8 000 kr.

### 3. Gjør fanene lettere å oppdage

På brede skjermer kan faner brytes over to linjer eller få mer plass. Ved smal bredde bør brukeren kunne se at flere faner finnes. Kontroller at valgt fane blir synlig når den får tastaturfokus.

## Kontroll før godkjenning

- [ ] Be en ny bruker oppgi antall dager og budsjett før innsending. Sammenlign forventningen med resultatet.
- [ ] Test om brukeren finner «Hotels» og kan gå tilbake til «Days» uten hint.
- [ ] Kontroller synlig fokus, tastaturrekkefølge, feltnavn og navn på ikonknapper i nettleseren.
- [ ] Mål kontrast på faktisk tekst, og test ved 200 % zoom.

Forslagene bygger på skjermbilder. De er ikke sitater fra deltakere eller bekreftede resultater fra en ny brukertest.
