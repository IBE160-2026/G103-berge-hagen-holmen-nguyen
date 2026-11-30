---
title: "TripWeaver Norway – Product Requirements Document"
version: "1.1"
status: "Updated delivery baseline – ready for group review"
updated: "2026-11-30"
course: "IBE160 – Programmering med KI"
team: "G103 – Team Alpha Omega"
product: "TripWeaver Norway"
---

# Product Requirements Document (PRD)

# TripWeaver Norway

**AI-Assisted Travel Planning Platform for Norway**

| Document control       | Value                                                  |
| ---------------------- | ------------------------------------------------------ |
| Course                 | IBE160 – Programmering med KI, Autumn 2026             |
| Team                   | G103 – Team Alpha Omega                                |
| Version                | **1.1**                                                |
| Updated                | **30 November 2026**                                   |
| Status                 | **Updated delivery baseline – ready for group review** |
| Product                | **TripWeaver Norway**                                  |
| Previous PRD           | TripWeaver AI PRD v1.0                                 |
| Current implementation | TripWeaver Norway MVP                                  |
| Repository             | G103-berge-hagen-holmen-nguyen                         |

> **Document purpose:** This PRD defines the requirements for the TripWeaver Norway version that the group intends to deliver in IBE160. It replaces the broader course-delivery scope in PRD v1.0 while preserving the long-term TripWeaver AI vision as a future roadmap.

> **Important scope decision:** The course project focuses on a working, testable travel-planning application. Direct booking, payments and universal multi-provider booking are not required for the current MVP.

---

# 1. Executive Summary

TripWeaver Norway is a web-based travel planning application designed to help users explore destinations and organise trips in Norway from one central interface.

Travel planning normally requires information from several different services, including weather forecasts, maps, public transportation, flights, accommodation, routes, activities and cost information.

TripWeaver Norway reduces this fragmentation by collecting relevant information and combining it with a planning engine.

The MVP focuses on:

- destination exploration
- trip creation
- itinerary planning
- weather and travel conditions
- maps and routing
- public transportation
- flight information
- accommodation information
- cost awareness
- saved trips
- external travel-data integrations

Artificial intelligence may support parts of the planning process, but the system must remain useful without depending entirely on an LLM.

The current objective is not to create a complete booking platform.

The goal is to demonstrate that several useful travel-planning services can be combined into one coherent and understandable application.

---

# 2. Problem Statement

Planning a trip is fragmented.

Travellers often use separate applications for:

- destinations
- weather
- maps
- driving routes
- public transportation
- flights
- hotels
- activities
- travel costs
- itinerary planning

The user must manually combine information from these services.

This creates several problems:

1. Information is spread between different applications.
2. Travel times may not be considered when building an itinerary.
3. Weather may make planned activities unsuitable.
4. Information from different sources may have different levels of reliability.
5. Users may spend significant time organising information instead of planning the actual experience.
6. Estimated information can easily be confused with verified real-world information.

### Core problem statement

**Travellers need a simple way to combine destinations, travel information and itinerary planning without manually coordinating several independent services.**

---

# 3. Product Vision

The long-term TripWeaver vision is:

> **Describe the trip you want, and TripWeaver helps organise how it could realistically happen.**

The IBE160 version does not attempt to implement the entire long-term vision.

TripWeaver Norway instead establishes the foundation:

**Explore → Plan → Check conditions → Understand transport → Review trip**

Future versions may extend this foundation with deeper conversational AI, more international destinations and authorised booking integrations.

---

# 4. Product Goals

