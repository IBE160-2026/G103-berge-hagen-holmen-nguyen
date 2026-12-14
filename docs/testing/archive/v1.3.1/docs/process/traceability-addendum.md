# Traceability addendum – QA v1.3.1

Supplement to docs/process/traceability.md on main. Requirement and test IDs below are from the existing matrix. The new evidence concerns the supplied 1.3.1 archive, not a verified final main commit.

| Existing requirement / test | New evidence | Status |
|---|---|---|
| FR-001–003 / T-001 | A18, I01–03 | Local mocked integration pass; P11 invalid date open |
| FR-004 / T-002 | A07–09, P07, P11, I12 | Partial: invalid calendar and negative budget |
| FR-005–006 | P01–10, I04–05 | Partial: Norwegian count expectation open |
| FR-007–010 / T-003 | A04–05 | API subset pass; destination UI/live detail pending |
| FR-011–014 / T-004–005 | A15, A18 | Mocked fallback pass; live weather pending |
| FR-015–018 / T-006–007 | S06–07 | Isolated travel calculation pass; actual maps/routing failure UI pending |
| FR-019 / T-008 | I07–08 | Mocked no-data/outage pass; live journey verification pending |
| FR-020–021 / T-009 | No new end-to-end evidence | Pending |
| FR-023–025 | I09–10 | Estimates and missing live offers tested; provider handoff pending |
| FR-026–027 | A18, I03–05 | Planner/HTTP pass in tested scenarios; displayed itinerary pending |
| FR-028 / T-010 | A16, A18, I01–02 | Local persistence pass; hosted isolation pending |
| FR-029 | C01–10, I02–04, I12 | Selected cost checks pass; negative budget fails |
| FR-030 | I02–06, I11–12 | Refinement partial; invalid operation remains |
| FR-031–033 / T-005, T-014 | A01, A15, A18, I08–11 | Selected warnings/fallback pass; production verification pending |
| NFR-004 / T-011 | A07–09, I01, I06, P11, I12 | Partial; concurrency/UI pending |
| NFR-002–003 / T-012 | manual-test-plan.md | Blocked in current environment |
| NFR-006/008 / T-013 | Clean ZIP startup, suite under Node 22 | Partial; final clone on Node 24 pending |
| G-08 / T-015 | QA AI process addendum, bug logs, test commits | Evidence exists; group review and final links pending |

QA commits: cf9442fea929fe15b1531395cb2cd6cd20b577b8 (initial suite); ed52a6af8ec26551cfe888af4d3bcabc28d1afa7 (extended integration). Third QA commit contains security suite and this addendum. Link final tested production commit only after it exists and the test run is complete. No invented links to production fixes.
