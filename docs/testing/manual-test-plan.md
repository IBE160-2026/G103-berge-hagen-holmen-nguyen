# TripWeaver Norway – Manual Test Plan and Results

**Course:** IBE160 – Programmering med KI  
**Project:** TripWeaver Norway  
**Test type:** Manual functional testing  
**Status:** Historical manual plan; see current QA integration update below  
**Date:** 10 December 2026

## 1. Purpose

The purpose of this test is to verify that the main TripWeaver flows work correctly and that the application handles invalid input, empty fields and repeated actions without crashing or producing unexpected duplicate results.

Manual tests cover what the user sees in the browser. Some cases are covered at code level; historical references in section 6 must be reconciled with the actual integrated suite. Defects found are recorded in `docs/testing/bug-log.md`.

---

## 2. Test environment

- Application: TripWeaver Norway
- Deployment: Vercel
- Browser: Safari / Chrome
- Device: Desktop and mobile
- Backend: Node.js
- Test data: Bergen / Oslo / Tromsø example trips

---

## 3. Test results

| ID    | Test                                                    | Expected result                                                                                                | Actual result                                                                                                         | Status | Evidence                                          |
| ----- | ------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ------ | ------------------------------------------------- |
| MT-01 | Create a trip to Bergen                                 | A trip should be generated and displayed                                                                       | Trip was generated successfully                                                                                       | PASS   | `evidence/manual-testing/create-trip.png`         |
| MT-02 | Submit empty trip description                           | Application should prevent the request and show a clear validation message                                     | The message "Describe the trip in a sentence or two." was shown and no trip was created                               | PASS   | `evidence/manual-testing/empty-input.png`         |
| MT-03 | Enter invalid duration such as 0 days in the Days field | Application should reject the invalid duration                                                                 | The browser's form validation rejected 0 (the field accepts 1–14) and no trip was created                             | PASS   | `evidence/manual-testing/invalid-duration.png`    |
| MT-04 | Submit a request without a destination                  | Application should not create an invalid trip. It may suggest a destination and must make clear that it did so | The planner chose a destination itself and labelled it "(suggested)" in the trip summary. No invalid trip was created | PASS   | `evidence/manual-testing/missing-destination.png` |
| MT-05 | Click "Plan my trip" repeatedly                         | Only one trip should be created and the application should remain stable                                       | The button is disabled after the first click. No crash and no duplicate trip                                          | PASS   | `evidence/manual-testing/repeated-action.png`     |
| MT-06 | Generate trip above selected budget                     | User should receive a clear budget warning                                                                     | "Over budget" warning was displayed with suggested actions                                                            | PASS   | `evidence/manual-testing/budget-warning.png`      |
| MT-07 | Open generated itinerary                                | Day plan should display transport, activities and time information                                             | Itinerary displayed correctly                                                                                         | PASS   | `evidence/manual-testing/itinerary.png`           |
| MT-08 | Open Trips                                              | Saved trip should be available after creation                                                                  | Saved trip could be opened from Trips                                                                                 | PASS   | `evidence/manual-testing/saved-trip.png`          |
| MT-09 | Provider unavailable                                    | App should show a controlled error while other functionality remains usable                                    | Provider error was shown without crashing the application                                                             | PASS   | `evidence/manual-testing/provider-error.png`      |

---

## 4. Detailed negative tests

### MT-02 – Empty input

**Action:**  
The trip form was submitted without entering a trip description.

**Expected:**  
The application should not generate an invalid trip. A clear validation message should be shown.

**Actual:**  
The request was stopped and the message "Describe the trip in a sentence or two." was shown. The server applies the same rule (HTTP 400), so the check also holds if the frontend is bypassed.

**Result:** PASS

**Evidence:**  
`docs/testing/evidence/manual-testing/empty-input.png`

---

### MT-03 – Invalid duration

**Action:**  
A duration of `0` was entered in the Days field.

**Expected:**  
The application should reject the duration or require a valid value.

**Actual:**  
The Days field accepts values from 1 to 14, so 0 was not accepted.

**Result:** PASS

**Limitation:**  
This protection applies to the form field. If a duration is written inside the free-text description (for example "0 days in Bergen" or "20 days in Bergen"), the planner uses the default (4) or the maximum (14) without telling the user. This is recorded as BUG-004 in `bug-log.md`.

**Evidence:**  
`docs/testing/evidence/manual-testing/invalid-duration.png`

