---
title: "TripWeaver Norway – UX Validation Report"
version: "1.1"
status: "UX validation"
updated: "2026-12-07"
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

| UX Area                       | Status |
| ----------------------------- | ------ |
| Main navigation               | PASS   |
| Trip planning form            | PASS   |
| Information hierarchy         | PASS   |
| Itinerary readability         | PASS   |
| Multi-day planning            | PASS   |
| Loading/progress feedback     | PASS   |
| Weather communication         | PASS   |
| Source transparency           | PASS   |
| Budget feedback               | PASS   |
| Maps                          | PASS   |
| AI configuration              | PASS   |
| AI research feedback          | PASS   |
| Warning messages              | PASS   |
| Responsive/mobile behaviour   | PASS   |
| Keyboard navigation           | PASS   |
| Focus visibility              | PASS   |
| Colour contrast               | PASS   |
| Alt text and non-text content | PASS   |
| Error states and empty states | PASS   |
| Accessibility audit           | PASS   |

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

`docs/testing/evidence/prosess-updatering.png`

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

`docs/testing/evidence/søker-opp-steder.png`

`docs/testing/evidence/prosess-updatering.png`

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

`docs/testing/evidence/AI-model.jpeg`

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

The application was tested in Chrome at four viewport widths on all main pages (Plan, Explore, Flights, Stays, Transport, Conditions, My trips, Settings, a destination page) and on a generated trip with all of its tabs:

| Width   | Device class                    | Navigation     |
| ------- | ------------------------------- | -------------- |
| 1440 px | Desktop                         | Left sidebar   |
| 1024 px | Small laptop / landscape tablet | Left sidebar   |
| 768 px  | Tablet                          | Bottom tab bar |
| 390 px  | Phone                           | Bottom tab bar |

Checks per page and width:

- no horizontal page scroll (`scrollWidth` compared with the viewport width)
- navigation remains usable
- forms and cards fit the screen
- the itinerary remains readable
- maps remain usable
- buttons remain touch-friendly

## Findings during testing

The first run found horizontal overflow on four pages:

| Page             | Width             | Cause                                                                      | Fix                                                                                                             |
| ---------------- | ----------------- | -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Places to stay   | 1024, 768, 390 px | Inline `grid-template-columns` on the search form overrode the media query | Column template moved to a CSS variable (`--cols`); new `.od-wide` breakpoints (3 columns, 2 columns, 1 column) |
| Flights          | 390 px            | Same inline-style override                                                 | Same fix                                                                                                        |
| Settings         | 1024, 390 px      | Grid columns `1fr` grew to fit a long `<select>` option                    | `minmax(0, 1fr)` on `.settings-grid`, `max-width: 100%` on inputs                                               |
| Trip (itinerary) | 390 px            | Header grid `1fr auto` could not shrink below the button row               | `minmax(0, 1fr)` and a single column below 700 px                                                               |

After the fixes the same test was run again on every page and width. Result: **no horizontal overflow on any page**, and the trip page and all trip tabs fit at 390 px and 768 px.

## Evidence

`docs/testing/evidence/mobile-plan.png`

`docs/testing/evidence/tablet-plan.png`

`docs/testing/evidence/mobile-itinerary.png`

`docs/testing/evidence/tablet-itinerary.png`

`docs/testing/evidence/mobile-stays-before-fix.png`

`docs/testing/evidence/mobile-stays.png`

`docs/testing/evidence/mobile-settings.png`

## Result

**PASS**

---

# 30. Keyboard Navigation

Keyboard use was tested without the mouse on the Plan page:

1. The page was reloaded.
2. `Tab` was pressed 45 times.
3. For every element that received focus, the script checked that a focus indicator was drawn (outline, box shadow, or a focus ring on the parent container).

Results:

- 44 of 44 focusable elements received a visible focus indicator.
- The tab order follows the visual order: location chooser, trip description, start date, days, travellers, budget, currency, Plan my trip, example chips, recent trips, and then around to the navigation.
- After a page change, focus moves to the main content area, so a keyboard user starts at the new page. The **Skip to content** link is reached with `Shift+Tab` from there.
- The date field stops four times because the browser exposes day, month, year and the calendar button separately. This is native browser behaviour.
- No keyboard trap was found. The location dialog opens from the keyboard and closes with `Escape`.

