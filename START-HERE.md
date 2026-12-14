# Start her – TripWeaver Norway (sensor)

**Versjon:** 1.4.0  
**Applikasjonsmappe:** `TripWeaver-Norway/` (den eneste aktive kodebasen). Lokal kjøring fra GitHub er hovedleveransen.

## 1. Last ned og start

1. Åpne [prosjektet på GitHub](https://github.com/IBE160-2026/G103-berge-hagen-holmen-nguyen).
2. Velg innleveringsbranchen (`lars/v5-final-validation` under validering; `main` etter merge). Trykk **Code → Download ZIP**, og pakk ut ZIP-filen. Git er ikke nødvendig.
3. Installer [Node.js 24 LTS](https://nodejs.org/) hvis det ikke allerede er installert. Åpne en ny terminal etter installasjonen.
4. På Windows: åpne mappen `TripWeaver-Norway` og dobbeltklikk **Start TripWeaver.bat**. Alternativt kan du åpne terminalen i den utpakkede prosjektmappen og kjøre:

```sh
cd TripWeaver-Norway
node --version
npm start
```

Det er ingen eksterne npm-avhengigheter som må installeres. Node.js følger ikke med i GitHub-ZIP-en. Dersom PowerShell blokkerer npm-skript, bruk `npm.cmd start` og `npm.cmd test` eller Ledetekst (cmd). Nettleseren åpnes normalt automatisk. Hvis ikke, åpne `http://localhost:8686` (eller adressen terminalen viser). Hold terminalen åpen mens du bruker appen. Stopp med Ctrl+C.

## 2. Prøv applikasjonen

Det er ikke nødvendig å konfigurere API-nøkler for å bruke den innebygde planleggeren. Internettilgang er nødvendig for live-data fra eksterne tjenester.

- Åpne Plan, velg en fremtidig dato og prøv «Three days in Bergen for two people, budget 15000 NOK».
- Generer reisen, kontroller reiserute og budsjett, og prøv å endre eller lagre reisen.
- Avanserte KI-funksjoner (Grok m.fl.) krever en gyldig nøkkel til valgt KI-tjeneste. Nøkler kan konfigureres i Settings. Ikke legg nøkler i GitHub.

## 3. Kjør automatiserte tester

Åpne en ny terminal i `TripWeaver-Norway/`:

```sh
npm test
```

Testene bruker simulerte eksterne tjenester og midlertidig lagring. API-nøkler er ikke nødvendig.

Se [V5-valideringen](docs/testing/final-validation/v5-validation.md) for testresultat og avgrensninger.

## 4. Valgfri nettvisning

https://tripweaver-vercel.vercel.app/

Nettversjonen er kun en praktisk visning for gruppen og er ikke nødvendig for vurdering av applikasjonen. Den kan vise en eldre versjon. Bruk den lokale applikasjonen for vurdering. Vercel må eventuelt konfigureres med Root Directory `TripWeaver-Norway`.
