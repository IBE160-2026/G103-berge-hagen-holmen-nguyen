# TripWeaver Norway – Extended Integration Test Report

Date: 9 December 2026. Baseline: supplied TripWeaver Vercel API FIXED v1.3.1 archive, SHA-256 5166c0e78e88bf8de37e24463f11eeda1ea497282746f1f080b2d239ef4b3006. Environment: Linux, Node.js 22.16.0. Node 24.x verification remains pending.

## Method

A separate integration.test.js suite uses the real local HTTP handler, built-in planner, temporary local storage and deterministic provider fixtures. Outbound fetch is blocked except loopback by the existing setup.cjs. The weather forecast provider is mocked to fail, climate/daylight/FX responses are synthetic, and place searches return empty arrays. Individual cases mock Entur, OSM, SerpApi or the AI assistant method. This checks application behavior when those responses occur, not real provider availability or the browser UI.

## Results

| ID | Expected and observed behavior | Result |
|---|---|---|
| I01 | Two sequential plan requests create distinct saved trip IDs; deleting one leaves the other accessible. | PASS |
| I02 | Budget changed to NOK 5000, dates and group size retained, new budget persisted; cost lines reconcile. | PASS |
| I03 | Add one day and shorten again; five then four days, four then three nights, corresponding end dates and reconciled costs. | PASS |
| I04 | Change to four travelers; group size and minimum cost increase, cost lines reconcile. | PASS |
| I05 | Add museum, then remove it; activity no longer present in request or itinerary. | PASS |
| I06 | Repeat absolute budget change; same trip ID, amount and duration; costs reconcile. | PASS |
| I07 | Entur returns no departures; HTTP 200 with empty patterns. | PASS |
| I08 | Simulated Entur outage; HTTP 502 identifying Entur, destinations endpoint still works. | PASS |
| I09 | No live hotel data; correct checkout, nights and adults, estimated range and no live offers. | PASS |
| I10 | Simulated OSM and SerpApi outages; HTTP 200, empty places/live offers, estimated cost and live-price failure note. | PASS |
| I11 | Simulated AI assistant outage; built-in refinement changes budget to NOK 6000 and emits fallback warning. | PASS |
| I12 | Negative amount in direct budget refinement operation should not persist; saved budget is -500 NOK. | FAIL |

New suite: 12 tests, 11 passed, 1 failed. Full rerun (original tests plus integration): 59 tests, 55 passed, 4 failed, zero skipped. Original failed assertions P10, P11 and S03 remain; I12 is new. Pass rate 93.2% across these selected assertions, not a grade or measure of all requirements.

Raw integration runner output: [integration-tests-v1.3.1.tap](evidence/integration-tests-v1.3.1.tap). The complete rerun summary is recorded here; the new-suite TAP is preserved byte for byte. All 141 original application files were compared with the extracted archive after running; none changed.

## Reproduction

Copy the complete tests folder from qa/v1.3.1 to a clean extraction of the baseline application beside server/ and package.json. Use no real API credentials or personal data.

```sh
node --require ./tests/setup.cjs --test tests/integration.test.js
node --require ./tests/setup.cjs --test tests/*.test.js
```

The nonzero exit code is expected until the outstanding assertions are resolved. Original reports remain historical. The test files are stored separately from production because main does not yet contain the tested baseline.

## Next

- Report BUG-004 to the application developer and agree valid budget bounds.
- Retest all four outstanding assertions after fixes/requirement clarification.
- Check actual browser workflows, concurrency, provider responses and hosted storage separately. Sequential local tests do not establish concurrency or hosted behavior.
- Run on final main and Node 24, then update the group QA report and traceability matrix.