## Findings fixed during testing

1. The main trip description field removed its own outline when focused and had no replacement, so keyboard focus was invisible there. The composer card now shows a 3 px ring when it contains focus (`.composer:focus-within`).
2. The **Skip to content** link pointed to `#main`. The hash router read that as an unknown page and replaced the content with "This page does not exist". The link now moves focus to the main content without changing the route (`app.js`). Tested on the Places to stay page: focus lands on `main`, the URL stays `#/stays`, and the page content is kept.

## Evidence

`docs/testing/evidence/keyboard-skiplink.png`

`docs/testing/evidence/keyboard-focus.png`

`docs/testing/evidence/keyboard-textarea.png`

## Result

**PASS**

---

# 31. Focus Visibility

All interactive controls use a visible focus style:

- buttons, links, tabs and navigation: 3 px outline with 2 px offset
- text fields and selects: fjord-coloured border, glacier glow, and the global outline when focused with the keyboard
- switches: outline on the track
- dark surfaces (hero, toasts, AI run panel, destination hero): light blue ring

The focus ring colour was changed from `#6f8fc4` to `#3f5a8c` on light surfaces. The old colour had a contrast ratio of 2.8:1 on the light grey surfaces, below the 3:1 required for user-interface components (WCAG 1.4.11). The new colour has more than 5:1 on all light surfaces (5.3:1 on the darkest grey). The light blue ring is kept on dark surfaces, where it has 5.0:1.

## Result

**PASS**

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

## Review of all form controls

Every `<input>`, `<select>` and `<textarea>` in the application was reviewed. All visible fields have a `<label>` or an `aria-label`. Two controls relied on shared or missing names and were fixed:

- The currency select next to the budget field shared the label "Budget (optional)" with the number field. It now has `aria-label="Currency"`.
- The "Add something to bring" field in the packing list had only a placeholder. It now also has an `aria-label`.

The automated check (axe-core, WCAG 2.1 A and AA) reports no label violations.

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

## Contrast ratios

Text and component colours were measured against WCAG 2.1 AA (4.5:1 for normal text, 3:1 for large text and UI components) and with axe-core on all pages.

| Combination                                         | Before         | After     | Requirement |
| --------------------------------------------------- | -------------- | --------- | ----------- |
| Secondary grey text on white                        | 3.54           | 5.40      | 4.5         |
| Secondary grey text on page grey                    | 3.24           | 4.94      | 4.5         |
| Secondary grey text on light surface                | 3.03           | 4.62      | 4.5         |
| Warning text on warning background                  | 3.97           | 5.21      | 4.5         |
| Daylight legend text on white                       | 4.39           | 6.18      | 4.5         |
| Focus ring on light surfaces                        | 2.81           | 5.30+     | 3.0         |
| Body text, links, buttons, error and success labels | 4.55 or higher | unchanged | 4.5         |

Changes: `--muted` `#7d8a93` → `#5f6c75`, `--amber` `#a86b00` → `#8f5a00`, the daylight legend no longer uses reduced opacity, and the focus ring colour is darker (see section 31).

axe-core result before the changes: **color-contrast failures on 9 of 9 pages** (footer text, source lines, legend). After the changes: **0 violations**.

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

## Evidence

`docs/testing/evidence/empty-state.png`

## Result

**PASS**

---

# 34a. Error States

Error handling was tested by running the application on a machine that could not reach the external data providers. This is the realistic worst case for the MVP.

Observed on the Conditions page:

> Could not load this – MET Norway could not be reached (ENOTFOUND)

> Could not load this – Norges Bank could not be reached (ENOTFOUND)

Properties of the error handling:

- Each section fails on its own. The rest of the page still loads.
- The message names the service that failed instead of showing a generic "Error".
- Other pages show matching messages: "No journeys found. Try another time, or allow flights.", "Daylight data unavailable.", "The map could not load. Search for the place instead.", "Location unavailable".
- Form feedback uses toasts for save and test results.
- Trip generation continued without live weather and showed a warning on the itinerary: "Dinner could not be scheduled. No dinner venue found near Bergen in the map data." with the action **Add one more day**. The warning states the problem and the next step.
- Error boxes now use `role="alert"` and the Settings test results use `role="status"`, so screen readers announce them.

