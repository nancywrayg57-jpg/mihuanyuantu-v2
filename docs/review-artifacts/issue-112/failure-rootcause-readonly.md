# Issue #112 · 9 项历史失败最终映射 + 8 个既有 skip

相对 #110 OVERRIDE 全量基线（`pytest-full-isolated.txt` / excerpt）。本单空 override runner 复跑后：**0 failed**（见 `pytest-full-isolated.txt` 总结行）。未改业务/测试断言。

## A. 9 个准确 node ID 映射

| # | 准确 node ID | 源码/配置触点 | #110 OVERRIDE 结果 | #112 空 override + 测试进程 GEMINI 结果 | 结论 |
|---|---|---|---|---|---|
| 1 | `tests/capabilities/realphotos/test_blocking_fix.py::test_gemini_default_is_local_available_model` | 期望 `app/core/config.py:373` 默认 `gemini-3.1-pro-preview`；`test_blocking_fix.py:35-36` | FAILED（生效 `gemini-2.5-flash`） | PASSED（测试进程 `GEMINI_MODEL`） | **已验证：测试配置污染**。持久 `.env` 具体键名未打印/未改写，记为“来源=环境覆盖，键级细节未知” |
| 2 | `tests/test_cache_namespace.py::test_cache_namespace_defaults_to_db_name` | 依赖 `DB_DRIVER`/方言观测；`config.py:196-215` override 优先 | FAILED | PASSED | **已验证：#110 helper 强制 override 干扰配置测试** |
| 3 | `tests/test_deploy_profile.py::test_profile_follows_db_driver` | 同上 | FAILED | PASSED | 同上 |
| 4 | `tests/test_deploy_profile.py::test_redis_defaults_off_for_lite_and_on_for_standard` | 同上 | FAILED | PASSED | 同上 |
| 5 | `tests/test_dialect_features.py::test_registered_pg_only_feature_is_unavailable_only_on_sqlite` | dialect feature + driver 观测 | FAILED | PASSED | 同上 |
| 6 | `tests/test_dialect_features.py::test_require_postgresql_dependency_rejects_with_stable_code` | 同上 | FAILED | PASSED | 同上 |
| 7 | `tests/test_dialect_features.py::test_pg_only_module_counts_as_uninstalled_on_sqlite` | 同上 | FAILED | PASSED | 同上 |
| 8 | `tests/test_dialect_features.py::test_feature_catalog_carries_dialect_but_not_in_digest` | 同上 | FAILED | PASSED | 同上 |
| 9 | `tests/test_dialect_features.py::test_sqlite_gets_its_own_cache_namespace_by_default` | 同上 | FAILED | PASSED | 同上 |

日志指针：

- #110 失败清单：`docs/review-artifacts/issue-110/pytest-full-isolated-excerpt.txt`
- #112 绿基线：`docs/review-artifacts/issue-112/pytest-full-isolated.txt`（`1570 passed, 8 skipped`）
- 隔离元数据：`isolation-full-meta.txt`（CHILD_ASSERT `override_empty=True`, `gemini_is_source_default=True`）

## B. 8 个既有 skip（未新增 skip/xfail/过滤）

来源条件在既有测试代码中；SQLite 档下预期跳过。探测命令（非全量复跑）：同隔离 env 下仅跑相关文件 `-rs`（见过程台账）。

| # | 准确 node ID / 参数 | 条件与 reason | 代码位置 |
|---|---|---|---|
| 1 | `tests/test_credits_price_items.py::test_migration_contract_table_indexes_and_dead_table_dropped` | `@pytest.mark.skipif(... IS_SQLITE ...)` reason=迁移契约依赖 PG information_schema | `test_credits_price_items.py:26` |
| 2 | `tests/test_credits_pricing_mode.py::test_tenant_mode_roundtrip_and_migration_backfill` | 同上 | `test_credits_pricing_mode.py:30` |
| 3 | `tests/test_sqlite_app_portability.py::test_app_code_has_no_unguarded_pg_only_constructs[infrastructure/database/dialect.py]` | `ALLOWED` 集合内 `pytest.skip("按方言分支的助手/门控文件")` | `test_sqlite_app_portability.py:73` + ALLOWED |
| 4 | `...[infrastructure/database/types.py]` | 同上 | 同上 |
| 5 | `...[infrastructure/database/portable_sql.py]` | 同上 | 同上 |
| 6 | `...[infrastructure/database/session.py]` | 同上 | 同上 |
| 7 | `...[core/task_queue.py]` | 同上 | 同上 |
| 8 | `...[api/v1/endpoints/credits.py]` | 同上 | 同上 |

证明：全量总结仍为 `8 skipped`；本单未添加 skip/xfail/`-k` 过滤。
