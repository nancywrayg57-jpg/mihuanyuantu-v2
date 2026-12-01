# Issue #116 · Plan A implementation (isolated official Node + strip-types scripts)

- **Issue**: https://github.com/nancywrayg57-jpg/mihuanyuantu-v2/issues/116
- **PR**: https://github.com/nancywrayg57-jpg/mihuanyuantu-v2/pull/117
- **Branch**: `cursor/v3-frontend-test-baseline-9973`
- **RepairRound**: 1/3（第1轮补证：最终 tip / frozen / 探针原始证据 / Owner 与逐项台账）
- **Host**: `hbs@192.168.89.128`
- **Generated**: 2026-12-01T10:28:51+08:00（初版）；**R1 update**: 2026-12-01T10:42:00+08:00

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
| SHA256 verified | yes — raw recheck in `plan-a-node-probe-reread.txt` |
| Minimal TS probe | raw command/source/stdout/exit in `plan-a-node-probe-reread.txt` |

Temporary PATH for verify only:

`~/.local/share/mihuanyuantu-test-tools/issue-116/node-v22.22.1-linux-x64/bin` + `~/.local/bin` prepended; no persistent profile change.

Initial install summary retained: `plan-a-node-install.txt`（历史摘要；探针细节以 reread 为准）。

## package.json (only allowed scripts)

```text
test= node --experimental-strip-types --experimental-test-isolation=none --test "tests/*.test.mjs"
test:routing= node --experimental-strip-types --experimental-test-isolation=none --test tests/public-site-routing.test.mjs
```

No other scripts, deps, lockfile, tests, or src changes.

## Dev-host verify

### Pre-freeze (historical; no HEAD binding)

| Check | Exit | Log |
| --- | --- | --- |
| `pnpm typecheck` | 0 | `plan-a-typecheck.txt` |
| `pnpm test` | 0 | `plan-a-test.txt` (23 pass / 0 fail) |
| `pnpm test:routing` | 0 | `plan-a-test-routing.txt` (5 pass / 0 fail) |

Aggregate: `plan-a-verify.txt`（明确为 pre-freeze，**不能**代替最终 tip 证据）。

### Final tip (R1)

在本轮聚合提交冻结新 tip 后，于开发机对该准确 tip 执行：

1. `pnpm install --frozen-lockfile`
2. `pnpm typecheck` / `pnpm test` / `pnpm test:routing`
3. 根目录：`HEAD` / `status` / `diff --check` / `secret_scan` / `docs/review-artifacts/issue-108/run_verify.py`

完整原始输出与真实退出码归档于 **PR 评论**（不为把 tip SHA/日志再提交入库）。

## Notes on prior diagnosis

- Prior `EXIT_PROBE=0` / `EXIT_STRIP=0` in `diagnose-strip-types.txt` were capture-chain statuses while TAP showed `not ok` / `fail 1`. Those logs are retained unchanged; they are **not** test success evidence.
- This delivery records real Node/pnpm exit codes from the isolated PATH runs above.

## Day0 / business

Does not complete remaining MVP-0.3 material/env gates; business implementation still not authorized.
