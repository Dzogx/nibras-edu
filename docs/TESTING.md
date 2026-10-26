# Testing and local verification

## Install

```bash
npm install --no-audit --no-fund
```

The project supports Node.js 20 or newer. Do not run the E2E suite until the
Playwright browser binary has been installed at least once:

```bash
npm run test:e2e:install
```

## Verification commands

```bash
npm test                 # unit, schema, API, and pedagogical regression tests
npx tsc --noEmit         # full TypeScript check
npm run lint             # ESLint (warnings are reported separately)
npm run build            # prebuild checks, then optimized Next.js build
npm run test:e2e         # browser smoke tests under ./e2e only
```

Playwright starts `npm run dev` on port 3000 by default. To test an already
running deployment or preview, set `PLAYWRIGHT_BASE_URL`; Playwright will then
use that server instead of starting another one:

```bash
PLAYWRIGHT_BASE_URL=https://preview.example npm run test:e2e
```

When the browser is installed outside Playwright's default cache, its executable
can be selected with `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`; optional extra launch
arguments can be supplied through `PLAYWRIGHT_CHROMIUM_ARGS`.

The Playwright config deliberately restricts discovery to `e2e/**/*.spec.ts`.
Vitest tests under `src/` and `scripts/` must not be collected by Playwright.
The full command list is suitable for local verification or a CI job; currently
only the repository's existing curriculum-integrity workflow is configured.

## Scope and current limitations

The current E2E smoke tests cover the public landing page and the no-account
trial entry point. They do not replace authenticated workflows for generation,
correction, or gradebook use; those still need a stable seeded test account and
isolated test data before they can be added safely. Tests that require real AI,
Supabase credentials, or production services must remain opt-in and must not
write to production data.
