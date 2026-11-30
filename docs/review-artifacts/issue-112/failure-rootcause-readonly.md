# Issue #112 · 9 项历史失败只读根因分析（相对 #110 OVERRIDE 基线）

基线参考：#110 隔离全量 `9 failed / 1561 passed`（`DATABASE_URL_OVERRIDE` 强制 sqlite URL）。

| # | 失败用例 | 配置/源码触点 | 判定 |
|---|---|---|---|
| 1 | `tests/capabilities/realphotos/test_blocking_fix.py::test_gemini_default_is_local_available_model` | 期望 `config.py:373` 默认 `gemini-3.1-pro-preview`；开发机 Settings 生效曾为 `gemini-2.5-flash`（env/.env 覆盖） | **测试配置污染**（持久环境覆盖源码默认）；本单仅对测试子进程设 `GEMINI_MODEL`，不改 `.env`/源码 |
| 2 | `tests/test_cache_namespace.py::test_cache_namespace_defaults_to_db_name` | 用例依赖 `DB_DRIVER`/方言切换；强制 `DATABASE_URL_OVERRIDE` 时 `IS_SQLITE`/`DATABASE_URL` 仍锁定 override | **测试配置污染**（#110 helper 副作用）；本单改用显式空 override + driver/path |
| 3–4 | `tests/test_deploy_profile.py::test_profile_follows_db_driver` / `test_redis_defaults_off_for_lite_and_on_for_standard` | 同上，profile 跟随 `DB_DRIVER` | **测试配置污染** |
| 5–9 | `tests/test_dialect_features.py::*`（5） | dialect feature 门禁依赖 driver 观测；override 优先生效 | **测试配置污染** |

说明：上述为基于源码优先级与 #110 现象的**待运行核实**根因；最终以本单隔离 runner 复跑结果为准。不据此修改业务或测试断言。
