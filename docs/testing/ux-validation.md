---
title: "TripWeaver Norway – UX Validation Report"
version: "1.0"
status: "UX validation"
updated: "2026-11-30"
course: "IBE160 – Programmering med KI"
team: "G103 – Team Alpha Omega"
product: "TripWeaver Norway"
---

# TripWeaver Norway – UX Validation Report

## 1. Purpose

This document validates the user experience of the TripWeaver Norway MVP.

The purpose is to show that the interface supports the main travel-planning flow in a clear and understandable way.

The validation focuses on:

- navigation
- trip creation
- information hierarchy
- itinerary readability
- map integration
- progress feedback
- weather and uncertainty communication
- budget feedback
- AI configuration
- error and warning communication
- consistency
- accessibility considerations
- responsive design

This document complements:

- `docs/planning/ux-design.md`
- `docs/testing/functional-scope-validation.md`
- `docs/testing/qa-test-report.md`

---

# 2. UX Validation Method

The application was reviewed through realistic planning scenarios.

The tested flows included:

- Bergen and Flåm trip
- Oslo trip
- complex Southern Norway AI-assisted trip
- built-in planner
- external AI configuration
- trip research and generation
- itinerary review
- budget warnings
- maps
- weather
- transport information

The validation is based on observed behaviour in the running application.

---

# 3. Result Definitions

| Status           | Meaning                                                 |
| ---------------- | ------------------------------------------------------- |
| PASS             | UX behaviour was observed and considered understandable |
| PARTIAL          | Function works but could be improved                    |
| EVIDENCE PENDING | Additional testing or screenshots are needed            |
| N/A              | Not part of the current MVP                             |

---

# 4. UX Summary

| UX Area                     | Status           |
| --------------------------- | ---------------- |
| Main navigation             | PASS             |
| Trip planning form          | PASS             |
| Information hierarchy       | PASS             |
| Itinerary readability       | PASS             |
| Multi-day planning          | PASS             |
| Loading/progress feedback   | PASS             |
| Weather communication       | PASS             |
| Source transparency         | PASS             |
| Budget feedback             | PASS             |
| Maps                        | PASS             |
| AI configuration            | PASS             |
| AI research feedback        | PASS             |
| Warning messages            | PASS             |
| Responsive/mobile behaviour | EVIDENCE PENDING |
| Keyboard navigation         | EVIDENCE PENDING |
| Focus visibility            | EVIDENCE PENDING |
| Accessibility audit         | PARTIAL          |

---

# 5. Main Navigation

TripWeaver provides a persistent navigation structure.

Observed navigation items include:

- Plan
- Explore
- Flights
- Stays
- Transport
- Conditions
- My trips
- Settings

This provides clear separation between major travel-planning tasks.

The navigation labels use user-facing concepts rather than technical implementation terms.

For example:

`Conditions`

is used instead of exposing a weather API name.

## Result

**PASS**

---

# 6. Planning Interface

The planning screen provides a clear entry point for creating a trip.

Observed fields and controls include:

- free-text travel request
- start date
- number of days
- travellers
- budget
- currency
- Plan my trip action

The application also provides example prompts such as:

- Aurora week in Tromsø
- Fjords by train
- Lofoten with friends
- Oslo weekend

These examples reduce the effort required for a first-time user to understand how the planner should be used.

## Result

**PASS**

---

# 7. Natural-Language Input

The interface allows the user to describe the trip in natural language.

Example tested request:

> Four days in Bergen and Flåm in June, by train from Oslo; the Flåm Railway, a fjord cruise on the Nærøyfjord, a short hike when it is dry and seafood dinners. We prefer quiet places.

The system extracted:

- Bergen
- Flåm
- dates
- travellers
- budget
- activity preferences
- quiet-place preference

This reduces the need for users to complete many separate structured forms.

## Result

**PASS**

---

# 8. Information Hierarchy

The generated trip interface presents high-level information first.

Observed summary information includes:

- trip duration
- destinations
- date range
- travellers
- estimated price
- planner type

The interface then separates detailed information into areas such as:

- Itinerary
- Bookings
- Costs
- Hotels

This prevents the page from presenting every detail at the same visual level.

## Result

**PASS**

---

# 9. Multi-Day Itinerary Readability

The itinerary is divided by day.

Example:

```text
3 Jun
Thursday: Arrive in Bergen
```

followed by:

```text
4 Jun
Friday: Mountain hike
```

Each day includes relevant information such as:

- destination
- daylight
- weather
- time
- activity
- transport
- meals
- nearby ideas

