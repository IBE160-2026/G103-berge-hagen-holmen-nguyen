
# Brukertest P05 – TripWeaver Norway

Denne testen er en del av [hovedrapporten](../../../physical-user-testing.md). Deltakeren omtales som P05.

## Sammendrag og teststatus

Den 9. desember 2026 testet P05 TripWeaver Norway på en MacBook med Google Chrome. Hun tok utgangspunkt i en tur til Stavanger for to personer fra 3. til 4. januar 2027. Budsjettet var 6 000 kr for begge reisende.

TripWeaver foreslo to dagsplaner og én overnatting på Thon Hotel Stavanger. **Det er usikkert om turen holder seg innenfor budsjettet.** Appens anslag varierer fra 1 420 kr under budsjettet til 3 160 kr over.

| Målepunkt                | Resultat                  |
| ------------------------ | ------------------------- |
| Anslått totalkostnad     | 4 580–9 160 kr            |
| Budsjettstatus i appen   | «Tight» (stramt budsjett) |
| Dokumentasjon            | Fem skjermbilder          |
| Oppgaver løst uten hjelp | Ikke registrert           |
| Deltakerens vurdering    | Ikke registrert           |

## 1. Deltaker og testoppsett

| Felt      | Verdi                                                   |
| --------- | ------------------------------------------------------- |
| Deltaker  | P05                                                     |
| Enhet     | MacBook                                                 |
| Nettleser | Google Chrome                                           |
| Studie    | Tredjeårsstudent på bachelorstudiet i logistikk i Molde |
| Testdato  | 9. desember 2026                                        |
| Testleder | NhatPhong Nguyen                                        |

## 2. Oppgaver

Oppgavene er formulert ut fra reisen som vises på skjermbildene.

1. Planlegg en todagerstur til Stavanger for to personer fra 3. til 4. januar 2027 med et samlet budsjett på 6 000 kr.
2. Finn prisanslaget og vurder om turen kan gjennomføres innenfor budsjettet.
3. Finn et sted å bo i Stavanger i én natt, og undersøk hvor rommet kan bestilles.

## 3. Resultater

| Oppgave                   | Dokumentert i skjermbildene                                                                                                   |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| 1. Lage en reiseplan      | Reiseplanen viser riktig by, datoer og antall reisende. Begge dagene inneholder forslag til måltider og aktiviteter.          |
| 2. Kontrollere budsjettet | Budsjettfeltet viser prisintervallet 4 580–9 160 kr sammen med grensen på 6 000 kr.                                           |
| 3. Finne overnatting      | Hotelloversikten viser Thon Hotel Stavanger, tre alternativer i nærheten og lenker til blant annet Booking.com og Hotels.com. |

Skjermbildene viser hvilke resultater appen presenterte. Det er ikke registrert hvordan P05 tolket prisanslaget, eller om hun åpnet noen av bestillingslenkene.

## 4. Observasjoner

- **Planlegging** – Reisebeskrivelsen og skjemafeltene samsvarer. Begge angir to dager, to personer og et budsjett på 6 000 kr.
- **Dagsplan** – Første dag foreslår appen bagasjelevering kl. 08.20 og opplyser om at vanlig innsjekking starter kl. 15.00. Begge dagene viser de samme aktivitetstipsene, blant annet Gamle Stavanger og Norsk Oljemuseum.
- **Prisvisning** – Øverst i reiseplanen står det avrundede anslaget 4 600–9 200 kr. Budsjettfeltet viser 4 580–9 160 kr. Beregningene i rapporten bygger på det siste intervallet.
- **Overnatting** – Appen anslår 1 500–2 400 kr per rom for én natt. Dersom de to reisende deler ett rom, gjenstår 3 600–4 500 kr av budsjettet til andre utgifter.

## 5. Skjermbilder

Alle bildene er ekte skjermbilder fra testen og ligger i `bilder/` (pluss eventuelle enkeltbilder i denne mappen).

**test-planlegging-p05.png** – Planlegging: beskrivelsen som ble skrevet inn og skjemaet

![P05: Planlegging: beskrivelsen som ble skrevet inn og skjemaet](bilder/test-planlegging-p05.png)

**dag-1-stavanger.png** – Reiseplanen, dag 1

![P05: Reiseplanen, dag 1](bilder/dag-1-stavanger.png)

**dag-2-stavanger.png** – Reiseplanen, dag 2

![P05: Reiseplanen, dag 2](bilder/dag-2-stavanger.png)

**kart-budsjett-stavanger.png** – Kart og budsjettstatus

![P05: Kart og budsjettstatus](bilder/kart-budsjett-stavanger.png)

**Hotell-p05.png** – Overnatting (hotell og bookinglenker)

![P05: Overnatting (hotell og bookinglenker)](bilder/Hotell-p05.png)

## 6. Kort vurdering

### Hva fungerte godt?

Appen beholdt antall reisende og datoene fra skjemaet i både dagsplanen og hotelloversikten. Det gjør det mulig å kontrollere at hotellforslaget gjelder riktig natt. Kartet viser også hvor hotellet ligger i forhold til stoppene i planen, slik at brukeren kan vurdere beliggenheten før bestilling.

### Hva bør forbedres?

Budsjettmerket «Tight» sier lite om hvor stor overskridelsen kan bli. I dette tilfellet er det høyeste prisanslaget dobbelt så høyt som det laveste. Når oversikten og budsjettfeltet i tillegg bruker ulik avrunding, kan det bli uklart hvilket beløp brukeren skal ta utgangspunkt i.

Appen bør vise samme prisintervall begge steder og forklare konsekvensen i kroner. En mulig tekst er «Turen kan koste opptil 3 160 kr mer enn budsjettet for dere to». Ved siden av forklaringen kan appen tilby å sammenligne rimeligere hoteller og vise hvordan et hotellbytte påvirker totalen.

### Trengte deltakeren hjelp?

Det er ikke registrert om P05 nølte, gjorde feil eller fikk hint. Det mangler også opplysninger om hva hun syntes var lettest og vanskeligst, og om hun ville brukt appen igjen. Forslagene ovenfor bygger derfor på skjermbildene og kan ikke tilskrives P05.

## 7. Videre arbeid

1. Be en ny deltaker forklare om 6 000 kr er nok for begge reisende, og hvor mye turen kan overstige budsjettet med. Registrer svaret før testlederen gir hint.
2. Be deltakeren finne et rimeligere hotell og sammenligne totalprisen før og etter byttet. Undersøk om det er tydelig hvilke priser som gjelder per rom og hvilke som gjelder hele turen.
3. Registrer hvilke oppgaver deltakeren løser selv, hvilke som krever hint, og hvilke som ikke fullføres. Avslutt med å spørre hva deltakeren ville endret først.
