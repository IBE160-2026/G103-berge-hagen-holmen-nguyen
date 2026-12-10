# TripWeaver Norway – Automated Test Report

**Test baseline:** TripWeaver Vercel API FIXED, version 1.3.1  
**Test date:** 9 December 2026 (conversation date)  
**Environment:** Linux, Node.js 22.16.0, native `node:test`  
**Source archive SHA-256:** `5166c0e78e88bf8de37e24463f11eeda1ea497282746f1f080b2d239ef4b3006`  
**Status:** Initial baseline; three failed assertions remain open.

## 1. Purpose and scope

This suite checks the built-in request parser, price calculations, selected scheduling functions, and HTTP endpoints. A separate integration test exercises the real application handler, built-in planner, context gathering, itinerary generation, costing and local persistence with simulated external services. Tests run against a clean, extracted copy of the supplied ZIP; no production source files were modified. The test archive contains no application code or API credentials. All 141 original files were compared byte for byte after testing; no original file was changed. No changes were made to GitHub.

The app's package.json declares Node 24.x; this run used Node 22.16.0. Repeat under Node 24 and the final main commit before claiming release verification. The test assertions are proposed acceptance checks, not a substitute for the approved PRD. In particular, Norwegian natural-language support and treatment of contradictory inputs need group agreement.

## 2. Results

| Area | Tests | Passed | Failed |
|---|---:|---:|---:|
| Parser | 11 | 9 | 2 |
| Costs | 10 | 10 | 0 |
| Scheduling | 8 | 7 | 1 |
| HTTP / integration | 18 | 18 | 0 |
| **Total** | **47** | **44** | **3** |

Pass rate: 93.6%. Failed cases remain in the suite so future fixes can be verified. The TAP log records the actual assertions and observed output. A nonzero exit code is expected on this baseline. This pass rate is not a percentage of all application requirements or an estimated grade.

## 3. Test cases

| ID | Expected behaviour / assertion | Actual result |
|---|---|---|
| P01 | English duration and group size | PASS |
| P02 | explicit NOK budget | PASS |
| P03 | EUR budget with k shorthand | PASS |
| P04 | weekend and date span | PASS |
| P05 | solo travel | PASS |
| P06 | form values when text omits them | PASS |
| P07 | duration and travelers bounded | PASS |
| P08 | remove duplicate and unknown destinations | PASS |
| P09 | past dates corrected | PASS |
| P10 | Norwegian traveler count (language support candidate) | FAIL |
| P11 | impossible calendar date must be rejected or corrected | FAIL |
| C01 | known fixture totals and line reconciliation | PASS |
| C02 | budget within | PASS |
| C03 | budget tight | PASS |
| C04 | budget over | PASS |
| C05 | FX converts to NOK using supplied fixture rate | PASS |
| C06 | missing FX does not invent converted budget | PASS |
| C07 | rail group cost scales per traveler | PASS |
| C08 | car cost independent of traveler count | PASS |
| C09 | unknown journey not priced as confirmed | PASS |
| C10 | hotel budget tier cheaper than upscale | PASS |
| S01 | four days two destinations, three nights | PASS |
| S02 | one-day trip has zero hotel nights | PASS |
| S03 | one-day trip with explicit nights still has zero hotel nights | FAIL |
| S04 | midnight sun has full light window | PASS |
| S05 | daylight and twilight joined | PASS |
| S06 | same location no travel time | PASS |
| S07 | nearby points walking | PASS |
| S08 | missing weather remains unknown | PASS |
| A01 | health and built-in mode | PASS |
| A02 | desktop HTML | PASS |
| A03 | mobile HTML differs from desktop | PASS |
| A04 | destinations contains Oslo | PASS |
| A05 | unknown destination | PASS |
| A06 | weather missing coordinates | PASS |
| A07 | empty planning input | PASS |
| A08 | short planning input | PASS |
| A09 | malformed JSON | PASS |
| A10 | unknown API | PASS |
| A11 | missing trip | PASS |
| A12 | empty refinement | PASS |
| A13 | transit missing endpoints | PASS |
| A14 | unknown settings service | PASS |
| A15 | provider failure isolated; other endpoint still works | PASS |
| A16 | saved trip lifecycle using isolated fixture | PASS |
| A17 | hosted route rewrite works locally | PASS |
| A18 | full built-in planning through HTTP with simulated external services | PASS |

## 4. Integration test A18

Input: `Four days in Oslo for two people, budget 10000 NOK`; start date two days after test execution; origin Oslo. MET forecast deliberately throws a simulated 503, Open-Meteo outlook returns no results, and climate/daylight/exchange-rate responses use synthetic fixtures. Place searches return empty arrays. The real local HTTP handler returns a successful NDJSON result. The built-in planner returns four days, two travelers, three nights, ordered cost range, a forecast warning and climate-labelled weather. The resulting trip is retrieved and deleted through the HTTP API. All assertions passed. This verifies one offline fallback path, not the live providers, real prices, full schedule quality or the browser interface.

A15 separately injects a MET service error at the provider method, checks HTTP 502 with service information, then confirms the destination endpoint remains available.

## 5. Findings and retest

See [bug-log.md](bug-log.md). No fixes have been applied. P10, P11 and S03 remain failing until requirements are agreed and corrections verified. The tests themselves are a first implementation, and should be reviewed by the team.

## 6. Reproduction

Use a new extraction of the supplied archive, without `.env`, saved settings or personal trip data. Copy the `tests/` folder into the application root (next to `server/` and `package.json`). The tests create temporary trip storage and block outbound fetch other than loopback; external provider calls in A18 are mocked. They do not use real API keys. Run:

```sh
node --require ./tests/setup.cjs --test tests/parser.test.js tests/costs.test.js tests/schedule.test.js tests/api.test.js
```

No additional npm dependency is required. Test output: [automated-tests-v1.3.1.tap](evidence/automated-tests-v1.3.1.tap). The production package.json is intentionally unchanged. Once the group approves integration, an equivalent `npm test` script can be added.

## 7. Remaining QA work

- Repeat the suite on the authoritative final main commit and Node 24.
- Run real browser flows on desktop and mobile (including repeated plan/refine actions and visible errors).
- Test live public providers and Grok with approved credentials, checking the actual content, source labels and prices, not just HTTP status.
- Verify hosted/Vercel storage, access controls and real route rewrites; local rewrite smoke test is not a Vercel deployment test.
- Add additional failure cases for transport, hotel and AI providers, and test invalid input at the UI and API boundaries.
- Fix or agree the three open cases; record commit references and retest results.
- Update the existing QA report, stories and traceability matrix once results are linked to the final code version.

## 8. AI-assisted testing process

Task request: start testing TripWeaver, independently of application development. AI inspected the supplied 1.3.1 code, proposed test cases, created a Node.js test suite and executed it in an isolated copy. Test expectations, particularly P10 and S03, require group review. The output records the actual runner results rather than simulated success claims. No fix is marked complete. Group review and final integration are pending.