| ID   | Goal                                        | Success indicator                                                                                |
| ---- | ------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| G-01 | Centralise travel planning                  | Core destination, route, weather and trip information is available through one application.      |
| G-02 | Create understandable trip plans            | The user can create and inspect an organised trip.                                               |
| G-03 | Use real travel information where practical | External provider data is integrated without presenting uncertain information as confirmed fact. |
| G-04 | Support realistic planning                  | Routes, travel conditions and time information can influence planning.                           |
| G-05 | Keep users in control                       | Trip information can be reviewed and changed by the user.                                        |
| G-06 | Fail safely                                 | External API or optional AI failures do not crash the complete application.                      |
| G-07 | Create a reproducible student project       | A reviewer can understand, run and evaluate the application using the repository documentation.  |
| G-08 | Make development traceable                  | Requirements can be connected to stories, code, commits, tests and AI-development evidence.      |

---

# 5. Non-Goals

The following functionality is explicitly outside the required IBE160 MVP.

TripWeaver Norway does **not** need to:

- purchase airline tickets
- book hotels directly
- process payments
- automatically create reservations
- guarantee airline or hotel prices
- guarantee live availability
- coordinate several purchases into one transaction
- cancel or modify existing reservations automatically
- provide a social network for travellers
- implement traveller-to-traveller messaging
- replace airline, hotel or public-transport booking systems

External booking links or handoffs may be provided, but TripWeaver must not claim that something has been booked unless an external provider has actually confirmed it.

---

# 6. Target Users

## 6.1 Primary users

The primary target group is people planning holidays and short trips in Norway.

Example users include:

- students
- young adults
- couples
- families
- solo travellers
- international visitors

These users may know roughly where they want to travel but may not know:

- what to do
- what the weather will be like
- how to travel between places
- how long routes take
- what transportation is available
- how to organise the trip

## 6.2 Secondary users

Secondary users include:

- road-trip travellers
- frequent travellers
- travellers visiting several Norwegian destinations
- users seeking destination inspiration

---

# 7. Representative User Journey

## UJ-01 – Plan a Norwegian trip

**Persona:** Nora, 24, wants to spend four days in Bergen.

Nora wants to see attractions, understand the expected weather and find out how transportation works around the destination.

### Journey

**Step 1 – Explore**

Nora searches for or selects Bergen.

TripWeaver displays destination information.

**Step 2 – Create trip**

Nora selects travel dates and creates a trip.

**Step 3 – Plan**

TripWeaver organises relevant trip information and itinerary elements.

**Step 4 – Conditions**

Nora checks expected weather and travel conditions.

**Step 5 – Transportation**

She reviews routes and available transportation information.

**Step 6 – Trip overview**

TripWeaver displays the organised trip information in one place.

**Step 7 – Save**

Nora saves the trip and can return to it later.

---

# 8. Course Delivery Scope

| Capability                       | Course scope                          |
| -------------------------------- | ------------------------------------- |
| Destination exploration          | **Committed**                         |
| Trip creation                    | **Committed**                         |
| Trip overview                    | **Committed**                         |
| Itinerary planning               | **Committed**                         |
| Weather information              | **Committed**                         |
| Maps                             | **Committed**                         |
| Route information                | **Committed**                         |
| Transportation information       | **Committed**                         |
| Flight information               | **Committed as information/research** |
| Accommodation information        | **Committed as information/research** |
| Cost estimation                  | **Committed where data is available** |
| Save and reopen trips            | **Committed**                         |
| Responsive interface             | **Committed**                         |
| Error handling                   | **Committed**                         |
| Demo/fallback behaviour          | **Committed**                         |
| Natural-language AI assistant    | **Conditional / enhancement**         |
| Conversational itinerary editing | **Conditional / enhancement**         |
| Direct booking                   | **Post-course**                       |
| Payments                         | **Post-course**                       |
| Universal booking platform       | **Post-course**                       |
| Traveller social features        | **Post-course**                       |

This table replaces the previous `Pending` scope decisions.

---

# 9. Requirement Conventions

Requirements use stable IDs.

Priorities:

| Priority     | Meaning                                                          |
| ------------ | ---------------------------------------------------------------- |
| **P0**       | Required for the core IBE160 MVP                                 |
| **P1**       | Important but not essential to the main end-to-end demonstration |
| **P2**       | Enhancement or future functionality                              |
| **Deferred** | Explicitly outside the current course delivery                   |

