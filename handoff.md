# 蜜獾原图 V3 · 新会话移交

> 职责：新会话**一分钟摘要与风险**。状态权威以根目录 `checkpoint.md` 为准；阶段 Todo 以 MVP 规划 / 路线图为准。
> **每轮必读顺序**：`handoff.md` → `anchor.md` → `checkpoint.md` → `agent-worklog.md` → `AGENTS.md` → `docs/v3_prd_v1_0.md`。

## 1. 一分钟接手

| 项 | 值 |
| --- | --- |
| 世代 | **V3** |
| 当前工单 | Issue **#110** / 分支 `cursor/v3-preflight-r6-audit-9973`：M0 开工前置 + R6 认证链只读盘点（RepairRound 1/3） |
| 上一单 | Issue **#108** / PR **#109** 已 squash 合入 `main`=`00a3fc8`（文档/CI 基线） |
| 合同要点 | 总积分+充值包（原型价目）；单批默认 200 可配；无结转/四桶/弹性/对公/拒付冻结；冷启动 N 点（默认 10）；Chrome 不做；国内单区；账号级跳过白底（`ADR-WHITEBG`） |
| Head SHA | 以 PR tip 与开发机验证评论为准（本文件不自引用追提交） |
| 目标仓库 | `https://github.com/nancywrayg57-jpg/mihuanyuantu-v2.git` |
| Collaborator | `@xtzhou247`（Write） |
| Owner | `@nancywrayg57-jpg`；远端 Codex 代行 |
| 开发机 | `hbs@192.168.89.128`；`/home/hbs/hbs-projects/mihuanyuantu-v2` |
| 下一步 | 交付 #110 盘点报告 → Owner 审计；**业务编码尚未开工** |

## 2. 证据指针

- PRD：`docs/v3_prd_v1_0.md`（v1.1）
- ND：`docs/蜜獾原图-v3-待裁决清单-v1.0.md`（v1.2，全量 RESOLVED）
- 台账：`agent-worklog.md`
- #110 报告：`docs/review-artifacts/issue-110/preflight-r6-report.md`
- 原型：`prototype/v3/`

## 3. 风险 / 勿做

- **勿**接真实支付（`RP-001`）或做国内去标识/假图对抗（`RP-002`）。
- **勿**实现四桶/订阅/结转/Chrome/对公入账/拒付自动冻结（已裁决不做）。
- **勿**把节点切流 / 72h 观察 / M0 总体验收虚标为已通过；节点为资源阻塞（WBS=`BLOCKED`+reason），须在 **MVP 退出前**补齐。
- **勿**在 Day0 / R6 盘点未通过前宣称业务开工或 T-002 完成。
- **勿**读取/提交仓内密文；凭据只读同级 `../生产物料/`（当前同级目录缺失）。

## 4. 下一步

1. Collaborator 完成 #110 只读盘点与隔离测试留证并开 PR。
2. Owner 审计合入后，再派 T-002 / FR-002 实现切片；先处理全量 pytest 存量失败再改后端。
