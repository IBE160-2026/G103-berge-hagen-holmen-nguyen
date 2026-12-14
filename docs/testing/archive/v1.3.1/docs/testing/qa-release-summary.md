# QA handoff – baseline v1.3.1

Status 9 December 2026. This is an addendum to the existing docs/testing/qa-test-report.md, not a replacement. The authoritative production version is not yet confirmed.

| Suite | Passed | Failed |
|---|---:|---:|
| Parser | 9 | 2 |
| Costs | 10 | 0 |
| Schedule | 7 | 1 |
| HTTP/API | 18 | 0 |
| Extended integration | 11 | 1 |
| Security | 14 | 0 |
| Total | 69 | 4 |

Combined run on Node 22.16.0: 73 tests, no skips. Source unchanged (141/141 original files). Run from clean app root: node --require ./tests/setup.cjs --test tests/*.test.js. Expect nonzero exit until outstanding assertions are resolved.

Open items: BUG-001 invalid calendar date (P11), BUG-002 Norwegian count (P10; requirement clarification), BUG-003 one-day/night mismatch (S03; UI reachability/requirements), BUG-004 negative budget operation persists (I12). No fixes or post-fix retests.

Existing QA-018/019: A07/A08/A09 and parser checks cover empty/short/malformed input, not every missing-destination UI case. QA-020: P07 bounds duration; invalid calendar input remains open. QA-021/022: I01/I03/I06 cover sequential planning/editing; rapid UI/concurrent actions pending. QA-023: A15/A18/I07–11 cover selected mocked failures. QA-024: A01/A18 demonstrate built-in mode with no key. QA-026: C01–10/I02–04/I09–10 cover selected estimates, not accuracy of live prices. QA-027: A18 checks climate-labelled weather fallback. Browser-based cases remain pending. Grok screenshot from Teams is supplemental evidence, not independently verified live provider testing.

Release gates: agree scope and valid inputs with developer; integrate authoritative version in main; resolve/retest bugs; run suite using Node 24; execute manual plan with screenshots; verify live providers and staging deployment; scan secrets/history; update group QA/traceability/README with final commit and actual outcomes. No merge authorized.