Requirement states:

`Proposed → In progress → Implemented → Verified`

A requirement should only be marked **Verified** when supporting test evidence exists.

---

# 10. Functional Requirements

## 10.1 Destination and Trip Creation – EP-01

| ID     | Priority | Requirement                      | Acceptance criteria                                                                           |
| ------ | -------- | -------------------------------- | --------------------------------------------------------------------------------------------- |
| FR-001 | P0       | Create a new trip                | A user can create a trip using destination and travel information.                            |
| FR-002 | P0       | Select destination               | A valid destination can be selected and displayed in the trip.                                |
| FR-003 | P0       | Select travel dates              | Start/end date or equivalent trip duration is stored with the trip.                           |
| FR-004 | P0       | Validate essential trip input    | Missing or invalid required information produces understandable feedback rather than a crash. |
| FR-005 | P1       | Support additional preferences   | Travel preferences can be included where supported by the planner.                            |
| FR-006 | P2       | Natural-language request parsing | If enabled, a free-text request can be converted into structured trip information.            |

---

# 11. Destination Research – EP-02

| ID     | Priority | Requirement                                | Acceptance criteria                                                                           |
| ------ | -------- | ------------------------------------------ | --------------------------------------------------------------------------------------------- |
| FR-007 | P0       | Explore destinations                       | Users can browse or access destination information.                                           |
| FR-008 | P0       | Display destination details                | Available information about a selected destination is displayed clearly.                      |
| FR-009 | P0       | Distinguish uncertain information          | Estimated or external information must not be presented as provider-confirmed fact.           |
| FR-010 | P1       | Provide supporting destination information | Relevant information from external or local data sources can supplement the destination page. |

Possible implementation areas include:

`public/js/pages/explore.js`

`public/js/pages/destination.js`

`server/planner/destinations.js`

`server/planner/catalog.js`

`server/providers/wiki.js`

---

# 12. Weather and Conditions – EP-03

| ID     | Priority | Requirement                     | Acceptance criteria                                                                                  |
| ------ | -------- | ------------------------------- | ---------------------------------------------------------------------------------------------------- |
| FR-011 | P0       | Display destination weather     | Available forecast information is shown for the selected destination.                                |
| FR-012 | P0       | Handle unavailable weather data | A failed weather request produces a useful error/fallback state instead of crashing the application. |
| FR-013 | P1       | Display relevant conditions     | Additional travel conditions or weather information may be shown where data is available.            |
| FR-014 | P1       | Communicate uncertainty         | Forecasts must not be presented as guaranteed future conditions.                                     |

Implementation areas include:

`public/js/pages/conditions.js`

`server/providers/met.js`

`server/providers/openmeteo.js`

`server/providers/noaa.js`

`server/lib/solar.js`

---

# 13. Maps and Routing – EP-04

| ID     | Priority | Requirement                         | Acceptance criteria                                                                                   |
| ------ | -------- | ----------------------------------- | ----------------------------------------------------------------------------------------------------- |
| FR-015 | P0       | Display geographic information      | Relevant destinations or locations can be displayed geographically.                                   |
| FR-016 | P0       | Display routes                      | Where route data is available, the application can present route information between relevant points. |
| FR-017 | P1       | Provide travel distance or duration | Available route information can include approximate distance or travel duration.                      |
| FR-018 | P0       | Handle route-service failure        | A routing failure does not crash the full trip experience.                                            |

Implementation areas include:

`public/js/map.js`

`server/providers/osm.js`

`server/providers/osrm.js`

---

# 14. Transportation and Flights – EP-05

