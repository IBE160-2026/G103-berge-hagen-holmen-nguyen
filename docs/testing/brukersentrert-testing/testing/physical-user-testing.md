---
title: "TripWeaver Norway – Fysisk brukertesting på mobil"
version: "1.0"
status: "Ferdig"
updated: "2026-12-10"
course: "IBE160 – Programmering med KI"
team: "G103 – Team Alpha Omega"
responsible: "Bjørnar Berge","NhatPhong Nguyen"
---

# TripWeaver Norway – Fysisk brukertesting på mobil

## 1. Formål

Vi vil se hvordan ekte brukere bruker TripWeaver på sin egen mobil. Testleder sitter sammen med hver deltaker, observerer hva de gjør og noterer hvor de stopper opp eller blir usikre.

## 2. Oppsett

- **App:** https://tripweaver-vercel.vercel.app/
- **Enhet:** deltakerens egen mobil. Alle tre brukte iPhone med Safari.
- **Sted:** Molde, ansikt til ansikt med hver deltaker
- **Dato:** 9. desember 2026
- **Antall deltakere:** 3
- **Testleder:** Bjørnar Berge
- **Varighet:** ca. 10 minutter per deltaker

Testleder hjelper ikke med en gang. Står deltakeren fast, venter testleder minst 30 sekunder før han gir et hint, og det noteres at deltakeren fikk hjelp.

## 3. Oppgaver

1. Lag en plan for en helg i Bergen for to personer, med et budsjett på 5 000 kr.
2. Finn ut hva turen koster, og om den holder seg innenfor budsjettet.
3. Finn et sted å bo i Lofoten for to netter.

Spørsmål etter testen:
- Hva var lettest?
- Hva var vanskeligst?
- Ville du brukt denne appen? Hvorfor eller hvorfor ikke?

## 4. Deltakere

Deltakerne er anonymisert som P01–P03. Fullt navn er bare kjent for gruppa.

| ID | Mobil | Nettleser | Studie / alder | Dato |
| --- | --- | --- | --- | --- |
| P01 | iPhone | Safari | Bachelorstudent, 1. år logistikk, Molde | 9.12.2026 |
| P02 | iPhone | Safari | Student, politikk, jus og administrasjon, Molde | 9.12.2026 |
| P03 | iPhone | Safari | Bachelorstudent, 1. år logistikk, Molde | 9.12.2026 |

## 5. Resultater per oppgave

Klarte = uten hjelp · Hjelp = klarte med hint · Nei = klarte ikke

| ID | Oppgave 1: Plan | Oppgave 2: Budsjett | Oppgave 3: Overnatting |
| --- | --- | --- | --- |
| P01 | Klarte | Klarte | Klarte |
| P02 | Klarte | Klarte | Klarte |
| P03 | Klarte (brukte litt lengre tid) | Klarte | Klarte |

## 6. Observasjoner

### P01
- **Nølte eller gjorde feil:** Nei. Løste alle tre oppgavene uten hint eller hjelp.
- **Sa underveis:** Ikke notert.
- **Lettest:** Syntes appen var enkel og oversiktlig. Fant raskt hva turen kostet.
- **Vanskeligst:** Ingenting nevnt.
- **Ville brukt appen:** Ja.
- **Skjermbilder:** Ingen tatt for denne deltakeren.

### P02
- **Nølte eller gjorde feil:** Nei. Syntes ingenting var vanskelig.
- **Sa underveis:** Likte at han ser hva han trenger å pakke, været og alt annet på ett sted.
- **Lettest:** At all informasjonen om turen er samlet på ett sted.
- **Vanskeligst:** Ingenting.
- **Ville brukt appen:** Likte appen. Spørsmålet ble ikke stilt direkte.
- **Skjermbilder:** `evidence/user-testing/p02/tester-p02-itinerary.jpg` (ferdig reiseplan, 2 dager i Lofoten). Bildet viser også at «Change»-knappen dekker en del av dagslys-feltet, se problem 1.

  <img src="evidence/user-testing/p02/tester-p02-itinerary.jpg" alt="P02: ferdig reiseplan for 2 dager i Lofoten på iPhone" width="300">

