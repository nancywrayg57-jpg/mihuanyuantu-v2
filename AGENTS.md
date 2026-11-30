# Agent Instructions · 蜜獾原图 V3

<!-- AIDEVOPS-ACTIVE:START -->
This workspace has AidevOps activated.

For PRD, user story, design, visual prototype, gpt-image-2 image prototype, architecture, sprint, implementation, review, acceptance, deployment, rollback, or beginner vibe-coding work:

1. Read `aidevops/SKILL.md` before acting, even if the user does not repeat the skill name.
2. Continue from V3 progress surfaces: root `checkpoint.md` / `handoff.md`, plus `docs/蜜獾原图-v3-开发路线图-v1.0.md` and `docs/蜜獾原图-v3-MVP详细开发规划-v1.0.md` (and any phase files they point to).
3. Keep Chinese guidance by default for domestic beginner users; keep code/API/env/model identifiers in English.
4. Do not treat this activation as permission to skip clarification, Git checks, protected decisions, or quality gates.

For unrelated small coding questions, answer normally without forcing the full AidevOps workflow.
<!-- AIDEVOPS-ACTIVE:END -->

## 0. 每轮必读与重要文件职责

### 0.1 每轮必读（最小集 · 强制顺序）

新会话或新工单开始前，**按序**阅读：

1. `handoff.md` — 一分钟接手与风险
2. `anchor.md` — V3 约束锚点（快查，非合同正文）
3. `checkpoint.md` — 可核实状态与下一步
4. `agent-worklog.md` — AI 自动化执行过程台账（过程证据；不改写合同）
5. `AGENTS.md`（本文件）— 协作宪法与红线
6. `docs/v3_prd_v1_0.md` — 现行产品合同（行为与编号权威）

未完成以上阅读不得声称「已对齐 V3 基线」。按任务需要再打开 §0.2 中的专项文件；**不得**用专项文件覆盖 PRD / 待裁决清单的编号语义。

### 0.2 重要文件职责（非每轮强制全文）

| 文件 | 职责 | 何时读 |
|------|------|--------|
| `docs/v3_prd_v1_0.md` | 产品合同：FR/US/AC/PG/NFR/RP；页面目录以附录 A 为准 | 每轮必读；改需求/验收时精读相关章 |
| `agent-worklog.md` | AI 执行过程台账（只追加）；不改写 PRD/ND | 每轮必读；领取/验证/PR/返修时追加 |
| `docs/蜜獾原图-v3-待裁决清单-v1.0.md` | **ND-001～ND-008 权威定义**；未裁决禁止可写实现 | 碰支付/生态/结转/调账/迁移/驻留/生图导航前 |
| `docs/蜜獾原图-v3-开发路线图-v1.0.md` | R1–R4 / M0–M4 价值顺序、范围内外、退出证据 | 排期、拒做范围、里程碑门禁 |
| `docs/蜜獾原图-v3-MVP详细开发规划-v1.0.md` | R1=M0+M1 可勾选 Todo（`MVP-x.y` / `T-00x`） | 实现与返修对照清单 |
| `docs/蜜獾原图V3-任务清单-v1.0.csv` | WBS 任务表（与路线图/MVP 交叉） | Owner 拆单与 Collaborator 认领 |
| `docs/蜜獾原图-v3-项目架构图-v1.0.md` | 领域边界、主路径、队列账本、安全分区 | 改链路/队列/信任边界时 |
| `docs/蜜獾原图-v3-技术栈选型-v1.0.md` | 栈与非目标（禁止换底座语言） | 引入依赖或基础设施前 |
| `docs/蜜獾原图-v3-生产物料清单-v1.0.md` | 环境/主机/密钥台账索引（密钥本体在同级 `生产物料/`） | 联调、端测、部署准备 |
| `prototype/v3/` | V3 HTML 原型权威（IA/主流程/密度） | UI 实现；与 PRD 冲突听 PRD |
| `anchor.md` | 约束快查；**不得**改写 PRD | 每轮必读 |
| `checkpoint.md` | 可核实状态；不是愿望清单 | 每轮必读；里程碑后更新 |
| `handoff.md` | 新会话一分钟摘要 | 每轮必读；状态变化后更新 |

### 0.3 权威冲突顺序

1. 管理员当轮明确指令（范围授权）
2. `docs/v3_prd_v1_0.md`（产品行为）
3. `docs/蜜獾原图-v3-待裁决清单-v1.0.md`（ND 语义）
4. `docs/蜜獾原图-v3-项目架构图-v1.0.md` / 技术栈（落地结构）
5. `docs/蜜獾原图-v3-开发路线图-v1.0.md` / MVP 规划（阶段与退出）
6. `prototype/v3/`（UI）
7. `anchor.md` / `checkpoint.md` / `handoff.md`（辅助；冲突时回退到 2–5）