| ID     | Priority | Requirement                        | Acceptance criteria                                                                      |
| ------ | -------- | ---------------------------------- | ---------------------------------------------------------------------------------------- |
| FR-019 | P0       | Display transportation information | Available public-transport information can be displayed to the user.                     |
| FR-020 | P0       | Display flight-related information | Available aviation information can support trip planning.                                |
| FR-021 | P0       | Avoid false booking claims         | Flight or transport information must not be shown as booked unless confirmed externally. |
| FR-022 | P1       | Connect transportation to planning | Available transport information may support understanding of travel between locations.   |

Implementation areas include:

`public/js/pages/transport.js`

`public/js/pages/flights.js`

`server/providers/entur.js`

`server/providers/avinor.js`

---

# 15. Accommodation – EP-06

| ID     | Priority | Requirement                               | Acceptance criteria                                                                       |
| ------ | -------- | ----------------------------------------- | ----------------------------------------------------------------------------------------- |
| FR-023 | P1       | Display accommodation-related information | The user can access accommodation information where supported.                            |
| FR-024 | P1       | Support external handoff                  | A genuine external link may be provided where available.                                  |
| FR-025 | P0       | Do not invent availability                | Accommodation must not be described as available or booked without external confirmation. |

Implementation area:

`public/js/pages/stays.js`

Relevant external provider modules may be used where configured.

---

# 16. Planning and Itinerary – EP-07

| ID     | Priority | Requirement                      | Acceptance criteria                                                                                                      |
| ------ | -------- | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| FR-026 | P0       | Generate or organise a trip plan | The application can transform trip information into an organised plan.                                                   |
| FR-027 | P0       | Display trip itinerary           | The trip view presents itinerary information in a readable structure.                                                    |
| FR-028 | P0       | Preserve trip information        | Stored trip information remains available when reopened.                                                                 |
| FR-029 | P1       | Calculate estimated costs        | Where sufficient data is available, estimated costs can be shown.                                                        |
| FR-030 | P1       | Refine a trip                    | The planning engine can support changes or refinements where implemented.                                                |
| FR-031 | P1       | Detect planning problems         | Clearly detectable conflicts or missing planning information should result in warnings rather than fabricated solutions. |

Implementation areas include:

`server/planner/context.js`

`server/planner/engine.js`

`server/planner/schedule.js`

`server/planner/refine.js`

`server/planner/costs.js`

`server/planner/store.js`

`public/js/pages/planning.js`

`public/js/pages/trip.js`

`public/js/pages/trips.js`

---

# 17. Demo and Fallback Behaviour – EP-08

## FR-032 – External-service fallback

**Priority:** P0

If an optional external service is unavailable, the application must fail gracefully.

Acceptance criteria:

- the application remains running
- an understandable state or error is shown
- no false information is generated to replace unavailable external data
- unrelated parts of the application remain usable where possible

## FR-033 – Demo-mode capability

**Priority:** P0

The core application should remain demonstrable without requiring every optional external API or AI integration.

Acceptance criteria:

- optional missing API credentials do not prevent the core application from starting
- fallback or fixture data is clearly identifiable where used
- demo information is never labelled as live or confirmed data
- the primary planning flow can still be demonstrated

---

# 18. Business Rules

### BR-01 – Source honesty

Live data, forecasts, estimates, local data and AI-generated suggestions must be distinguishable where relevant.

### BR-02 – No invented availability

A place appearing in a search result or on a map does not prove that it is available or bookable.

### BR-03 – No fabricated confirmation

The application must never claim that a flight, hotel, activity or reservation is confirmed without evidence from the provider.

### BR-04 – User control

Suggestions do not automatically become purchases or reservations.

### BR-05 – Weather uncertainty

Forecasts describe expected conditions and must not be presented as guarantees.

### BR-06 – External service failure

A provider outage should result in a failure state or fallback rather than invented data.

### BR-07 – Secrets

API keys and credentials must not be committed to the repository.

### BR-08 – Transparent limitations

Features not implemented in the MVP must not be presented as completed functionality in project documentation.

---

# 19. AI Behaviour

