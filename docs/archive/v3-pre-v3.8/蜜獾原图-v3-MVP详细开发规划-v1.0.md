---
title: 蜜獾原图 V3 · MVP 详细开发规划
version: "1.0"
status: proposed
created: 2026-11-26
updated: 2026-11-30
timezone: Asia/Shanghai
language: zh-CN
related_prd: docs/archive/v3-pre-v3.8/v3_prd_v1_0.md
mvp_definition: "PRD §18.1 垂直切片 = R1 = M0(2026-12-03) + M1(2026-12-30)"
---

# 蜜獾原图 V3 · MVP 详细开发规划

> 历史 V3 实施资料，保留原编号供追溯。现行范围、阶段与验收见 [V3.8 PRD](v3_prd_v1_0.md)。

## 0. MVP 定义（执行合同）

| 项 | 内容 |
|---|---|
| **目标日期** | M0：`2026-12-03`；M1 硬死线：`2026-12-30 23:59+08:00` |
| **主角色** | 中小跨境铺货卖家（`rp_merchant`） |
| **主旅程** | 登录 → 拖拽上传（预签名）→ 分步：平台规格 → 可选真机/配套/拍摄日期 → Standard → 沙箱预冻 → CPU 队列 ISP+白底+快照真机元数据+L1 → SSE → 审图 → SKU ZIP + 失败 CSV |
| **核心对象** | `ImageProcessingBatch` + `ImageTask`（+ Asset / CreditReservation） |
| **禁止** | 真实支付；国内去标识对抗；把 Pro/MAX/Shopify 真集成当成 MVP 退出条件；Chrome 永久不做 |
| **完成判据** | 满足 §18.1 Happy/空错恢复态 + M0/M1 Exit Evidence；**且** Codex 对写动作 9 维合同 `PASS`（§21） |

下文 Todo 使用 `- [ ]`；完成一项勾选一项。编号 `MVP-x.y` 供会话与 PR 引用。对应 WBS 见括号内 `T-00x`。

---

## 1. 开工前置（Day 0，阻塞编码前）

- [x] **MVP-0.1** MVP 范围 = Web + Standard + 沙箱；Shopify→M3；Chrome **不做**（`ND-002` RESOLVED）
- [ ] **MVP-0.2** 确认协作账号：功能分支 `cursor/*-9973`、PR → `main` squash、禁自评自合（`AGENTS.md` §7）
  - Issue #110 证据：`docs/review-artifacts/issue-110/env-git-collab.txt`；Collaborator=`xtzhou247`/Write；squash-only；建议状态 `CODE_DONE`（待 Owner `ACCEPTED`）
- [ ] **MVP-0.3** 准备三环境意图：`dev` / `staging-audit` /（prod 仅止血用现网）；密钥只进同级 `生产物料/` 或 Secret Manager，禁止入库
  - Issue #110 证据：`docs/review-artifacts/issue-110/env-runtime.txt` + `preflight-r6-report.md` §2；同级 `../生产物料/` 缺失 → 建议状态 `BLOCKED`
- [ ] **MVP-0.4** 拉齐仓库 `main`，记录基线 commit；列出 v2 realphotos 将复用的模块清单（auth、ledger、worker、five_layer、gateway）
  - Issue #110 证据：基线 `00a3fc8`；盘点 `docs/review-artifacts/issue-110/r6-auth-inventory.md`；建议状态 `CODE_DONE`（待 Owner `ACCEPTED`）
- [ ] **MVP-0.5** 建立本规划跟踪板（本文件或项目管理工具），状态仅允许：`TODO` / `DOING` / `BLOCKED` / `CODE_DONE` / `CODEX_PASS` / `ACCEPTED`
  - Issue #110：本条与 Day0 证据表已维护；建议状态 `CODE_DONE`（待 Owner `ACCEPTED`）；**未虚标环境/业务能力完成**

