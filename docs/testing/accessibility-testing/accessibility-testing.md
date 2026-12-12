# TripWeaver Norway – Tilgjengelighet på mobil og desktop

IBE160 · G103 · NhatPhong Nguyen · 12. desember 2026

## Testgrunnlag

[Startsiden til TripWeaver Norway](https://tripweaver-vercel.vercel.app/) ble analysert i Chrome Lighthouse med fem kjøringer per profil. De 12 skjermbildene viser to oppsett og ti resultatoversikter. Testene gjelder sidelasting med simulerte profiler. De dokumenterer ikke hvordan brukerne navigerte i en ferdig reiseplan.

[Se alle skjermbildene](#skjermbilder)

## Resultater

**Alle ti kjøringene ga 96 av 100 i Accessibility.** Best Practices og SEO fikk 100 av 100 i hver kjøring. Agentic Browsing viste 2 av 2. Bare Performance varierte. Klikk på ytelsestallene for å åpne skjermbildet fra hver kjøring.

| Kjøring | Ytelse mobil | Ytelse desktop | Tilgjengelighet mobil | Tilgjengelighet desktop |
| --- | ---: | ---: | ---: | ---: |
| 1 | [75](bilder/mobile-test/mobile-test-1.png) | [96](bilder/desktop-test/desktop-test-1.png) | 96 | 96 |
| 2 | [76](bilder/mobile-test/mobile-test-2.png) | [96](bilder/desktop-test/desktop-test-2.png) | 96 | 96 |
| 3 | [77](bilder/mobile-test/mobile-test-3.png) | [94](bilder/desktop-test/desktop-test-3.png) | 96 | 96 |
| 4 | [67](bilder/mobile-test/mobile-test-4.png) | [96](bilder/desktop-test/desktop-test-4.png) | 96 | 96 |
| 5 | [76](bilder/mobile-test/mobile-test-5.png) | [95](bilder/desktop-test/desktop-test-5.png) | 96 | 96 |
| Gjennomsnitt | 74,2 | 95,4 | 96 | 96 |
| Median | 76 | 96 | 96 | 96 |

## Vurdering

Ytelsen på mobil varierte fra 67 til 77 poeng. På desktop varierte den fra 94 til 96. Gjennomsnittet var 21,2 poeng høyere på desktop. Mobilkjøring 4 er med i beregningen selv om den skiller seg ut. Årsaken til den lavere skåren er ikke kjent.

Lighthouse varslet om Chrome-utvidelser og lagrede data i IndexedDB. Gjenta ytelsesmålingene i en ren profil uten utvidelser dersom resultatene skal brukes til å vurdere en kodeendring.

## Detaljkontroll av startsiden på desktop

Kilde er tekstutdraget fra Lighthouse 13.5.0, 12. desember 2026 kl. 08.35 norsk tid. Rapporten viser 95 i ytelse og 96 i tilgjengelighet. Den brukes som detaljdokumentasjon og er ikke lagt til som en ekstra måling i gjennomsnittet.

### A11Y-01 · Utilstrekkelig tekstkontrast

Lighthouse flagget hjelpeteksten «Read by the built-in planner» i `#composer .m-note` og fire `span`-elementer i `nav#tabs.m-tabs`. Rapporten oppgir ikke eksakte fargeverdier eller hvilke fire etiketter det gjelder. Dette er det poenggivende avviket i utdraget.

1. Åpne startsiden og inspiser de berørte elementene. Registrer tekstfarge, faktisk bakgrunn og kontrastforhold før endring.
2. Prøv en mørkere tekstfarge på lys bakgrunn. Kontroller både valgt og ikke valgt fane. Bruk minst 4,5 i kontrastforhold som mål for vanlig tekst.
3. Mål på nytt og kjør Lighthouse på samme profil. Lagre resultat og commit. Kontroller også mobil separat.

### A11Y-02 · Tre reiselenker med identisk tekst

Tre lenker av typen `a.m-mini-trip` viser samme tittel, dato og prisspenn for Oslo, men peker til ulike reise-ID-er. Lighthouse merker kontrollen «Unscored». Undersøk om reisene har ulikt innhold. Hvis de må skilles fra hverandre, vis et beskrivende reisenavn eller tidspunktet reisen ble lagret. Kontroller både synlig tekst og tilgjengelig navn etterpå.

### Hva bestod?

24 automatiske kontroller bestod, blant annet kontrollene av knappenavn, bildeelementer med alt-attributt, etiketter for skjemafelt og lenkenavn. Rapporten viser også 10 punkter for manuell kontroll. Resultatene gjelder den testede startsiden. De sier ikke om alle tekstalternativene er gode, eller om endringsdialogen fungerer med tastatur.

## Manuell tastaturnavigasjon

Testeren bekreftet at Tab, Shift + Tab, Enter og Escape fungerte i Chrome på MacBook. Opptaket viser synlig fokus og logisk rekkefølge i de undersøkte delene. Det gjenstår å kontrollere hvor fokus havner når Change lukkes.

- [Les tastaturrapporten](../Manuell%20tastaturnavigasjon/accessibility-testing.md)
- [Se innledende opptak](../Manuell%20tastaturnavigasjon/test-video.mov)
- [Se tastaturtesten, særlig 01:07–01:14](../Manuell%20tastaturnavigasjon/tap-test.mov)

## Sjekkliste

- [x] Kontroller synlig fokus og fokusrekkefølge i de observerte delene.
- [x] Prøv Tab, Shift + Tab, Enter og Escape uten mus. Testeren bekreftet at tastene fungerte.

- [x] Dokumenter testoppsettet og fem kjøringer for hver profil.
- [x] Registrer avvikene fra detaljrapporten for desktop.
- [ ] Kontroller mobilrapportens Accessibility-del og sammenlign elementene med desktop.
- [ ] Kontroller kontrast på feltetiketter, hjelpetekst og budsjettvarsler. Sjekk at status også vises med tekst.
- [ ] Bekreft at både Hotels og Days kan nås og åpnes med tastaturet i en opprettet plan.
- [ ] Åpne Change, trykk Escape og noter hvor fokus havner.
- [ ] Kontroller navn på felt og ikonknapper, særlig sendeknappen i Change. Sjekk tekstalternativer for meningsbærende bilder.
- [ ] Etter en eventuell retting, registrer commit og gjenta testen med samme profil.

## Oppfølgingslogg

| Profil | Før endring | Berørt element | Retting og commit | Retest |
| --- | --- | --- | --- | --- |
| Mobil | 96/100 | Avventer detaljvisning | Åpen | Ikke dokumentert |
| Desktop | 96/100 | A11Y-01 og A11Y-02 | Åpen | Ikke dokumentert |

## Skjermbilder

### Oppsett i Lighthouse

| Mobil | Desktop |
| --- | --- |
| ![Oppsett i Lighthouse på mobil](bilder/mobile-test/mobile-lighthouse-generate.png) | ![Oppsett i Lighthouse på desktop](bilder/desktop-test/desktop-lighthouse-generate.png) |

### Kjøring 1

| Mobil | Desktop |
| --- | --- |
| ![Kjøring 1 på mobil](bilder/mobile-test/mobile-test-1.png) | ![Kjøring 1 på desktop](bilder/desktop-test/desktop-test-1.png) |

### Kjøring 2

| Mobil | Desktop |
| --- | --- |
| ![Kjøring 2 på mobil](bilder/mobile-test/mobile-test-2.png) | ![Kjøring 2 på desktop](bilder/desktop-test/desktop-test-2.png) |

### Kjøring 3

| Mobil | Desktop |
| --- | --- |
| ![Kjøring 3 på mobil](bilder/mobile-test/mobile-test-3.png) | ![Kjøring 3 på desktop](bilder/desktop-test/desktop-test-3.png) |

### Kjøring 4

| Mobil | Desktop |
| --- | --- |
| ![Kjøring 4 på mobil](bilder/mobile-test/mobile-test-4.png) | ![Kjøring 4 på desktop](bilder/desktop-test/desktop-test-4.png) |

### Kjøring 5

| Mobil | Desktop |
| --- | --- |
| ![Kjøring 5 på mobil](bilder/mobile-test/mobile-test-5.png) | ![Kjøring 5 på desktop](bilder/desktop-test/desktop-test-5.png) |

