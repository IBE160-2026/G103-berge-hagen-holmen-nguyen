# TripWeaver Norway – Security and repository review

9 December 2026. Scope: supplied Vercel v1.3.1 archive (SHA-256 5166c0e78e88bf8de37e24463f11eeda1ea497282746f1f080b2d239ef4b3006), and filename/tree review of main at d7b0034898b772ada4a121dda1334beb1c5fc794. No production requests, credentials or changes to app source.

## Executed checks

Node 22.16.0; native node:test. Run the new security.test.js in a clean extraction using the QA setup. Hosted mode is simulated locally, with a synthetic access code and synthetic OpenAI key. The web fetch guard is called directly, without contacting the blocked destinations.

| IDs | Checks | Result |
|---|---|---|
| SEC01–04 | Locked health omits AI details, missing/wrong access denied, correct access allowed | 4/4 PASS |
| SEC05 | Settings API masks synthetic private key | PASS |
| SEC06–11 | Local/private address guard rejects six representative addresses | 6/6 PASS |
| SEC12–14 | Unsupported protocol, URL credentials and nonstandard port rejected | 3/3 PASS |

Security suite: 14/14 passed. During development the first run incorrectly imported the settings/paths modules before setting hosted mode, producing three false failures. The test setup was corrected (not the application), and all checks passed on rerun.

Full combined run: 73 tests, 69 passed, 4 failed, zero skipped. Outstanding: I12, P10, P11, S03. Combined TAP SHA-256: 89776e42c1f2b3133779ffe17f218aa6a4ef573c34c544f81c3722425f573513. See copied security runner log in evidence. Original raw full rerun is retained in the local QA package.

## Archive and main tree

All 141 original archive files unchanged after testing. 105 UTF-8 files scanned for common private-key, OpenAI/xAI, Anthropic, GitHub, Google and AWS token patterns: no matches. No actual .env, settings.json, node_modules, data or .vercel files in the archive. This is a limited regex scan, not proof of absence of secrets.

Main tree: 261 entries, not truncated. No matching .env (other than examples), settings.json, node_modules, data, .vercel or ZIP paths found. Both root and TripWeaver-Norway/runtime contain ABOUT.txt and NODE-LICENSE.txt. No node.exe at those inspected paths. Duplicate application folders remain. Filename checks are not content checks or history scans.

## Production review items

- Confirm actual deployed access-code policy, per-user/owner cost limits, and rate limits; the tested access gate is shared rather than per-user authentication. Test only in an approved staging environment.
- Review ownership and deletion of shared Redis trip links if Redis is enabled. Verify isolation, retention and authorization with synthetic data. No hosted storage access was tested.
- Review configurable AI endpoints, public-address checks including DNS/redirect handling, and network egress controls. Passing representative guard unit tests does not establish complete SSRF protection.
- Review client-side key storage and log redaction; Google Maps browser key is intentionally public in the design and should be restricted by referrer/API.
- Run a complete repository and Git-history secrets scan locally before delivery; rotate any real exposed keys rather than merely deleting files.
- Repeat these tests on final main and Node 24; verify deployed headers and access configuration separately.

No production security certification or comprehensive penetration test is claimed.
