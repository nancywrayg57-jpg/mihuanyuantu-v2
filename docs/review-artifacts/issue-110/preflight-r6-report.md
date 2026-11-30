# Issue #110 · Preflight R6 Report · 开工前置与认证链只读盘点

- **Issue**：https://github.com/nancywrayg57-jpg/mihuanyuantu-v2/issues/110
- **分支**：`cursor/v3-preflight-r6-audit-9973`
- **作者**：`@xtzhou247`
- **基线 main**：`00a3fc8667b63af8620fc1f99ba9dff634ef8e44`（#108 / PR #109 squash）
- **开发机**：`hbs@192.168.89.128`；工作区 `/home/hbs/hbs-projects/mihuanyuantu-v2`
- **RepairRound**：1/3（第1轮返修后）
- **最终 tip SHA**：以 PR tip 与验证评论为准（本文件不自引用追提交）
- **报告生成时刻**：2026-12-01T02:16:29+08:00

> 本单只交付开工证据与只读盘点；**不**表示 R6/TOTP/M0/M1 实现通过。

## 0. #108 收口

- PR #109 已 squash 合入：`00a3fc8…`
- Owner 合入收口原文：https://github.com/nancywrayg57-jpg/mihuanyuantu-v2/pull/109#issuecomment-7287108267
- 已追加进本单 `agent-worklog.md`（只追加，不改历史）

## 1. MVP-0.2 协作账号 / 分支门禁

| 项 | 证据 | 状态 |
|---|---|---|
| Collaborator 身份 | `gh api user` → `xtzhou247` | 已核实 |
| 仓库权限 | collaborators/xtzhou247 → `write`；admin=false | 已核实 |
| 分支命名 | 本单 `cursor/v3-preflight-r6-audit-9973` | 已核实 |
| merge 方法 | repo `allow_squash_merge=true`，merge/rebase=false；`delete_branch_on_merge=true` | 已核实 |
| 禁自评自合 | 宪法 AGENTS§7；本账号无 admin；protection API 对本 Write 账号 404（Owner 已声明 CI gate + enforce_admins + squash） | 证据部分依赖 Owner 既有核验 |
| 结论 | Collaborator 侧门禁可开工；protection 细节以 Owner 核验为准 | **CODE_DONE（待 Owner ACCEPTED）** |

原始输出：`docs/review-artifacts/issue-110/env-git-collab.txt`

## 2. MVP-0.3 三环境意图与隔离

| 环境 | 意图 | 本机事实 | 缺口 |
|---|---|---|---|
| **dev** | 开发机日常编码/端测 | 主机 `192.168.89.128`；PG 监听 `127.0.0.1:5432`（进程存在）；Redis `127.0.0.1:6379`（redis-server 8.0.5）；Python 3.14.4 + backend `.venv`；Node v22.22.1；**pnpm 缺失**；**psql client 缺失** | pnpm 未装（前端门禁本机不可跑）；同级 `../生产物料/` **不存在** |
| **staging-audit** | 预发/审计意图 | 本单未连接；仅记录为未来隔离目标 | 无本机实例证据 |
| **prod** | 仅止血/现网用途登记 | 本单**不连接、不配置、不部署** | 仅保留意图位 |

### 凭据边界

- 宪法：只读**仓库同级** `../生产物料/`，只记键名/是否具备，不输出值。
- 实测：同级目录 **absent**；本机存在仓内 gitignore `/生产物料/`（文件名可见，**未读取内容**，不在授权边界内）。
- 结论：凭据同级边界 **BLOCKED（路径缺失/错位）**；不扩展读取到仓内密文。密钥键名待同级目录就位后再登记。

原始输出：`docs/review-artifacts/issue-110/env-runtime.txt`

## 3. MVP-0.4 基线与五模块复用清单

- 同步基线：`git rev-parse HEAD` = `00a3fc8…`（与 `origin/main` 一致，分支新建时）
- 文档门禁复跑：`docs/review-artifacts/issue-108/run_verify.py` → exit 0（见 `baseline-docs-verify.txt`）

五模块路径/入口/测试/边界见下方 §5 与 `r6-auth-inventory.md`。

## 4. MVP-0.5 跟踪状态合同

本规划跟踪板继续使用本文件；允许状态：`TODO` / `DOING` / `BLOCKED` / `CODE_DONE` / `CODEX_PASS` / `ACCEPTED`。

Day0 本单交付后建议状态（**未勾选 [x]，未宣称 Owner 验收**）：

| ID | Collaborator 建议状态 | 说明 |
|---|---|---|
| MVP-0.2 | CODE_DONE | 账号/分支/squash 证据已归档 |
| MVP-0.3 | BLOCKED | 同级生产物料缺失；staging/prod 仅意图；pnpm 缺失 |
| MVP-0.4 | CODE_DONE | main 基线 + 五模块盘点已归档 |
| MVP-0.5 | CODE_DONE | 本跟踪表与状态合同已显式维护 |

