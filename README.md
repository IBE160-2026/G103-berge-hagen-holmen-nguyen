# G103 — Team Alpha Omega

**Sensor: [Start her – lokal oppstart og testing](START-HERE.md).**

> Status: V5 (1.4.0) er samlet i én kodebase, `TripWeaver-Norway/`. Alle 78 automatiserte tester bestod også etter flyttingen ved lokal kjøring med Node.js 22.16.0 og simulerte datakilder. Lars har i tillegg bekreftet at V5 fungerer bra på en annen PC. Detaljert testomfang og Node.js-versjon for denne kontrollen er ikke dokumentert. Vercel er kun en valgfri visning; nettversjonen V5 er oppgitt av gruppen, men er ikke retestet her.

Gruppeprosjekt i **IBE160 Programmering med KI** ved Høgskolen i Molde, høsten 2026 (15 studiepoeng).

Repositoryet inneholder gruppens applikasjon og dokumentasjon av utvikling, testing, kvalitetssikring og bruk av KI.

## Medlemmer

- Bjørnar Berge
- Tomas Hagen
- Lars Skaufel Holmen
- Nhatphong Nguyen

---

# TripWeaver Norway

**Valgfri nettvisning (V5):**

https://tripweaver-vercelv5.vercel.app/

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

# MVP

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

# Hovedfunksjoner

TripWeaver Norway støtter blant annet:

- opprettelse av reiser
- naturlig språk som input
- innebygd planlegger uten ekstern KI-nøkkel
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

Frontend ligger hovedsakelig under:

```text
TripWeaver-Norway/public/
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

## Backend

Backend kjører på **Node.js 24.x**.

Hovedfil:

```text
TripWeaver-Norway/server/server.js
```

Backend koordinerer frontend, planner-modulene og eksterne datakilder.

## Planner

Reiseplanleggingslogikken ligger i:

```text
TripWeaver-Norway/server/planner/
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

## Providers

Eksterne tjenester er skilt ut i egne provider-moduler:

```text
TripWeaver-Norway/server/providers/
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

Denne oppdelingen gjør det mulig å håndtere eksterne tjenester separat fra resten av applikasjonen.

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

TripWeaver forsøker derfor å kommunisere når informasjon er:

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

En ekstern OpenAI-kompatibel KI-provider kan konfigureres dersom brukeren ønsker mer avansert behandling av naturlig språk, research eller planendringer.

KI brukes som støtte og er ikke eneste kilde til faktainformasjon.

Vær, transport, kart og andre faktadata hentes fra strukturerte datakilder der dette er mulig.

---

# Krav

For lokal kjøring trenger du:

- **Node.js 24.x**
- npm
- Git (valgfritt dersom du laster ned ZIP)
- en moderne nettleser
- internettilkobling for eksterne datakilder

Kontroller Node.js-versjonen:

```bash
node --version
```

Prosjektets `package.json` er konfigurert for:

```text
Node.js 24.x
```

---

# Installering

Last ned repositoryet med **Code → Download ZIP** fra innleveringsbranchen og pakk ut filene, eller klon med Git:

```bash
git clone https://github.com/IBE160-2026/G103-berge-hagen-holmen-nguyen.git
```

Gå inn i applikasjonsmappen:

```bash
cd G103-berge-hagen-holmen-nguyen/TripWeaver-Norway
```

Ingen eksterne npm-avhengigheter må installeres.

---

# Starte TripWeaver

På Windows kan du dobbeltklikke `Start TripWeaver.bat` i applikasjonsmappen etter å ha installert Node.js 24 LTS. Alternativt, fra `TripWeaver-Norway`:

```bash
npm start
```

Dette kjører:

```text
node server/server.js --open
```

Applikasjonen starter lokalt og åpnes normalt på:

```text
http://localhost:8686
```

Hvis nettleseren ikke åpnes automatisk, kan adressen åpnes manuelt. Bruk `npm.cmd start` / `npm.cmd test` i PowerShell dersom skriptkjøring er blokkert. Stopp applikasjonen med Ctrl+C.

---

# KI-nøkkel er ikke nødvendig

TripWeaver kan kjøres med den innebygde planleggeren uten en ekstern KI-nøkkel.

Dette gjør at sensor og andre brukere kan teste hovedfunksjonaliteten uten å konfigurere en betalt KI-tjeneste.

Valgfri KI konfigureres gjennom applikasjonens **Settings**-side.

---

# Konfigurasjon

Eksempel på miljøkonfigurasjon finnes i:

```text
TripWeaver-Norway/.env.example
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

# Screenshots

## Planlegg en reise

Brukeren kan beskrive reisen, destinasjonen og ønskene sine før planen genereres.

![TripWeaver trip planning](docs/testing/evidence/TLF-app-bilder/tester-p01-plan-input.png)

## Generert itinerary

TripWeaver genererer en dag-for-dag-plan basert på reisen og tilgjengelig informasjon.

![TripWeaver generated itinerary](docs/testing/evidence/TLF-app-bilder/tester-p01-itinerary.png)

## Reiseoversikt og budsjett

Trip overview viser blant annet reiselengde, budsjett og varsler dersom den planlagte reisen kan overskride budsjettet.

![TripWeaver trip overview and budget warning](docs/testing/evidence/TLF-app-bilder/tester-p01-trip-overview-budget-warning.png)

---

# Testing

Prosjektet er testet med flere komplette reisescenarioer.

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

