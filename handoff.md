# 蜜獾原图 V3.8 · 新会话移交

1. 读 [现行 PRD](docs/v3_prd_v1_0.md) 与 [单文件原型](prototype/v3_rawpics_honeybadgersoft_com.html)，从 [M0–M6 路线图](docs/蜜獾原图-v3-开发路线图-v1.0.md)、[详细开发规划](docs/蜜獾原图-v3-MVP详细开发规划-v1.0.md) 和 [任务清单](docs/蜜獾原图V3-任务清单-v1.0.csv) 确定当前目标。开发沿用 [aojuai-main](aojuai-main/README.md)。
2. 读 [checkpoint](checkpoint.md) 和 [第二轮实施裁决](docs/蜜獾原图-v3-待裁决清单-v1.0.md#2026-12-05-第二轮实施裁决)。新服务器到位并由管理员确认启动前不开始开发。首发无旧版客户，底座兼容用隔离数据验证。目标环境端测及 M6 8GB 共机验收按实际证据登记。
3. Cursor 负责派单、独立审查和少量明确划界的局部开发。Codex 承接主体实现及验证。Cursor 的局部改动交接给 Codex 核对并发 PR，由管理员确认和合并。
4. 每个 Cursor 派给 Codex 的任务须有明确文件白名单。双方在修改前及提交前核对写入归属。同一批文件同一时间只允许一方写入，Codex 不得触碰 Claude Code 正在改的文件。重叠范围先交接或重新划分。
5. Cursor 连接 `@nancywrayg57-jpg`（Owner），Codex 连接 `@xtzhou247`（Collaborator）。操作 GitHub 前核对登录账号，PR 作者禁止自审自合。原型禁止真付（`RP-001`），禁止国内去标识、虚假实拍对抗和规避平台审查（`RP-002`）。详见 [AGENTS.md](AGENTS.md) 和 [anchor](anchor.md)。

## 交接记录

```text
<Handoff_State>
Target: Cursor
Completed: 2026-12-05 管理员确认的两轮裁决已写入 V3.8 PRD、M0–M6 规划及协作文件，缺失的历史台账已恢复，原型哈希已复核。
Required artifacts: 当前任务 ID、允许修改的文件范围、验收条件、相关文件的写入归属。
Context: 29 项均为 TODO。目标开发服务器到位并经管理员确认启动后再派 M0 首单。M0 先验证底座迁移及鉴权，再验 V3.8 增量迁移。M3 真实链路复验和 M2/M6 测试判据见现行规划。
</Handoff_State>
```

旧工单和环境的历史记录见 [checkpoint](checkpoint.md#历史记录)，旧产品及规划见[归档](docs/archive/README.md#旧-v3-产品合同与规划)。
