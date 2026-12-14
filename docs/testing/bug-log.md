---
title: "TripWeaver Norway – Bug Log"
version: "1.0"
status: "Active"
updated: "2026-12-10"
course: "IBE160 – Programmering med KI"
team: "G103 – Team Alpha Omega"
product: "TripWeaver Norway"
---

# TripWeaver Norway – Bug Log

## Consolidation – 10 December 2026

The original four IDs are retained. The QA-only archive used overlapping IDs; the integrated mapping is old QA BUG-001–008 → current BUG-005–012. Historical files under docs/testing/archive/v1.3.1 retain their original IDs and are not the current log.

| Current ID | Finding | Current status |
|---|---|---|
| BUG-001 | Partner phrase traveler count | Not reproduced in direct parser retest (5 days, 2 travelers); browser retest pending |
| BUG-002 | Five days parsed as four | Not reproduced in direct parser retest (5 days, 2 travelers); browser retest pending |
| BUG-003 | Malformed JSON returns 502 | Resolved in Vercel implementation; A09 locally passed (HTTP 400), not a new code fix |
| BUG-004 | Silent clamping of out-of-range text duration | Open; direct parser retest returns 4/14 days for 0/20 with no notes |
| BUG-005 | Impossible calendar date | Open; P11 fails |
| BUG-006 | Norwegian traveler count | Requirement clarification; P10 fails |
| BUG-007 | One day with explicit overnight stay | Open edge case; S03 fails |
| BUG-008 | Negative budget operation persists | Open; I12 fails |
| BUG-009 | Daily totals omit some cost components | Open; manual M05, source cause identified |
| BUG-010 | Mobile More → desktop missing page | Open; manual M09, source cause identified |
| BUG-011 | Technical offline error | Open; manual M10 |
| BUG-012 | Low contrast in navigation attribution | Open; manual M12, source cause identified |

Original BUG-003 source observation predates the current Vercel implementation: readBody in server/app.js now attaches status 400, and the central handler preserves 4xx statuses. A09 confirms this on the matched local baseline. No new application fix was made during QA integration. The previous four-entry log below is preserved as historical evidence; this summary takes precedence.


This log records defects found while testing, with cause, fix and retest. It only contains what was actually observed or reproduced. Status values: **Fixed**, **Not reproducible**, **Open**.

Retests are automated where possible. Run them with:

```bash
npm test
```

Related documents: `docs/testing/qa-test-report.md` (manual QA), `docs/testing/manual-test-plan.md` (manual test plan), `tests/` (automated tests).

---

## Summary

| ID | Area | Short description | Severity | Status |
| --- | --- | --- | --- | --- |
| BUG-001 | Natural-language parsing | "with my partner" showed 1 traveller | Medium | Not reproducible on current version; regression tests added |
| BUG-002 | Natural-language parsing | "Five days in Tromsø" showed 4 days | Medium | Not reproducible on current version; regression tests added |
| BUG-003 | Backend error handling | Invalid JSON request body returns HTTP 502 instead of 400 | Low | Open |
| BUG-004 | Planner input handling | Out-of-range durations in the text are changed silently | Low | Open |

---

## BUG-001 – Traveller count not inferred from "with my partner"

| Field | Details |
| --- | --- |
| Found | Manual QA, Tromsø planning test (see `qa-test-report.md`, section 33) |
| Symptom | The request contained "with my partner", but the form showed `1 traveller`. Expected: 2. |
| Cause | Not recorded when the bug was observed. |
| Fix | None needed on the current version. `findTravelers()` in `server/planner/parse.js` returns 2 for "with my partner", "my wife", "my husband", "a couple" and similar phrases. |
| Retest | Automated: `tests/parse.test.js` → `findTravelers (regression for BUG-001)` and `Tromsø test from BUG-001/BUG-002`. Both pass on commit `8d7afc4`. |
| Status | **Not reproducible** on the current version. Regression tests protect the behaviour. |

## BUG-002 – Duration "Five days" shown as 4 days

| Field | Details |
| --- | --- |
| Found | Same Tromsø test as BUG-001 |
| Symptom | The request said "Five days in Tromsø", but the form showed `Days: 4`. Expected: 5. |
| Cause | Not recorded when the bug was observed. Note that 4 is the application's default duration. |
| Fix | None needed on the current version. `findDays()` converts number words, so "Five days" gives 5 and "2 nights" gives 3. |
| Retest | Automated: `tests/parse.test.js` → `findDays (regression for BUG-002)` and `Tromsø test from BUG-001/BUG-002`. Both pass on commit `8d7afc4`. |
| Status | **Not reproducible** on the current version. Regression tests protect the behaviour. |

## BUG-003 – Invalid request body returns 502 instead of 400

