# Issue #108 · 治理一致性报告（governance-report）

- **Issue**：https://github.com/nancywrayg57-jpg/mihuanyuantu-v2/issues/108  
- **分支**：`cursor/v3-baseline-align-9973`  
- **作者**：`@xtzhou247`  
- **管理员裁决**：① 单一总积分 + 账号级偏好；② 节点相关任务延后至 MVP 退出前（资源阻塞）  
- **基线**：`origin/main` = `aa13192`（PR #107）

## 1. 修改清单（来源 → 修改 → 验证）

| 来源 | 修改前问题 | 路径 | 修改后 | 验证 |
|---|---|---|---|---|
| Owner / ND-006 | `AGENTS.md`「四桶账本语义」残留 | `AGENTS.md` | 改为预冻/消费/释放分路径；明确无四桶 | 定向检索：正向多桶/订阅状态机/租户白底待决 = 0 |
| ADR-WHITEBG | PRD `PG-V3-002` 正文/附录仍写租户默认待决 | `docs/v3_prd_v1_0.md` | 账号级偏好；单图/单批可覆盖；无租户强制全局；状态去掉 `NEW_DECISION_REQUIRED` | 同上 |
| ADR-WHITEBG | MVP-3.14 租户级待决 | `docs/蜜獾原图-v3-MVP详细开发规划-v1.0.md` | 对齐账号级 `ADR-WHITEBG` | 同上 |
| ND-006 / R1 | §18.2 R1「订阅状态机/多桶积分」 | `docs/v3_prd_v1_0.md` | 沙箱充值包状态机 + 总积分账本 | 同上 |
| 管理员节点延期 | 节点硬绑 M0/12-03 | PRD / 路线图 / MVP / WBS / 物料 / 状态文件 | 非节点优先；节点 `BLOCKED_RESOURCE`，MVP 退出前硬门禁；R7 风险保留 | 见 §2 |
| T-004 拆分 | T-005 被「节点已完成」卡住 | CSV + PRD §20 | `T-004` 非节点；新增 `T-004N` 节点；`T-005` 依赖 `T-004`；`T-012` 依赖节点 | WBS 校验通过 |
| 台账 / 必读 | 无 `agent-worklog.md`；handoff/checkpoint 过时 | 根目录状态文件 | 纳入 Owner 派发台账；必读顺序含台账；状态对齐 #108 | 存在性检查通过 |
| CI | 文档门主要索引 v2 | `.github/workflows/ci.yml` | 增补 V3 文档/台账路径与存在性；保留 A/B/C 与 `CI gate` | 本地模拟存在性通过；云端见 PR checks |

## 2. 节点延期影响（摘要）

- **仍优先**：R6 口令/TOTP、`RP-002`、T-004 非节点签核。  
- **可延后但 MVP 退出前必须完成**：T-001 采购/主备/切流/72h；T-004N 节点专项审计。  
- **不得虚标**：M0 总体含节点通过、节点切流、72h 观察。  
- **风险保留**：旧 R7 约 2026-12-06 到期；延期窗口不承诺检测连续可用。

## 3. 残留待决 / 需 Owner 知悉

1. 文档登记开发机 IP 仍为 `192.168.19.128`；本轮 Collaborator 可达工作区主机为 `192.168.89.128`（同路径约定）。`192.168.19.128` ping 丢包且 SSH 对端关闭——**请 Owner 确认是否更新登记 IP**。  
2. PRD 中仍保留「无四桶/不做订阅」等**禁止项**与少量历史叙述用词（按 Issue 要求未做全局删除）。  
3. 架构图/技术栈文件本单只读未改；若发现与总积分表述冲突，另开 Issue。

## 4. 验证命令与结果（本机专项）

| 检查 | 结果 | 证据文件 |
|---|---|---|
| `git status` / `rev-parse` / `diff --check` | pass（`diff_check_exit=0`） | `git-verify.txt` |
| `bash scripts/ci/secret_scan.sh` | pass | `secret-scan.txt` |
| V2+V3 关键文件存在性 | 全部 OK | `existence-check.txt` |
| WBS `csv.DictReader` 唯一 ID / 依赖无悬空 / 无环 | pass（31 行，含 `T-004N`） | `wbs-validate.txt` |
| 正向残留检索（多桶账本/订阅状态机/租户白底待决等） | 0 | `residual-scan.txt` |
| 云端 `gh pr checks` | PR 创建后补记 | PR 评论 / checks |

### 主机事实

见 `host-facts.txt`：

- 主机名：`hbs-VMware-Virtual-Platform`
- IP：`192.168.89.128`
- checkout：`/home/hbs/hbs-projects/mihuanyuantu-v2`
- 本验证开始时 HEAD（提交前）：`aa13192`
- 最终 PR head SHA：见提交后 `host-facts.txt` 的 `final_commit` 与 PR 描述

本单无 UI 改动，不启动业务服务，不声称视觉验证通过。

## 5. 白名单外未改

业务代码、`prototype/v3/**`、ND 清单正文裁决、CODEOWNERS、branch protection、Secrets、生产配置/部署均未改。

## 6. Final head SHA


