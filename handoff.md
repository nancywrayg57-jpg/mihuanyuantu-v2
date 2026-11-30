# 蜜獾原图 V3 · 新会话移交

> 职责：新会话**一分钟摘要与风险**。状态权威以根目录 `checkpoint.md` 为准；阶段 Todo 以 MVP 规划 / 路线图为准。
> **每轮必读顺序**：`handoff.md` → `anchor.md` → `checkpoint.md` → `agent-worklog.md` → `AGENTS.md` → `docs/v3_prd_v1_0.md`。

## 1. 一分钟接手

| 项 | 值 |
| --- | --- |
| 世代 | **V3** |
| 当前工单 | Issue **#112** / PR **#113**：隔离测试配置 + 后端 SQLite 基线（RepairRound **1/3**） |
| 已合入 | #108→#109；#110→#111（main 基线含盘点） |
| Head SHA | 以 PR tip 与开发机验证评论为准 |
| Collaborator | `@xtzhou247` |
| Owner | `@nancywrayg57-jpg` |
| 开发机 | `hbs@192.168.89.128` |
| Day0 | MVP-0.3 同级物料/pnpm/psql/staging 仍 **BLOCKED**；基线绿 ≠ Day0/R6/M0/M1 完成 |
| 下一步 | 本单基线交付收口 → **补齐并验收 MVP-0.3 资源/运行位前置** → 再由 Owner 按依赖派 FR-002/T-002 业务实现 |

## 2. 证据指针

- #112：`docs/review-artifacts/issue-112/baseline-report.md`
- 台账：`agent-worklog.md`

## 3. 风险 / 勿做

- 勿把基线绿当作 Day0/R6/M0/M1 完成或业务开工许可。
- 勿在 MVP-0.3 BLOCKED 未解除前宣称可进入 FR-002 实现。
- RP-001 / RP-002 不变；凭据只读同级 `../生产物料/`（仍缺失）。

## 4. 下一步

1. Collaborator 完成 #112 第1轮4项补证并 waiting_owner。
2. Owner 合入后，先处理 MVP-0.3 资源缺口，再派业务实现单。