Det er også gjennomført testing med en mer kompleks naturlig språk-forespørsel med blant annet:

- fiske
- kajakk
- dykking
- hiking
- fotball
- boxing
- vinsmaking

Dette ble brukt for å teste KI-assistert research og kombinasjon med strukturerte datakilder.

---

# Automatiserte tester

Fra `TripWeaver-Norway/`:

```bash
npm test
```

Testpakken bruker Node.js sin innebygde test runner og inneholder 78 tester, inkludert to smoke-tester. Testoppsettet blokkerer ekstern fetch-trafikk (unntatt lokal loopback), bruker midlertidig lagring og simulerte datakilder. Ingen betalte API-nøkler er nødvendige.

Lokal kjøring av V5-kandidaten (Node.js 22.16.0):

```text
tests 78
pass 78
fail 0
skipped 0
exit code 0
```

Se [V5-valideringen](docs/testing/final-validation/v5-validation.md) for endringer i testene og gjenværende kontroller. Tidligere resultater er bevart i [integrert testrapport](docs/testing/final-validation/integrated-qa-report.md) og [samlet buglogg](docs/testing/bug-log.md). Node 24.x er prosjektets deklarerte kjøremiljø og må retestes. Resultatet er ikke en ny produksjonstest.

---

# Testdokumentasjon

Detaljert testing ligger under:

```text
docs/testing/
```

Endelig validering ligger i:

```text
docs/testing/final-validation/
```

Viktige dokumenter:

```text
docs/testing/final-validation/functional-scope-validation.md
docs/testing/final-validation/qa-test-report.md
docs/testing/final-validation/ux-validation.md

docs/testing/code-architecture-review.md
docs/testing/manual-test-plan.md
docs/testing/bug-log.md
docs/testing/user-survey-result.md
```

Testbevis, brukerundersøkelse og skjermbilder ligger under:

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

Et eksempel fra MVP-integrasjonen:

```text
Branch: phong/tripweaver-mvp
Commit: 427836d
Pull Request: #5
Merge commit: 0519e0b
```

Den første MVP-integrasjonen var en stor commit.

Denne historikken er beholdt i stedet for å bli skrevet om.

Senere arbeid har brukt mindre og mer fokuserte commits der dette har vært naturlig.

---

# Repository-struktur

For sluttleveransen er de viktigste delene av repositoryet:

```text
G103-berge-hagen-holmen-nguyen/
├── README.md
├── START-HERE.md
├── productbrief.md
│
├── TripWeaver-Norway/
│   ├── api/
│   ├── public/
│   ├── server/
│   │   ├── ai/
│   │   ├── lib/
│   │   ├── planner/
│   │   └── providers/
│   ├── tests/
│   │   ├── smoke.test.cjs
│   │   └── øvrige QA-tester og setup.cjs
│   ├── .env.example
│   ├── Start TripWeaver.bat
│   ├── package.json
│   ├── vercel.json
│   └── README.md
│
└── docs/
    ├── planning/
    ├── process/
    └── testing/
        ├── archive/v1.3.1/     # Historisk QA-pakke
        ├── evidence/
        │   ├── TLF-app-bilder/
        │   └── undersøkelser/
        ├── final-validation/
        │   ├── functional-scope-validation.md
        │   ├── qa-test-report.md
        │   └── ux-validation.md
        ├── bug-log.md
        ├── code-architecture-review.md
        ├── manual-test-plan.md
        └── user-survey-result.md
```

`TripWeaver-Norway/` er den eneste aktive kodebasen. Tidligere kodekopier er fjernet fra den aktive mappestrukturen, men er tilgjengelige i Git-historikken. [Historisk QA-pakke (v1.3.1)](docs/testing/archive/v1.3.1/README-QA.md) og tidligere rapporter er historisk testdokumentasjon. De kan vise til gamle mappenavn. Se [V5-validering](docs/testing/final-validation/v5-validation.md). Nettvisningen på Vercel er et supplement til lokal kjøring; se lenken øverst.

---

# Begrensninger

Den nåværende MVP-en har noen kjente begrensninger:

- ingen direkte betaling
- ingen bekreftet booking gjennom TripWeaver
- eksterne tjenester kan være utilgjengelige
- svært fremtidige værdata er ikke ekte prognoser
- fremtidige transporttabeller kan mangle
- enkelte naturlige språk-formuleringer kan tolkes feil
- full automatisert testdekning er ikke implementert; manuelle funn og gjenstående verifikasjon er dokumentert

TripWeaver viser derfor når data er estimert eller må bekreftes hos leverandøren.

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

# Sikkerhet

Repositoryet skal ikke inneholde:

- ekte API-nøkler
- passord
- private tokens
- andre hemmeligheter

Hvis en nøkkel blir eksponert, skal den fjernes fra aktiv bruk og roteres.

---

# Status

TripWeaver Norway er utviklet som MVP for IBE160.

Kjerneflyten er testet med realistiske reisescenarioer, automatiserte QA- og smoke-tester, manuell testing og UX/QA-validering.

Prosjektet dokumenterer:

- funksjonalitet som fungerer
- kjente begrensninger
- endret scope
- KI-bruk
- testing
- brukerundersøkelse
- tekniske beslutninger
- sporbarhet fra planlegging til implementasjon og test

Dette gjør det mulig å følge utviklingen fra opprinnelig idé til ferdig MVP.