冲突时**停止并提问**，禁止发明新需求或私自改 ND/PG 编号含义。

## 1. 工作范围

1. 目标仓库：`https://github.com/nancywrayg57-jpg/mihuanyuantu-v2.git`。以管理员当前明确任务为范围；未授权不扩展到未点名系统。
2. 「先看」「给建议」「先审计」「整理文档」不等于授权改无关代码或清空业务数据；实现与部署按编码指令推进。
3. 产品行为以 `docs/v3_prd_v1_0.md` 为准；落地结构以 V3 架构/技术栈为准；阶段与退出以 V3 路线图 + MVP 规划为准。
4. **硬红线（不可口头豁免）**：`RP-001` 原型期不接真实支付；`RP-002` 禁止国内去标识 / 虚假实拍对抗。
5. **ND 纪律**：`ND-001`～`ND-008` 未书面裁决前，对应模块仅只读占位或显式拒绝（`HTTP 403/501`）；白底**账号级**默认偏好走 `ADR-WHITEBG`（不设租户强制全局开关），**禁止占用 `ND-006`**。
6. 代码演进底座为既有 `aojuai`（`aojuai-main/backend`、`aojuai-main/frontend`）；**禁止**为赶工期换语言/框架重写。
7. 未经要求不抢跑路线图「明确不做」项（如 M1 真 Pro/MAX、真 Shopify/Chrome 商店包、生产真付、全量 v2 迁移当退出条件等）。

## 2. 证据纪律

- 区分：用户要求、现行合同正文、代码事实、测试事实、待验证推断。
- 编号（FR/US/AC/PG/ND/RP）、积分桶、角色、状态机必须以 PRD / 待裁决清单 / 可运行证据为来源；原型演示常量不是生产政策。
- 文档完成、代码完成、Owner 审计通过、端到端验收通过分别陈述；单测 / CI 通过 ≠ 任务完成 ≠ 里程碑退出。
- **任务门禁**：每个 Issue / 最小可交付任务必须在约定环境完成端到端验证并留证后，方可视为该任务完成、方可派发或领取下一任务。
- **阶段门禁**：每个里程碑（M0–M4）完成后必须做端到端测试并留证据，再进入下一阶段；退出口径见路线图 / MVP / PRD §21。
- 不编造密钥已配置、模型已实测、生产已就绪、检测已通过、端测已通过、ND 已裁决等未证实结论。

## 3. 数据与密钥

- 不提交真实 `.env`、API Key、口令、私钥；密钥与生产凭据只读**与仓库同级**的 `生产物料/`（例：`../生产物料/`），**禁止入库**；缺文件时向管理员索取。
- 不清空用户或租户业务数据来「修好」演示；不把种子数据包装成真实客户数据。
- 积分流水冻结 / 消费 / 释放分路径（`RESERVED` / `CONSUMED` / `RELEASED`）；禁止用单一模糊状态替代上述分路径；**无四桶**（`ND-006`）。
- 图片经受控网关或预签名短链访问；不暴露 LocalDisk 裸路径。

## 4. UI 规则

- 信息架构、角色菜单、主流程对齐 **`prototype/v3/`**；与 PRD 冲突时听 PRD。
- 沿用 V3 原型产品密度与中文运营工具风格；不为每个字段堆卡片；列表优先表格。
- 租户侧与管理侧菜单按角色裁剪；管理员工作台不套商家主路径卡片。
- **UI 端测**：涉及页面/样式/布局/响应式的改动，须在开发机本机部署受影响服务，在 PR 中写明可访问地址，并由实现方用浏览器 / Playwright 完成桌面与移动视口检查；证据写入 PR（截图或 `visual-report.md`）。`prototype/v3/` 默认只读参考。

## 5. 实现与验证

