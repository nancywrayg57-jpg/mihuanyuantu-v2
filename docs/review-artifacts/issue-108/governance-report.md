# Issue #108 · 治理一致性报告（governance-report）· 第2轮返修后

- **Issue**：https://github.com/nancywrayg57-jpg/mihuanyuantu-v2/issues/108
- **PR**：https://github.com/nancywrayg57-jpg/mihuanyuantu-v2/pull/109
- **分支**：`cursor/v3-baseline-align-9973`
- **作者**：`@xtzhou247`
- **RepairRound**：2/3
- **管理员裁决**：① 单一总积分 + 账号级偏好；② 节点相关任务延后至 MVP 退出前（资源阻塞）
- **开发机**：`hbs@192.168.89.128`（管理员 2026-12-01 确认）；工作区 `/home/hbs/hbs-projects/mihuanyuantu-v2`
- **最终 tip SHA**：以 PR 最新 head 与验证评论为准（本文件不自引用追提交）

## 1. 第1轮修复映射（已收敛，不重开）

| # | 问题 | 修改 |
|---|---|---|
| 1 P1 | tip 验证缺失 / SHA 漂移 / `--check` 失败 | 增加 `run_verify.py`；修 trailing whitespace；验证在最终提交后以 PR 评论归档 tip |
| 2 P2 | 节点延期与 US/§21.3/§22/甘特/anchor/AGENTS 冲突 | 同步 US-012、零容忍项、§24 看护、甘特、C07、AGENTS 节点延期例外 |
| 3 P2 | `BLOCKED_RESOURCE` 越界 | `T-001`/`T-004N` 改为 `BLOCKED` + reason；物料 E01 同步；校验纳入有限状态；报告存量 `BLOCKED_ND001` |
| 4 P2 | 证据不可复跑 | `run_verify.py` + `verify-run.log` 含命令/退出码/模式/分类 |
| 5 P2 | 台账时间不可核对 | 追加纠错条目（保留旧条目），对齐 GitHub 事件时间 |
| 6 P2 | 凭据读取边界扩大 | 物料清单改回只读 `../生产物料/`；删除仓内替代授权 |
| 7 P2 | MVP-1.16/17/18 ID 漂移 | 父项稳定 ID 保留；a/b 为子项；父项完成规则写明 |

## 1b. 第2轮修复映射

| # | 问题 | 修改 |
|---|---|---|
| 1 P1 | 最终准确 head 验证及 PR 正文不一致 | 聚合本轮全部修改后一次性提交冻结 tip；在确认开发机复跑；PR 评论绑定 SHA；同步 PR 正文/Handoff（`RepairRound: 2/3`）；旧 tip 证据保留为历史 |
| 2 P2 | 纠错后又写未来时间台账 | 追加纠错：逐项对照 git `%cI` / GitHub `created_at`（UTC→+08）；保留旧条目 |
| 3 P2 | 三条 Owner 记录被摘要压缩 | 从 Owner 评论/review 追加完整原始块，并注明更正关系与来源 URL |
| 4 P2 | `run_verify.py` 依赖仓内被忽略私密文件 | 机密链接改为仓同级 `../../生产物料/`；脚本将 `生产物料` 索引分类为 `PRIVATE_*`，公开仓内链接仍强制存在；干净 checkout 不因私密索引缺失失败 |

## 2. 节点延期影响（摘要）

- 仍优先：R6 / TOTP / `RP-002` / `T-004` 非节点签核
- 可延后但 MVP 退出前必须完成：`T-001` / `T-004N` / 72h
- 不得虚标：M0 总体含节点、切流、72h
- 风险保留：旧 R7 约 2026-12-06 到期

## 3. WBS 状态合同

- 允许：`TODO` / `DOING` / `BLOCKED` / `CODE_DONE` / `CODEX_PASS` / `ACCEPTED`
- 本单：`T-001`/`T-004N` = `BLOCKED`（资源原因写入 task）
- 存量例外（仅报告）：`T-026` = `BLOCKED_ND001`（本轮不扩展清理）

## 4. 验证

可复跑：

```bash
python3 docs/review-artifacts/issue-108/run_verify.py; echo exit=$?
```

干净隔离 checkout 说明：私密凭证索引（仓同级 `../../生产物料/**` 或仓内 gitignore `/生产物料/`）记为 `PRIVATE_*`，缺文件不失败；公开仓内相对链接仍须存在。

输出：`docs/review-artifacts/issue-108/verify-run.log`（tip 验证以 PR 评论为准；可不把最终 log 再提交以免改 tip）

主机事实见 PR 验证评论（tip SHA、命令退出码）。本单无 UI。

## 5. 白名单外未改

业务代码、`prototype/v3/**`、ND 清单裁决正文、CODEOWNERS、branch protection、Secrets、生产配置/部署均未改。
