# AI-assisted QA – process record

9 December 2026. User requests in order: "Bare å begynne med testing."; "Kan du lage en branch på repoet som ikke endrer main?"; "fortsett med arbeidet her nå. Hva er neste trinn?"; "Fortsett."; "Jeg vil fullføre alt jeg kan gjøre her nå. Hva er neste steg?"

The assistant inspected supplied code, created and ran tests in a separate extraction, reported failed assertions, and committed QA-only files on lars/qa-testing. The user requested independent testing rather than production development. The first two commits preserve actual baseline and integration results. No production fixes were made.

Decisions and corrections:
- Use native Node test runner and deterministic external-service fixtures instead of claiming live API results or consuming paid keys.
- Keep failed assertions rather than adjusting expectations to obtain a perfect pass rate. Norwegian-language and conflicting day/night expectations need group agreement.
- The first security test run imported the app's path/settings dependency before hosted-mode configuration; three false failures resulted. Reordered setup before module import and reran, without changing production code. All 14 security assertions then passed.
- Browser automation was attempted but blocked by ERR_BLOCKED_BY_ADMINISTRATOR. Do not mark visual tests passed or use fabricated screenshots. Provide a pending manual protocol.
- Scope secret review to actual scanned archive text and main tree filenames; do not claim history or production configuration was checked.
- Preserve existing group reports and add traceability/QA supplements because tested code differs from main. No merge or production deployment was performed.

Evidence: test sources, TAP logs, bug logs, security review, release summary, traceability addendum and commit history. The team must review requirements, test accuracy and actual final release results. This documents AI-assisted work, not an assertion that all tests were manually performed by a student.
