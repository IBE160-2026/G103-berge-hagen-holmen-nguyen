# TripWeaver Norway – QA test package

This is a **test-only package** for TripWeaver Norway 1.3.1. It does not replace the app and does not contain production changes.

1. Extract `TripWeaver-Vercel(API FIXED)(1).zip` to a clean folder. Do not add API keys or personal settings.
2. Extract this package and copy `tests/` into the app root, beside `server/` and `package.json`.
3. In VS Code's terminal, open the application root and run:

```sh
node --require ./tests/setup.cjs --test tests/parser.test.js tests/costs.test.js tests/schedule.test.js tests/api.test.js
```

The suite ran on Node 22.16.0; the app declares Node 24.x, so verify again there. Baseline: 44 passed, 3 failed. Nonzero exit code is expected. See `docs/testing/automated-test-report.md` and `docs/testing/bug-log.md` for details. Do not overwrite group documentation or commit until the authoritative app version and test expectations are agreed. No external APIs or real keys are required.
