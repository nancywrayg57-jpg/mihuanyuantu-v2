# R6 / Auth Inventory · Issue #110 · MVP-1.7（只读源码盘点）

**Scope:** `FR-002` / `T-002` prep · branch `cursor/v3-preflight-r6-audit-9973` · **no code changes · no secrets printed · no runtime claims**
**Note on `RP-003`:** In `docs/v3_prd_v1_0.md`, `FR-002` lists `RP-003` as related constraint; `RP-003` itself is subaccount tier/quota enforcement, not seed/TOTP. This inventory focuses on FR-002 auth acceptance rows.

---

## 1. Demo / seed account definitions · 演示/种子账号

> `seed.py` is **menu/permission reconcile only** (no demo users). Demo accounts live in **`bootstrap.py`**.

| Username | Role code | Tenant | Purpose | Enable / create conditions | Risk (no secrets) |
|----------|-----------|--------|---------|----------------------------|-------------------|
| `rp_merchant_a1` | `rp_merchant` | `rp-tenant-1` | Merchant A (tenant 1) | Created by `bootstrap_s0_accounts()` | Shared default password constant; known username; used widely in tests/e2e |
| `rp_merchant_a2` | `rp_merchant` | `rp-tenant-1` | Merchant B (same tenant) | Same | Same |
| `rp_order_support` | `rp_order_support` | `rp-platform` | Order support (recharge confirm / reject) | Same | Platform-side ops identity |
| `rp_admin` | `rp_admin` | `rp-platform` | Platform admin | Same | Highest privilege among S0 seeds; FR-002 TOTP target |
| `rp_tech_support` | `rp_tech_support` | `rp-platform` | Tech support desk | Same | Broad S6 desk access |
| `rp_merchant_b1` | `rp_merchant` | `rp-tenant-2` | Cross-tenant merchant | Same | Second-tenant isolation fixture |

**Location / symbols**
- `aojuai-main/backend/app/capabilities/realphotos/services/bootstrap.py`
  - `S0_ACCOUNTS` (~L39–48)
  - `DEFAULT_PASSWORD` (~L27) — **shared hardcoded constant** (value omitted)
  - `bootstrap_s0_accounts()` (~L171–217)
  - Production gate: `ENV=production` → `RuntimeError` (~L175–177) — **SEC-F01**
- `seed.py`: `reconcile` / `provision` / `sync` — menus only; docstring: *“no demo business data”*
- Callers of bootstrap: many `tests/**`, plus scripts e.g. `scripts/ux_preset_logs_e2e.py`, `scripts/audit_remain_closeout_e2e.py`, `scripts/remain_gap_w3w4_e2e.py`

**Enable behavior detail**
- New user → password hash from `DEFAULT_PASSWORD`
- Existing username → **does not re-apply** default password; only rebinds tenant/status/role/profile
- All S0 roles use same default password constant

**Risk summary**
- Known usernames + shared default password = R6 residual if any non-prod/prod-like DB retains these rows
- No source path that returns `403 SEED_CREDENTIAL_REVOKED` on login with seed password (see §3)

---

## 2. Auth chain map · 认证链路图

### A. Realphotos Web login（业务主路径 · FR-001/FR-002 相关）

| Step | What | File:line (approx) |
|------|------|--------------------|
| Mount | `/api/v1/realphotos` + `auth.router` prefix `/auth` | `api/__init__.py:21`; `api/auth.py:22` |
| Challenge | IP rate limit → create captcha challenge | `api/auth.py:82–97`; service `auth_service.py:64–85` |
| Register | Captcha + create tenant/user/`rp_merchant` | `api/auth.py:100–126`; `auth_service.py:124–225` |
| Login entry | Captcha + password | `api/auth.py:129–190` |
| Captcha consume | One-shot consume even on wrong code | `auth_service.py:87–108` (**SEC-A01**) |
| Lock check | `RealphotosAuthGuard.locked_until` → `429` `ACCOUNT_LOCKED` | `auth_service.py:241–256` |
| Password | `verify_password` | `auth_service.py:258–281` |
| Fail counter | `failed_count++`; ≥ `MAX_FAILED_LOGINS`(5) → lock `LOCKOUT_MINUTES`(15) | `auth_service.py:266–279`; constants `constants.py:17–19` |
| Success | Clear guard; JWT access+refresh with `tenant_id`, `rp_session`, `rp_abs_exp` | `auth_service.py:286–343` |
| Cookie session | Body omits tokens; HttpOnly cookies | `api/auth.py:160–188` (**SEC-A05**) |
| Fail commit | Exception path still `db.commit()` for challenge/guard | `api/auth.py:143–146` (**SEC-A00**) |

