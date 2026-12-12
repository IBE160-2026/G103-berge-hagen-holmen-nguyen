# TripWeaver Norway – Design og brukeropplevelse

IBE160 · G103 · 12. desember 2026 · Vurderingsområde 4 (10 %)

**Grunnlag:** Testnotater for P01–P03 og 11 skjermbilder fra P04 og P05 på MacBook med Chrome. Denne gjennomgangen beskriver den viste versjonen. Kode, tastaturbruk og andre skjermstørrelser må kontrolleres i den kjørbare appen.

## 1. Status og dokumentasjon

| Kontroll                               | Status     | Grunnlag og neste steg                                                                                                               |
| -------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Visuell konsistens                     | Delvis     | Planlegging, dagsplan, budsjett og hotell er sammenlignet nedenfor. Kontroller også øvrige faner og tilstander.                      |
| Navigasjon                             | Delvis     | P01–P03 fant frem uten hint. P03 ønsket veiledning. Bekreft hvem som var førstegangsbrukere, og test introduksjonen med nye brukere. |
| Feil og tomme visninger                | Åpen       | Test F1–F3 og lagre faktiske meldinger.                                                                                              |
| Skjermstørrelser                       | Delvis     | MacBook er dokumentert. Kontroller mobil og nettbrett og noter vindusstørrelse.                                                      |
| Kontrast, etiketter og tastatur        | Delvis     | Ett fargepar er vurdert. Kontroller tekst, fokus og felt i appen.                                                                    |
| Alternativ tekst og tilgjengelige navn | Åpen       | Undersøk navn og roller i nettleserens tilgjengelighetstre.                                                                          |
| Designbeskrivelse                      | Utarbeidet | Se del 2. Legg dokumentet og bildene i repoet og lenk hit fra README.                                                                |

## 2. Designbeskrivelse

### Fra idé til reiseplan

Planleggingssiden kombinerer en fritekstbeskrivelse med egne felt for dato, varighet, antall reisende og budsjett. Brukeren kan kontrollere tallene før planen opprettes. Mørk bakgrunn, stor hvit overskrift og et hvitt skjemakort gir et tydelig skille mellom forklaring og handling. Den blågrønne knappen «Plan my trip» skiller seg fra de lyse forslagene under skjemaet.

| Trondheim · én reisende | Stavanger · to reisende |
| ----------------------- | ----------------------- |

![Planlegging av tre dager i Trondheim med 7 500 kr](brukersentrert-testing/testing/evidence/user-testing/p04-øyvind/bilder/test-planlegging-p04.png)

![Planlegging av to dager i Stavanger med 6 000 kr](brukersentrert-testing/testing/evidence/user-testing/p05-bertine/bilder/test-planlegging-p05.png)

### Oversikt og navigasjon

Reiseplanen har en stor tittel, mindre tekst for datoer og antall reisende, og en rad med faner. Dagskortene bruker samme oppsett for klokkeslett, aktivitet, detaljer og lenker. Luft mellom aktivitetene og tynne skillelinjer gjør det mulig å følge dagen kronologisk. P02 satte pris på å finne værvarsel og pakkeliste på samme sted.

I begge bildene av første dag er hotellfanen delvis avskåret ved høyre kant. Et beskåret skjermbilde kan gi samme inntrykk som en feil i appen. Kontroller om brukeren ser at flere faner finnes, og om «Hotels» kan nås med tastatur og berøring.

| Trondheim | Stavanger |
| --------- | --------- |

![Første dag i Trondheim med fanerad og aktiviteter](brukersentrert-testing/testing/evidence/user-testing/p04-øyvind/bilder/dag-1-trondheim.png)

![Første dag i Stavanger med fanerad og aktiviteter](brukersentrert-testing/testing/evidence/user-testing/p05-bertine/bilder/dag-1-stavanger.png)

Øvrige dagskort følger samme mønster. Se og

![Trondheim dag 2](brukersentrert-testing/testing/evidence/user-testing/p01-stine/bilder/dag-2-bergen.png)

![Trondheim dag 3](brukersentrert-testing/testing/evidence/user-testing/p04-øyvind/bilder/dag-3-trondheim.png)

og

![Stavanger dag 2](brukersentrert-testing/testing/evidence/user-testing/p05-bertine/bilder/dag-2-stavanger.png)

### Budsjett og overnatting

Kartet viser hotellet og stoppene i planen. Hotellkortet oppgir pris per rom per natt, mens budsjettfeltet gjelder hele turen. For to reisende bør det være tydelig hvilket beløp som gjelder begge.

| Tur       | Avrundet i toppen |    Budsjettfelt | Budsjett | Mulig overskridelse |
| --------- | ----------------: | --------------: | -------: | ------------------: |
| Trondheim |   6 200–11 300 kr | 6 210–11 270 kr | 7 500 kr |            3 770 kr |
| Stavanger |    4 600–9 200 kr |  4 580–9 160 kr | 6 000 kr |            3 160 kr |

Begge visningene har statusen «Tight». Ulik avrunding kan skape tvil om hvilket beløp som gjelder. Bruk lik avrunding eller merk det avrundede anslaget med «Approx.». Vis også hva statusen betyr i kroner. Forslag for Stavanger på appens språk følger nedenfor.

> Your budget is 6,000 NOK for two people. The trip could cost up to 3,160 NOK more. Compare cheaper hotels.