---

### MT-04 – Missing destination

**Action:**  
A trip description was submitted that names no destination (for example only activities and a number of days).

**Expected:**  
TripWeaver should not produce an incorrect itinerary. When it has to choose a destination itself, the user should be able to see that.

**Actual:**  
The planner suggested a destination based on the activities and the season and marked it "(suggested)" in the trip summary. If nothing fits better, it defaults to Oslo. No invalid trip was created.

**Result:** PASS

**Evidence:**  
`docs/testing/evidence/manual-testing/missing-destination.png`

---

### MT-05 – Repeated action

**Action:**  
The "Plan my trip" button was pressed several times in quick succession.

**Expected:**  
The application should remain stable and should not create unintended duplicate requests or duplicate trips.

**Actual:**  
The button is disabled as soon as the first request is sent (it is enabled again only if the request fails). The application remained responsive and only one trip was created.

**Result:** PASS

**Evidence:**  
`docs/testing/evidence/manual-testing/repeated-action.png`

---

## 5. Budget warning test

### MT-06 – Trip exceeds budget

**Action:**  
A trip was generated with a budget lower than the estimated trip cost.

**Expected:**  
The application should clearly inform the user that the estimated cost exceeds the selected budget.

**Actual:**  
TripWeaver displayed an "Over budget" warning and offered actions such as choosing a cheaper hotel or reducing the trip duration.

**Result:** PASS

**Evidence:**  
`docs/testing/evidence/manual-testing/budget-warning.png`

---

## 6. Automated coverage of the same cases

Run the automated tests with:

```bash
npm test
```

Historical report stated that 87 tests passed on 10 December 2026; that suite is not available in the current main tree. See the current integrated run below. It starts the real server on a free port and needs no API keys. The trip-creation flow test uses live data providers and is reported as skipped if no internet access is available.

| Manual test         | Automated test                                                                                          | File                  |
| ------------------- | ------------------------------------------------------------------------------------------------------- | --------------------- |
| MT-01, MT-07, MT-08 | `POST /api/plan -> job -> saved trip -> delete` (frontend → backend flow)                               | `tests/api.test.js`   |
| MT-02               | `MT-02 empty trip description is rejected with a clear message`, plus too-short and missing-field cases | `tests/api.test.js`   |
| MT-03               | `normalizeSpec` clamps days and travellers; `"0 days" in the text …`                                    | `tests/parse.test.js` |
| MT-04               | `no destination named: the parser suggests one and marks it as inferred`                                | `tests/parse.test.js` |
| MT-05               | Not automated. This is a frontend behaviour (disabled button)                                           | –                     |
| MT-06               | `budget status (QA-007 over-budget warning)`: over, tight, within, currency conversion                  | `tests/costs.test.js` |
| MT-09               | Not automated. Verified manually only                                                                   | –                     |

---

## 7. Findings

The manual testing confirmed that the main TripWeaver flow works from trip creation to itinerary presentation.

The application also handled the tested negative scenarios without crashing.

The most important validation cases tested were:

- empty input
- invalid duration
- missing destination
- repeated actions
- trip exceeding the selected budget
- provider failure

Defects found during testing are documented in `docs/testing/bug-log.md` (BUG-001 to BUG-004) with cause, fix and retest status.

---

## 8. Conclusion

**Overall result: PASS**

The tested TripWeaver MVP core flows completed successfully.

Negative input and repeated-user-action scenarios were also tested, providing evidence that the application handles common failure cases in a controlled way. Two known limitations remain open and are documented: invalid duration inside the free-text description (BUG-004) and the HTTP status for malformed request bodies (BUG-003).

---

## QA integration update – 10 December 2026

Current reproducible baseline: 75 automated tests, 71 pass, 4 fail on Node 22.16.0; Node 24 and final release retest pending. See [integrated QA report](final-validation/integrated-qa-report.md) and [manual browser results](final-validation/manual-browser-report.md). The older 87-test statement and references to absent test files are historical and not verified on main. The browser results supply new evidence for empty/short input, repeated clicks, itinerary, refinement, save/reopen/delete, keyboard and focus; cost breakdown, layout switch, offline message and accessibility remain partial. Earlier provider-outage evidence is separate from the simulated tests. Historical Grok evidence is not a new API run. Original screenshot links not found in the tree remain pending; separate QA evidence package is available.
