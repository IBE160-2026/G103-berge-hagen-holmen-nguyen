# G103 — Team Alpha Omega

Gruppeprosjekt i **IBE160 Programmering med KI** ved Høgskolen i Molde, høsten 2026 (15 studiepoeng).

Repoet inneholder gruppens applikasjon og dokumentasjon av utvikling, testing og kvalitetssikring med KI.

## Medlemmer

- Bjornar Berge
- Tomas Hagen
- Lars Skaufel Holmen
- Nhatphong Nguyen

---
## Live demo

TripWeaver Norway er tilgjengelig som en live webapplikasjon på Vercel:

**[Åpne TripWeaver Norway](https://tripweaver-vercel.vercel.app/)**

Live-versjonen kan brukes direkte i nettleseren uten lokal installasjon.
---

# TripWeaver Norway

**TripWeaver Norway** er en reiseplanlegger utviklet for å gjøre planlegging av reiser i Norge enklere.

Brukeren kan beskrive reisen i naturlig språk eller bruke den innebygde planleggeren. TripWeaver kombinerer informasjon om blant annet:

- destinasjoner
- datoer
- aktiviteter
- vær
- dagslys
- offentlig transport
- flyinformasjon
- steder og kart
- overnatting
- kostnadsestimater
- budsjett
- reiserute / itinerary

Applikasjonen bruker flere eksterne datakilder og kan i tillegg kobles til en valgfri KI-modell.

---

## MVP

Den endelige MVP-en fokuserer på en komplett reiseplanleggingsflyt:

```text
Opprett reise
    ↓
Velg destinasjon og dato
    ↓
Legg inn reisende, budsjett og ønsker
    ↓
Hent relevante data
    ↓
Generer itinerary
    ↓
Vis vær, aktiviteter, transport og kart
    ↓
Beregn kostnad
    ↓
Lagre og endre reisen
```

Direkte booking og betaling er ikke en del av den endelige MVP-en.

---

## Hovedfunksjoner

TripWeaver Norway støtter blant annet:

- opprettelse av reiser
- naturlig språk som input
- innebygd planlegger uten KI-nøkkel
- valgfri ekstern KI-modell
- flerdagers itinerary
- flere destinasjoner
- værdata
- sesongdata når reisen er for langt frem i tid
- dagslys
- aktiviteter og steder
- OpenStreetMap-kart
- ruteinformasjon
- offentlig transport
- flyrelatert informasjon
- hotell- og overnattingsinformasjon
- kostnadsestimering
- budsjettvarsler
- forslag til billigere alternativer
- lagrede reiser
- endring av eksisterende reiseplan

---

# Teknologi

## Frontend

Frontend ligger hovedsakelig i:

```text
public/
```

Applikasjonen bruker JavaScript, HTML og CSS med modulbaserte sider.

Eksempler:

```text
public/js/pages/planning.js
public/js/pages/trip.js
public/js/pages/explore.js
public/js/pages/conditions.js
public/js/pages/transport.js
public/js/pages/flights.js
public/js/pages/stays.js
```

---

## Backend

Backend kjører på Node.js.

Hovedfil:

```text
server/server.js
```

Backend koordinerer frontend, planner-modulene og eksterne datakilder.

---

## Planner

Reiseplanleggingslogikken ligger i:

```text
server/planner/
```

Viktige moduler inkluderer:

```text
engine.js
parse.js
context.js
schedule.js
costs.js
destinations.js
refine.js
store.js
booking.js
```

---

## Providers

Eksterne tjenester er skilt ut i egne provider-moduler:

```text
server/providers/
```

Blant providerne finnes støtte for:

- MET Norway
- Open-Meteo
- Entur
- Avinor
- OpenStreetMap
- OSRM
- Norges Bank
- Wikipedia
- valgfri LLM/KI-provider

Dette gjør at eksterne tjenester kan endres uten å bygge om hele applikasjonen.

---

# Datakilder

TripWeaver bruker eller støtter blant annet:

- **MET Norway** – vær
- **Open-Meteo** – vær og historiske/typiske værdata
- **Entur** – offentlig transport
- **Avinor** – flyrelatert informasjon
- **OpenStreetMap** – steder og geografiske data
- **OSRM** – ruter
- **Norges Bank** – valutadata
- **Wikipedia** – destinasjonsinformasjon

Eksterne tjenester kan være utilgjengelige eller ha begrensninger.

TripWeaver forsøker derfor å kommunisere tydelig når informasjon er:

- live
- estimert
- historisk
- sesongbasert
- hentet fra en tilsvarende dag

---

# KI

TripWeaver kan brukes uten ekstern KI.

Standardalternativet er:

```text
Built-in planner
```

En ekstern OpenAI-kompatibel KI-provider kan konfigureres dersom brukeren ønsker mer avansert naturlig språk, research eller planendringer.

KI brukes som støtte og er ikke eneste kilde til faktainformasjon.

Vær, transport, kart og andre faktadata hentes fra strukturerte datakilder der dette er mulig.

---

# Krav

For lokal kjøring trenger du:

- Node.js
- en moderne nettleser
- internettilkobling for eksterne datakilder

Kontroller Node.js:

```bash
node --version
```

---

# Installering

Klon repoet:

```bash
git clone https://github.com/IBE160-2026/G103-berge-hagen-holmen-nguyen.git
```

Gå inn i prosjektet:

```bash
cd G103-berge-hagen-holmen-nguyen
```

Hvis prosjektet har Node-avhengigheter som må installeres:

```bash
npm install
```

---

# Starte TripWeaver

Fra prosjektets rotmappe:

```bash
node server/server.js --open
```

Applikasjonen starter lokalt og åpnes i nettleseren.

Standard lokal adresse er normalt:

```text
http://localhost:8686
```

Hvis nettleseren ikke åpnes automatisk, åpne adressen manuelt.

---

# KI-nøkkel er ikke nødvendig

TripWeaver kan kjøres med den innebygde planleggeren uten en ekstern KI-nøkkel.

Dette gjør at sensor eller andre brukere kan teste hovedfunksjonaliteten uten å konfigurere en betalt KI-tjeneste.

Valgfri KI konfigureres gjennom applikasjonens **Settings**-side.

---

# Konfigurasjon

Eksempel på miljøkonfigurasjon finnes i:

```text
.env.example
```

Ekte API-nøkler eller andre hemmeligheter skal ikke legges i Git.

Filer som inneholder faktiske hemmeligheter skal holdes utenfor repositoryet.

---

# Eksempel på bruk

En bruker kan for eksempel beskrive:

```text
Four days in Bergen and Flåm in June, by train from Oslo,
with the Flåm Railway, a fjord cruise and a mountain hike.
```

TripWeaver kan deretter generere en reiseplan med:

- dag-for-dag itinerary
- vær eller sesongdata
- dagslys
- aktiviteter
- transport
- restauranter
- overnatting
- kart
- kostnadsestimat

---

# Testing

Prosjektet er testet med flere komplette reisescenarioer.

Blant scenarioene er:

## Bergen og Flåm

Testet med:

- flere destinasjoner
- tog og buss
- fjordcruise
- fjelltur
- Flåmsbanen
- vær
- dagslys
- budsjett
- kart

## Oslo

Testet med:

- Oslo Opera House
- kafé
- sauna
- museum
- vær
- aktiviteter
- kart
- dagslys

## KI-assistert Sør-Norge-test

Testet med en mer kompleks naturlig språk-forespørsel med blant annet:

- fiske
- kajakk
- dykking
- hiking
- fotball
- boxing
- vinsmaking

Dette ble brukt for å teste KI-assistert research og kombinasjon med strukturerte datakilder.

---

# Testdokumentasjon

Detaljert testing ligger under:

```text
docs/testing/
```

Viktige dokumenter:

```text
docs/testing/functional-scope-validation.md
docs/testing/qa-test-report.md
docs/testing/ux-validation.md
docs/testing/code-architecture-review.md
```

Testbevis og skjermbilder ligger under:

```text
docs/testing/evidence/
```

---

# Planlegging og prosess

Planleggingsdokumentasjon ligger hovedsakelig under:

```text
docs/planning/
```

Blant dokumentene finnes:

```text
docs/planning/prd.md
docs/planning/architecture.md
docs/planning/epics-and-stories.md
docs/planning/ux-design.md
```

---

# KI-prosess

Dokumentasjon av hvordan KI ble brukt ligger under:

```text
docs/process/
```

Blant dokumentene finnes:

```text
docs/process/ai-log.md
docs/process/ai-decisions.md
docs/process/traceability.md
```

Her dokumenteres blant annet:

- viktige KI-økter
- KI-forslag som ble endret
- KI-forslag som ble avvist
- tekniske beslutninger
- kobling mellom krav, stories, kode og tester

---

# Traceability

Prosjektet bruker følgende sporbarhet:

```text
Product Brief
    ↓
PRD
    ↓
Epic
    ↓
User Story
    ↓
Kode
    ↓
Commit / Pull Request
    ↓
Test
    ↓
Dokumentert bevis
```

Detaljert sporbarhet finnes i:

```text
docs/process/traceability.md
```

---

# Git og arbeidsflyt

Prosjektet har brukt Git og GitHub til versjonskontroll.

Blant dokumentert arbeid finnes:

```text
Branch: phong/tripweaver-mvp
Commit: 427836d
Pull Request: #5
Merge commit: 0519e0b
```

Den første MVP-integrasjonen var en stor commit.

Denne historikken er beholdt i stedet for å bli skrevet om.

Senere arbeid bruker mindre og mer fokuserte commits der det er naturlig.

---

# Begrensninger

Den nåværende MVP-en har noen kjente begrensninger:

- ingen direkte betaling
- ingen bekreftet booking gjennom TripWeaver
- eksterne tjenester kan være utilgjengelige
- svært fremtidige værdata er ikke ekte prognoser
- fremtidige transporttabeller kan mangle
- enkelte naturlige språk-formuleringer kan tolkes feil
- full automatisert testdekning er ikke implementert

TripWeaver viser derfor tydelig når data er estimert eller må bekreftes hos leverandøren.

---

# Funksjoner som ble tatt ut av MVP

Den opprinnelige ideen var større enn den endelige leveransen.

Følgende funksjoner ble blant annet redusert eller flyttet utenfor MVP:

- direkte flybooking
- direkte hotellbooking
- betaling
- universell bookingplattform
- pakkeliste
- større internasjonalt fokus
- avanserte sosiale funksjoner

Dette ble gjort for å prioritere en komplett og testbar kjerneflyt.

---

# Repository-struktur

Hovedstrukturen er:

```text
G103-berge-hagen-holmen-nguyen/
├── README.md
├── productbrief.md
├── .env.example
├── public/
├── server/
└── docs/
    ├── planning/
    ├── process/
    └── testing/
```

Målet for sluttleveransen er at denne strukturen skal være den tydelige autoritative versjonen av TripWeaver Norway.

---

# Sikkerhet

Repositoryet skal ikke inneholde:

- ekte API-nøkler
- passord
- private tokens
- andre hemmeligheter

Hvis du oppdager en eksponert nøkkel, skal den fjernes og roteres.

---

# Status

TripWeaver Norway er utviklet som MVP for IBE160.

Kjerneflyten er testet med flere realistiske reisescenarioer.

Prosjektet dokumenterer både:

- funksjonalitet som fungerer
- kjente begrensninger
- endret scope
- KI-bruk
- testing
- tekniske beslutninger

Dette gjør det mulig å følge utviklingen fra opprinnelig idé til ferdig MVP.
