# TripWeaver Norway – Responsiv visning

IBE160 · G103 · 12. desember 2026 · [UX-vurdering](ux-evaluation.md) · [Avvikslogg](bug-log.md)

## Resultat

50 skjermbilder dokumenterer samme Oslo-scenario i tre visninger. Mobil og nettbrett dekker alle åtte skjermtypene. Desktop dekker sju. «Change» er synlig på desktop, men ingen bilder viser den åpne dialogen der.

| Visning | Oppgitt størrelse i CSS-piksler | Bilder | Dekning |
| --- | --- | ---: | --- |
| Mobil, Chrome-emulering | 390 × 844 | 21 | 8 av 8 |
| Nettbrett, Chrome-emulering | 768 × 1024 | 15 | 8 av 8 |
| Desktop | 1440 × 900, ikke bekreftet | 14 | 7 av 8 |

Desktopfilene er 1304 × 961 eller 1304 × 964 bildepiksler. Verktøylinjen er ikke med. Filstørrelsen i piksler kan avvike fra nettleserens visningsområde ved skalering og beskjæring. Ta et kontrollbilde med bredden og høyden synlig.

## Testscenario og metode

To personer planlegger tre dager i Oslo 19.–21. desember med et samlet budsjett på 8 000 kr. Skjermbildene er gjennomgått visuelt. Lenker i tabellen åpner originalbildene. Dekning betyr at en visning er dokumentert. Funksjon, tastaturbruk og fysisk berøring må prøves separat.

| Visning | Mobil | Nettbrett | Desktop |
| --- | --- | --- | --- |
| Planlegging | [Skjema](390%20%C3%97%20844/mobil-planlegging.png) | [Skjema](768%20%C3%97%201024/ipad-planlegging.png) | [Skjema](1440%20%C3%97%20900/desktop-planlegging.png) |
| Reiseplan | [Dag](390%20%C3%97%20844/mobil-reiseplan.png) | [Dag](768%20%C3%97%201024/ipad-reiseplan.png) | [Dag](1440%20%C3%97%20900/desktop-reiseplan.png) og [varsler](1440%20%C3%97%20900/start-side.png) |
| Kart | [Kart](390%20%C3%97%20844/mobil-kart.png) | [Kart](768%20%C3%97%201024/ipad-kart.png) | [Kart](1440%20%C3%97%20900/desktop-kart.png) |
| Budsjett | [Total](390%20%C3%97%20844/budsjett/budsjett.png) | [Total](768%20%C3%97%201024/budjsett/budjett-stays-transport-activity.png) | [Total](1440%20%C3%97%20900/budsjett/paying-in-norway.png) |
| Hotell | [Hotell](390%20%C3%97%20844/hotell.png) | [Hotell](768%20%C3%97%201024/hotell.png) | [Hotell](1440%20%C3%97%20900/hotell.png) |
| Vær | [Vær](390%20%C3%97%20844/v%C3%A6ret/daglig.png) | [Vær](768%20%C3%97%201024/v%C3%A6ret/dag-1-2-3.png) | [Vær](1440%20%C3%97%20900/v%C3%A6ret/dag-1-2-3.png) |
| Pakkeliste | [Liste](390%20%C3%97%20844/pakking-liste/pakking-22-ting.png) | [Liste](768%20%C3%97%201024/pakking-liste/clothing.png) | [Liste](1440%20%C3%97%20900/pakking-lise/clothing.png) |
| Endre plan | [Dialog](390%20%C3%97%20844/change-the-plan.png) | [Dialog](768%20%C3%97%201024/change-the-plan.png) | [Knapp](1440%20%C3%97%20900/desktop-kart.png), åpen dialog mangler |

## Sammenligning

- **Mobil.** Innholdet står i én kolonne. Fanene vises i ulike horisontale posisjoner. Hotellbildet dokumenterer en tomtilstand med eksterne søkelenker.
- **Nettbrett.** Flere faner er synlige samtidig. I endringsdialogen er deler av knappen bak panelet fortsatt synlig.
- **Desktop.** Innholdet står i en smal midtkolonne med brede marger. Kartet ligger i kolonnen, mens «Change» ligger ute til høyre. På første dagsvisning er siste fane delvis skjult selv om det er ledig plass på skjermen.

## Kontroll av sammenlignbarhet

Mobil viser 10 910 kr som typisk pris. Nettbrett og desktop viser 12 810 kr. Differansen på 1 900 kr tilsvarer beløpet som nevnes ved valg av billigere hotell i endringsdialogen. Bildene fastslår ikke rekkefølgen. Bruk samme lagrede plan uten endringer ved neste sammenligning.

## Supplerende dokumentasjon

Åpne den samme turen i Chrome, velg Responsive og sett 1440 × 900. Åpne «Change» og ta et skjermbilde med dimensjonene synlige. Sjekk at dialogen kan lukkes og at bakgrunnen ikke kan betjenes mens den er åpen. Noter resultatet i avviksloggen.
