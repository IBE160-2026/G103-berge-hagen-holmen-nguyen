# TripWeaver Norway V5 – local validation

Date: 14 December 2026  
Candidate: 1.4.0 (provided V5 ZIPs)  
Compared with GitHub main: `d38dad7234526c780d918d65753b1263c18b8747`

## Scope
- The shared files in the two supplied ZIP archives are byte-identical (144 files).
- The Norway ZIP additionally includes a Windows launcher and three runtime files, including a 93,944,648-byte `node.exe`.
- Relative to the Vercel application on main: 38 modified files and 3 new files. The ZIPs omit all eight existing QA test/setup files and remove the npm test command.
- The candidate preserves the existing test suite and restores the npm test command. No changes were made to the supplied V5 application JavaScript/CSS/HTML or deployment configuration beyond the archive's own changes.

## Results
Node.js 22.16.0 in a Linux sandbox, 14 December 2026.
- 90 non-vendored JavaScript files: syntax check passed.
- Local server started; `/api/health` returned 200, version 1.4.0, built-in planner without an AI key.
- Desktop/mobile HTML and JS endpoints, destinations, trips and settings returned 200. Unknown endpoint returned 404.
- Invalid date, nonpositive budget, invalid duration and excessive traveller count: HTTP 400. Malformed JSON: HTTP 400.
- All eight QA files were checked against the Git blob SHA in main. Original tests against V5: 65/75 passed, 10 failed.
- All four previously failing tests I12, P10, P11 and S03 passed without modifying their assertions.
- The new failures were due to a hard-coded version in A01, missing day indexes/dates in cost fixtures (C01–C06), an added `perPerson` field in P02/P03, and a missing activities array in S01. The fixture and expectation updates retain the original assertions on budget amounts, currencies, trip duration and hotel nights.
- Added A19 (invalid form fields), C11 (daily costs reconcile), P12 (budget per person), and strengthened integration cost reconciliation.
- Final result: 78/78 passed, 0 failed, 0 skipped, exit code 0.

## Remaining verification
The existing setup blocks external fetch traffic except loopback and uses mocked providers. These results are not a Windows or Node.js 24.x run, a browser/UI retest, a live API test, or a Vercel deployment test. Run `npm test` on Node.js 24, manually exercise planning and mobile layout, and check the Vercel preview before merging. Do not delete legacy application copies until the deployment root and references have been verified.

## Consolidation of the application directory
The verified V5 app tree from `TripWeaver-Vercel/` was moved to `TripWeaver-Norway/`. The original 152 tracked files were matched to the pre-move local tree, and the test suite was run from the new directory on Node.js 22.16.0: 78 passed, 0 failed, 0 skipped. The application code and tests are unchanged. Only the app README, ignore rules and Windows launcher change inside the application folder. Old application copies remain available at commit `4d111b6a5cb85f8590fcfb475f5fd0e76820172e`; historical QA documents keep their original paths and results. Local startup from GitHub is the primary delivery. Vercel is optional and its Root Directory has not been verified or changed. Node.js 24 and the Windows launcher still require a real-PC check.

## Updated web preview
The group supplied a new V5 web preview URL: https://tripweaver-vercelv5.vercel.app/. This supersedes the earlier preview address for current instructions. Historical browser and usability test results retain their original deployment context. The updated URL is not evidence of a new deployment or browser test performed for this report. Local startup from GitHub remains the primary assessment path.

## Additional PC verification
Lars reported that V5 was tested and worked well on another PC. This is a group-reported successful check, not an independently executed test. The exact startup method, Node.js version and individual test cases were not specified; no new automated test count or comprehensive browser coverage is claimed.