**出口**：前置五项完成前，不宣称「已开 MVP 开发」。Day0 勾选须有证据且经 Owner 验收后方可 `[x]`。
- Issue #112：隔离测试子进程配置已复跑后端 SQLite 基线（见 `docs/review-artifacts/issue-112/`）；**不**自动勾选 Day0，MVP-0.3 仍 BLOCKED。
- Issue #114：开发机 pnpm 9.15.9 / psql client 已核验；同级 `../生产物料/` 仍缺失；前端 `pnpm test` 存量 2 fail（见 `docs/review-artifacts/issue-114/`）。**不勾选** MVP-0.3 完成。
- Issue #116 / PR #117：Owner 已裁定受限方案 A（用户专用目录并行官方 Node v22.22.1 + 仅改 `scripts.test`/`test:routing` 加 `--experimental-strip-types`）；开发机与 CI C 前端已跑通。当前 **RepairRound 2/3**（测试/探针/Owner 原文已闭环；仅过程时间纠错）。**不勾选** MVP-0.3；同级 `../生产物料/` 与环境意图缺口仍在；业务未开工；**正式业务代码改动前必须先暂停并报告管理员**。




---

## 2. Phase M0 · 紧急止血（建议日历：11-25 → 12-03）

> 目标：生产视觉复核不断供；演示口令不可登录后台；违规文案清零。

### 2.1 关 R7：自有海外检测出口（T-001 / FR-001）· **资源阻塞，延后至 MVP 退出前**

> 管理员裁决（2026-11-30）：暂无可用节点；采购/主备/探针/切流/72h/节点审计可延后，但 **MVP 退出前必须完成**。不承诺 R7 到期后连续可用；不得虚标已切流或 72h 通过。非节点项（§2.2～2.3）仍优先。

- [ ] **MVP-1.1** 登记现网 Gemini/临期出口配置位置与调用点（detector 适配器、env、provider contract）
- [ ] **MVP-1.2** 部署自有可控海外节点（主 + 备），打通从应用主机到节点的出站与健康检查（资源到位后）
- [ ] **MVP-1.3** 实现主备探针：主节点失败后 **≤10s** 切备；指标可观察
- [ ] **MVP-1.4** 切流：生产 L2 流量 100% 走新出口；旧临期域名调用计数归零
- [ ] **MVP-1.5** 连续观察 **72h**：可用率目标 100%、超时率 &lt;0.5%；归档监控截图与日志哈希
- [ ] **MVP-1.6** 编写 10 分钟切第二地域 Runbook，演练一次并记结果

### 2.2 关 R6：种子口令 + 管理员 2FA（T-002 / FR-002）

- [ ] **MVP-1.7** 扫描 DB/种子脚本中所有演示账号与默认口令；列出清单
- [ ] **MVP-1.8** 全量轮换/禁用；登录返回 `403 SEED_CREDENTIAL_REVOKED`
- [ ] **MVP-1.9** 为平台侧管理员角色强制 TOTP：未绑定不可进写接口（`403 RBAC_OR_2FA_REQUIRED`）
- [ ] **MVP-1.10** 复测：连续失败 5 次锁定 15 分钟；无 TOTP 管理员 100% 拦截
- [ ] **MVP-1.11** 生产关闭开发验证码开关；审计日志记录吊销与 2FA 事件

### 2.3 合规清扫 RP-002（T-003 / FR-030）

- [ ] **MVP-1.12** 建立禁用词表（去法定水印、国内平台假图对抗、保过审等）
- [ ] **MVP-1.13** 全仓扫描前端文案、API 文案、文档、邮件模板；清零命中
- [ ] **MVP-1.14** 后端对违规参数返回 `403 COMPLIANCE_REDLINE_BLOCKED` 并写审计
- [ ] **MVP-1.15** 保留合法跨境合规免责声明；确认无「过审赔付」承诺

### 2.4 M0 独立签核（T-004 / T-004N · 稳定 ID 保留）

> 兼容映射：原稳定 ID `MVP-1.16` / `MVP-1.17` / `MVP-1.18` **保留为父项**；非节点/节点拆为子项。父项完成规则见下。