This makes a complex trip easier to scan.

## Result

**PASS**

---

# 10. Activity Presentation

Activities are shown with understandable information.

Observed details include:

- activity name
- start/end time
- location
- walking or transport time
- weather suitability
- provider links
- details controls

Examples include:

- Mountain hike
- Fjord cruise
- Scenic train ride
- Sauna
- Museum visit
- Oslo Opera House

The combination of time, place and context makes the itinerary actionable.

## Result

**PASS**

---

# 11. Loading and Progress Feedback

Trip generation can involve several external services and may take time.

The interface provides visible progress feedback.

Observed steps include:

> Reading your request

> Researching your trip

> Searching the web

> Checking the weather for Stavanger

> Daylight in Stavanger

> Checking the weather for Kristiansand

This is strong UX behaviour because the user can see that the application is still working.

The interface does not appear frozen while research is taking place.

## Evidence

`docs/testing/evidence/prosess-updatering.webp`

## Result

**PASS**

---

# 12. AI Research Transparency

When the optional AI mode was used, the interface displayed which model was being used.

Observed:

> Grok · grok-4.3

and:

> Grok · grok-4.3, with web search

This makes AI usage visible instead of hiding it from the user.

The application also showed the individual research searches it was performing.

Examples included:

- challenging hikes
- wine tasting
- football matches
- kayaking
- diving
- jet skiing
- boxing events

## Evidence

`docs/testing/evidence/søker-opp-steder.webp`

`docs/testing/evidence/prosess-updatering.webp`

## Result

**PASS**

---

# 13. AI Configuration UX

The Settings interface provides dedicated configuration for an optional AI model.

Observed fields include:

- Provider
- Model
- Server address
- Server key
- Save
- Test

The interface also gives immediate feedback after testing the connection.

Observed message:

> Works: Local model · grok-4.3 answered

This reduces uncertainty during setup.

## Evidence

`docs/testing/evidence/AI-model.webp`

## Result

**PASS**

---

# 14. Built-In Planner Fallback

TripWeaver clearly communicates when the built-in planner is being used.

Observed message:

> Your request is read by the built-in planner. Add an AI key in Settings for unusual requests.

This is useful because the user understands that:

- the application can work without an external AI provider
- AI is optional
- some unusual requests may benefit from additional AI configuration

## Result

**PASS**

---

# 15. Weather UX

Weather information is integrated directly into each travel day.

Observed information includes:

- maximum temperature
- minimum temperature
- condition
- daylight
- forecast confidence or seasonal context

The application also distinguishes different levels of certainty.

Observed wording includes:

> Typical for the season

> Rough outlook

> Too far ahead for a forecast

This prevents uncertain weather information from looking more precise than it actually is.

## Result

**PASS**

---

# 16. Daylight Information

Daylight is especially useful for Norwegian travel planning.

TripWeaver includes information such as:

```text
daylight 04:21–22:53
```

and uses daylight information in activity planning.

For outdoor activities, the interface can indicate whether an activity fits within usable daylight.

This is relevant and practical information for the user.

## Result

**PASS**

---

# 17. Budget Feedback

The budget interface communicates problems clearly.

In the Bergen/Flåm test:

User budget:

`7,000 NOK`

Estimated cost:

`38,525–74,588 NOK`

The interface displayed:

> Over budget

and suggested actions including:

- Choose a cheaper hotel
- Drop fjord cruise
- One day shorter

This is better UX than only showing the price difference.

The application helps the user understand what can be changed.

## Result

**PASS**

---

# 18. Warning Communication

Warnings are visually separated from normal itinerary information.

Examples include:

- over-budget warning
- unavailable timetable information
- seasonal weather information
- activities that need provider confirmation

Warnings explain both:

1. what the problem is
2. what the user should do next

## Result

**PASS**

---

# 19. Transport UX

Transportation is integrated into the itinerary rather than presented as unrelated raw data.

Observed information includes:

- route
- departure time
- arrival time
- operator
- walking segments
- transfer information

For unpublished future timetables, TripWeaver explains that a similar available day was used.

This avoids confusing estimated transport information with confirmed schedules.

## Result

**PASS**

---

# 20. Source Transparency

The interface displays information sources.

Observed sources include:

- Open-Meteo
- MET Norway
- OpenStreetMap
- Entur
- Norges Bank

The application also includes statements such as:

> Prices are estimates unless marked live.

and:

> Opening hours and availability must be confirmed with each provider.

This helps users understand the limitations of the information shown.

## Result

**PASS**

---

# 21. Map UX