- 阶段划分与退出：`docs/蜜獾原图-v3-开发路线图-v1.0.md`、`docs/蜜獾原图-v3-MVP详细开发规划-v1.0.md`。
- Git / CI/CD 双账号纪律：本文件第 7 节。
- **任务级**：每完成一个 Issue，Collaborator 须在开发机完成本任务端测并在 PR 留证；Owner 未确认端测通过前，不得派发下一 Issue，Collaborator 不得领取下一 `codex-ready` 任务冒充推进。
- **阶段级**：每里程碑完成后：端测留证 → 更新 `checkpoint.md` / `handoff.md`（及 MVP Todo 勾选）→ 再开下一阶段。
- **节点延期例外（管理员 2026-11-30 / #108）**：海外检测节点采购/主备/切流/72h/节点专项（`T-001`/`T-004N`）可延后至 **MVP 退出前**硬门禁；**不得**将节点切流/72h/M0 总体含节点验收虚标完成。`T-004` **非节点**签核（R6/`RP-002`）通过后，经 Owner 确认可派发不依赖节点的 M1 工作（如 `T-005`）。旧 R7 到期风险保留，延期窗口不承诺检测连续可用。
- **开发机端测自治（已授权）**：端测默认在开发机（`hbs@192.168.89.128`；口令在同级 `生产物料/`）部署并输出可访问地址，用浏览器 / Playwright 验证；Cloud 环境通过 ≠ 开发机验收；未连通开发机前不得标任务/阶段完成。细节以生产物料清单 + 当轮 Owner 工单为准。

## 6. 范围外

只有明确获准时才开展与当前阶段无关的审计重设计，或跳过上线门槛的发布。

## 7. CI/CD 协作（双账号 · 全局约定）

本节是仓库级协作宪法；V3 路线图/MVP 只索引阶段与任务，不重复改写本约定。

### 7.1 分支与合入

- 功能分支：`cursor/<功能简述>-9973`（小写）。
- 合入目标：`main`（**仅经 Pull Request**；禁止直接 push `main`；禁止在 `main` 上直接开发）。
- 合并方式：**仅 squash merge**。
- 提交前确认未跟踪密钥与本地保密目录；忽略规则见 `.gitignore`；行尾约定见 `.gitattributes`。
- `main` 分支保护期望：必须 PR；Required status checks 勾选汇总门禁 job 名 **`CI gate`**；禁止直接 push / force push。

### 7.2 角色与账号

| 角色 | GitHub | Cursor 会话 | 职责 |
|------|--------|-------------|------|
| Owner | `@nancywrayg57-jpg`（Admin） | 主会话；**远端 Codex 代行**拆解、派发、代码审计、合并 PR、打 Tag、触发部署意图、改分支保护与 Actions Secrets | 研究、任务拆分、审计、合入、发布门禁 |
| Collaborator | `@xtzhou247`（Write） | 子会话（本协作实现侧） | 具体开发、返修、单测、推分支、开/更新 PR |

- **不得自评自合**：PR 作者账号不能审批或合并自己的 PR；合并仅 Owner 账号（或 Owner 人工）在**非本人作者**的 PR 上执行；Codex 代行合并时仍须使用 Owner 身份与非作者约束。
- Collaborator **禁止**：合并 `main`、打发布 Tag、触发/执行生产部署、修改分支保护与 Actions Secrets。
- 模型不定死：正式开发时由 Owner 主会话选定主/子会话模型及推理强度。

### 7.3 PR 必过检查（首版）

工作流：`.github/workflows/ci.yml`（按改动路径过滤 job；汇总门禁 job 名 **`CI gate`**，应设为 Required）。

| 门 | 范围 | 内容 |
|----|------|------|
| A 安全/红线 | 所有 PR | 拒提交疑似密钥与明文保密文件（`scripts/ci/secret_scan.sh`） |
| B 后端 | `aojuai-main/backend/**` 等 | `ruff check` + `pytest`（`DB_DRIVER=sqlite`） |
| C 前端 | `aojuai-main/frontend/**` 等 | `pnpm typecheck` + `pnpm test` |
| D 文档/流程 | `AGENTS.md`、`docs/v3_prd_v1_0.md`、`docs/蜜獾原图-v3-*.md` 等 | 关键门控文件仍存在 |

- `mypy`、前端 `eslint`/`build`：**暂不阻断**；稳定后由 Owner 决定升为必过。
- **基线注意**：`aojuai-main/backend` 全量 `ruff`/`pytest` 在初始化时点仍可能有存量失败；改动后端前须先修绿，或由 Owner 临时放宽 Required checks。
- Cloud Agent 环境通过不等于开发机验收。

### 7.4 Tag 与部署

- 里程碑 Tag：`v3.M.P`（例 `v3.0.1`），**仅 Owner**（含 Codex 代行）在审计通过并合入 `main` 后打。
- Tag 推送触发 `.github/workflows/deploy-stub.yml`（首版 **stub**：校验 Tag、打印部署意图，**不连生产**）。
- **真实生产部署**仍须：当轮上线门槛、生产物料核对、**管理员确认**。
- 生产/部署 Secrets：真部署时由 Owner 录入 GitHub Actions Secrets；聊天附件仅可作本机临时配置，**不得入库**。
