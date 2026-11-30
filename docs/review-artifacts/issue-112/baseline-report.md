# Issue #112 · Isolated backend baseline report

- **Issue**: https://github.com/nancywrayg57-jpg/mihuanyuantu-v2/issues/112
- **Branch**: `cursor/v3-isolated-baseline-9973`
- **Base main**: `2f43932b7ceecd0d7c643644881472023be6c599` (#110 / PR #111)
- **Host**: hbs@192.168.89.128
- **RepairRound**: 1/3
- **Generated**: 2026-12-01T03:39:57+08:00
- **Final tip SHA**: see PR tip / verify comment (no self-SHA chase)

## Principle

- Test-subprocess only: `DATABASE_URL_OVERRIDE=""` + `DB_DRIVER=sqlite` + `SQLITE_PATH=<exclusive temp file>`
- Fail-fast child assert: override empty, IS_SQLITE, scheme sqlite, URL embeds expected abs path
- `GEMINI_MODEL=gemini-3.1-pro-preview` for test process only (matches `config.py:373`; does not rewrite `.env` / policy)
- Does **not** modify aojuai-main business/tests, services, or persistent config
- #110 historical artifacts left unchanged

## Results

| Suite | Exit | Summary | Log |
|---|---|---|---|
| isolation assert + security | 0 | 14 passed | `pytest-security-isolated.txt` |
| isolation assert + full | 0 | **1570 passed**, 8 skipped | `pytest-full-isolated.txt` |
| ruff check . | 0 | All checks passed | `ruff-check.txt` |

Meta: `isolation-*-meta.txt`. Root-cause table: `failure-rootcause-readonly.md`.

## vs #110

| | #110 OVERRIDE helper | #112 empty-override helper |
|---|---|---|
| security | 14 passed | 14 passed |
| full | 9 failed / 1561 passed | **0 failed / 1570 passed** |
| gemini effective | flash (env pollution) | preview (test-process env) |

## Day0 status note

- MVP-0.3 sibling materials / pnpm / psql / staging gaps remain **BLOCKED** (unchanged)
- This green baseline ≠ Day0 complete ≠ R6/TOTP/M0/M1 implemented

## Runner identity（最终 tip 以 PR 评论为准）

- Outer entry（历史基线运行，提交前）:
  - `python3 docs/review-artifacts/issue-112/run_isolated_baseline.py --suite security --log ...`
  - `python3 docs/review-artifacts/issue-112/run_isolated_baseline.py --suite full --log ...`
  - `python3 docs/review-artifacts/issue-112/run_isolated_baseline.py --suite ruff --log ...`
- Security wall clock: 2026-12-01T03:18:28+08:00 → 2026-12-01T03:18:54+08:00（早于首交 tip 提交；不冒称提交后跑过）
- Full wall clock: 2026-12-01T03:29:14+08:00 → 2026-12-01T03:39:16+08:00
- Final tip runner file hash / git blob / AST / backend tree id: **see tip verify PR comment after round-1 freeze**（避免自引用 SHA 循环）

## Day0 gate

- MVP-0.3 sibling materials / pnpm / psql / staging remain **BLOCKED**
- Green baseline ≠ permission to start FR-002/T-002 business implementation
