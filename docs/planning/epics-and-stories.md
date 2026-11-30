---
title: "TripWeaver Norway – Epics and User Stories"
version: "1.0"
status: "Current implementation baseline"
updated: "2026-11-30"
course: "IBE160 – Programmering med KI"
team: "G103 – Team Alpha Omega"
product: "TripWeaver Norway"
---

# TripWeaver Norway – Epics and User Stories

## 1. Purpose

This document breaks the TripWeaver Norway PRD into epics and user stories that can be connected to implementation, commits, pull requests and tests.

The goal is to create traceability:

**PRD requirement → Epic → User Story → Code → Commit/PR → Test**

The stories describe the TripWeaver Norway MVP that the group is actually delivering.

---

# 2. Epic Overview

| Epic  | Name                       | Main requirements |
| ----- | -------------------------- | ----------------- |
| EP-01 | Trip Creation              | FR-001–006        |
| EP-02 | Destination Exploration    | FR-007–010        |
| EP-03 | Weather and Conditions     | FR-011–014        |
| EP-04 | Maps and Routing           | FR-015–018        |
| EP-05 | Transportation and Flights | FR-019–022        |
| EP-06 | Accommodation              | FR-023–025        |
| EP-07 | Planning and Saved Trips   | FR-026–031        |
| EP-08 | Reliability and Fallback   | FR-032–033        |

---

# 3. EP-01 – Trip Creation

## Goal

Allow a traveller to create a trip using destination and travel information.

---

## US-001 – Create a trip

**As a traveller, I want to create a trip so that I can organise my travel information in one place.**

### Linked requirements

- FR-001
- FR-002
- FR-003

### Acceptance Criteria

**Given** the user provides valid destination and travel information,  
**when** the user creates a trip,  
**then** the application creates and displays the trip.

### Implementation

Possible implementation areas:

- `public/js/pages/planning.js`
- `public/js/pages/trip.js`
- `server/planner/context.js`
- `server/planner/engine.js`

### Test

- T-001 – Create valid trip

### Status

**Implemented / verify with test evidence**

---

## US-002 – Validate required trip information

**As a traveller, I want clear feedback when important information is missing so that I can correct my trip before continuing.**

### Linked requirements

- FR-004

### Acceptance Criteria

**Given** required trip information is missing or invalid,  
**when** the user attempts to continue,  
**then** the application shows understandable feedback and does not crash.

### Implementation

- `server/planner/parse.js`
- `server/planner/context.js`
- frontend planning validation

### Test

- T-002 – Missing essential trip input

### Status

**Requires verification**

---

## US-003 – Add travel preferences

**As a traveller, I want to include preferences in my trip so that the plan better reflects how I want to travel.**

### Linked requirements

- FR-005
- FR-006

### Acceptance Criteria

Where supported, preferences supplied by the user can influence the generated trip.

Natural-language interpretation is optional for the MVP and should not block the core planning flow.

### Status

**Partial / enhancement**

---

# 4. EP-02 – Destination Exploration

## Goal

Help the user discover and understand Norwegian destinations.

---

## US-004 – Explore destinations

**As a traveller, I want to browse destinations so that I can decide where I want to travel.**

### Linked requirements

- FR-007
- FR-008

### Acceptance Criteria

**Given** destination information is available,  
**when** the user opens the exploration view,  
**then** destinations and useful information are displayed.

### Implementation

- `public/js/pages/explore.js`
- `public/js/pages/destination.js`
- `server/planner/destinations.js`
- `server/planner/catalog.js`

### Test

- T-003 – Open destination

### Status

**Implemented / verify**

---

## US-005 – View destination details

**As a traveller, I want to view information about a destination so that I can decide whether it fits my trip.**

### Linked requirements

- FR-008
- FR-009
- FR-010

### Acceptance Criteria

The destination view presents available information clearly.

Information that is uncertain or externally sourced is not represented as a guaranteed fact.

### Implementation

- `public/js/pages/destination.js`
- `server/providers/wiki.js`
- `server/planner/destinations.js`

### Status

**Implemented / verify**

---

# 5. EP-03 – Weather and Conditions

## Goal

Give travellers useful weather and condition information for trip planning.

---

## US-006 – View weather

**As a traveller, I want to see the weather forecast for my destination so that I can plan appropriate activities and clothing.**

### Linked requirements

- FR-011
- FR-013
- FR-014

### Acceptance Criteria

**Given** forecast information is available,  
**when** the user views destination conditions,  
**then** the forecast is displayed clearly.

The system must not represent a forecast as guaranteed future weather.

### Implementation

- `public/js/pages/conditions.js`
- `server/providers/met.js`
- `server/providers/openmeteo.js`
- `server/providers/noaa.js`

### Test

- T-004 – Weather request works

### Status

**Implemented / verify**

---

## US-007 – Handle unavailable weather information

**As a traveller, I want the application to explain when weather data is unavailable so that I know the information could not be retrieved.**

### Linked requirements

- FR-012
- FR-032

### Acceptance Criteria

**Given** the weather provider fails,  
**when** the application requests forecast information,  
**then**:

