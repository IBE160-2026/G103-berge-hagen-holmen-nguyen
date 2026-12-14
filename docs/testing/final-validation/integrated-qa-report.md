# Integrated QA validation – 10 December 2026

## Scope and reproducibility

Application baseline: main commit `f8dfdcf84c3fa695c2a49ad95cc74c868aa54b71`, `TripWeaver-Vercel/`, v1.3.1. The QA integration commit `6ed8d9d4526219cfead428b4595bb98396020012` adds the seven existing QA files to the Vercel test folder and updates only the package test script. Both smoke tests are preserved.

The local run used the supplied Vercel archive, checked against Git blob hashes grouped by folder (140 of 141 original files match; only package.json differed). The integrated package.json and all eight test/setup files have matching Git blob hashes with the integration tree. No application source changed. Node v22.16.0 was available; Node 24.x is the declared release runtime and has not been retested. External fetches were disabled by the QA preload except loopback HTTP. Provider data and outages were simulated. No paid keys were used.

```bash
cd TripWeaver-Vercel
npm test
```

| Suite | Pass | Fail | Total |
|---|---:|---:|---:|
| Parser | 9 | 2 | 11 |
| Costs | 10 | 0 | 10 |
| Schedule | 7 | 1 | 8 |
| API | 18 | 0 | 18 |
| Integration | 11 | 1 | 12 |
| Security | 14 | 0 | 14 |
| Smoke | 2 | 0 | 2 |
| Total | 71 | 4 | 75 |

Actual run: 75 tests, 71 pass, 4 fail, 0 skipped/cancelled/todo, exit code 1. Duration 478.110309 ms (runner report).
- I12: persisted negative budget -500 (BUG-008).
- P10: actual travelers 2, expected 3 (BUG-006; Norwegian-language requirement unresolved).
- P11: invalid date 2099-02-31 retained instead of valid calendar date 2099-03-03 or explicit rejection (BUG-005).
- S03: actual one night, expected zero (BUG-007; contradictory spec).
- A09: malformed JSON returns HTTP 400 in the current Vercel implementation (original BUG-003 locally retested, pass).

Full unedited terminal output is retained in the separate evidence package as `combined-75-tests.tap`; SHA-256 `e1c43427772ab9449575ec7e99c8765f5751b313e9fb77f65bce6d2433fb190d`. The same unedited output is now available as [combined-75-tests.tap.gz](../evidence/combined-75-tests.tap.gz) (compressed SHA-256 005790654dddf7ccb471c188de383212c6dffd96ea7fc832505bf5c5c34a73dc; verified Git blob fca3e59ef99d85f40bcdd725860ba39c315aaf7b). Browser screenshots remain in the separate evidence package. Historical runner logs remain in `docs/testing/archive/v1.3.1/docs/testing/evidence/`.

The older manual plan states 87 tests passed and references test files absent from main. Those results are not independently verified in the checked-out Vercel tree. Do not add the counts together or claim 87 passed; use the reproducible 75-test baseline above.

## Browser validation

Lars performed manual tests on Vercel on 10 December; deployed commit not independently established. Seven PASS, four PARTIAL, one historical Grok evidence item (no new key/call). See [manual browser report](manual-browser-report.md) and [consolidated bug log](../bug-log.md). Browser evidence is distinct from local mocked testing.

## Release gates

Resolve or explicitly accept each open issue; agree Norwegian support and conflicting day/night requirements; retest fixes; run on Node 24 from final clone; run full repo and history secrets scan; verify final deployment, live providers and accessibility; upload/link actual evidence; group review before merge. Do not claim application fixes based on this integration.

## Additional parser checks (outside the 75-test count)

Direct calls to parseRequest on the matched local Vercel source, with default form days=4 and travelers=1:

| Request | Days | Travelers | Notes |
|---|---:|---:|---|
| Five days in Tromsø with my partner | 5 | 2 | [] |
| 0 days in Bergen | 4 | 1 | [] |
| 20 days in Bergen | 14 | 1 | [] |

BUG-001/002 were not reproduced at parser level; BUG-004 remains reproducible. No browser retest or production fixes claimed.
