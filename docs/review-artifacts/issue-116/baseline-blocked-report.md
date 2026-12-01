# Issue #116 · Frontend Node test TypeScript loading — BLOCKED diagnosis

- **Issue**: https://github.com/nancywrayg57-jpg/mihuanyuantu-v2/issues/116
- **Branch**: `cursor/v3-frontend-test-baseline-9973`
- **Base**: `8b66314267383d488a5c219fc9687a25629c357f`
- **Status**: **BLOCKED** (cannot green within current whitelist)
- **Generated**: 2026-12-01T04:42:51+08:00

## Root cause (verified)

1. Without flags: `ERR_UNKNOWN_FILE_EXTENSION` when `.mjs` tests import `../src/lib/*.ts`.
2. With `--experimental-strip-types` or `--experimental-transform-types`: `ERR_NO_TYPESCRIPT` — **Node.js is not compiled with TypeScript support**.
3. Host Node is Ubuntu `nodejs 22.22.1+dfsg...`; `process.features.typescript` evaluates to a disabled/unavailable feature for strip support.
4. Evidence: `diagnose-strip-types.txt`, `diagnose-rootcause.txt`.

## Whitelist constraint

Only `package.json` `scripts.test` / `scripts.test:routing` may change. No new deps, loaders, test/src edits, Node upgrade, or lockfile changes.

Therefore flipping scripts to `--experimental-strip-types` would still fail on this binary; leaving scripts unchanged preserves current #114-known failure mode.

## Minimal options for Owner (do not implement without authorization)

| Option | Change | Notes |
|---|---|---|
| A | Official Node build with TypeScript feature | Conflicts with “不升级 Node” unless Owner redefines |
| B | Allow `tsx` (or similar) test-only dep + lockfile | Smallest practical fix for `.ts` imports under node:test |
| C | Allow rewriting tests to import emitted `.js` | Touches tests / build step beyond current whitelist |

## package.json

**Unchanged** in this delivery (no false-green script).

## Day0

Does not complete MVP-0.3; business implementation still not authorized.