- the application remains running
- an understandable error or fallback state appears
- no weather information is invented

### Test

- T-005 – Weather provider failure

### Status

**Needs explicit failure testing**

---

# 6. EP-04 – Maps and Routing

## Goal

Allow users to understand locations, routes and travel distance.

---

## US-008 – View locations on a map

**As a traveller, I want to see destinations on a map so that I can understand where they are located.**

### Linked requirements

- FR-015

### Implementation

- `public/js/map.js`
- `public/vendor/leaflet/`
- `server/providers/osm.js`

### Test

- T-006 – Display map

### Status

**Implemented / verify**

---

## US-009 – View a route

**As a traveller, I want to see a route between locations so that I can understand how to travel between them.**

### Linked requirements

- FR-016
- FR-017

### Acceptance Criteria

Where route data exists, the user can see relevant route, distance or travel-duration information.

### Implementation

- `public/js/map.js`
- `server/providers/osrm.js`

### Test

- T-007 – Route request

### Status

**Implemented / verify**

---

## US-010 – Handle routing failure

**As a traveller, I want the application to handle unavailable routing data so that one provider failure does not stop my whole trip.**

### Linked requirements

- FR-018
- FR-032

### Acceptance Criteria

A routing failure results in a controlled error state instead of an application crash.

### Test

- T-007 – Route request failure variant

### Status

**Needs failure testing**

---

# 7. EP-05 – Transportation and Flights

## Goal

Support travel planning with public-transport and aviation information.

---

## US-011 – View public transportation information

**As a traveller, I want public-transport information so that I can understand how I may travel during my trip.**

### Linked requirements

- FR-019
- FR-022

### Implementation

- `public/js/pages/transport.js`
- `server/providers/entur.js`

### Test

- T-008 – Transport information

### Status

**Implemented / verify**

---

## US-012 – View flight information

**As a traveller, I want flight-related information so that I can include aviation information in my trip planning.**

### Linked requirements

- FR-020
- FR-021

### Acceptance Criteria

Flight information may be displayed for planning.

The application must not imply that a flight has been booked simply because information about it is available.

### Implementation

- `public/js/pages/flights.js`
- `server/providers/avinor.js`

### Test

- T-009 – Flight information

### Status

**Implemented / verify**

---

# 8. EP-06 – Accommodation

## Goal

Allow travellers to consider accommodation as part of their trip.

---

## US-013 – View accommodation information

**As a traveller, I want to review accommodation information so that I can consider where to stay during my trip.**

### Linked requirements

- FR-023
- FR-024
- FR-025

### Acceptance Criteria

Available accommodation-related information can be displayed.

Where an external provider link exists, the user may be handed off to that provider.

TripWeaver must not claim that accommodation is available or booked without external confirmation.

### Implementation

- `public/js/pages/stays.js`
- relevant provider/handoff logic

### Status

**Implemented or partial – verify actual functionality**

---

# 9. EP-07 – Planning and Saved Trips

## Goal

Turn travel information into an organised trip and allow the user to return to it later.

---

## US-014 – Generate a trip plan

**As a traveller, I want TripWeaver to organise my travel information into a structured plan so that I do not have to organise everything manually.**

### Linked requirements

- FR-026
- FR-027

### Acceptance Criteria

A created trip can be presented as an organised itinerary or trip overview.

### Implementation

- `server/planner/engine.js`
- `server/planner/context.js`
- `server/planner/schedule.js`
- `public/js/pages/trip.js`

### Status

**Implemented / verify**

---

## US-015 – Save a trip

**As a traveller, I want my trip to be saved so that I can return to it later.**

### Linked requirements

- FR-028

### Acceptance Criteria

**Given** a trip has been created,  
**when** it is stored,  
**then** it can later be retrieved and shown again.

### Implementation

- `server/planner/store.js`
- `public/js/pages/trips.js`

### Test

- T-010 – Save and reopen trip

### Status

**Implemented / verify**

---

## US-016 – Estimate trip cost

**As a budget-conscious traveller, I want estimated trip costs so that I can understand approximately how expensive the trip may be.**

### Linked requirements

- FR-029

### Acceptance Criteria

Where sufficient data exists, TripWeaver can display estimated travel costs.

Estimated prices must not be presented as guaranteed booking prices.

### Implementation

- `server/planner/costs.js`

### Status

**Partial / verify**

---

## US-017 – Refine an existing trip

**As a traveller, I want to adjust parts of my trip so that I can improve the itinerary without starting over.**

### Linked requirements

- FR-030

### Implementation

- `server/planner/refine.js`
- `server/planner/engine.js`

### Status

**Partial / enhancement**

---

## US-018 – Warn about planning problems

**As a traveller, I want obvious planning problems to be identified so that I do not rely on an unrealistic itinerary.**

### Linked requirements

- FR-031
- BR-01
- BR-08

### Acceptance Criteria

Where the planning system can identify missing or conflicting information, it should show a warning rather than inventing a valid result.

### Status

**Requires dedicated test evidence**

---

# 10. EP-08 – Reliability and Fallback

