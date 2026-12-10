---
title: "TripWeaver Norway – QA Test Report"
version: "1.0"
status: "QA validation"
updated: "2026-11-30"
course: "IBE160 – Programmering med KI"
team: "G103 – Team Alpha Omega"
product: "TripWeaver Norway"
---

# TripWeaver Norway – QA Test Report

## 1. Purpose

This document describes the quality-assurance testing performed on the TripWeaver Norway MVP.

The goal is to verify that the application:

- supports the complete core travel-planning flow
- produces usable itineraries
- handles different destinations
- uses external data correctly
- communicates uncertainty
- handles invalid input
- remains stable during repeated actions
- supports both the built-in planner and optional AI assistance
- avoids presenting estimates as confirmed facts

This report complements:

- `docs/testing/functional-scope-validation.md`
- `docs/process/traceability.md`
- `docs/planning/prd.md`
- `docs/planning/epics-and-stories.md`

---

# 2. Test Approach

Testing was performed manually using the running TripWeaver Norway application.

The tests focus on realistic user scenarios instead of only isolated technical functions.

The main categories are:

1. end-to-end planning
2. itinerary generation
3. weather
4. maps and routes
5. transportation
6. cost and budget
7. AI-assisted planning
8. invalid input
9. repeated actions
10. external-provider behaviour
11. data transparency
12. usability and stability

---

# 3. Test Environment

TripWeaver Norway was run locally.

Application startup:

```bash
node server/server.js --open
```

Main technologies involved in the tested flows include:

- browser frontend
- Node.js backend
- built-in planner
- optional AI provider
- OpenStreetMap
- Leaflet
- MET Norway
- Open-Meteo
- Entur
- Avinor
- Norges Bank
- optional web research through configured AI provider

---

# 4. Result Definitions

| Result           | Meaning                                                               |
| ---------------- | --------------------------------------------------------------------- |
| PASS             | Expected behaviour was observed                                       |
| PARTIAL          | Main behaviour works, but some limitation exists                      |
| FAIL             | Behaviour does not meet the expected result                           |
| NOT TESTED       | Test has not been performed                                           |
| EVIDENCE PENDING | Test was performed, but screenshot/log evidence should still be added |

---

# 5. QA Summary

| Area                      | Status                 |
| ------------------------- | ---------------------- |
| Core trip creation        | PASS                   |
| Multi-day itinerary       | PASS                   |
| Multiple destinations     | PASS                   |
| Weather                   | PASS                   |
| Seasonal weather handling | PASS                   |
| Daylight information      | PASS                   |
| Activities and places     | PASS                   |
| Map integration           | PASS                   |
| Transport                 | PASS                   |
| Budget calculation        | PASS                   |
| Over-budget warning       | PASS                   |
| Trip modification         | PASS                   |
| Built-in planner          | PASS                   |
| External AI integration   | PASS                   |
| AI-assisted research      | PASS                   |
| Source transparency       | PASS                   |
| Invalid input             | EVIDENCE PENDING       |
| Empty fields              | EVIDENCE PENDING       |
| Repeated actions          | EVIDENCE PENDING       |
| Provider failure handling | PARTIAL                |
| Packing list              | N/A – removed from MVP |

---

# 6. Test Case QA-001 – Create Bergen/Flåm Trip

## Objective

Verify that the user can create a multi-destination trip.

## Input

- Bergen
- Flåm
- 3 June to 6 June 2027
- 4 days
- 5 travellers
- budget: 7,000 NOK
- quiet places
- mountain hike
- fjord cruise
- scenic train ride

## Expected

The system should interpret the trip details and generate a usable trip.

## Actual

The application created:

> 4 days in Bergen and Flåm

with:

- correct date range
- 5 travellers
- destinations Bergen and Flåm
- requested activities
- cost estimate
- daily itinerary

## Result

**PASS**

---

# 7. Test Case QA-002 – Multi-Day Itinerary

## Objective

Verify that TripWeaver distributes activities across multiple days.

## Actual

The Bergen/Flåm trip produced:

### Day 1

Arrival in Bergen.

Included:

- transport
- hotel
- dinner
- free-time ideas

### Day 2

Mountain hike.

Included:

- hike
- lunch
- dinner

### Day 3

Travel to Flåm.