### B. Session / tenant context（已登录请求）

| Step | What | File:line |
|------|------|-----------|
| Token resolve | Bearer or access cookie | `deps.py:44–53` |
| Load user | Decode access → revoke check → `rp_abs_exp` → active user | `deps.py:67–96` |
| Tenant | Superuser may switch via `X-Tenant-Id` / `tenant_id`; others fixed | `deps.py:163–201`, `TenantContext` |
| Module gate | Tenant feature switch for realphotos | `deps.py:205–221` via `get_current_user` |
| Perms | `PermissionChecker([...])` + role checks in services/API | `deps.py:490+`; e.g. `s6.py:596+` |

### C. Platform base login（旁路，应对齐关闭）

| Step | What | File:line |
|------|------|-----------|
| Login | Username/password **no captcha** | `api/v1/endpoints/auth.py:285+` |
| Fail lock | `User.failed_login_count` ≥ 5 → `User.locked_until` **+30 min** | `users/service.py:801–807` |
| RP roles blocked | `rp_*` roles → `403 AUTH_CAPTCHA_REQUIRED` | `auth.py:222–256`, `:360–361` |
| Refresh / logout | Refresh + revoke | `auth.py:415+`, logout ~`:539–540` |

### D. Admin write permissions（现状 = 角色，非 2FA）

- Permission codes: `permissions.py` (`ADMIN_READ`, `WALLET_ADJUST`, …)
- Write/admin gates: typically `ROLE_ADMIN` / `"admin"` in `api/s6.py`, `services/s6_ops.py`, `api/s1.py`, etc.
- Example: activate preset import requires `ROLE_ADMIN` (`s6.py:614–616`) — **no TOTP check**

### E. TOTP fields / entrypoints

| Searched | Result |
|----------|--------|
| `totp` / `2fa` / `mfa` / `otp` in `aojuai-main/backend/**/*.py` | **No real TOTP implementation** (no model fields, no login `totp_code`, no setup API) |
| `User` model security fields | `failed_login_count`, `locked_until` only (`users/models.py:160–170`) — **no totp_secret / totp_enabled** |
| Error codes `RBAC_OR_2FA_REQUIRED` / `SEED_CREDENTIAL_REVOKED` in `*.py|ts|tsx|js` | **0 matches** |

→ TOTP: **缺口**（仅 PRD/MVP 文档目标）

---

## 3. FR-002 checklist rows · 证据标注

Legend: **已有源码** / **已有测试** / **运行证实** / **缺口** — only from inspected evidence; this pass did **not** run pytest or hit a live DB.

| Acceptance item | Status | Evidence |
|-----------------|--------|----------|
| `SEED_CREDENTIAL_REVOKED` (seed password login → HTTP 403) | **缺口** | Grep `SEED_CREDENTIAL_REVOKED` over backend `*.py|ts|tsx|js`: **0 hits**. Login paths return `UnauthorizedError` / `TooManyRequestsError` / `AUTH_CAPTCHA_REQUIRED` only. Bootstrap still creates accounts with `DEFAULT_PASSWORD` when `ENV≠production`. Docs target: MVP-1.8. |
| `RBAC_OR_2FA_REQUIRED` (admin write without TOTP → 403) | **缺口** | Grep `RBAC_OR_2FA_REQUIRED` / `totp` / `require_2fa`: **0 implementation hits**. Admin writes gated by `ROLE_ADMIN` only (e.g. `s6.py:614–616`). User model has no TOTP columns. Docs target: MVP-1.9. |
| 5-fail lock 15 min | **已有源码** + **已有测试**；**运行证实=缺口** | Source: `constants.py:17–19` (`MAX_FAILED_LOGINS=5`, `LOCKOUT_MINUTES=15`); `auth_service.py:241–279`. Test: `test_auth_hardening.py::test_lockout_raises_429` asserts 5th fail → 429 and `LOCKOUT_MINUTES == 15`. **Not executed in this inventory.** Caveat: **base** login lock is **30 min** (`users/service.py:805–806`) — different path; RP roles blocked from that path. |