## Goal

Ensure TripWeaver remains demonstrable when optional external services fail.

---

## US-019 – Continue when an external provider fails

**As a user, I want unrelated functionality to remain available when one provider fails so that I can continue using the application.**

### Linked requirements

- FR-032
- NFR-004
- NFR-010

### Acceptance Criteria

- provider failure does not crash the complete application
- the user receives understandable feedback
- missing information is not replaced with invented information

### Status

**Needs explicit testing**

---

## US-020 – Run without optional API keys

**As a reviewer, I want to start TripWeaver without every optional API key so that I can evaluate the core application reliably.**

### Linked requirements

- FR-033
- NFR-006
- NFR-008

### Acceptance Criteria

The core application starts without optional AI or commercial API credentials.

If fallback/demo information is used, it is clearly identified.

### Test

- T-014 – No optional API credentials

### Status

**Committed**

---

# 11. Technical Quality Story

## US-021 – Review AI-generated implementation

**As a development team, we want to review AI-generated code so that incorrect or unsafe suggestions are not accepted without evaluation.**

### Linked goals

- G-08
- NFR-007

### Acceptance Criteria

At least one documented development example contains:

- original task or prompt
- AI suggestion
- group evaluation
- accepted/rejected/modified decision
- reason
- resulting implementation
- test result

### Test/Evidence

- T-015
- AI development log

### Status

**Evidence required before submission**

---

# 12. Definition of Ready

A user story is ready when:

- the user benefit is clear
- relevant PRD requirement IDs are linked
- acceptance criteria can be observed
- dependencies are understood
- the team understands how the story can be tested

---

# 13. Definition of Done

A user story is done when:

- the feature works in the running application
- acceptance criteria have been checked
- relevant tests have been executed
- failures are fixed or documented
- AI-generated code has been reviewed
- documentation is updated where necessary
- implementation evidence exists in Git

---

# 14. Traceability Table

| Story  | Requirement    | Epic  | Implementation example          | Test          | Status          |
| ------ | -------------- | ----- | ------------------------------- | ------------- | --------------- |
| US-001 | FR-001–003     | EP-01 | `planning.js`, `engine.js`      | T-001         | Verify          |
| US-002 | FR-004         | EP-01 | `parse.js`, `context.js`        | T-002         | Verify          |
| US-004 | FR-007–008     | EP-02 | `explore.js`, `destinations.js` | T-003         | Verify          |
| US-006 | FR-011–014     | EP-03 | `conditions.js`, `met.js`       | T-004         | Verify          |
| US-007 | FR-012, FR-032 | EP-03 | provider error path             | T-005         | Test needed     |
| US-008 | FR-015         | EP-04 | `map.js`, `osm.js`              | T-006         | Verify          |
| US-009 | FR-016–017     | EP-04 | `osrm.js`                       | T-007         | Verify          |
| US-011 | FR-019         | EP-05 | `transport.js`, `entur.js`      | T-008         | Verify          |
| US-012 | FR-020–021     | EP-05 | `flights.js`, `avinor.js`       | T-009         | Verify          |
| US-014 | FR-026–027     | EP-07 | `engine.js`, `schedule.js`      | End-to-end    | Verify          |
| US-015 | FR-028         | EP-07 | `store.js`, `trips.js`          | T-010         | Verify          |
| US-019 | FR-032         | EP-08 | provider/backend error paths    | Failure tests | Test needed     |
| US-020 | FR-033         | EP-08 | configuration/fallback          | T-014         | Test needed     |
| US-021 | G-08           | EP-08 | AI process evidence             | T-015         | Evidence needed |

---

# 15. Current Git Evidence

The initial TripWeaver Norway MVP implementation is represented by:

**Commit:** `427836d`  
**Commit message:** `feat: add TripWeaver Norway MVP`

**Pull Request:** PR #5

This commit contains several stories at once because the MVP was integrated as a larger initial implementation.

This should not be hidden or rewritten.

Instead, future work should use smaller commits that are easier to trace.

Examples:

```text
fix(FR-012): handle weather provider failure
```

```text
test(FR-028): verify saved trip can be reopened
```

```text
docs(US-021): document AI code review decision
```

---

# 16. Future Git Workflow

For remaining work, the preferred workflow is:

```text
Requirement
    ↓
User Story
    ↓
Small implementation task
    ↓
Branch / commit
    ↓
Test
    ↓
PR / review
```

Example:

```text
FR-032
↓
US-019
↓
Handle provider failure
↓
phong/provider-error-handling
↓
fix(FR-032): add provider fallback
↓
T-005
```

This creates direct evidence of the development process.

---

# 17. Summary

The TripWeaver Norway MVP is divided into eight epics and a set of user stories covering:

- trip creation
- destinations
- weather
- maps
- routing
- transportation
- flights
- accommodation
- itinerary planning
- saved trips
- failure handling
- AI-assisted development quality

The stories connect the updated PRD to the actual codebase and provide a foundation for testing, commits and final traceability.

---

**End of TripWeaver Norway – Epics and User Stories v1.0**
