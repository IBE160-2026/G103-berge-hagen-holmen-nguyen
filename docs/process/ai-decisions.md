---
title: "TripWeaver Norway – AI Decisions, Corrections and Rejections"
version: "1.0"
status: "Process evidence"
updated: "2026-11-30"
course: "IBE160 – Programmering med KI"
team: "G103 – Team Alpha Omega"
product: "TripWeaver Norway"
---

# TripWeaver Norway – AI Decisions, Corrections and Rejections

## 1. Purpose

This document records concrete examples where AI-generated suggestions, plans or assumptions were not accepted without review.

The purpose is to demonstrate that AI was used critically.

The team has:

- rejected suggestions
- reduced unrealistic scope
- corrected inaccurate assumptions
- changed proposed technical approaches
- improved generated documentation
- verified recommendations against the running project

---

# 2. Decision Types

Each record uses one of the following outcomes:

- **Accepted**
- **Accepted with modifications**
- **Rejected**
- **Corrected**
- **Deferred**

---

# 3. AI-D01 – Original Product Scope Was Too Large

### AI / planning direction

The broader TripWeaver AI concept described a platform capable of:

- advanced natural-language planning
- live provider research
- direct bookings
- multiple booking providers
- payments
- dynamic booking management
- international travel
- advanced AI interaction

### Problem

The scope was too large for the IBE160 delivery and did not match the current application.

The existing PRD still treated coordinated booking as an important future stage even though implementation decisions remained unresolved.

### Team evaluation

A smaller working application was more valuable than claiming a large number of incomplete features.

### Decision

**Rejected for current MVP**

### New direction

TripWeaver Norway focuses on:

- Norwegian destinations
- itinerary planning
- weather
- maps
- routing
- public transportation
- aviation information
- accommodation research
- costs
- saved trips

### Evidence

- Updated Product Brief
- Updated `docs/planning/prd.md`
- PRD commit `b5fd731`

### Reason

The delivered application and documentation must match.

---

# 4. AI-D02 – Direct Booking Removed From Course MVP

### Initial suggestion

The product concept included coordinated booking across external providers.

### Problem

Direct booking would require:

- authorised commercial APIs
- live availability
- payment/security handling
- provider agreements
- booking-state verification
- significantly more testing

### Evaluation

A booking link or provider handoff is realistic.

Claiming direct booking without actual provider confirmation would violate the project's own reliability rules.

### Decision

**Rejected for IBE160 MVP**

### Final decision

Direct booking and payment processing are **post-course functionality**.

TripWeaver may show provider information or external handoff links.

### Related rules

- BR-02 – No invented availability
- BR-03 – No fabricated confirmation
- BR-04 – User control

---

# 5. AI-D03 – “Approved” PRD With Pending Decisions Was Corrected

### Initial document state

The previous PRD was marked:

> Approved

while major sections still contained:

> Pending

and several implementation decisions remained open.

### Problem

This created a contradiction.

Architecture and epics could not reliably use an “approved” scope that had not actually been decided.

### Evaluation

The document needed to describe the current delivery baseline rather than preserve the earlier wording.

### Decision

**Corrected**

### Change

A new PRD version was created with:

- explicit committed functionality
- conditional functionality
- post-course functionality
- non-goals
- architecture baseline
- demo/fallback requirements
- updated success criteria

### Evidence

Commit:

`b5fd731`

---

# 6. AI-D04 – Architecture Changed From Hypothetical to Actual

### Earlier state

The PRD described architecture as:

> Not Yet Decided

### Problem

By this stage, the repository already contained a working architecture.

The application had:

- browser frontend
- Node.js backend
- planner modules
- provider modules
- trip storage
- API integrations

### Evaluation

Continuing to describe architecture as undecided would be inaccurate.

### Decision

**Corrected**

### Final architecture

```text
Frontend
→ Node.js backend
→ Planner
→ Providers
→ External APIs
```

### Evidence

`docs/planning/architecture.md`

---

# 7. AI-D05 – LLM Should Not Control the Entire Application

### Possible AI-first approach

A travel application could send most user requests directly to an LLM and use the returned response as the trip plan.

### Problem

An LLM is not a reliable source for:

- live weather
- transport departures
- availability
- flight information
- hotel availability
- currency rates
- confirmed reservations

It may also require credentials and create unreliable demonstrations.

### Evaluation

Structured providers and planning logic are more appropriate for factual travel data.

### Decision

**Accepted with major modification**

### Final approach

The LLM is an **optional provider**, not the entire architecture.

```text
User
→ application logic
→ optional AI assistance
→ validation
→ planner/provider data
→ result
```

### Evidence

- `server/providers/llm.js`
- architecture document
- updated PRD

---

# 8. AI-D06 – Demo Must Not Depend on Every API Key

### Initial risk

Some AI-assisted or API-heavy designs assumed that all providers would be configured and reachable.

### Problem

A sensor or reviewer may run the application without:

- commercial API credentials
- LLM credentials
- every external provider being available

A demo that completely fails because one optional service is unavailable is too fragile.

### Evaluation

Core functionality should remain demonstrable independently of optional integrations.

### Decision

**Improved**

### Change

The PRD added:

**FR-033 – Demo-mode capability**

The architecture also treats provider failures as controlled states.

### Result

Optional external services should not prevent the complete application from starting.

---

# 9. AI-D07 – Large Integration Commit Was Not Rewritten

### Situation

TripWeaver Norway was initially integrated with a large commit:

`427836d – feat: add TripWeaver Norway MVP`

### Problem

The IBE160 process guidance prefers small, descriptive commits.