- [ ] **MVP-1.16** 汇总止血证据包（父项；含子项 1.16a + 1.16b）
  - [ ] **MVP-1.16a**（非节点 / T-004）汇总 R6 / `RP-002` / 权限基线证据包（不含节点切流/72h）
  - [ ] **MVP-1.16b**（节点 / T-004N）汇总 R7 切流 / 主备 / 72h 观察证据包（资源阻塞，可延后至 MVP 退出前）
- [ ] **MVP-1.17** 远端 Codex 安全审计（父项；含子项 1.17a + 1.17b）
  - [ ] **MVP-1.17a**（非节点）非节点安全审计（0 个未关闭 P0/P1）
  - [ ] **MVP-1.17b**（节点）节点专项审计
- [ ] **MVP-1.18** 人工架构师书面签核（父项；含子项 1.18a + 1.18b）
  - [ ] **MVP-1.18a**（非节点）签核非节点门；通过后可放行不依赖节点的 M1 工作（如 T-005）
  - [ ] **MVP-1.18b**（节点）签核节点门；未通过 **不得退出 MVP**

**父项完成规则**：`MVP-1.16/1.17/1.18` 仅当对应 a+b 子项均 `ACCEPTED` 后，父项方可 `ACCEPTED`。
**M0 非节点完成定义**：MVP-1.7～1.15 与 1.16a～1.18a `ACCEPTED`（**不等于** 父项 1.16～1.18 或 M0 总体含节点已通过）。
**MVP 退出另需**：MVP-1.1～1.6 与 1.16b～1.18b `ACCEPTED`（从而父项 1.16～1.18 可关闭）。

---

## 3. Phase M1-A · 底座解耦（建议与 M0 尾部并行：12-01 起）

> 目标：大文件直传；异步队列可跑；Schema 可逆。

### 3.1 对象存储预签名（T-005 / FR-018）

- [ ] **MVP-2.1** 抽象 StorageAdapter：支持 MinIO / R2 / OSS 三后端切换
- [ ] **MVP-2.2** 实现 `POST /api/v3/realphotos/assets/presign-upload`（单文件 ≤20MiB、≤40MP）
- [ ] **MVP-2.3** 对象键强制 `tenant/{tenant_id}/...`；预签名 ≤900s
- [ ] **MVP-2.4** 入库剥离源图 GPS/敏感序列号（NFR-011）
- [ ] **MVP-2.5** 浏览器直传成功率实测 100%（文件不经 FastAPI 内存落盘）
- [ ] **MVP-2.6** （若 ND-007 未决）默认单桶策略写入配置，并标注临时边界

### 3.2 Redis + Celery 四队列骨架（T-005）

- [ ] **MVP-2.7** 引入 Redis；Celery app 注册四队列名（即使 GPU/MAX 消费者先空转）
- [ ] **MVP-2.8** 实现 `q_isp_cpu` 消费者：拉取 task、更新状态、失败可重试策略与租约
- [ ] **MVP-2.9** 实现 `q_zip_webhook` 消费者骨架（先能接收 zip job）
- [ ] **MVP-2.10** Worker 崩溃恢复：以 DB 状态为准补投；证明不重复扣分
- [ ] **MVP-2.11** Alembic：新增 V3 所需表/字段的第一批迁移，含 `downgrade` 演练

### 3.3 API 版本与错误信封

- [ ] **MVP-2.12** 新路由前缀 `/api/v3/realphotos`；统一 `{code,data,trace_id,server_time}`
- [ ] **MVP-2.13** 落地关键错误码：`INSUFFICIENT_CREDITS`、`BATCH_LIMIT_EXCEEDED`、`REAL_PAYMENT_BLOCKED_IN_PROTOTYPE`、`SEED_CREDENTIAL_REVOKED` 等
- [ ] **MVP-2.14** 保留 v2 只读兼容视图/开关，作为 5 分钟降级回滚手段之一

**M1-A 出口**：预签名直传 + CPU 队列空转跑通 heartbeat/假任务；迁移可回滚。

