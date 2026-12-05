# 蜜獾原图 V3.8 · 可核实状态

| 事项 | 当前状态 |
|---|---|
| 产品合同 | [V3.8 PRD](docs/v3_prd_v1_0.md) 已同步 2026-12-05 [第二轮实施裁决](docs/蜜獾原图-v3-待裁决清单-v1.0.md#2026-12-05-第二轮实施裁决)。前后端沿用 [aojuai-main](aojuai-main/README.md)。管理员确认无旧版客户，本期无需迁移历史积分账务 |
| 界面基线 | [V3.8 单文件原型](prototype/v3_rawpics_honeybadgersoft_com.html) 保留原样，SHA-256 已复核。三角色、成功图重处理和工单确认已有离线证据。正式实现按 PRD 处理[原型差异](docs/v3/基线对照.md#原型与正式实现) |
| 实施规划 | [M0–M6 路线图](docs/蜜獾原图-v3-开发路线图-v1.0.md)、[详细开发规划](docs/蜜獾原图-v3-MVP详细开发规划-v1.0.md) 和 [29 项任务](docs/蜜獾原图V3-任务清单-v1.0.csv) 已同步。规划校验见 [台账](agent-worklog.md) |
| 任务与验收 | 29 项均为 `TODO`，M0 尚未派单。目标环境仍待验证底座兼容、各阶段真实服务和 M2/M6 验收，Owner 签收待运行证据。M3 恢复期限和 M2/M6 测试负载按计划预先确认 |
| 协作 | Cursor 拆单及独立审查。少量局部开发交接 Codex 发 PR，由管理员以 Owner 账号确认合并。文件白名单与账号边界见 [AGENTS.md](AGENTS.md) |
| 开发环境 | 等待新服务器到位并由管理员确认后开工。地址、规格、接入方式和启动待确认。M6 继续按 [PRD](docs/v3_prd_v1_0.md#5-服务器安全与-8gb-内存稳定运行保护) 验收 8GB 共机 |
| 安全红线 | `RP-001` 原型期禁真付。 `RP-002` 禁止国内去标识、虚假实拍对抗及规避平台审查 |

新开发服务器确认并批准启动后，Cursor 从 M0 规划中派发首单，在 `C-pre_SCHEDULING_PLAN.md` 写明任务 ID、允许文件范围、验收条件和写入归属。

## 历史记录

- 旧开发机登记为 `hbs@192.168.89.128`（SSH 22），工作区 `/home/hbs/hbs-projects/mihuanyuantu-v2`，当时登记规格 8 核 / 16 GiB / 50 GiB。另有附件记载的[早期开发期共机方案](docs/v3/input/v3_prd.md)。这些记录用于追溯历史端测。
- V3.8 单文件迁入时的 Git 基线为 `e5deec9`，包含旧阶段的 #117、#118、#119。旧 #116 / #117 的证据见 [Plan A 实施报告](docs/review-artifacts/issue-116/plan-a-implementation-report.md) 与 [台账](agent-worklog.md)。
- 旧 M0–M4、R1–R4、ND-001～ND-008 及旧主机和物料记录见[历史归档](docs/archive/README.md#旧-v3-产品合同与规划)。这些编号保留当时的含义。