One possible approach would have been to rewrite Git history to make the process appear cleaner.

### Evaluation

Rewriting the history would reduce the honesty of the process evidence.

The large commit actually happened and should remain visible.

### Decision

**Rejected history rewriting**

### Final approach

Keep the genuine integration commit.

Improve the workflow from that point forward by using:

- smaller commits
- clearer commit messages
- branches
- pull requests
- linked tests and stories

### Evidence

Later commit:

`b5fd731 – docs: update PRD for TripWeaver Norway MVP`

---

# 10. AI-D08 – GitHub Authentication Diagnosis Was Corrected Through Evidence

### Initial problem

Push attempts returned:

- permission errors
- wrong-account authentication
- broken VS Code `askpass`
- password authentication errors

### AI process

Several troubleshooting suggestions were attempted.

Some did not resolve the problem immediately.

Terminal output was reviewed after each attempt.

### Correction

The final working configuration used:

- correct GitHub account
- GitHub CLI authentication
- GitHub credential helper
- removal of stale VS Code Git authentication variables

### Result

The branch was successfully pushed.

### Evidence

Branch:

`phong/tripweaver-mvp`

Commit:

`427836d`

Pull Request:

PR #5

### Decision

**Iteratively corrected based on real terminal output**

---

# 11. AI-D09 – Duplicate Repository Content Identified as a Problem

### Situation

A second `TripWeaver-Norway/` copy was added into a repository that already contained TripWeaver code at the root.

### Problem

This creates potential:

- duplicated source code
- unclear authoritative version
- larger repository
- maintenance problems
- sensor confusion

The added folder also contained generated cache data and a large bundled Node runtime.

### AI review

The duplication was identified as a repository-quality risk.

### Decision

**Correction recommended**

The final repository should have one clearly authoritative version of the application.

Generated cache data and unnecessary runtime binaries should not form part of normal source-code tracking.

### Status

Repository cleanup must be confirmed before final submission.

---

# 12. AI-D10 – Large Binary and Cache Files Were Flagged

### Git evidence

GitHub warned about:

`TripWeaver-Norway/runtime/node.exe`

because it was approximately 89 MB.

The project also included generated files under:

`data/cache/`

### Problem

These files are runtime/generated artefacts rather than core source code.

They increase repository size and reduce repository cleanliness.

### AI recommendation

Add generated data to `.gitignore` and avoid tracking unnecessary runtime binaries.

### Decision

**Accepted as repository-quality improvement**

### Status

Must be verified before submission.

---

# 13. AI-D11 – Fake Historical UX Evidence Was Rejected

### Possible documentation approach

It would be possible to create wireframes now and write as though they existed earlier in development.

### Problem

This would misrepresent the process.

### Evaluation

The sensor is interested in genuine process evidence.

### Decision

**Rejected**

### Final approach

The UX documentation states that no separate historical wireframes are claimed unless genuine evidence exists.

Wireframes created now should be labelled as current documentation/redesign work.

### Evidence

`docs/planning/ux-design.md`

---

# 14. AI-D12 – Tests Are Not Marked Passed Before Execution

### Possible documentation mistake

A generated PRD or traceability matrix could mark tests as passed because the functionality appears to exist.

### Problem

Code existing in the repository is not proof that the test passed.

### Decision

**Rejected**

### Final approach

Traceability uses statuses such as:

- Implemented
- Needs verification
- Partial
- Test needed

Tests only become `Verified` after actual execution and recorded evidence.

### Evidence

`docs/process/traceability.md`

---

# 15. Decision Summary

| ID     | AI suggestion / issue              | Decision                   |
| ------ | ---------------------------------- | -------------------------- |
| AI-D01 | Full TripWeaver AI scope           | **Rejected for MVP**       |
| AI-D02 | Direct booking in course version   | **Rejected / deferred**    |
| AI-D03 | Approved PRD with pending scope    | **Corrected**              |
| AI-D04 | Architecture still undecided       | **Corrected**              |
| AI-D05 | AI-first architecture              | **Modified**               |
| AI-D06 | Depend on all external APIs        | **Improved with fallback** |
| AI-D07 | Rewrite large Git history          | **Rejected**               |
| AI-D08 | Git authentication troubleshooting | **Iteratively corrected**  |
| AI-D09 | Duplicate source structure         | **Correction recommended** |
| AI-D10 | Cache/binary files in Git          | **Correction accepted**    |
| AI-D11 | Create fake historical UX evidence | **Rejected**               |
| AI-D12 | Mark unexecuted tests as passed    | **Rejected**               |

---

# 16. What This Demonstrates

These decisions show that AI output was not automatically accepted.

The development process included:

- evaluation
- verification
- correction
- scope reduction
- technical judgement
- comparison against the actual codebase
- comparison against terminal output
- explicit rejection of misleading documentation
- explicit rejection of unverified claims

This supports the IBE160 requirement that the team demonstrate active control over AI-assisted development.

---

**End of TripWeaver Norway – AI Decisions, Corrections and Rejections v1.0**

---

## AI-D13 – Preserve failing QA evidence and reconcile reports

**Accepted with modifications.** Keep four failing automated assertions rather than weakening them. P10 is explicitly requirement-dependent; S03 is a contradictory input edge case. Separate local mocked tests, manual hosted results and historical Grok evidence. Reject unsupported claim of 87 reproducible passing tests; actual integrated run is 71/75. The first security test setup error was corrected, not treated as an application defect. Preserve original bug IDs in archived records and map new IDs in the consolidated log. Do not invent fixes, screen evidence or release certification. No main update authorized. See [integrated QA report](../testing/final-validation/integrated-qa-report.md).
