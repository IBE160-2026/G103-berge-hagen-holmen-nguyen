# Browser acceptance test plan – pending execution

Baseline v1.3.1; proposed desktop 1440x900, tablet 768x1024, phone 390x844. Use clean local copy, synthetic travel data and no personal API keys in screenshots. Existing QA documentation remains preserved.

**Execution status:** BLOCKED in this environment. Playwright Chromium 144.0.7559.96 launched, but navigation to local app returned net::ERR_BLOCKED_BY_ADMINISTRATOR. Local HTTP health returned 200 and v1.3.1. No browser assertions or screenshots were produced. Previous reports are historical evidence, not a new browser run.

| ID | Action | Expected result |
|---|---|---|
| M01 | Open Plan page on each viewport | Usable navigation, no unintended horizontal overflow |
| M02 | Submit empty/short request | Clear validation; no planning request sent |
| M03 | Plan four days in Oslo for two people, budget NOK 10000 | Four days, two travelers, three nights, visible sources and estimate labels |
| M04 | Click Plan rapidly twice | No duplicate unintended trip or stuck loading state |
| M05 | Inspect Budget, Hotels and transport sections | Cost ranges reconcile, uncertainty and external booking clearly distinguished |
| M06 | Change budget to NOK 5000 and add a day | Updated cost guidance, five days, four nights, saved change |
| M07 | Reopen saved trip, reload, delete one of two trips | Correct trip retained; deletion isolated |
| M08 | Navigate using Tab, Shift+Tab, Enter and Escape | Visible focus, logical order, no keyboard trap |
| M09 | Check mobile, tablet and desktop trip tabs | Content readable; maps and controls usable |
| M10 | Simulate unavailable provider in a controlled local environment | Understandable warning; unaffected functions usable |
| M11 | Test optional Grok with approved credentials | Plan produced or clear fallback; verify cited sources, costs and availability independently |
| M12 | Review accessibility with axe and manual checks | Record actual violations, fixes and retests; no claim of full conformance |

For each: record date, build/commit, browser/version, viewport, steps, expected/actual result, PASS/FAIL/BLOCKED, screenshot or log filename, bug ID and retest. Do not mark any case passed before execution. Re-run after integration.

Local startup: from clean extracted app root run node server/server.js --open. Use Node 24.x for release checks. Actual API calls may need internet and approved credentials. Do not commit settings, tokens or real traveler data.
