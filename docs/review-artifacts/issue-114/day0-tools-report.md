# Issue #114 · Day0 runtime tools report

- **Issue**: https://github.com/nancywrayg57-jpg/mihuanyuantu-v2/issues/114
- **Branch**: `cursor/v3-day0-runtime-tools-9973`
- **Base main**: `f66113d867defec8036bdc0199387f1a59ed2cd0`
- **Host**: hbs@192.168.89.128
- **RepairRound**: 1/3
- **Generated**: 2026-12-01T04:13:30+08:00
- **Final tip SHA**: see PR tip / verify comment

## Tools

| Tool | Before | After | Source / scope |
|---|---|---|---|
| Node | v22.22.1 `/usr/bin/node` | unchanged | existing system |
| pnpm | MISSING | **9.15.9** `/home/hbs/.local/bin/pnpm` | user-level `npm install -g pnpm@9.15.9` (prefix `~/.local`); PATH snippet `path-snippet.sh` |
| psql client | MISSING | **19.0** `/usr/bin/psql` | `apt-get install postgresql-client` (client packages only; no server install/restart) |

Did not upgrade Node/Python/Redis/PG services. corepack enable to `/usr/bin/pnpm` failed EACCES; used user prefix instead.

## Frontend

| Step | Exit | Notes |
|---|---|---|
| `pnpm install --frozen-lockfile` | 0 | lock/package sha256 unchanged |
| `pnpm typecheck` | 0 | |
| `pnpm test` | **1** | 10 pass / **2 fail** stock: `ERR_UNKNOWN_FILE_EXTENSION` loading `.ts` from `tests/module-routing.test.mjs` and `tests/public-site-routing.test.mjs`. Not fixed in this issue. |

Hashes (unchanged):

- package.json `3701c6c47a479ea219ff55ca0e9953eeb29f779b7a640c66f9838bc77134d0c7`
- pnpm-lock.yaml `13546b39c7d8268a0d63edccc72de55e243c57829f7b32b440b996a724f850cc`

## Environment intent (dev / staging-audit / prod)

| Env | Purpose | Verified now | Gaps / admin actions |
|---|---|---|---|
| **dev** | daily coding/tests | host 192.168.89.128; Node22; pnpm9.15.9; psql client 19; PG/Redis listeners previously noted on 127.0.0.1; backend venv present | sibling `../生产物料/` **absent** (BLOCKED for credentials); frontend test stock failures |
| **staging-audit** | future audit staging | none connected | needs admin-provisioned instance |
| **prod** | bleed-stop / inventory only | not connected (forbidden) | existing prod uses registration only; no prod work this issue |

Credentials: authorized read only sibling `../生产物料/`. Exists=False. In-repo gitignored copy not read. Still **BLOCKED** for credential readiness.

## Day0 status

- Tools readiness improved (pnpm/psql).
- MVP-0.3 **not** fully ready: credentials sibling missing; frontend `pnpm test` not green.
- Does **not** authorize FR-002/T-002 business implementation.

## Install transaction evidence (round-1)

See `install-transaction-evidence.txt`:

- apt history: `apt-get install -y postgresql-client` installed only `postgresql-client`, `postgresql-client-19`, `postgresql-client-common`, `libpq5` (no server packages).
- Local PG **server** remains `/usr/local/pgsql-16` **16.15** (metadata only; not upgraded/restarted by this issue).
- Client 19 chosen as current Ubuntu pgdg `postgresql-client` metapackage default; client-only tooling may be newer than local server major.
- pnpm: `npm install -g pnpm@9.15.9` under prefix `~/.local` → `pnpm@9.15.9` in `npm ls -g`.

## Environment intent (expanded)

See updated `env-intent.txt` for per-env isolation boundaries, credential locus, gaps, and owners.