Dette er et designforslag. Skjermbildene viser ikke hvordan P04 eller P05 tolket prisene.

| Trondheim | Stavanger |
| --------- | --------- |

![Kart og kostnadsanslag for Trondheim](brukersentrert-testing/testing/evidence/user-testing/p04-øyvind/bilder/kart-budsjett-trondheim.png)

![Kart og kostnadsanslag for Stavanger](brukersentrert-testing/testing/evidence/user-testing/p05-bertine/bilder/kart-budsjett-stavanger.png)

![Thon Hotel Trondheim med priser og alternativer](brukersentrert-testing/testing/evidence/user-testing/p04-øyvind/bilder/Hotell-p04.png)

![Thon Hotel Stavanger med priser og alternativer](brukersentrert-testing/testing/evidence/user-testing/p05-bertine/bilder/Hotell-p05.png)

## 3. Forslag til introduksjon og ny brukertest

P03 gjennomførte oppgavene uten hjelp, men brukte ekstra tid på første oppgave. En kort, valgfri forklaring kan ligge over fanene når brukeren åpner sin første plan.

> Start with Itinerary to see your day-by-day plan. Check Budget for the estimated total and Hotels for places to stay.  
> **Got it** · **Skip**

La en ny bruker planlegge en todagerstur til Stavanger for to personer med 6 000 kr. Spør «Hvor mye kan turen koste?», «Hvordan vet du om pengene holder?» og «Hvor ville du sett etter et rimeligere rom?». Unngå å nevne fanenavn før brukeren har forsøkt selv. Registrer første klikk, tid til riktig visning, hint og brukerens egen forklaring. Bruk prisene som faktisk vises under testen. Sammenlign med en tilsvarende økt uten introduksjon.

## 4. Testplan for gjenstående kontroller

Alle radene nedenfor er planlagte tester. Meldingsforslagene er eksempler på ønsket oppførsel.

| ID  | Utførelse                                                                                                   | Forventet resultat                                                                                                                                    |
| --- | ----------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| V1  | Gå gjennom planlegging, lagrede turer, dagsplan, vær, pakkeliste, budsjett og hotell.                       | Overskrifter, marger, knapper og valgte faner følger samme mønster.                                                                                   |
| F1  | Fjern reisemålet og forsøk å lage en plan uten destinasjon.                                                 | Hvis reisemål mangler, forklarer skjemaet hva som trengs, for eksempel «Enter a destination». Andre felt beholdes.                                    |
| F2  | Åpne «My trips» med en ny, tom profil.                                                                      | Vis «No trips yet» og en tydelig vei til å lage første tur.                                                                                           |
| F3  | Simuler frakoblet nett i Chrome etter at appen er lastet. Prøv en nettavhengig handling og koble til igjen. | Ved feil får brukeren en forklaring og kan prøve på nytt uten å miste utfylte felt. Eventuelle lagrede data merkes tydelig.                           |
| R1  | Test ved 390 × 844, 768 × 1024 og 1440 × 900 CSS-piksler. Gjenta ved 200 % zoom.                            | Skjema, pris, faner og hotellvalg kan nås uten overlapp. Noter om testen er simulert eller på fysisk enhet.                                           |
| K1  | Inspiser tekst, knapper, feilmeldinger og budsjettstatus i Chrome DevTools.                                 | Bruk kontrastmål på minst 4,5 mot 1 for vanlig tekst og 3 mot 1 for stor tekst. Status forklares også med ord.                                        |
| K2  | Bruk Tab, Shift+Tab, Enter, mellomrom og piltaster der relevant. Test hele flyten uten mus.                 | Fokus er synlig og følger logisk rekkefølge. Alle funksjoner kan nås og forlates.                                                                     |
| K3  | Kontroller etiketter for dato, antall dager, reisende, budsjett og valuta i Elements → Accessibility.       | Hvert felt har et forståelig navn som samsvarer med synlig etikett.                                                                                   |
| A1  | Undersøk bilder, sendeknappen ved «Change the plan», kartmarkører og zoomknapper i tilgjengelighetstreet.   | Meningsbærende bilder har tekstalternativ. Dekorative bilder ignoreres. Ikonknapper har navn som beskriver handlingen. Steder kan også leses i tekst. |

**Foreløpig fargekontroll.** I begge planleggingsbildene var den vanligste bakgrunnsfargen i et utsnitt av «Plan my trip» omtrent #0D5B63. Mot antatt hvit tekst gir dette omtrent 7,8 mot 1. Komprimerte bilder gir et anslag. Bruk de faktiske CSS-fargene i K1 og kontroller også fokus og andre tilstander.

## 5. Testlogg

Kopier raden for hver kontroll og hver skjermstørrelse. Ved avvik legges det ved før- og etterbilder og lenke til rettingen.

| ID  | Dato og commit | Enhet, nettleser og størrelse | Faktisk resultat | Status     | Bevis | Retest |
| --- | -------------- | ----------------------------- | ---------------- | ---------- | ----- | ------ |
|     |                |                               |                  | Ikke kjørt |       |        |

Registrer «Bestått» først etter gjennomført kontroll. Bruk «Avvik» hvis resultatet ikke samsvarer med forventningen. Oppgi hva som hindret testen dersom den ikke kunne gjennomføres.