## 5. R6 源码盘点（MVP-1.7 源码部分）

完整脱敏盘点见：`docs/review-artifacts/issue-110/r6-auth-inventory.md`

### FR-002 对照（摘要）

| 要求 | 判定 | 证据要点 |
|---|---|---|
| SEED_CREDENTIAL_REVOKED | **缺口**（实现） / **已有源码入口**（种子定义） | 种子在 `bootstrap.py`（非 `seed.py`）；未见生产吊销路径；禁止本单试登录 |
| RBAC_OR_2FA_REQUIRED | **已有源码（RBAC）** / **缺口（TOTP/2FA）** | 角色门在 deps/realphotos auth；全仓无 `TOTP`/`totp` 命中 |
| 5次失败锁15分钟 | **已有源码 + 已有测试 + 隔离SQLite运行证实** | 同上；最终证据见 `pytest-security-isolated.log`（override 临时库；14 passed）；不代表真实账号/生产验收 |

> 「运行证实」仅覆盖隔离 SQLite 安全回归，不冒充生产账号盘点。

### 下一最小实现切片（建议，不在本单实现）

1. 种子口令吊销/轮换策略与运行开关（SEED_CREDENTIAL_REVOKED）
2. 平台高权限角色 TOTP 绑定与强制校验（RBAC_OR_2FA_REQUIRED）
3. 统一错误码/文案与 V3 FR-002 对齐；补集成测试
4. 先修绿全量 pytest 存量失败（见下）再开业务实现

## 6. 开发机专项命令结果（含第1轮隔离补证）

### 6.1 Fixture / settings 只读核验

| 位置 | 影响 |
|---|---|
| `app/core/config.py:57-63` | Settings 读取 `backend/.env` |
| `app/core/config.py:196-215` | `DATABASE_URL_OVERRIDE` 优先于 `DB_DRIVER`/`SQLITE_PATH` |
| `tests/conftest.py:39-65` | session `bootstrap_sqlite_schema`：若 `settings.IS_SQLITE` 则 `init_db` + `seed_initial_data`（合成种子） |
| `tests/security/conftest.py` | 部分 security 用例另有 memory SQLite fixture；**不能**单独证明全局 engine 隔离 |
| `app/core/config.py:373` | 源码默认 `GEMINI_MODEL=gemini-3.1-pro-preview` |

### 6.2 有效隔离自证（失败即停止）

辅助脚本：`docs/review-artifacts/issue-110/run_isolated_baseline.py`

- 新建独占目录 `/tmp/issue110-iso-*/aoju-issue110.sqlite`
- 显式设置 `DATABASE_URL_OVERRIDE=sqlite+aiosqlite:///<该路径>`（日志只记 present，不打印完整 URL）
- 子进程断言：`override_present`、`IS_SQLITE`、scheme=sqlite、URL 含期望绝对路径；失败 exit 2 不跑测试
- 实测：`gemini_model_effective='gemini-2.5-flash'` 且 `gemini_is_source_default=False` → 与源码默认不一致，**根因=环境/.env 覆盖（待核实具体键，未打印密文）**；本单不改源码/测试/模型政策

元数据：`isolation-security-meta.txt`、`isolation-full-meta.txt`

### 6.3 隔离后运行结果

| 命令 | 退出码 | 日志 |
|---|---|---|
| isolated security pytest | 0（14 passed） | `pytest-security-isolated.log` |
| isolated full pytest | 1（**9 failed** / 1561 passed / 8 skipped） | `pytest-full-isolated.log` + excerpt |

全量失败（只记录，不修业务代码）：

1. `test_gemini_default_is_local_available_model`（期望源码默认 preview；生效为 flash）
2. `test_cache_namespace_defaults_to_db_name`
3. `test_profile_follows_db_driver` / `test_redis_defaults_off_for_lite_and_on_for_standard`
4. 5× `test_dialect_features.py::*`（与 override 下 dialect/driver 观测相关；根因待后续实现单核实）

> 历史首次交付仅设 `DB_DRIVER/SQLITE_PATH`、缺 override 自证：标为**当时隔离证据不足**；不能倒补为已验证。当前第1轮补证后才具备“未指向业务 PG”的可核对依据（scheme/path 断言）。

报告更新时刻：2026-12-01T02:54:21+08:00


## 7. 白名单外未改

未修改 `aojuai-main` 业务/模型/测试、依赖锁、CI、AGENTS、保护规则、Secrets、prototype、生产配置；未 seed/吊销/TOTP；未连生产。

## 8. 附件索引

- `env-git-collab.txt` / `env-runtime.txt`
- `baseline-docs-verify.txt`
- `ruff-check.txt` / `pytest-security.txt` / `pytest-full-summary.txt`
- `r6-auth-inventory.md`
- `ruff-pytest-security.txt`
