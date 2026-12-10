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