---

## 4. Phase M1-B · 成像引擎（T-006 / T-007）

> 目标：Standard 单张 P95≤5s；白底锁定；exiftool 0 Error。

### 4.1 真机指纹库与 Exif 池（T-006 / FR-006～008）

- [ ] **MVP-3.1** 采集/采购 ≥20 款主流机型合法样张（不足则先 Top 机型，记录缺口）
- [ ] **MVP-3.2** 自动提取 DQT / 色度抽样 / MakerNote / ICC；入库模板表；系统初识 `displayName`
- [ ] **MVP-3.3** 发布门禁：`exiftool -validate` 非 0 Error → `422`；无 `displayName` 禁止发布
- [ ] **MVP-3.4** 部署 `exiftool -stay_open True` 进程池；单张元数据写入 ≤150ms
- [ ] **MVP-3.5** 成图回读：DQT 哈希与**批次快照真机模板版本**一致；validate 批量 0 Error
- [ ] **MVP-3.6** 规格「可选真机」≥1 + 推荐默认；配套同型号自动匹配+置顶/禁用；热更新 ≤3s 仅影响新建任务；在途批认快照

### 4.2 Standard ISP + 白底 + L1（T-007 / FR-004/009/012）

- [ ] **MVP-3.7** 打开并校准 Bayer 往返、泊松-高斯噪声、色差/暗角、2D 频谱自然化（替换 v2 默认关）
- [ ] **MVP-3.8** Amazon/Temu 配方触发前景 Mask；背景像素强制 `RGB(255,255,255)` + 2px 羽化
- [ ] **MVP-3.9** Temu 路径强制单图 &lt;3MB
- [ ] **MVP-3.10** L1 本地取证（频谱/ELA/噪声/EXIF-DQT/平台规格）；P95≤300ms
- [ ] **MVP-3.11** L1 失败：自动免费重做 1 次；仍失败 → FAILED + 5s 内释放 1 积分
- [ ] **MVP-3.12** L2 调用改为自有节点；去掉 4 组 rerank 过拟合循环（FR-013）
- [ ] **MVP-3.13** 压测 2000×2000：P50≤2.5s、P95≤5s、P99≤8s；100 张批 ≤180s
- [ ] **MVP-3.14** 「跳过白底锁定」：账号级默认偏好（`ADR-WHITEBG`）；单图/单批可覆盖；**不设**租户强制全局开关；MVP 另保留自动安全回退

**M1-B 出口**：20 机型校验报告 + 白底抽检脚本输出 + 性能直方图归档。

---

## 5. Phase M1-C · Canvas 与批处理交付（T-008 / T-009）

> 目标：主旅程 UI + 200 张异步 + ZIP/CSV。

### 5.1 Canvas-First 工作台（T-008 / FR-016/017）

- [ ] **MVP-4.1** 新建/改造 `PG-V3-002`：主画布 ≥70% 暗色区 + 瀑布流
- [ ] **MVP-4.2** 分步主路径：平台规格 → 真机（必选，预填推荐）+ 配套（默认样张 EXIF，可改选，禁改参）+ 拍摄日期 → 引擎 → 提交
- [ ] **MVP-4.3** 配套下拉显示 `preset.name`；无可用预设明示「将使用真机样张 EXIF」；模块「？」功能介绍
- [ ] **MVP-4.4** `zh-CN` / `en-US` 全词条；无缺失键、无布局溢出
- [ ] **MVP-4.5** `PG-V3-004` Before/After 滑块 + 100%/200% 同步放大镜（延迟 ≤50ms）
- [ ] **MVP-4.6** 体检灯：白底/尺寸体积/EXIF-DQT/L1/（MAX 占位）— 颜色+图标+文字三重编码
- [ ] **MVP-4.7** 空态：拖拽引导 + 示例图试用 + 沙箱余额卡
- [ ] **MVP-4.8** 按 ND-008 建议处理生图导航（下线或只读）；未裁决前不要新增可写生图入口
- [ ] **MVP-4.8b** 出站拉图（`FR-020b`）：外部 URL+Token 当次会话不落库；混用本平台 Key 硬拒

