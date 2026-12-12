---
title: "TripWeaver Norway – Fysisk brukertesting på MacBook"
version: "2.2"
status: "Revidert"
updated: "2026-12-12"
course: "IBE160 – Programmering med KI"
team: "G103 – Team Alpha Omega"
responsible:
  - "NhatPhong Nguyen","Bjørnar"
---

# TripWeaver Norway – Fysisk brukertesting på MacBook

## 1. Sammendrag

Den 9. desember 2026 undersøkte vi hvordan studenter i Molde brukte [TripWeaver Norway](https://tripweaver-vercel.vercel.app/) til å planlegge en tur, vurdere kostnadene og finne overnatting.

**P01, P02 og P03 gjennomførte alle tre oppgavene uten hjelp.** For P04 og P05 viser skjermbildene reiseplan, budsjett og hotellforslag. Skjermbildene viser ikke om de fikk hjelp.

Det viktigste spørsmålet videre er om brukeren kan avgjøre **hva en tur vil koste i forhold til budsjettet**. P03 oppdaget at turen til Lofoten ble for dyr. For Trondheim og Stavanger lå budsjettgrensen mellom laveste og høyeste prisanslag. I slike tilfeller må brukeren vurdere hvor stor risikoen er for å gå over budsjettet.

## 2. Formål og metode

Vi undersøkte tre spørsmål.

1. Kan brukeren lage en reiseplan med riktig reisemål, antall reisende og budsjett?
2. Kan brukeren finne prisanslaget og forklare om turen holder seg innenfor budsjettet?
3. Kan brukeren finne et overnattingssted og se hvor det kan bestilles?

Vi skiller mellom **å finne informasjon** og **å nå reisemålet innenfor budsjettet**. En deltaker kan for eksempel lese budsjettvarslet riktig selv om reiseforslaget er for dyrt.

| Testoppsett | Detaljer |
| --- | --- |
| Ansvarlig og testleder | NhatPhong Nguyen |
| Antall deltakere | 5 (P01–P05) |
| Sted og dato | Molde, 9. desember 2026 |
| Enhet og nettleser | MacBook med Google Chrome |
| Dokumentasjon | Fem deltakerrapporter med skjermbilder |
| Datagrunnlag | Testnotater og skjermbilder for P01–P03, skjermbilder for P04–P05 |

## 3. Oppgaver og deltakere

1. Lag en reiseplan for det oppgitte reisemålet, antallet reisende og budsjettet.
2. Finn prisanslaget og vurder om turen holder seg innenfor budsjettet.
3. Finn overnatting på stedet og for antallet netter som er angitt i tabellen.

Deltakerne arbeidet med ulike turer. For P04 og P05 er oppgavene rekonstruert fra skjermbildene. Reisedatoene i appen må skilles fra datoen brukertesten ble gjennomført.

| ID | Studiebakgrunn | Reiseplan | Reisende | Budsjett | Overnatting |
| --- | --- | --- | ---: | ---: | --- |
| P01 | Bachelorstudent i Molde | Bergen, helg | 2 | 5 000 kr | Lofoten, 2 netter |
| P02 | Bachelor i informasjonsteknologi | Tromsø, helg | 2 | 9 000 kr | Tromsø, 2 netter |
| P03 | Tredje år på bachelor i logistikk | Lofoten, helg | 2 | 12 000 kr | Lofoten, 2 netter |
| P04 | Tredje år på bachelor i logistikk | Trondheim, 29.–31. desember 2026 | 1 | 7 500 kr | Trondheim, 2 netter |
| P05 | Tredje år på bachelor i logistikk | Stavanger, 3.–4. januar 2027 | 2 | 6 000 kr | Stavanger, 1 natt |

## 4. Resultater per oppgave

Tabellen viser hva vi har dokumentert for hver deltaker. **Registrert** betyr at skjermbildene viser resultatet i appen. Bare testnotatene kan bekrefte om deltakeren løste oppgaven uten hjelp.

| ID | Reiseplan | Budsjett | Overnatting | Grunnlag for å vurdere hjelpebehov |
| --- | --- | --- | --- | --- |
| P01 | Bergen | 5 000 kr | Lofoten | Alle tre uten hjelp |
| P02 | Tromsø | 9 000 kr | Tromsø | Alle tre uten hjelp |
| P03 | Lofoten | Over 12 000 kr | Lofoten | Alle tre uten hjelp |
| P04 | Registrert – Trondheim | Registrert – «Tight» | Registrert – Thon Hotel Trondheim | Kun skjermbilder |
| P05 | Registrert – Stavanger | Registrert – «Tight» | Registrert – Thon Hotel Stavanger | Kun skjermbilder |

Av 15 oppgaver er ni dokumentert gjennomført uten hjelp. For de øvrige seks mangler opplysninger om hjelpebehov. Vi kan derfor ikke beregne hvor stor andel av alle oppgavene deltakerne løste på egen hånd.

## 5. Observasjoner og tilbakemeldinger

- **P01** fant raskt reisekostnaden og oppga at appen var enkel å bruke. Testlederen registrerte ingen nøling eller feil.
- **P02** satte pris på at værvarsel og pakkeliste var samlet. Deltakeren ville brukt reiseplanen som inspirasjon og undersøkt alternativene videre på egen hånd.
- **P03** fant totalprisen og så at forslaget for Lofoten oversteg 12 000 kr. Han fant også overnatting og bestillingslenker. Han ønsket en kort innføring for å få oversikt over appen.
- **P04** – Skjermbildene viser en tredagers tur til Trondheim for én person. Hotellforslaget gjelder to netter. Ved høyeste anslåtte rompris gjenstår 1 300 kr av budsjettet til andre utgifter.
- **P05** – Skjermbildene viser en todagerstur til Stavanger for to personer. Hotellet oppgir pris per rom, mens budsjettet gjelder begge reisende samlet. Hvis de deler ett rom, gjenstår 3 600–4 500 kr til andre utgifter.

## 6. Hva budsjettvisningen forteller

P03 oppdaget at turen til Lofoten oversteg budsjettet på 12 000 kr. For P04 og P05 viste appen «Tight». I begge tilfeller lå budsjettet mellom det laveste og det høyeste prisanslaget.

| Tur | Budsjett | Anslag i budsjettfeltet | Ved laveste pris | Ved høyeste pris |
| --- | ---: | ---: | ---: | ---: |
| Trondheim, P04 | 7 500 kr | 6 210–11 270 kr | 1 290 kr til overs | 3 770 kr over |
| Stavanger, P05 | 6 000 kr | 4 580–9 160 kr | 1 420 kr til overs | 3 160 kr over |

For begge turene kan den faktiske prisen havne innenfor budsjettet. Skjermbildene gir ikke grunnlag for å si hvor sannsynlig det er. De viser heller ikke om deltakerne forsto «Tight».

Et konkret forslag er å vise beløpet ved siden av statusen. For Stavanger kan teksten være «Turen kan koste opptil 3 160 kr mer enn budsjettet for dere to». Deretter kan brukeren velge et rimeligere hotell og se hvordan totalanslaget endres.

## 7. Sammenheng med spørreundersøkelsen

Gruppens spørreundersøkelse, dokumentert i `user-survey-result.md`, hadde 43 respondenter. Undersøkelsen sier noe om hvilke behov respondentene oppga. Brukertestene viser hvordan enkelte deltakere løste konkrete oppgaver.

| Funn fra undersøkelsen | Hva brukertestene tilfører |
| --- | --- |
| 77 % hadde budsjett blant sine tre viktigste funksjoner. 57 % oppga at det vanskeligste var å holde budsjettet. | P03 fant budsjettoverskridelsen. Om brukeren klarer å justere turen til ønsket pris, gjenstår å teste. |
| 38 % opplevde at informasjon var spredt på for mange nettsider. | P02 trakk frem verdien av å ha vær og pakkeliste samlet. |
| 46 % hadde overnatting blant sine tre viktigste funksjoner. | Deltakerne med dokumentert gjennomføring fant overnatting. En fullført bestilling inngikk ikke i oppgavene. |

## 8. Prioriterte forbedringer og ny test

Prioriteringene er gruppens foreslåtte rekkefølge for videre arbeid. De bygger på hvor viktig funksjonen er for reiseplanleggingen og hva som fortsatt er usikkert.

| Prioritet | Grunnlag | Foreslått endring | Slik kan vi teste endringen |
| --- | --- | --- | --- |
| 1. Forklar «Tight» | Prisintervallene for Trondheim og Stavanger krysser budsjettgrensen. Mulig misforståelse er ikke bekreftet av deltakerne. | Vis mulig overskridelse i kroner og bruk samme avrunding i oversikten og budsjettfeltet. | Be deltakeren forklare om 6 000 kr er nok i Stavanger, og hvor stor overskridelsen kan bli. Registrer svaret før første hint. |
| 2. Vis konsekvensen av et hotellbytte | P03 identifiserte en for dyr tur. Det er ukjent om deltakeren kunne redusere prisen. | Vis totalanslaget før og etter hotellbyttet. | Be brukeren velge et rimeligere hotell og forklare om den nye planen holder budsjettet. |
| 3. Gjør det lettere å komme i gang | P03 ønsket bedre veiledning. | Prøv en kort, valgfri introduksjon til reiseplan, budsjett og overnatting. | La nye brukere starte med og uten introduksjon. Registrer tid til første plan, feilvalg og hint. |

I neste runde bør alle få minst én identisk oppgave. Bruk samme regel for hint for alle deltakerne og registrer første svar, tidsbruk og eventuelle hint per oppgave. Legg til en oppfølgingsoppgave der brukeren skal redusere en for dyr reise og forklare hva som ble billigere.

## 9. Begrensninger og personvern

Alle fem var studenter og brukte samme type enhet og nettleser. Resultatene sier derfor lite om andre brukergrupper eller plattformer. Ulike reisemål og budsjetter gjør det også vanskelig å sammenligne oppgavene direkte. For P04 og P05 mangler deltakernes egne vurderinger.

Rapporten bruker deltaker-ID-ene P01–P05. Før offentlig publisering bør gruppen bekrefte at samtykket dekker deling av testnotater og skjermbilder, kontrollere bildene for personopplysninger og fjerne deltakernavn fra filstier.

## 10. Konklusjon

P01, P02 og P03 fant reiseplan, pris og overnatting uten hint. Det tydeligste forbedringsbehovet fra en deltaker var en kort innføring i hvor funksjonene ligger.

Den viktigste oppfølgingsoppgaven er å undersøke hva brukerne gjør når en tur kan bli for dyr. En ny test bør følge dem fra første prisanslag til en justert plan og dokumentere om de kan forklare hva de har endret, og om budsjettet nå holder.