Generated trips include a Leaflet/OpenStreetMap map.

The map provides geographical context alongside the itinerary.

This is useful because users can understand:

- where places are
- how activities relate geographically
- travel distances
- route context

The map supplements the itinerary instead of replacing it.

## Result

**PASS**

---

# 22. Plan Modification

The user can modify an existing generated plan.

Observed quick actions include:

- Cheaper hotel
- Nothing before 9
- Add a museum
- One more day

The interface also provides a free-text change field.

Example instruction:

> Say what to change. Everything else stays where it is.

This communicates an important behaviour clearly: the application should modify the requested part without rebuilding the entire plan unnecessarily.

## Result

**PASS**

---

# 23. Saved Trip UX

The interface includes:

`My trips`

Generated trips can be reviewed later.

The home/planning interface also includes a Recent trips area.

An empty state was observed:

> No trips yet. Describe one above or start from an example.

This is a good empty-state message because it explains both the current state and the next action.

## Result

**PASS**

---

# 24. External Links

TripWeaver provides external links where useful.

Observed examples include:

- Official website
- Google Maps
- Tripadvisor
- GetYourGuide
- Viator
- Visit Norway
- Vy

These are labelled using recognisable service names.

This is clearer than generic labels such as:

`Click here`

## Result

**PASS**

---

# 25. Error Prevention

The interface attempts to prevent misleading user expectations.

Examples include:

- bookings marked as `To do`
- estimated prices identified as estimates
- unavailable future schedules clearly labelled
- weather confidence explained
- external availability must be confirmed

This reduces the risk that users interpret planning suggestions as confirmed reservations.

## Result

**PASS**

---

# 26. Visual Consistency

Observed screens use consistent visual patterns.

These include:

- rounded cards
- clear headings
- consistent buttons
- repeated itinerary-card structure
- consistent status labels
- consistent spacing
- shared navigation
- similar visual treatment for weather and activity information

The interface therefore appears as one application rather than several unrelated tools.

## Result

**PASS**

---

# 27. Typography and Readability

The interface uses strong visual hierarchy.

Observed hierarchy includes:

- large page titles
- section headings
- activity titles
- supporting metadata
- secondary explanatory text

Important trip information such as destinations, dates and costs is visually separated from lower-priority details.

## Result

**PASS**

---

# 28. Long-Page Usability

The Southern Norway trip demonstrates that TripWeaver can produce a long itinerary.

The interface maintains day-by-day separation throughout the long page.

However, long itineraries naturally require substantial scrolling.

Possible future improvement:

- sticky day navigation
- itinerary overview
- jump-to-day controls
- collapse/expand day sections

## Result

**PARTIAL**

The current interface remains usable, but long-trip navigation could be improved.

---

# 29. Responsive Design

The project is intended to support different screen sizes.

However, the current evidence primarily demonstrates desktop/laptop layouts.

Before final submission, the team should test at approximately:

- 1440 px
- 1024 px
- 768 px
- 390 px

Important checks:

- navigation remains usable
- forms do not overflow
- cards fit the screen
- itinerary remains readable
- maps remain usable
- buttons remain touch-friendly

## Result

**EVIDENCE PENDING**

---

# 30. Keyboard Navigation

Keyboard accessibility should be validated manually.

Recommended test:

1. Reload the application.
2. Do not use the mouse.
3. Press `Tab`.
4. Navigate through:
   - navigation
   - form fields
   - Plan my trip
   - itinerary controls
   - links
5. Confirm visible focus indication.

## Current status

Not enough evidence has been recorded to mark this as passed.

## Result

**EVIDENCE PENDING**

---

# 31. Focus Visibility

Interactive controls should clearly indicate keyboard focus.

This should be verified for:

- buttons
- links
- form fields
- tabs
- navigation controls

## Result

**EVIDENCE PENDING**

---

# 32. Form Labels

Observed planning and settings controls use readable field labels.

Examples include:

- Start date
- Days
- Travellers
- Budget
- Provider
- Model
- Server address
- Server key

This improves usability compared with relying entirely on placeholder text.

## Result

**PASS**

---

# 33. Colour and Status Communication

Important information is not communicated only through colour.

For example:

> Over budget

appears as text.

Weather states and planner progress also include text labels.

This is preferable to relying only on red, green or other visual colours.

## Result

**PASS**

---

# 34. Empty States

The application provides understandable empty-state content.

Example:

> No trips yet. Describe one above or start from an example.

This tells the user:

- why the section is empty
- how to continue

## Result

**PASS**

---

# 35. UX Finding UX-001 – Traveller Interpretation