Included:

- bus
- accommodation
- fjord cruise
- meals

### Day 4

Scenic railway.

Included:

- Flåm Railway
- lunch
- return travel

## Result

**PASS**

---

# 8. Test Case QA-003 – Weather Beyond Forecast Range

## Objective

Verify that TripWeaver does not invent a normal weather forecast for dates too far in the future.

## Actual

The application displayed:

> Too far ahead for a forecast; weather shown is typical for the season.

Seasonal temperature information was shown instead.

## Evaluation

This is preferred behaviour because the system clearly distinguishes historical/typical data from an actual forecast.

## Result

**PASS**

---

# 9. Test Case QA-004 – Future Transport Timetables

## Objective

Verify behaviour when transport schedules for a future date are not yet available.

## Actual

TripWeaver clearly explained that official timetables were not published and that information from a similar available day was used.

The user was told to check again closer to the trip.

## Evaluation

The system avoids presenting substitute transport data as confirmed future data.

## Result

**PASS**

---

# 10. Test Case QA-005 – Activities and Places

## Objective

Verify that requested activities and supporting places are included.

## Observed activities

The Bergen/Flåm test included:

- mountain hike
- fjord cruise
- scenic railway
- seafood dinner

Additional suggestions included restaurants and attractions.

## Result

**PASS**

---

# 11. Test Case QA-006 – Map Integration

## Objective

Verify that TripWeaver provides geographical context.

## Actual

The generated trip displayed a Leaflet map using OpenStreetMap data.

## Result

**PASS**

---

# 12. Test Case QA-007 – Budget Validation

## Objective

Verify that the budget system compares the user's budget against the estimated trip cost.

## Input

Budget:

`7,000 NOK`

## Actual

Estimated cost:

`38,525–74,588 NOK`

The application displayed:

> Over budget

It also suggested actions such as:

- choose a cheaper hotel
- drop the fjord cruise
- shorten the trip

## Evaluation

The budget feature is understandable because it not only displays an estimate but also explains the conflict.

## Result

**PASS**

---

# 13. Test Case QA-008 – Oslo Trip

## Objective

Verify that the planner also works with another destination and another type of trip.

## Input

- Oslo
- 11 December to 13 December
- 3 days
- 2 travellers
- Oslo Opera House
- coffee and cinnamon buns
- sauna
- museum visit

## Actual

TripWeaver created a three-day itinerary.

The itinerary included all major requested activities.

## Result

**PASS**

---

# 14. Test Case QA-009 – Oslo Weather

## Objective

Verify weather integration for a different destination and season.

## Actual

TripWeaver displayed daily:

- temperature
- condition
- daylight
- short-day information

Examples included:

- clear conditions
- fog
- winter temperatures

## Result

**PASS**

---

# 15. Test Case QA-010 – Activity Timing

## Objective

Verify that activities are organised into understandable daily time slots.

## Actual

Activities were assigned times such as:

- 09:00–10:30
- 10:45–11:30
- 11:45–12:45
- 18:30–20:00

Walking or transport information was also shown between some activities.

## Result

**PASS**

---

# 16. Test Case QA-011 – Data Transparency

## Objective

Verify that the application communicates where information comes from.

## Actual

Sources shown in the tested trips included:

- Open-Meteo
- MET Norway
- OpenStreetMap
- Entur
- Norges Bank

The application also stated:

> Prices are estimates unless marked live. Opening hours and availability must be confirmed with each provider.

## Result

**PASS**

---

# 17. Test Case QA-012 – Built-In Planner

## Objective

Verify that the core application works without requiring an external AI key.

## Actual

TripWeaver displayed:

> Built-in planner

The Bergen/Flåm and Oslo scenarios were successfully generated using the normal planning flow.

## Result

**PASS**

---

# 18. Test Case QA-013 – External AI Configuration

## Objective

Verify that an OpenAI-compatible AI provider can be configured.

## Configuration tested

- Provider: OpenAI-compatible server
- Model: `grok-4.3`
- Endpoint: `https://api.x.ai/v1`

## Actual

The interface reported:

> Works: Local model · grok-4.3 answered

## Result

**PASS**

## Evidence

`docs/testing/evidence/AI-model.jpeg`

---

# 19. Test Case QA-014 – Complex Natural-Language Request

