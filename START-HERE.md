# Start her – TripWeaver Norway (sensor)

**Versjon:** 1.4.0  
**Anbefalt mappe:** `TripWeaver-Vercel/` (samme kodebase for lokal kjøring og Vercel).

## 1. Last ned og start

1. Åpne [prosjektet på GitHub](https://github.com/IBE160-2026/G103-berge-hagen-holmen-nguyen).
2. Velg **Code → Download ZIP**, og pakk ut ZIP-filen. Alternativt kan du klone repositoryet med Git.
3. Installer [Node.js 24 LTS](https://nodejs.org/) hvis det ikke allerede er installert. Åpne en ny terminal etter installasjonen.
4. Åpne terminalen i den utpakkede prosjektmappen, og kjør:

```sh
cd TripWeaver-Vercel
node --version
npm start
```

Det er ingen eksterne npm-avhengigheter som må installeres. Nettleseren åpnes normalt automatisk. Hvis ikke, åpne `http://localhost:8686` (eller adressen terminalen viser). Hold terminalen åpen mens du bruker appen. Stopp med Ctrl+C.

## 2. Prøv applikasjonen

Det er ikke nødvendig å konfigurere API-nøkler for å bruke den innebygde planleggeren. Internettilgang er nødvendig for live-data fra eksterne tjenester.

- Åpne Plan, velg en fremtidig dato og prøv «Three days in Bergen for two people, budget 15000 NOK».
- Generer reisen, kontroller reiserute og budsjett, og prøv å endre eller lagre reisen.
- Avanserte KI-funksjoner (Grok m.fl.) krever en gyldig nøkkel til valgt KI-tjeneste. Nøkler kan konfigureres i Settings. Ikke legg nøkler i GitHub.

## 3. Kjør automatiserte tester

Åpne en ny terminal i `TripWeaver-Vercel/`:

```sh
npm test
```

Testene bruker simulerte eksterne tjenester og midlertidig lagring. API-nøkler er ikke nødvendig.

Se [V5-valideringen](docs/testing/final-validation/v5-validation.md) for testresultat og avgrensninger.

## 4. Nettversjon

https://tripweaver-vercel.vercel.app/

Nettversjonen er et alternativ til lokal kjøring. Den kan ha en annen versjon frem til den endelige branchen er merget og deployet.