| Field | Details |
| --- | --- |
| Found | Automated API test (`tests/api.test.js`, "a body that is not valid JSON is rejected with an error message") |
| Reproduce | `curl -X POST -H 'Content-Type: application/json' -d '{bad' http://localhost:8686/api/plan` |
| Observed | HTTP **502** with `{"error":"Invalid JSON"}` |
| Expected | HTTP **400**. The mistake is in the client's request, not in an upstream service. 502 ("bad gateway") suggests that an external provider failed. |
| Cause | `readBody()` in `server/server.js` rejects with a plain `Error`. The central error handler then answers `fail(res, e.status && e.status < 500 ? 502 : 502, …)`. Both branches of that conditional are 502, so every error without a specific handler becomes 502. |
| Proposed fix | Give the body-parsing errors `status = 400` and let the handler use that status for errors that carry one. |
| Impact | Low. The error message is still returned and the application does not crash. The frontend only shows the message. |
| Status | **Open.** The test currently only requires an error status (≥ 400) with a message. Tighten it to `400` when this is fixed. |

## BUG-004 – Out-of-range duration in the description is changed silently

| Field | Details |
| --- | --- |
| Found | Exploratory check while writing the parser tests |
| Reproduce | Plan with the text "0 days in Bergen" → 4 days. Plan with "20 days in Bergen" → 14 days. |
| Observed | The planner uses the default (4 days) for "0 days" and clamps "20 days" to the maximum of 14. In both cases `spec.notes` is empty, so the user is not told that the number was changed. |
| Expected | A note such as "The planner supports 1–14 days, so the trip was set to 14 days." (the planner already adds notes for other adjustments, for example for destinations outside Norway). |
| Cause | `findDays()` returns the number as written, and `normalizeSpec()` clamps it with `clamp(…, 1, 14)` without recording a note. |
| Impact | Low. The form field (`min="1" max="14"`) stops invalid values typed into the form. The issue only affects durations written inside the free-text description. |
| Status | **Open.** The clamping itself is covered by `tests/parse.test.js` → `normalizeSpec`. |

---

## Known limitations found during testing

| Limitation | Where documented |
| --- | --- |
| Provider-failure behaviour (one external service down) has so far been verified manually only (`manual-test-plan.md`, MT-09). | `qa-test-report.md`, QA-023 |
| When no destination is named, the planner suggests one (marked "suggested") instead of asking for one. | `tests/parse.test.js` → `no destination named` |

---

## Detailed integrated findings (BUG-005–012)

| ID / evidence | Expected | Actual | Cause / proposed fix | Retest |
|---|---|---|---|---|
| BUG-005 / P11 | Valid calendar date or explicit rejection | Impossible date 2099-02-31 retained | normalizeSpec uses regex and string comparison; validate real calendar dates | P11 + invalid month/non-leap/leap date; pending |
| BUG-006 / P10 | Three travelers if Norwegian supported | Default two for "tre personer" | English-only traveler expressions; agree language scope, then extend parser or document limitation | P10 after team decision; pending |
| BUG-007 / S03 | Zero nights for single day or reject contradictory spec | One night | allocateDays adjustment cannot remove final one-night allocation; enforce invariant or reject conflict | S02/S03 and full API conflicting request; pending |
| BUG-008 / I12 | Reject negative amount without persistence | -500 saved | refine applies coerced amount without range validation; validate server operations and currency | I12/I02/I06 + invalid values; pending |
| BUG-009 / M05 | Day totals reconcile with overall estimate or clearly label exclusions | Four days 16,150 vs 18,645 NOK; five days 20,500 vs 23,630 NOK | budgetBuiltin perDay excludes transport and snack/grocery totals, rounds to 50; allocate all categories or label exclusions | Repeat both scenarios and assert reconciliation; pending |
| BUG-010 / M09 | Valid desktop route when switching layouts | "This page does not exist" | setLayout preserves #/more; desktop router lacks it; map incompatible routes to valid page | More → desktop, both directions; pending |
| BUG-011 / M10 | Actionable network message and recovery | Failed to fetch dynamically imported module planning.js; reconnect then trip creation worked | Dynamic import error exposed to UI; provide offline/retry message and test actual loaded-module API failure | Offline/reconnect and planning request; pending |
| BUG-012 / M12 | Sufficient attribution text contrast | Lighthouse 97; Maps and Data spans fail | .rail-foot uses #7d8a93 on white; use existing darker --slate #56636c and verify rendered ratios | Lighthouse and visual/manual check; pending |

Severity proposal: BUG-005/007/008/009 medium, BUG-006 requirement-dependent, BUG-010/011/012 low. No production code fixes or post-fix retests for these eight findings. The first four have been reproduced in the current local 75-test suite, with P10 treated as a scope-dependent assertion. Additional observations: hotels not found in Oslo/Bergen; trip extension moves existing activities; verify intended behavior. Deletion regression ruled out by tester explanation (Bergen recreated).

### Additional retest results (10 December)

Direct parser check: "Five days in Tromsø with my partner" → five days and two travelers; original BUG-001/002 not reproduced at parser level. Zero and 20 days silently become four and 14, with no notes (BUG-004). A09 passed for malformed JSON (HTTP 400). No new application fixes made. These direct parser checks are outside the 75-test count.
