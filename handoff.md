# 蜜獾原图 V3 · 新会话移交

> 每轮必读：`handoff.md` → `anchor.md` → `checkpoint.md` → `agent-worklog.md` → `AGENTS.md` → `docs/v3_prd_v1_0.md`。

## 1. 一分钟接手

| 项 | 值 |
| --- | --- |
| 世代 | **V3** |
| 当前工单 | Issue **#114** / 分支 `cursor/v3-day0-runtime-tools-9973`：Day0 工具准备（RepairRound 1/3） |
| 已合入 | #108/#109；#110/#111；#112/#113（后端隔离基线绿） |
| Collaborator | `@xtzhou247` |
| Owner | `@nancywrayg57-jpg` |
| 开发机 | `hbs@192.168.89.128`；pnpm 9.15.9（`~/.local/bin`）；psql client 19 |
| Day0 | 工具部分就绪；同级 `../生产物料/` 仍 **BLOCKED**；前端 `pnpm test` 存量 2 fail |
| 下一步 | 本单收口 → 凭据/环境缺口仍须管理员 → 未解除前不派 FR-002 业务实现 |

## 2. 证据

- #114：`docs/review-artifacts/issue-114/day0-tools-report.md`

## 3. 勿做

- 勿把工具就绪等同 Day0/R6/M0/M1 完成。
- 勿连业务库 / 改锁文件 / 修前端测试换绿（本单禁止）。