AI is an optional supporting component of TripWeaver Norway rather than the sole source of application functionality.

Potential AI uses include:

- interpreting travel requests
- suggesting trip ideas
- suggesting itinerary changes
- explaining planning decisions
- providing alternatives
- summarising destination information

AI output must not be treated as authoritative real-time information.

### AI processing principle

Where AI is used:

**Request → structured interpretation → validation against available data → planning → presentation**

The application should prefer structured application logic for facts and constraints where practical.

AI should not independently invent:

- prices
- opening hours
- transport departures
- flight availability
- hotel availability
- booking confirmations

---

# 20. Non-Functional Requirements

| ID      | Category                    | Requirement                                                                                                                       |
| ------- | --------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| NFR-001 | Usability                   | The primary trip-planning workflow must be understandable without reading raw system output.                                      |
| NFR-002 | Responsive design           | Core pages should remain usable on representative desktop and mobile widths.                                                      |
| NFR-003 | Accessibility               | Important controls should use meaningful labels, keyboard support, visible focus and readable contrast.                           |
| NFR-004 | Reliability                 | Invalid input and external provider failures must not crash the complete application.                                             |
| NFR-005 | Transparency                | Estimates and uncertain external information must be clearly represented.                                                         |
| NFR-006 | Security                    | Secrets and API keys must not be included in committed source code.                                                               |
| NFR-007 | Maintainability             | Frontend, planner logic and external provider integrations should remain logically separated.                                     |
| NFR-008 | Reproducibility             | A new reviewer should be able to start the project by following the README.                                                       |
| NFR-009 | Performance                 | If a planning or provider request takes more than a short period, the interface should provide visible loading/progress feedback. |
| NFR-010 | Error handling              | User-facing errors should explain what failed where reasonably possible.                                                          |
| NFR-011 | External-service compliance | External data should be accessed using permitted APIs or services.                                                                |
| NFR-012 | Repository quality          | Generated caches, secrets, unnecessary binaries and unrelated files should not be included in the final repository.               |

---

# 21. Architecture Baseline

The implementation uses a modular web architecture.

## 21.1 Frontend

The frontend is primarily contained under:

`public/`

Important areas include:

- `public/index.html`
- `public/css/`
- `public/js/`
- `public/js/pages/`
- `public/js/map.js`
- `public/js/api.js`
- `public/js/ui.js`

The frontend is responsible for:

- navigation
- user interaction
- destination presentation
- planning views
- weather presentation
- maps
- transportation
- flight information
- accommodation information
- trip presentation

---

## 21.2 Backend

The backend is primarily contained under:

`server/`

The Node.js server coordinates application requests and provides access to planner and provider functionality.

Primary entry point:

`server/server.js`

Responsibilities include:

- serving application resources
- receiving application requests
- coordinating planner functionality
- requesting external information
- returning normalised information to the frontend
- handling configuration and errors

---

## 21.3 Planning Layer

Core planning functionality is located under:

`server/planner/`

Current modules include areas such as:

- booking/handoff logic
- catalog information
- trip context
- costs
- destinations
- planning engine
- parsing
- refinement
- scheduling
- trip storage

The planning layer keeps core trip logic separate from external provider-specific logic.

---

## 21.4 Provider Layer

External integrations are located under:

`server/providers/`

Provider modules currently exist for areas including:

- Avinor
- Entur
- MET
- Open-Meteo
- NOAA
- OpenStreetMap-related functionality
- OSRM routing
- Norges Bank
- Wikipedia
- optional Google/search functionality
- optional LLM functionality

The existence of a provider module does not automatically mean every provider is fully configured or verified for the course demonstration.

---

# 22. Data Flow

Typical data flow:

**User**

↓

**Frontend page**

↓

**Frontend API module**

↓

**Node.js backend**

↓

**Planner and/or provider**

↓

**External API or local planning logic**

↓

**Normalised backend response**

↓