## Objective

Verify that the AI-assisted mode can interpret a complex travel request.

## Input

The test requested a Southern Norway trip including:

- fishing
- hotel
- kayaking
- diving
- jet skiing
- boxing
- football
- challenging hiking
- wine tasting

## Actual

The application identified the request and started an AI-assisted planning process using Grok.

## Result

**PASS**

## Evidence

`docs/testing/evidence/søker-opp-steder.png`

---

# 20. Test Case QA-015 – AI-Assisted Research

## Objective

Verify that the AI-assisted planner can break a complex request into useful research tasks.

## Actual

The system performed searches related to:

- challenging hikes
- wine tasting
- football matches
- boxing events
- kayaking
- diving
- jet skiing
- fishing
- vineyard availability

The research process then continued with structured weather and daylight data.

## Result

**PASS**

## Evidence

`docs/testing/evidence/prosess-updatering.png`

---

# 21. Test Case QA-016 – AI + Structured Data

## Objective

Verify that AI is not the only source used for planning.

## Actual

The process showed both:

- AI/web research
- MET Norway
- Open-Meteo
- daylight data
- geographic data

## Evaluation

This confirms the intended hybrid architecture.

AI assists with interpretation and research while structured providers remain responsible for factual travel data.

## Result

**PASS**

---

# 22. Test Case QA-017 – Complex Generated Trip

## Objective

Verify that a complex research request can result in a full itinerary.

## Actual

The Southern Norway test produced a long multi-day itinerary containing:

- several destinations
- scheduled activities
- weather
- map
- warnings
- travel constraints
- plan modification controls

## Result

**PASS**

## Evidence

`docs/testing/evidence/reisemuligheter.png`

---

# 23. Test Case QA-018 – Empty Input

## Objective

Verify that the application handles an empty planning request without crashing.

## Procedure

1. Open the planning screen.
2. Leave the trip request empty.
3. Attempt to generate the trip.

## Expected

The application should:

- reject incomplete input, or
- guide the user to provide the missing information

The application should not crash.

## Test status

The team reports that this scenario was manually tested.

## Evidence status

Screenshot or recorded result should be added if available.

## Result

**EVIDENCE PENDING**

---

# 24. Test Case QA-019 – Missing Destination

## Objective

Verify that a trip without a usable destination is handled safely.

## Expected

The application should request or identify the missing destination.

It should not create an invalid application state.

## Test status

Manually tested by the team.

## Result

**EVIDENCE PENDING**

---

# 25. Test Case QA-020 – Invalid Duration

## Objective

Verify handling of an invalid trip duration such as zero days.

## Expected

The application should reject the value or prevent generation of an invalid trip.

## Test status

Manually tested by the team.

## Result

**EVIDENCE PENDING**

---

# 26. Test Case QA-021 – Repeated Plan Action

## Objective

Verify that pressing the planning action repeatedly does not crash the application or corrupt the trip state.

## Test status

Manually tested by the team.

## Expected

The application should remain stable.

## Result

**EVIDENCE PENDING**

---

# 27. Test Case QA-022 – Repeated Editing

## Objective

Verify that users can make multiple changes to a generated trip.

## Relevant interface

The application supports actions such as:

- cheaper hotel
- nothing before 09:00
- add a museum
- one more day
- custom natural-language changes

## Expected

Repeated edits should preserve the remaining plan where possible.

## Result

**PARTIAL / additional evidence recommended**

---

# 28. Test Case QA-023 – Provider Failure Behaviour

## Objective

Verify that one unavailable external provider does not cause the entire application to fail.

## Expected

The application should:

- show understandable failure information
- continue with remaining functionality where possible
- avoid exposing raw technical errors as the primary user message

## Current evidence

The architecture and planner include provider separation and fallback behaviour.

However, deliberate failure injection should be documented separately.

## Result

**PARTIAL**

---

# 29. Test Case QA-024 – No External AI Key

## Objective

Verify that the application can still provide core planning functionality without an external AI key.

## Actual

The built-in planner supports common requests independently of external AI configuration.

## Evidence

Bergen/Flåm and Oslo planning flows.

## Result

**PASS**

---

# 30. Test Case QA-025 – No False Booking Confirmation

## Objective

