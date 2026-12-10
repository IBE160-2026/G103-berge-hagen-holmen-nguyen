# Bug log – Round 2

Baseline: TripWeaver v1.3.1 supplied archive; Node.js 22.16.0. Previous BUG-001 through BUG-003 remain in bug-log.md.

## BUG-004 – Negative budget accepted by direct refinement operation

- Status: Open; confirmed through local HTTP API and persisted trip state.
- Suggested severity: Medium (invalid financial planning input, not evidence of actual payment or booking).
- Test: I12, integration.test.js.
- Reproduction: generate a valid Oslo trip, then POST to /api/trips/{id}/refine with the JSON body below. Retrieve the saved trip with GET /api/trips/{id}.
```json
{"message":"Change budget","ops":[{"op":"budget","amount":-500,"currency":"NOK"}]}
```
- Expected: reject invalid operation or leave previous valid budget unchanged. Agree whether zero is allowed.
- Actual: saved spec.budget.amount is -500; the assertion reports "Persisted budget: -500".
- Likely cause: server/app.js forwards supplied operations to engine.refineTrip; server/planner/refine.js applies the budget operation using numeric coercion without checking range.
- Impact: invalid stored budget and potentially misleading budget guidance. Normal UI reachability and AI-generated negative amount reachability have not been established.
- Suggested fix: validate allowed operation types and fields on the server, require finite nonnegative/positive budget according to the agreed requirements, and validate currency. Return a clear error without saving the invalid change.
- Retest: rerun I12, I02 and I06; add zero, nonnumeric, excessively large and unsupported currency cases after agreeing limits. No production fix has been made.
