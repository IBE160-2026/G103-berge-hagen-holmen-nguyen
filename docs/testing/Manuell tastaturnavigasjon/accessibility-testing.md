# TripWeaver Norway – Manuell tastaturnavigasjon

| Testinformasjon | Detaljer                 |
| --------------- | ------------------------ |
| Dato            | 12. desember 2026        |
| Testleder       | NhatPhong Nguyen         |
| Enhet           | MacBook                  |
| Nettleser       | Google Chrome            |
| Testmetode      | Manuell testing uten mus |

### Formål

Formålet med testen var å undersøke om TripWeaver Norway
kan brukes av personer som navigerer med tastatur.

### Testresultater

| Kontroll        | Forventet resultat                    | Status                  |
| --------------- | ------------------------------------- | ----------------------- |
| Tab             | Flytter fokus fremover                | Bestått                 |
| Shift + Tab     | Flytter fokus bakover                 | Bestått                 |
| Enter           | Aktiverer valgt element               | Bestått                 |
| Escape          | Lukker aktive dialoger                | Bestått                 |
| Synlig fokus    | Visuell markering av aktive elementer | Bestått                 |
| Fokusrekkefølge | Logisk navigasjon mellom elementer    | Bestått i testede deler |

### Observasjoner

Under testen ble det observert en synlig blå
fokusmarkering rundt aktive elementer. Navigasjonen
mellom skjemafelter, knapper, reisekort og hovedmenyen
fungerte i de testede delene av applikasjonen.

Testen omfattet Plan, Trips, Explore, Now og More.

### Dokumentasjon

- [Første opptak](test-video.mov) viser startsiden i flere nettleserfaner.
- [Tastaturtest ved 01:07–01:14](tap-test.mov) viser hvordan den blå rammen flytter seg mellom blant annet startsted, dato, antall reisende og reiseforslag.


### Konklusjon

Alle fire tastaturkontrollene fungerte som forventet
ifølge den manuelle testen. Skjermopptaket dokumenterer
også synlig fokus og fokusrekkefølge i de observerte
delene av applikasjonen.

Tilbakeføring av fokus etter lukking av dialoger bør
kontrolleres separat.

[Tilbake til Lighthouse-rapporten](../accessibility-testing/accessibility-testing.md)