### 5.2 批处理、SSE、ZIP（T-009 / FR-018/019）

- [ ] **MVP-4.9** `POST /batches`：批上限、规格、可选真机校验、`capture_date`、引擎=standard；同批禁混机；锁规格+真机版本快照
- [ ] **MVP-4.10** 要求 `Idempotency-Key`；并发重放 10 次只建 1 批
- [ ] **MVP-4.11** `GET /batches/{id}/events` SSE；断线按 `Last-Event-ID` 续传；推送延迟 ≤1s
- [ ] **MVP-4.12** 部分失败：坏图不阻断整批；失败 CSV 含文件名+错误码
- [ ] **MVP-4.13** `POST /batches/{id}/zip`：按 SKU 目录流式打包；命名模板可配
- [ ] **MVP-4.14** 200 张混合批（含 ≥5% 坏图）：有效张成功率 ≥99%；ZIP ≤20s（按合同量级）
- [ ] **MVP-4.15** 失败张冻结积分 5s 内释放；SSE/站内信可感知；L1 失败仍走 FR-012

**M1-C 出口**：端到端录屏（上传→出图→审图→ZIP）+ 失败注入录屏。

---

## 6. Phase M1-D · 沙箱账本与支付红线（T-010）

> 目标：能扣能退、绝不真付。

- [ ] **MVP-5.1** 建模**总积分**账本：`available_credits` + `frozen_credits`（无四桶实体）
- [ ] **MVP-5.2** 行锁 + 并发压测：可用+预冻守恒差额恒 0（NFR-006）
- [ ] **MVP-5.3** 提交批 `RESERVED` → 成功 `CONSUMED` / 失败 `RELEASED`
- [ ] **MVP-5.4** 新租户双验证后发放 **N 点总积分**（默认 10，可配）；同设备/IP 防刷（FR-003）；不区分 Pro 体验
- [ ] **MVP-5.5** 沙箱充值包 checkout（100/350/800/2200/6000）+ 模拟回调入总积分；账单 `SANDBOX_MODE`；单批上限可配默认 200
- [ ] **MVP-5.6** **RP-001**：任何真付路由/生产商户密钥初始化路径 → `403 REAL_PAYMENT_BLOCKED_IN_PROTOTYPE` + 审计
- [ ] **MVP-5.7** 前端充值中心：仅沙箱入口；无真收银台；无订阅/对公 UI
- [ ] **MVP-5.8** 余额不足前置拦截 + 「模拟充值」引导
- [ ] **MVP-5.9** 写动作 9 维合同中 A/B/C（沙箱充值）自动化用例落地

**M1-D 出口**：账本对账 SQL 零差额；RP-001 渗透用例全过。

---

## 7. Phase M1-E · OpenAPI 契约原型（T-011 / FR-020 / FR-020b）

- [ ] **MVP-6.1** 导出 OpenAPI 3.1；Swagger 0 Schema 错误；页名「API 与通知」
- [ ] **MVP-6.2** 租户入站 `X-API-Key` 创建/轮换/吊销；明文仅一次
- [ ] **MVP-6.3** 异步提交批次 + 幂等键；缺真机→推荐默认、缺日期→租户今日；与 Web 共用账本
- [ ] **MVP-6.4** Webhook 签名校验骨架（HMAC-SHA256）；完整死信重放可标为 M3 增强，但契约字段先冻结
- [ ] **MVP-6.5** CSV 映射（店小秘/领星）若人力不足：至少提供模板下载与解析预览占位，正式 ≥99% 可延后但需在风险里登记
- [ ] **MVP-6.6** 出站拉图分轨验收：混用入站 Key 硬拒；外部 Token 不落库

**M1-E 出口**：用同一 Key+Idempotency-Key 压测「10 次只扣 1 次」；出站混用用例全过。

---