**Frontend**

↓

**User**

External provider failures should be isolated so they do not unnecessarily stop unrelated application functionality.

---

# 23. Data Storage

The application currently includes a trip storage layer.

Relevant implementation:

`server/planner/store.js`

Saved-trip functionality should support:

- storing trip information
- retrieving a trip
- reopening previously created trips

The MVP does not require a full user-account system unless the group separately decides to implement one.

Local development data must not be confused with production-grade persistence.

---

# 24. External Services

External providers can improve the usefulness of TripWeaver, but they introduce risk.

Possible provider areas include:

| Area                    | Example implementation  |
| ----------------------- | ----------------------- |
| Weather                 | MET / Open-Meteo / NOAA |
| Public transport        | Entur                   |
| Aviation                | Avinor                  |
| Mapping                 | OpenStreetMap           |
| Routing                 | OSRM                    |
| Currency                | Norges Bank             |
| Destination information | Wikipedia               |
| AI                      | Optional LLM provider   |

For each provider, documentation should record whether it is:

- live
- optional
- fallback
- demo/fixture
- not currently configured

---

# 25. Risks and Mitigations

| ID   | Risk                                     | Impact                                | Mitigation                                                               |
| ---- | ---------------------------------------- | ------------------------------------- | ------------------------------------------------------------------------ |
| R-01 | External API unavailable                 | Missing travel information            | Show error/fallback and keep other functionality running.                |
| R-02 | API limits or cost                       | Demo becomes unreliable               | Prefer free/permitted services and provide fallback behaviour.           |
| R-03 | AI hallucination                         | Incorrect trip information            | Separate AI suggestions from external facts and validate where possible. |
| R-04 | Weather changes                          | Plan becomes outdated                 | Communicate forecast uncertainty.                                        |
| R-05 | Scope becomes too large                  | Core functionality remains unfinished | Keep booking/payment/social features outside course scope.               |
| R-06 | Secrets committed                        | Security problem                      | Use `.env.example` and ignore real `.env` files.                         |
| R-07 | Repository contains cache/binaries       | Poor repository quality               | Exclude generated cache and unnecessary runtime files.                   |
| R-08 | PRD diverges from application            | Poor traceability                     | Update PRD and decision log when implementation changes.                 |
| R-09 | Too much dependence on external services | Demo may fail                         | Maintain a useful local planning core and fallback path.                 |

---

# 26. Success Metrics

## SM-01 – Core journey

The primary trip-planning journey can be completed from start to trip overview.

## SM-02 – Error safety

The application does not crash during the documented external-provider failure tests.

## SM-03 – Information integrity

No test scenario displays an external suggestion as a confirmed reservation without provider evidence.

## SM-04 – Reproducibility

A reviewer can start the application using the README on a clean environment.

## SM-05 – Security

No real API keys or passwords are present in the submitted repository.

## SM-06 – Planning response

The user receives either a result or visible loading/progress feedback during longer operations.

## SM-07 – Documentation traceability

Core requirements have links to implementation files and relevant test evidence.

---

# 27. Epics

| Epic  | Scope                                       |
| ----- | ------------------------------------------- |
| EP-01 | Destination and trip creation               |
| EP-02 | Destination research                        |
| EP-03 | Weather and conditions                      |
| EP-04 | Maps and routing                            |
| EP-05 | Transportation and flights                  |
| EP-06 | Accommodation                               |
| EP-07 | Planning, itinerary and saved trips         |
| EP-08 | Reliability, fallback and technical quality |

---

# 28. User Stories

## US-001 – Create a trip

**As a traveller, I want to create a trip with a destination and dates so that I can organise my journey in one place.**

Linked requirements:

FR-001, FR-002, FR-003, FR-004

Acceptance:

Given valid trip information, when the user creates the trip, then TripWeaver stores and displays the trip.

---

## US-002 – View destination conditions

**As a traveller, I want to see expected weather at my destination so that I can prepare for the conditions.**

