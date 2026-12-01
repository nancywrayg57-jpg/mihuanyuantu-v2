# 蜜獾原图 V3 · 检查点

> 职责：**可核实状态**。约束见 `anchor.md`；阶段与 Todo 见 V3 路线图 / MVP 规划；协作见 `AGENTS.md`。

## §0 最小集

| 字段 | 当前值 |
| --- | --- |
| updated | 2026-12-01 |
| 产品世代 | **V3** |
| origin/main | `8b66314`（#114/#115 已合入） |
| 工作区分支 | `cursor/v3-frontend-test-baseline-9973`（Issue **#116** / PR **#117**） |
| 工单 | #116 方案 A 已落地；Owner 第1轮补证 **RepairRound 1/3**（最终 tip 证据 / frozen / 探针 / 台账） |
| 文档基线 | `docs/v3_prd_v1_0.md` **v1.1**；ND 清单 **v1.2** |
| 原型状态 | `prototype/v3/` 可运行参考（价目已采纳为合同） |
| 实现开工 | **否**（正式业务代码改动前须先暂停并报告管理员） |
| production_billing | false（`RP-001`） |
| ND 状态 | **ND-001～008 + ADR-WHITEBG 全部 RESOLVED** |
| 节点门禁 | **资源阻塞**：采购/主备/切流/72h/节点审计延后至 **MVP 退出前**；非节点 R6/TOTP/`RP-002` 仍优先 |
| 下一步 | 完成本轮补证并交 Owner；通过前不派下一业务 Issue |

## §1 证据指针

| 项 | 路径 |
| --- | --- |
| PRD | `docs/v3_prd_v1_0.md` |
| ND | `docs/蜜獾原图-v3-待裁决清单-v1.0.md` |
| 台账 | `agent-worklog.md` |
| 架构 | `docs/蜜獾原图-v3-项目架构图-v1.0.md` |
| 路线图 / MVP | `docs/蜜獾原图-v3-开发路线图-v1.0.md` · `docs/蜜獾原图-v3-MVP详细开发规划-v1.0.md` |
| 原型 | `prototype/v3/` |
| #116 Plan A | `docs/review-artifacts/issue-116/plan-a-implementation-report.md` |

## §2 尚未发生

- 无 V3 业务实现 PR 合入；无 M0/M1 端测包；无 `v3.*` Tag；节点切流/72h 观察未完成（资源阻塞，不得虚标）；MVP-0.3 物料/环境门未全验收