## 8. Phase M1-F · 验收与签核（T-012）

按 §21.2 证据清单逐项勾选：

- [ ] **MVP-7.1** 自动化报告（含 9 维写动作）+ 覆盖率（账务/状态机/权限 ≥85% 目标）
- [ ] **MVP-7.2** 20 机型 `exiftool -validate` 原始输出
- [ ] **MVP-7.3** Amazon/Temu 白底 RGB 抽检脚本输出
- [ ] **MVP-7.4** Standard 性能 Prometheus/直方图或等价压测原始数据
- [ ] **MVP-7.5** 200 张混合批 + ZIP + 失败 CSV + 账本对账证据
- [ ] **MVP-7.6** RP-001 / RP-002 专项验证记录
- [ ] **MVP-7.7** 远端 Codex 在 `staging-audit` 独立复跑 → `PASS`
- [ ] **MVP-7.8** 人工产品负责人体验走查 + 签核单；演示录屏归档
- [ ] **MVP-7.9** 更新 `progress`/交接文档：标明 **MVP 原型完成 ≠ 生产收费就绪**

**M1 完成定义**：MVP-7.x 全部 `ACCEPTED`，且日期 ≤ 2026-12-30。

---

## 9. 建议执行顺序（抗并行冲突）

```text
Week 0-1 (→12-03):  M0 全套（可与 2.1～2.3 存储/队列骨架并行）
Week 1-2:            M1-A 完成 → 启动 M1-B 真机库/Exif 池
Week 2-3:            M1-B ISP/白底 与 M1-C Canvas 并行
Week 3-4:            M1-C 批处理/ZIP 接到真引擎；同时 M1-D 账本
Week 4-5 (→12-30):   M1-E OpenAPI → M1-F Codex/签核；预留 ≥5 天修缺陷缓冲
```

**人员提示（A-001）**：一人盯止血与云资源；一人盯成像；一人盯前端画布；账本勿与成像抢同一未稳定 API 契约——先冻结 OpenAPI 字段再并行。

---

## 10. MVP 范围外待办（禁止误勾进 MVP Done）

下列内容属于 R2+，可建分支研究，**不得**写入 M1 签核：

- [ ] Pro GPU Warm Pool / SSIM·OCR 门禁（T-013）
- [ ] MAX Sightengine+Hive 真拆账（T-014）
- [ ] 积分到期清零定时任务（`ND-003` RESOLVED：无结转）
- [ ] 人工调账 / 工单处理写权限（按 `FR-029b`：即生效、无双人复核）
- [ ] Shopify 商店交付（M3，`ND-002`）；Chrome **不做**
- [ ] 生产真付切流（依赖 `ND-001`，无固定日期）
- [ ] v2 生产停机迁移（演练可在 R2，生产在 R4；`10:1` 入总积分）

---

## 11. 每日站会最小问题

1. 今天关闭了哪条 `MVP-x.y`？证据路径？
2. 是否触碰 RP-001/002？
3. 是否有任务被标 `CODE_DONE` 却未进 Codex？
4. 是否把 R2+ 范围偷偷塞进本周？

---

## 12. 相关文档

- 路线图：[`蜜獾原图-v3-开发路线图-v1.0.md`](./蜜獾原图-v3-开发路线图-v1.0.md)
- 技术栈：[`蜜獾原图-v3-技术栈选型-v1.0.md`](./蜜獾原图-v3-技术栈选型-v1.0.md)
- 架构：[`蜜獾原图-v3-项目架构图-v1.0.md`](./蜜獾原图-v3-项目架构图-v1.0.md)
- 待裁决：[`蜜獾原图-v3-待裁决清单-v1.0.md`](./蜜獾原图-v3-待裁决清单-v1.0.md)
- WBS CSV：[`蜜獾原图V3-任务清单-v1.0.csv`](./蜜獾原图V3-任务清单-v1.0.csv)
- PRD：[`v3_prd_v1_0.md`](archive/v3-pre-v3.8/v3_prd_v1_0.md)
