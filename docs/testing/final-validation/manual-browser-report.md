# Manual browser QA – TripWeaver Norway

Date: 10 December 2026. Tester: Lars Skaufel Holmen; evidence review and report drafting assisted by AI. Environment: Vercel deployment (version 1.3.1 shown in mobile About menu), desktop browser and mobile layout. Exact deployed commit and viewport dimensions were not verified. Built-in planner used; no paid credentials. M11 is historical group evidence supplied by Nhatphong, not a new run. Earlier local automated results (69/73) concern the supplied ZIP baseline, not this deployment.

| ID | Expected result | Observed result | Status |
|---|---|---|---|
| M01 | Main pages open | All eight desktop pages displayed; Stays returned no places in Bergen; settings showed eight green free-service checks | PASS (navigation) |
| M02 | Reject empty and one-character requests | Native browser validation required input and at least eight characters | PASS |
| M03 | Four days in Oslo, two travelers, 17–20 Dec, three nights, NOK 10000 budget, itinerary/map | Correct dates, travelers, Opera House, museum, meal suggestions, map, weather uncertainty and over-budget warning; three nights confirmed in M05 | PASS |
| M04 | Repeated clicks create only one new trip and preserve existing trip | Tester clicked repeatedly; button disappeared quickly; one Bergen and one Oslo trip visible. Disabled-state and concurrent requests not independently verified | PASS (observed outcome) |
| M05 | Cost categories and day totals reconcile; hotel and booking status clear | Categories reconcile; daily amounts do not sum to total (BUG-009); three nights, one room, estimate and external links shown; no hotels found in Oslo/Bergen | PARTIAL |
| M06 | Change budget to NOK 5000, add one day, retain two travelers, recalculate costs/nights | Budget updated; dates 17–21 Dec; five days, four nights; range NOK 16040–31220. Museum and Opera House rescheduled with explanation despite request only to add one day | PASS for requested edits; schedule preservation concern |
| M07 | Save, reload, reopen and delete one trip without removing other | Oslo retained after refresh with budget/history; Bergen deleted and Oslo retained after refresh. Tester confirmed the later Bergen trip was newly created after restoring network access and refreshing during M10, not a restored deleted trip | PASS |
| M08 | Tab/Shift+Tab/Enter/Escape, visible focus, no trap | Tester confirmed all steps; focus and dialog screenshots supplied | PASS (tested flow) |
| M09 | Mobile and tablet views usable; switch layouts safely | Mobile Plan, Trips, Explore, Now, More and itinerary displayed. Tester reports tablet uses desktop layout (intended option); switching from More to desktop gives missing-page error (BUG-010). Exact tablet dimensions, mobile Stays and Budget not evidenced | PARTIAL |
| M10 | Clear error and recovery when offline | Two attempts failed to load dynamically imported planning.js, with technical message (BUG-011). Backend request failure after module load not reached. Earlier mocked provider tests separate | PARTIAL |
| M11 | External AI generates a trip | Nhatphong's historical Grok screenshot shows a four-day Oslo plan. No new provider call, model configuration, cost or factual verification | HISTORICAL EVIDENCE ONLY |
| M12 | Accessibility audit and manual controls | Lighthouse desktop Plan score 97; 28 passed audits, one contrast audit failed, 34 not applicable, 10 further manual checks. Stored IndexedDB warning; expanded audit identifies two low-contrast text spans in the main navigation rail: Maps: OpenStreetMap and Data: MET Norway, Entur, Avinor, OpenStreetMap. Exact contrast ratios not recorded. M08 keyboard test passed | PARTIAL |

Summary: 7 PASS, 4 PARTIAL, 1 historical evidence only. All 12 areas reviewed; 11 exercised in this session. Counts are not a grade or comprehensive accessibility certification.

## New findings (consolidated IDs)

- BUG-009: Four-day typical estimate NOK 18645; visible day amounts total NOK 16150 (difference NOK 2495). Five-day estimate NOK 23630; day amounts total NOK 20500 (difference NOK 3130). Category range sums are correct. Investigate omitted categories or different allocation method; fix or clearly label partial totals; retest both scenarios. Medium (proposed), open.
- BUG-010: Mobile More → Use the desktop layout displays “Could not load this. This page does not exist.” Likely incompatible route retained; cause not confirmed. Route to valid equivalent or Plan; retest layout switching. Low (proposed), open.
- BUG-011: Offline navigation/plan attempt shows “Failed to fetch dynamically imported module” for planning.js. Show actionable offline/retry message; retest after reconnecting and with a loaded planning module. Low (proposed), open.
- BUG-012: Lighthouse Plan desktop contrast audit fails at score 97. Expanded audit identifies two failing attribution text spans within nav.rail[aria-label="Main"]: “Maps: OpenStreetMap” and “Data: MET Norway, Entur, Avinor, OpenStreetMap”. Increase foreground/background contrast, inspect computed contrast ratios and repeat Lighthouse and manual checks. Exact CSS cause and ratios not yet verified. Low (proposed), open. No fix or retest yet.

Additional observations: no concrete hotels found in Oslo/Bergen despite estimates and links; investigate provider results. Extension reschedules existing activities; clarify intended refinement behavior. Tester confirmed Bergen was newly created after restoring network access and refreshing during M10; its later appearance is not a deletion regression. Recovery sufficient to create a trip after reconnecting was observed by the tester; offline planning API request failure itself remains untested. No production code changes made.

## Evidence and release follow-up

Evidence filenames use the test ID; original screenshots are supplied separately in the manual evidence package, including the expanded Lighthouse contrast screenshot. Historic IDs BUG-005–008 in the QA-only report map to BUG-009–012 here. Do not claim screenshots are in GitHub until uploaded. Prior QA plan remains historical; these results supersede its blocked browser execution status for the observed Vercel flows only. Repeat unresolved checks after fixes and verify against the final main commit. Retain actual browser results and raw Lighthouse report if exported. No real bookings, payments or credential sharing were performed as part of these tests.
