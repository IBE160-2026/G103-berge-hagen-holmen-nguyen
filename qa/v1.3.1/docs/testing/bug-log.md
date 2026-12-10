# TripWeaver Norway – Bug Log (initial QA)

Baseline: supplied Vercel API FIXED archive v1.3.1; Node.js 22.16.0. No source code changes or retests after a fix have been made. Severity below is proposed, not a team decision.

| ID | Test | Summary | Suggested severity | State |
|---|---|---|---|---|
| BUG-001 | P11 | Invalid calendar date retained in normalized spec | Medium | Open |
| BUG-002 | P10 | Norwegian number words for traveler count not recognized | Medium if Norwegian is supported | Requirement clarification |
| BUG-003 | S03 | Conflicting single-day spec produces one hotel night | Medium | Open edge case; confirm reachable input |

## BUG-001 – Invalid date

- **Location:** `server/planner/parse.js`, `normalizeSpec`; date utilities in `server/lib/util.js`.
- **Reproduce:** run P11, or call `normalizeSpec({startDate:'2099-02-31',days:3})`.
- **Expected:** reject the impossible date or normalize consistently to a valid calendar date.
- **Actual:** startDate remains `2099-02-31`, while JavaScript calendar normalization yields `2099-03-03`. Date arithmetic can therefore disagree with the original string.
- **Likely cause:** pattern and string comparison validate date format and recency, not actual calendar validity.
- **Proposed fix:** validate calendar components and return a clear validation error or explicit consistent replacement. Verify API/UI and AI-provided inputs too.
- **Retest:** rerun P11 and add invalid month, non-leap February and valid leap-day tests. Not run after fix (no fix yet).

## BUG-002 – Norwegian traveler count

- **Location:** `server/planner/parse.js`, `findTravelers` / `parseRequest`.
- **Reproduce:** run P10; input `Fire dager i Oslo for tre personer, budsjett 5000 kr`.
- **Expected under proposed Norwegian-language acceptance:** three travelers.
- **Actual:** two travelers, the default. The input can lead to an incorrect group-cost estimate. This test isolates traveler count, not Norwegian duration support.
- **Likely cause:** traveler expressions recognize English number words and English nouns; Norwegian `tre personer` is not recognized.
- **Proposed fix:** if Norwegian is in scope, extend parsing and test Norwegian number words/nouns and structured form fallback. Otherwise document supported language and revise acceptance expectation with team approval, rather than treating the assertion as a confirmed product defect.
- **Retest:** run P10 after a fix or agreed test change. Not run after fix.

## BUG-003 – One-day itinerary with contradictory night count

- **Location:** `server/planner/context.js`, `allocateDays`.
- **Reproduce:** run S03; call `allocateDays({days:1,startDate:'2027-01-10',destinations:[{id:'oslo',nights:1}]})`.
- **Expected under proposed invariant:** a single-day trip should not charge for a hotel night, or the contradictory request should be rejected/extended consistently.
- **Actual:** one stay night is returned for one itinerary day.
- **Likely cause:** when the allocated nights exceed the permitted number of nights, the adjustment loop stops if no stay has more than one night.
- **Impact:** possible inconsistent accommodation and cost estimate if the contradictory spec reaches the allocator. Ordinary one-day input without explicit nights passes S02. Reachability from normal UI or AI output has not yet been established.
- **Proposed fix:** enforce `sum(stays.nights) == days - 1` or reject inconsistent inputs during normalization; agree the expected handling with the team first.
- **Retest:** run S02 and S03; add a full API scenario for conflicting day/night instructions. Not run after fix.
