# 蜜獾原图

本仓库现以 **v3** 为主线；v2 合同与输入材料已冻结归档。底座代码在 `aojuai-main/`。

## 文档入口

完整目录见 [docs/README.md](docs/README.md)。

### v3（现行）

- [V3 PRD](docs/v3_prd_v1_0.md)
- [V3 任务清单](docs/蜜獾原图V3-任务清单-v1.0.csv)
- [V3 生产物料清单](docs/蜜獾原图-v3-生产物料清单-v1.0.md)（无密钥）
- [HTML 原型](prototype/README.md) · v3 见 `prototype/v3/`
- [移交 handoff](handoff.md) · [锚点 anchor](anchor.md) · [检查点 checkpoint](checkpoint.md)

### v2（冻结基线 / 归档）

- [v2 基线目录](docs/v2/README.md)（PRD / 架构 / 物料清单等）
- [v2 AidevOps 工作区](docs/mihuanyuantu-v2/progress.yaml)
- [归档说明](docs/archive/README.md)（复盘、输入材料、被替代交接件）

## 目录

```text
mihuanyuantu-v2/
├── aojuai-main/                 # 底座与业务代码
├── aidevops/ · skills/          # AidevOps
├── docs/
│   ├── v3_* · 蜜獾原图-v3-*     # v3 现行文档
│   ├── v2/                      # v2 冻结基线
│   ├── mihuanyuantu-v2/         # v2 AidevOps
│   ├── architecture_decisions/  # ADR（含 v2）
│   └── archive/                 # 归档（含 v2 复盘、输入材料）
├── prototype/                   # 离线 HTML 原型
├── 测试用/                      # 本地语料（gitignore）；v2/ 与 真机样张/
├── 输入材料/README.md           # 跳转 stub → docs/archive/v2-输入材料/
└── 生产物料/                    # 机密（gitignore）；v2/ 与 v3 台账
```

生产凭据禁止入库；可放在仓内 `生产物料/`（已忽略）或与仓库同级的 `../生产物料/`。

前后端命令在各自目录执行，参见 [底座说明](aojuai-main/README.md)。