## Evidence

`docs/testing/evidence/error-state.png`

`docs/testing/evidence/mobile-itinerary.png`

## Result

**PASS**

---

# 34b. Alt Text and Non-Text Content

All images, icons and graphics were reviewed in the code and with axe-core (rules `image-alt`, `svg-img-alt`, `role-img-alt`, `button-name`, `link-name`).

| Element                                        | Treatment                                                                               |
| ---------------------------------------------- | --------------------------------------------------------------------------------------- |
| Destination photos (Explore, destination page) | `alt` set to the place name                                                             |
| Trip cover photos in My trips and Recent trips | Empty `alt`. The photo is decorative because the trip title is the link text next to it |
| Drawn landscape fallback                       | `role="img"` and `aria-label` with the place name                                       |
| UI icons                                       | `aria-hidden="true"`; axe finds no button or link without an accessible name            |
| Logo mark                                      | `aria-hidden`; the link text "TripWeaver Norway" names the link                         |
| Temperature, rain and Kp charts                | `role="img"` with a descriptive `aria-label`                                            |
| Map markers                                    | Keyboard focusable with the place name as title                                         |
| Weather symbols                                | Shown together with a text label (for example "Typical weather")                        |

Accessible-name problems that were fixed:

- The logo link used `aria-label="TripWeaver Norway, home"`, which did not match the visible text (WCAG 2.5.3). The label was removed and the link text is used.
- The day headers on the trip page used `aria-label="Show Monday on the map"`, which hid the day title from screen readers. The label was changed to a tooltip, so the full day title is read.

axe-core result: **0 violations** on all pages, the trip page and all trip tabs at 1440 px and 390 px.

Not tested: manual screen reader testing (NVDA, VoiceOver). This is listed as a remaining limitation.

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
docs/testing/evidence/AI-model.jpeg
docs/testing/evidence/prosess-updatering.png
docs/testing/evidence/reisemuligheter.png
docs/testing/evidence/søker-opp-steder.png
```

Added on 2026-12-07:

```text
docs/testing/evidence/mobile-plan.png
docs/testing/evidence/tablet-plan.png
docs/testing/evidence/mobile-itinerary.png
docs/testing/evidence/tablet-itinerary.png
docs/testing/evidence/mobile-stays-before-fix.png
docs/testing/evidence/mobile-stays.png
docs/testing/evidence/mobile-settings.png
docs/testing/evidence/keyboard-skiplink.png
docs/testing/evidence/keyboard-focus.png
docs/testing/evidence/keyboard-textarea.png
docs/testing/evidence/error-state.png
docs/testing/evidence/empty-state.png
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
| Mobile experience            | PASS                               |
| Keyboard accessibility       | PASS                               |
| Colour contrast              | PASS                               |
| Alt text                     | PASS                               |
| Error and empty states       | PASS                               |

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

The validation gaps that were open in version 1.0 (responsive evidence, keyboard navigation, focus visibility and a formal accessibility review) were closed on 2026-12-07 with browser tests and an automated WCAG 2.1 A/AA audit (axe-core). The tests found and fixed real defects: horizontal overflow on four pages, low contrast on secondary text, an invisible focus state in the main text field, and three unclear accessible names.

Remaining limitations:

- manual screen reader testing (NVDA, VoiceOver) has not been done
- testing was done in Chrome only
- contrast was measured for the light theme; there is no dark theme

The primary known usability issues are:

- natural-language traveller-count interpretation
- natural-language duration interpretation
- long-page navigation for larger trips

Overall UX status:

> **CORE DESKTOP UX: PASS**

> **RESPONSIVE VALIDATION: PASS**

> **ACCESSIBILITY VALIDATION: PASS (automated WCAG 2.1 A/AA audit and manual keyboard test; screen reader test pending)**

---

**End of TripWeaver Norway – UX Validation Report v1.1**