---

## 4. Existing auth-hardening tests · 现有加固测试

**Primary:** `aojuai-main/backend/tests/security/test_auth_hardening.py`

| Test | Asserts |
|------|---------|
| `test_wrong_captcha_consumes_challenge` | Wrong captcha sets `consumed_at`; reuse → “已使用” / `INPUT_INVALID` |
| `test_wrong_password_commit_survives_rollback_semantics` | After failed login + commit: challenge consumed; `failed_count ≥ 1` |
| `test_login_http_body_omits_tokens` | HTTP 200 body has no `accessToken`/`refreshToken`; `authMode=cookie`; `Set-Cookie` present |
| `test_lockout_raises_429` | After `MAX_FAILED_LOGINS` wrong passwords → `TooManyRequestsError` 429; constant 15; even correct password blocked while locked |
| `test_password_requires_three_classes` | Password strength classes / username containment |
| `test_logout_revokes_access_token` | `revoke_token` → `is_token_revoked` true |
| `test_rp_abs_exp_enforced` | Expired `rp_abs_exp` → `UnauthorizedError` |
| `test_jwt_secret_gate_production` | Production + default JWT placeholder → `RuntimeError` |

**Related (RBAC / not FR-002 TOTP):** `tests/security/test_access_control.py`
- Tech cannot create user / assign admin
- Asset delete owner-bound
- Credit adjust tenant↔user bind (**SEC-C06**)

**Not found:** tests asserting `SEED_CREDENTIAL_REVOKED` or TOTP / `RBAC_OR_2FA_REQUIRED`.

---

## 5. Suggested minimal next implementation slice · 建议最小后续切片

**Do not implement here.** Suggested order for a future T-002 issue:

1. **MVP-1.8 seed revoke gate (smallest P0)**
   - Detect known seed credential hashes / username allowlist (`S0_ACCOUNTS` + `DEFAULT_PASSWORD` constant) on realphotos login (and optionally refuse bootstrap-created accounts until rotated).
   - Return **`403` + `SEED_CREDENTIAL_REVOKED`**.
   - Impact: `auth_service.py` / `api/auth.py`; tests in `tests/security/`; e2e scripts that login with `DEFAULT_PASSWORD` must switch to rotated fixtures.

2. **Align lockout contract if needed**
   - Realphotos already 5/15; document that base path is 5/30 and remains blocked for `rp_*`. Optional: unify base lock to 15 for consistency (out of FR-002 critical path if RP roles stay captcha-only).

3. **MVP-1.9 TOTP for platform admins**
   - Add User (or separate table) TOTP secret/enabled/recovery fields; enroll API; login `totp_code` for admin roles; dependency on admin **write** routes → `403 RBAC_OR_2FA_REQUIRED`.
   - Impact: `users/models`, migration, `auth_service`/`deps` or new `require_admin_2fa`, `api/s6.py` + wallet adjust paths, new tests, ops runbook (E09).

4. **MVP-1.11** close `allow_dev_captcha` in production (already forced off when `ENV=production` in `constants.py:124–128`) + audit events for revoke/2FA.

---

## 6. Five reuse modules · 五模块路径表

