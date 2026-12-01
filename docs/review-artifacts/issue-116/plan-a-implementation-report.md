# Issue #116 · Plan A implementation (isolated official Node + strip-types scripts)

- **Issue**: https://github.com/nancywrayg57-jpg/mihuanyuantu-v2/issues/116
- **PR**: https://github.com/nancywrayg57-jpg/mihuanyuantu-v2/pull/117
- **Branch**: `cursor/v3-frontend-test-baseline-9973`
- **RepairRound**: 0/3（Owner 范围澄清继续实施；不计正式返修）
- **Host**: `hbs@192.168.89.128`
- **Generated**: 2026-12-01T10:28:51+08:00

## Owner scope (binding)

- Official Node **v22.22.1 linux-x64** only, parallel under user tool dir.
- Do **not** replace `/usr/bin/node`, profiles, services, deps, lockfile, assertions, CI, or business code.
- Repo whitelist remains: `package.json` `scripts.test` / `scripts.test:routing` only (+ evidence / state files).
- Source: https://nodejs.org/dist/v22.22.1/node-v22.22.1-linux-x64.tar.xz
- Expected SHA256: `9a6bc82f9b491279147219f6a18add1e18424dce90d41d2a5fcd69d4924ba3aa`

## Isolated runtime (host-only; not committed)

| Item | Value |
| --- | --- |
| Install dir | `/home/hbs/.local/share/mihuanyuantu-test-tools/issue-116/` |
| Binary | `.../node-v22.22.1-linux-x64/bin/node` |
| Version | `v22.22.1` |
| `process.features.typescript` | `strip` |
| System `/usr/bin/node` feature | `false` (unchanged) |
| SHA256 verified | yes (matches SHASUMS256.txt + Owner expected) |
| Minimal TS probe | `node --experimental-strip-types` on temp `.ts` → exit 0 |

Temporary PATH for verify only:

`~/.local/share/mihuanyuantu-test-tools/issue-116/node-v22.22.1-linux-x64/bin` + `~/.local/bin` prepended; no persistent profile change.

## package.json (only allowed scripts)

```text
test= node --experimental-strip-types --experimental-test-isolation=none --test "tests/*.test.mjs"
test:routing= node --experimental-strip-types --experimental-test-isolation=none --test tests/public-site-routing.test.mjs
```

No other scripts, deps, lockfile, tests, or src changes.

## Dev-host verify (pre-freeze; re-run on tip after commit)

| Check | Exit | Log |
| --- | --- | --- |
| `pnpm typecheck` | 0 | `plan-a-typecheck.txt` |
| `pnpm test` | 0 | `plan-a-test.txt` (23 pass / 0 fail) |
| `pnpm test:routing` | 0 | `plan-a-test-routing.txt` (5 pass / 0 fail) |

Aggregate: `plan-a-verify.txt`.

## Notes on prior diagnosis

- Prior `EXIT_PROBE=0` / `EXIT_STRIP=0` in `diagnose-strip-types.txt` were capture-chain statuses while TAP showed `not ok` / `fail 1`. Those logs are retained unchanged; they are **not** test success evidence.
- This delivery records real Node/pnpm exit codes from the isolated PATH runs above.

## Day0 / business

Does not complete remaining MVP-0.3 material/env gates; business implementation still not authorized.