Verify that TripWeaver does not represent a suggestion as a confirmed booking.

## Actual

Items appear with states such as:

> To do

The application also tells users that availability and opening hours must be confirmed with the provider.

## Result

**PASS**

---

# 31. Test Case QA-026 – Cost Honesty

## Objective

Verify that estimated prices are presented as estimates.

## Actual

TripWeaver explicitly states:

> Prices are estimates unless marked live.

## Result

**PASS**

---

# 32. Test Case QA-027 – Weather Confidence

## Objective

Verify that weather confidence is communicated appropriately.

## Observed examples

TripWeaver uses wording such as:

- Typical for the season
- Rough outlook
- Too far ahead for a forecast
- very low confidence

## Evaluation

The system avoids displaying all weather information as equally reliable.

## Result

**PASS**

---

# 33. Bug and Issue Findings

Testing identified several important areas for improvement.

## BUG-001 – Natural-language passenger interpretation

During one Tromsø planning test, the request included:

> with my partner

but the UI displayed:

`1 traveller`

This indicates that natural-language interpretation of group size may not always correctly infer two travellers.

### Severity

Medium.

### Recommended action

Improve natural-language extraction or require explicit traveller confirmation.

---

## BUG-002 – Natural-language duration interpretation

During the same test, the request stated:

> Five days in Tromsø

while the form displayed:

`Days: 4`

### Severity

Medium.

### Recommended action

Check parser logic for written duration expressions.

---

# 34. QA Risk Assessment

## External API availability

Risk:

External services may be unavailable or rate-limited.

Mitigation:

- provider separation
- fallback behaviour
- built-in planner
- clear error handling

---

## Future transport schedules

Risk:

Official timetables may not yet exist.

Mitigation:

TripWeaver labels substitute-day transport information clearly.

---

## Future weather

Risk:

A genuine forecast may not exist far in advance.

Mitigation:

Use seasonal/historical information and label it accordingly.

---

## AI hallucination

Risk:

AI may generate incorrect travel claims.

Mitigation:

Structured providers are used for factual data and AI is not treated as the sole source of truth.

---

# 35. Evidence Directory

QA screenshots should be stored in:

```text
docs/testing/evidence/
```

Current evidence includes:

```text
AI-model.jpeg
prosess-updatering.png
reisemuligheter.png
søker-opp-steder.png
```

Recommended additional evidence:

```text
bergen-flam-itinerary.png
oslo-itinerary.png
empty-input.png
invalid-days.png
repeated-action.png
provider-failure.png
```

---

# 36. Remaining QA Work

Before final submission, the highest-priority remaining QA tasks are:

1. capture screenshots or logs for negative input tests
2. intentionally simulate at least one provider failure
3. verify repeated plan editing
4. confirm parser fixes or document known limitations for traveller count and duration
5. update `EVIDENCE PENDING` tests after evidence has been captured

---

# 37. Overall QA Result

The core TripWeaver Norway MVP has been successfully tested across multiple realistic trip-planning scenarios.

Validated areas include:

- trip creation
- itinerary generation
- multiple destinations
- activities
- weather
- daylight
- transport
- maps
- budget handling
- source transparency
- built-in planning
- optional AI planning
- AI-assisted research
- complex natural-language requests

The strongest remaining QA gap is formal evidence for negative/error scenarios and deliberate external-provider failure testing.

Overall status:

> **CORE MVP: PASS**

> **NEGATIVE TEST EVIDENCE: PARTIAL**

> **PROVIDER FAILURE TESTING: PARTIAL**

---

**End of TripWeaver Norway – QA Test Report v1.0**

---

## QA integration update – 10 December 2026

Current reproducible baseline: 75 automated tests, 71 pass, 4 fail on Node 22.16.0; Node 24 and final release retest pending. See [integrated QA report](integrated-qa-report.md) and [manual browser results](manual-browser-report.md). The older 87-test statement and references to absent test files are historical and not verified on main. The browser results supply new evidence for empty/short input, repeated clicks, itinerary, refinement, save/reopen/delete, keyboard and focus; cost breakdown, layout switch, offline message and accessibility remain partial. Earlier provider-outage evidence is separate from the simulated tests. Historical Grok evidence is not a new API run. Original screenshot links not found in the tree remain pending; separate QA evidence package is available.