A natural-language request included:

> with my partner

but the form interpreted the number of travellers as:

`1`

This creates a UX problem because the user may assume the text has been interpreted correctly.

## Recommendation

Either:

- improve traveller-count extraction, or
- make extracted values prominent enough for the user to review before generation

## Severity

Medium.

## Status

**Known limitation**

---

# 36. UX Finding UX-002 – Duration Interpretation

A request stated:

> Five days in Tromsø

while the form displayed:

`4`

This may result in a generated trip that differs from user expectations.

## Recommendation

Improve written-duration parsing and keep the structured Days field visible before generation.

## Severity

Medium.

## Status

**Known limitation**

---

# 37. UX Finding UX-003 – Very Long Trips

Complex trips may create long pages.

The Southern Norway test demonstrates that the structure remains readable, but users must scroll significantly.

## Possible improvements

- sticky day navigation
- mini itinerary overview
- collapse completed days
- jump-to-day links

## Severity

Low.

## Status

**Future improvement**

---

# 38. Evidence

Current UX evidence includes:

```text
docs/testing/evidence/AI-model.webp
docs/testing/evidence/prosess-updatering.webp
docs/testing/evidence/reisemuligheter.webp
docs/testing/evidence/søker-opp-steder.webp
```

Additional recommended evidence:

```text
docs/testing/evidence/bergen-flam-itinerary.png
docs/testing/evidence/oslo-itinerary.png
docs/testing/evidence/mobile-plan.png
docs/testing/evidence/mobile-itinerary.png
docs/testing/evidence/keyboard-focus.png
docs/testing/evidence/error-state.png
```

---

# 39. UX Validation Against MVP

| MVP Area                     | UX Assessment                      |
| ---------------------------- | ---------------------------------- |
| Create trip                  | PASS                               |
| Enter travel preferences     | PASS                               |
| Review extracted values      | PASS with known parser limitations |
| Generate itinerary           | PASS                               |
| Read daily itinerary         | PASS                               |
| Understand weather           | PASS                               |
| Understand daylight          | PASS                               |
| Find activities              | PASS                               |
| Understand transport         | PASS                               |
| View map                     | PASS                               |
| Understand cost              | PASS                               |
| Detect budget problem        | PASS                               |
| Modify plan                  | PASS                               |
| Understand external sources  | PASS                               |
| Configure optional AI        | PASS                               |
| Understand planning progress | PASS                               |
| Mobile experience            | EVIDENCE PENDING                   |
| Keyboard accessibility       | EVIDENCE PENDING                   |

---

# 40. Overall UX Assessment

TripWeaver Norway provides a coherent travel-planning interface that successfully combines several complex information sources.

The strongest UX areas are:

- understandable travel-planning flow
- clear itinerary structure
- visible planning progress
- transparent AI usage
- weather-confidence communication
- source transparency
- budget warnings
- map integration
- understandable plan modification
- fallback to a built-in planner

The main remaining validation gaps are:

- mobile responsive evidence
- keyboard navigation
- visible focus testing
- a more formal accessibility review

The primary known usability issues are:

- natural-language traveller-count interpretation
- natural-language duration interpretation
- long-page navigation for larger trips

Overall UX status:

> **CORE DESKTOP UX: PASS**

> **RESPONSIVE VALIDATION: EVIDENCE PENDING**

> **ACCESSIBILITY VALIDATION: PARTIAL**

---

**End of TripWeaver Norway – UX Validation Report v1.0**

---

## Browser QA update – 10 December 2026

Lars's Vercel session supersedes the previous pending status for the tested cases only.

| Area | Evidence | Result |
|---|---|---|
| Keyboard navigation and visible focus | M08: Tab, Shift+Tab, Enter, Esc, dialog and focus screenshots; tester confirmed no trap in tested flow | PASS |
| Mobile layout | M09: Plan, Trips, Explore, Now, More, itinerary visible | PARTIAL; layout switch BUG-010, tablet dimensions/other pages pending |
| Accessibility | M12: Lighthouse desktop Plan 97/100, 28 passed audits, one contrast audit failed, two attribution spans | PARTIAL; BUG-012, not comprehensive WCAG verification |
| Network failure UX | M10: visible dynamic import error, recovery after reconnect; direct backend failure not reached | PARTIAL; BUG-011 |
| Budget | M03/M05: clear over-budget warning; daily totals inconsistent | PARTIAL; BUG-009 |

See [manual browser report](final-validation/manual-browser-report.md) and [consolidated bug log](bug-log.md). Full screenshot package is separate pending upload.
