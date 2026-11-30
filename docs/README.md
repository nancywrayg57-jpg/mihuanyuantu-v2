# 蜜獾原图文档

当前主线：**v3**。v2 合同已冻结归档到 [`v2/`](v2/README.md)。

## v3 现行入口

| 文档 | 用途 |
|---|---|
| [V3 PRD](v3_prd_v1_0.md) | 产品需求（regulated） |
| [V3 任务清单](蜜獾原图V3-任务清单-v1.0.csv) | 开发任务表 |
| [V3 开发路线图](蜜獾原图-v3-开发路线图-v1.0.md) | 里程碑与节奏 |
| [V3 MVP 详细开发规划](蜜獾原图-v3-MVP详细开发规划-v1.0.md) | MVP 拆解 |
| [V3 待裁决清单](蜜獾原图-v3-待裁决清单-v1.0.md) | ND-001～008 |
| [V3 技术栈选型](蜜獾原图-v3-技术栈选型-v1.0.md) | 技术选型 |
| [V3 项目架构图](蜜獾原图-v3-项目架构图-v1.0.md) | 架构示意 |
| [V3 生产物料清单](蜜獾原图-v3-生产物料清单-v1.0.md) | 采购/注册物料（无密钥） |
| [HTML 原型](../prototype/README.md) | 离线交互原型；v3 见 `prototype/v3/` |
| [移交 handoff](../handoff.md) · [anchor](../anchor.md) · [checkpoint](../checkpoint.md) | 仓库根职责文件 |

机密台账：`生产物料/蜜獾原图v3-生产物料.md`（禁止入库）。

## v2 冻结基线与归档

| 位置 | 说明 |
|---|---|
| [`v2/`](v2/README.md) | v2 正式 PRD / 架构 / 物料清单等基线（只读） |
| [`mihuanyuantu-v2/`](mihuanyuantu-v2/) | v2 AidevOps 工作区与 `DEV_INSTRUCTIONS.md` |
| [`architecture_decisions/蜜獾原图-v2-*.md`](architecture_decisions/) | v2 ADR |
| [`archive/`](archive/README.md) | 被替代的 v2 文档、原型交接、复盘、输入材料 |

## 约定

- 产品行为：v3 听 v3 PRD；对照存量时可读 `v2/`，冲突以 v3 与 `AGENTS.md` 为准。  
- 原始输入已迁至 `archive/v2-输入材料/`（根目录 `输入材料/README.md` 为跳转 stub）。  
- 生产凭据在仓内 `生产物料/`（gitignore）或与仓库同级的 `../生产物料/`；v2 机密见 `生产物料/v2/`。
