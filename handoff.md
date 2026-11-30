# 蜜獾原图 V3 · 新会话移交

> 职责：新会话**一分钟摘要与风险**。状态权威以根目录 `checkpoint.md` 为准；阶段 Todo 以 MVP 规划 / 路线图为准。
> **每轮必读顺序**：`handoff.md` → `anchor.md` → `checkpoint.md` → `agent-worklog.md` → `AGENTS.md` → `docs/v3_prd_v1_0.md`。

## 1. 一分钟接手

| 项 | 值 |
| --- | --- |
| 世代 | **V3** |
| 当前工单 | Issue **#112** / 分支 `cursor/v3-isolated-baseline-9973`：隔离测试配置 + 后端 SQLite 基线复跑（RepairRound 0/3） |
| 已合入 | #108→#109；#110→#111（main=`2f43932`） |
| 合同要点 | 总积分+充值包；账号级白底（`ADR-WHITEBG`）；节点延期至 MVP 退出前 |
| Head SHA | 以 PR tip 与开发机验证评论为准 |
| Collaborator | `@xtzhou247` |
| Owner | `@nancywrayg57-jpg` |
| 开发机 | `hbs@192.168.89.128` |
| 下一步 | 交付 #112 基线绿证据 → Owner 审计；**业务编码尚未开工** |

## 2. 证据指针

- #112：`docs/review-artifacts/issue-112/baseline-report.md`
- 台账：`agent-worklog.md`
- PRD / ND / 原型：同既有路径

## 3. 风险 / 勿做

- 勿把基线绿当作 Day0/R6/M0/M1 完成。
- 勿改业务/测试断言/`.env`/生产；凭据只读同级 `../生产物料/`（仍缺失）。
- RP-001 / RP-002 不变。

## 4. 下一步

1. Collaborator 开 #112 PR 并 waiting_owner。
2. Owner 合入后再派 FR-002/T-002 实现切片。
