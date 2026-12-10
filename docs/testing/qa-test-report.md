Metadata
title
TripWeaver Norway – QA Test Report
version
1.1
status
QA validation
updated
2026-12-08
course
IBE160 – Programmering med KI
team
G103 – Team Alpha Omega
product
TripWeaver Norway
TripWeaver Norway – QA Test Report
This clean v1.1 file contains the QA sections that were present in the supplied patch.
It removes Git diff markers and preserves the documented QA changes without inventing omitted sections.

QA Summary
QA Area Status
Invalid input EVIDENCE PENDING
Empty fields EVIDENCE PENDING
Repeated actions EVIDENCE PENDING
Provider failure handling PASS (see QA-023)
Responsive layout PASS (see UX validation)
Accessibility (automated) PASS (see UX validation)
Packing list N/A – removed from MVP
QA-023 – Provider Failure Handling
The architecture and planner include provider separation and fallback behaviour.

On 2026-12-07 the application was run on a machine with no access to the external data providers (DNS lookups failed with ENOTFOUND). This is a real provider outage, not a simulated one.

Observed behaviour
The Conditions page showed one error box per failed section, for example:
Could not load this – MET Norway could not be reached
Could not load this – Norges Bank could not be reached
The rest of the page and the navigation kept working.
A trip was still generated with the built-in planner using the request 2 days in Bergen.
The itinerary showed a warning with a next step:
Dinner could not be scheduled. No dinner venue found near Bergen in the map data.
Action: Add one more day
The My trips page, the trip tabs and the Settings page stayed usable.
Limitation
The provider messages end with the technical code in brackets, for example (ENOTFOUND).

The service name and the problem come first, but the code could be replaced by a plain-language explanation.

Evidence
docs/testing/evidence/error-state.png
docs/testing/evidence/mobile-itinerary.png
Result
PASS (with the limitation above)

Evidence
Current evidence includes:

docs/testing/evidence/
├── AI-model.jpeg
├── prosess-updatering.png
├── reisemuligheter.png
├── søker-opp-steder.png
├── error-state.png
├── empty-state.png
├── mobile-plan.png
└── mobile-itinerary.png
Recommended additional evidence:

bergen-flam-itinerary.png
oslo-itinerary.png
empty-input.png
invalid-days.png
repeated-action.png
provider-failure.png is covered by error-state.png.

36. Remaining QA Work
    Before final submission, the highest-priority remaining QA tasks are:

Capture screenshots or logs for negative input tests.
Intentionally simulate at least one provider failure. Done on 2026-12-07; see QA-023.
Verify repeated plan editing.
Confirm parser fixes or document known limitations for traveller count and duration.
Update EVIDENCE PENDING tests after evidence has been captured.
Overall QA Assessment
Validated areas include:

provider failure and fallback behaviour
responsive layout, documented separately in docs/testing/ux-validation.md v1.1
automated accessibility validation, documented separately in docs/testing/ux-validation.md v1.1
AI-assisted research
complex natural-language requests
The strongest remaining QA gap is formal evidence for negative input scenarios:

empty fields
invalid values
repeated actions
Provider failure was observed on 2026-12-07 and is documented in QA-023.

Responsive layout, keyboard use and accessibility were validated separately in docs/testing/ux-validation.md v1.1.

Overall status:

NEGATIVE TEST EVIDENCE: PARTIAL

PROVIDER FAILURE TESTING: PASS

End of TripWeaver Norway – QA Test Report v1.1

---

## QA integration update – 10 December 2026

Current reproducible baseline: 75 automated tests, 71 pass, 4 fail on Node 22.16.0; Node 24 and final release retest pending. See [integrated QA report](final-validation/integrated-qa-report.md) and [manual browser results](final-validation/manual-browser-report.md). The older 87-test statement and references to absent test files are historical and not verified on main. The browser results supply new evidence for empty/short input, repeated clicks, itinerary, refinement, save/reopen/delete, keyboard and focus; cost breakdown, layout switch, offline message and accessibility remain partial. Earlier provider-outage evidence is separate from the simulated tests. Historical Grok evidence is not a new API run. Original screenshot links not found in the tree remain pending; separate QA evidence package is available.