| Module | Path | Key entry / symbols | Existing tests | Reuse boundary |
|--------|------|---------------------|----------------|----------------|
| **auth** | `capabilities/realphotos/api/auth.py` · `services/auth_service.py` · `models/auth_guard.py` · `schemas/auth.py` · platform `api/v1/endpoints/auth.py` · `api/deps.py` · `bootstrap.py` | `RealphotosAuthService.login/register/create_challenge`; `RealphotosAuthGuard`; `get_current_user`; `bootstrap_s0_accounts` | `tests/security/test_auth_hardening.py`; `test_auth_register.py`; cookie tests | Realphotos Web auth is captcha+cookie; base `/auth/login` rejects `rp_*`. Do **not** bridge Decimal credits. TOTP/seed-revoke not present. |
| **ledger** | `services/credit_service.py` · models `RealphotosCreditAccount` / `RealphotosCreditLedgerEntry` · types in `constants.py` (`LEDGER_TYPE_*`) | `RealphotosCreditService.freeze/consume/release/admin_adjust/...`; `list_ledger` | `test_s5_growth.py`, `test_s6_ops.py`, `test_ux_p0.py`, recharge/audit tests | Integer RP ledger only; `DECIMAL_BRIDGE_FORBIDDEN=True`. Auth changes must not invent a fourth bucket / Decimal bridge. |
| **worker** | `capabilities/realphotos/worker.py` · `worker_roles.py` · `services/job_service.py` · `core/task_queue.py` | `WORKER` / `RealphotosRoleTaskSource`; `PROCESS_JOB_KINDS` / `CLEANUP_JOB_KINDS`; `claim_one` | `test_remain_gap_w3w4.py`, `test_s1_loop.py`, `test_process_concurrency.py`, … | **No Celery** (`task_queue.py` states PG `SKIP LOCKED`). Roles process/cleanup/notify. Auth is orthogonal; workers use DB sessions, not user cookies. |
| **five_layer** | `services/five_layer.py` | `run_five_layer`, `PIPELINE_VERSION` (`s2-five-layer-3`) | `tests/capabilities/realphotos/test_s2_five_layer.py`, geocoder tests | Image ISP pipeline; called from `s1_processing._five_layer_jpeg`. No auth coupling. |
| **gateway** | `api/gateway.py` (+ storage adapter); distinct message gateway under `domain/notifications/gateway_*` | `ensure_seed`, `read_object`; perm `GATEWAY_READ` | `test_s0_foundation.py` (`test_s0_gateway_seed_file_no_bare_path`); object read via `read_object_for_gateway` in s1/s5 tests | Controlled LocalDisk object access; no bare paths. Message gateway is **separate** product surface — do not conflate with RP object gateway when wiring TOTP. |

---

## Search gaps · 已搜未得

| Item | Searched | Outcome |
|------|----------|---------|
| `SEED_CREDENTIAL_REVOKED` | backend `*.py,ts,tsx,js` | 缺口 |
| `RBAC_OR_2FA_REQUIRED` / TOTP model/API | same + `users/models.py` | 缺口 |
| Celery app/tasks for RP | `celery*.py`, `@shared_task`, config | None — DB queue instead |
| Demo accounts in `seed.py` | full `seed.py` | Menus only; accounts in `bootstrap.py` |
| Runtime / DB scan of live seed hashes | not in scope (read-only source inventory) | **运行证实=缺口** — needs Owner-authorized env scan for T-002 exit |

---

**Bottom line:** MVP-1.7 source inventory shows S0 demo accounts + shared default password in `bootstrap.py`, working captcha login + **5-fail/15-min** lock with unit tests, and **complete absence** of seed-credential revoke codes and admin TOTP/`RBAC_OR_2FA_REQUIRED` — those remain implementation gaps for T-002 (MVP-1.8+).


---

## Evidence scope note（Issue #110 第1轮补证）

- 上文若写「本轮未运行 pytest / 运行证实=缺口」，仅指**本文件生成时的静态源码子步骤**，不是最终交付状态。
- 最终运行证据见：
  - `isolation-security-meta.txt` + `pytest-security-isolated.txt`（`DATABASE_URL_OVERRIDE`→任务独占临时 SQLite；security **14 passed**）
  - `isolation-full-meta.txt` + `pytest-full-isolated.txt` / `pytest-full-isolated-excerpt.txt`
- **证据等级**：仅覆盖合成 SQLite 上的既有自动化回归，**不**代表真实账号盘点、生产连通或 R6/TOTP 整体验收通过。
- FR-002「5次失败锁15分钟」在最终证据下可记为：已有源码 + 已有测试 + **隔离 SQLite 运行证实（security suite）**。