Linked requirements:

FR-011, FR-012, FR-014

Acceptance:

Given a destination with available forecast data, when the conditions page is opened, then weather information is displayed.

If the provider fails, the application displays an understandable fallback/error state.

---

## US-003 – Understand a route

**As a traveller, I want to understand where destinations are and how I can travel between places so that I can create a realistic trip.**

Linked requirements:

FR-015, FR-016, FR-017, FR-018

---

## US-004 – Review transport

**As a traveller, I want transportation information so that I can understand how to move during my trip.**

Linked requirements:

FR-019, FR-020, FR-021

---

## US-005 – Review my trip

**As a traveller, I want one organised trip overview so that I do not need to keep my itinerary in several different applications.**

Linked requirements:

FR-026, FR-027, FR-028

---

## US-006 – External provider failure

**As a user, I want the application to explain when external information is unavailable so that I know what happened instead of seeing incorrect information.**

Linked requirements:

FR-012, FR-018, FR-032, NFR-004, NFR-010

---

# 29. Verification and Test Plan

| Test ID | Scenario                     | Requirements     | Expected result                                                   |
| ------- | ---------------------------- | ---------------- | ----------------------------------------------------------------- |
| T-001   | Create valid trip            | FR-001–004       | Trip is created and displayed.                                    |
| T-002   | Missing essential trip input | FR-004           | User receives clear validation feedback.                          |
| T-003   | Open destination             | FR-007–010       | Destination information is displayed.                             |
| T-004   | Weather request works        | FR-011           | Forecast is presented.                                            |
| T-005   | Weather provider failure     | FR-012, FR-032   | Application remains running and shows fallback/error.             |
| T-006   | Display map                  | FR-015           | Relevant geographic information is shown.                         |
| T-007   | Route request                | FR-016–018       | Route is shown or failure is handled clearly.                     |
| T-008   | Transport information        | FR-019           | Available transport information is presented.                     |
| T-009   | Flight information           | FR-020–021       | Flight information is presented without false booking claims.     |
| T-010   | Save and reopen trip         | FR-028           | Saved trip can be reopened.                                       |
| T-011   | Invalid/repeated actions     | NFR-004          | No crash or corrupted trip state.                                 |
| T-012   | Mobile/keyboard check        | NFR-002–003      | Core interface remains usable.                                    |
| T-013   | Clean-machine startup        | NFR-006, NFR-008 | Reviewer can start application using README.                      |
| T-014   | No optional API credentials  | FR-033           | Core application can still be demonstrated.                       |
| T-015   | AI-generated change review   | G-08             | Team records evaluation/correction of at least one AI suggestion. |

Test evidence should record:

**date → environment → input → expected → actual → pass/fail → requirement → commit/PR**

Tests must not be marked as passed before they are actually executed.

---

# 30. Traceability

Current implementation evidence includes the TripWeaver Norway MVP integration.

| Requirement area | Implementation examples                                             | Development evidence |
| ---------------- | ------------------------------------------------------------------- | -------------------- |
| Destination      | `pages/destination.js`, `planner/destinations.js`                   | MVP integration      |
| Weather          | `pages/conditions.js`, `providers/met.js`, `providers/openmeteo.js` | MVP integration      |
| Maps/routes      | `map.js`, `providers/osm.js`, `providers/osrm.js`                   | MVP integration      |
| Transport        | `pages/transport.js`, `providers/entur.js`                          | MVP integration      |
| Flights          | `pages/flights.js`, `providers/avinor.js`                           | MVP integration      |
| Planning         | `planner/engine.js`, `planner/schedule.js`                          | MVP integration      |
| Costs            | `planner/costs.js`                                                  | MVP integration      |
| Trips            | `pages/trip.js`, `pages/trips.js`, `planner/store.js`               | MVP integration      |
| Backend          | `server/server.js`                                                  | MVP integration      |