### P03
- **Nølte eller gjorde feil:** Brukte litt lengre tid på oppgave 1. Planen for Bergen fikk en høyere kostnad enn budsjettet på 5 000 kr. Trengte ingen hint eller hjelp.
- **Sa underveis:** Så at Bergen-turen var over budsjettet, og hva den kostet. Fant overnatting i Lofoten med lenker til Booking.com og andre.
- **Lettest:** Å finne overnatting med bookinglenker, og å se prisen og om turen holdt budsjettet.
- **Vanskeligst:** Ønsket en liten forklaring på hvor i appen man gjør hva, for å få oversikt over hvor ting er.
- **Ville brukt appen:** Kunne tenkt seg å bruke den og likte ideen, men reiser ikke så mye.
- **Skjermbilder:** `evidence/user-testing/p03/tester-p03-budget.jpg` (Budget-fanen: 14 785 kr typisk, «Over budget» mot 5 000 kr).

  <img src="evidence/user-testing/p03/tester-p03-budget.jpg" alt="P03: Budget-fanen med 14 785 kr typisk og varselet Over budget" width="300">

## 7. Problemer funnet

| # | Problem | Antall deltakere | Alvorlighet | Forslag til løsning |
| --- | --- | --- | --- | --- |
| 1 | Den flytende «Change»-knappen i reiseplanen dekker innhold under seg (dagslys-feltet og værlinjen). Deltakerne la ikke merke til det selv, men det ses på skjermbildet. | Sett på skjermbildet til P02, og i testleders egen mobiltest | Lav | Legg til luft nederst i reiseplanen tilsvarende knappens høyde, eller gjør knappen mindre når man scroller. |
| 2 | Nye brukere savner en kort forklaring på hvor i appen man gjør hva. | 1 (P03) | Lav | En kort introduksjon første gang appen åpnes, eller en hjelpetekst under menyen, som forklarer Plan, Trips, Explore, Now og More. |

## 8. Konklusjon

Alle tre deltakerne løste de tre oppgavene uten hint eller hjelp. Én brukte litt lengre tid på den første oppgaven. Ingen sa at noe var vanskelig, og alle tre likte appen. To sa at de ville brukt den, og den tredje likte ideen, men reiser lite.

**Det som fungerte best:**
- **Oversikt på ett sted.** Deltakerne trakk fram at pakkeliste, vær, pris og overnatting er samlet på ett sted. Det samme ønsket kom fram i spørreundersøkelsen, der 38 % sa at informasjonen er spredt på for mange nettsider.
- **Budsjett.** Alle fant hva turen kostet, og «Over budget»-varselet ble forstått uten forklaring. Budsjett var den viktigste funksjonen i spørreundersøkelsen (77 %).
- **Overnatting.** Bookinglenkene til Booking.com og andre ble funnet uten problemer.

**Det som bør forbedres:**
1. «Change»-knappen dekker innhold i reiseplanen (problem 1). Det er en liten layoutfeil, og den er lett å rette.
2. En kort forklaring på hvor i appen man gjør hva (problem 2), slik at nye brukere raskere får oversikt.

**Begrensninger:** Tre deltakere er et lite utvalg. Alle var studenter i Molde, og alle brukte iPhone med Safari, så Android og Chrome er ikke testet med ekte brukere. Det ble bare tatt skjermbilder hos to av deltakerne.

## 9. Personvern

Deltakerne ga muntlig samtykke til at observasjonene og skjermbildene brukes i prosjektet. Repoet er offentlig, og derfor brukes ID-ene P01–P03 i stedet for navn. Skjermbildene viser ingen personopplysninger.