Current Git evidence includes:

**Commit:** `427836d` – `feat: add TripWeaver Norway MVP`

**Pull Request:** PR #5

Further development should use smaller commits and, where practical, requirement/story IDs in commit or PR descriptions.

Example:

`feat(FR-012): handle unavailable weather provider`

---

# 31. Development Process and AI Evidence

AI-assisted programming is part of the IBE160 development process.

The team should retain representative evidence showing:

- the original task or prompt
- the AI suggestion
- the team's evaluation
- what was accepted
- what was modified
- what was rejected
- why the decision was made
- relevant commit/PR
- test result

The purpose is not to store every AI conversation.

The purpose is to demonstrate that the team made decisions and reviewed generated work rather than accepting AI output without evaluation.

---

# 32. Deviations From the Original Vision

The original SimpleTravel and TripWeaver AI concepts were broader than the final MVP.

Earlier concepts included:

- universal international travel planning
- conversational AI as the central interface
- direct bookings
- coordinated multi-provider purchases
- payments
- live availability
- advanced event discovery
- traveller social features
- automatic booking changes

During implementation the group reduced the scope.

The delivered project focuses on **TripWeaver Norway** and prioritises:

- a working application
- Norwegian destination information
- weather
- transportation
- maps
- routes
- aviation information
- accommodation research
- itinerary planning
- trip storage
- modular provider integrations

This reduction is intentional.

The project prioritises a smaller working and testable system over a larger set of incomplete features.

The broader TripWeaver AI concept remains a possible long-term roadmap rather than a claim about the current application.

---

# 33. Decisions

| Decision                | Final course decision                              |
| ----------------------- | -------------------------------------------------- |
| D-01 Product            | TripWeaver Norway                                  |
| D-02 Course scope       | Working travel-planning MVP                        |
| D-03 Backend            | Node.js server architecture                        |
| D-04 Frontend           | Browser-based frontend under `public/`             |
| D-05 Maps/routing       | OSM/OSRM-based modules                             |
| D-06 Weather            | Existing weather provider modules                  |
| D-07 Direct booking     | Not part of course MVP                             |
| D-08 Payments           | Not part of course MVP                             |
| D-09 Accounts           | Not required for MVP unless separately implemented |
| D-10 Saved trips        | Included through current storage approach          |
| D-11 AI                 | Optional supporting capability                     |
| D-12 Demo/fallback      | Required                                           |
| D-13 Repository process | Small commits and PRs preferred for remaining work |

---

# 34. Definition of Ready

A story is ready when:

- the user value is understood
- linked requirements are identified
- acceptance criteria are observable
- important dependencies are known
- a suitable test approach exists

---

# 35. Definition of Done

A story is done when:

- the functionality works in the running application
- acceptance criteria are satisfied
- relevant tests have been performed
- failure paths have been considered
- AI-generated code has been reviewed
- secrets and security concerns have been checked
- documentation has been updated where necessary
- relevant commit/PR evidence exists

---

# 36. Document Change Log

| Version | Date            | Change                                                                                                                                                                                                                                                      |
| ------- | --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1.0     | 4 Nov 2026      | Original TripWeaver AI planning baseline                                                                                                                                                                                                                    |
| **1.1** | **30 Nov 2026** | Reworked PRD around the implemented TripWeaver Norway MVP; locked course scope; moved direct booking and payments to post-course roadmap; documented actual architecture direction, fallback requirements, success metrics and implementation traceability. |

---

# 37. Final Delivery Principle

The TripWeaver Norway course submission should be judged on what the application demonstrably does.

Documentation must therefore remain aligned with the implementation.

The project should not claim functionality that is only part of the long-term vision.

The final MVP should provide a coherent, reproducible and testable travel-planning experience while clearly communicating the difference between:

**real external information, estimates, forecasts, fallback data and AI-generated suggestions.**

---

**End of TripWeaver Norway PRD v1.1**
