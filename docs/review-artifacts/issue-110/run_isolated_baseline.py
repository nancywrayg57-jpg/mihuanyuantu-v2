#!/usr/bin/env python3
"""Issue #110 · isolated SQLite baseline runner (read-only helper).

Creates an exclusive temp SQLite file, forces DATABASE_URL_OVERRIDE, asserts the
effective settings target that file (fail-fast), then runs pytest. Never prints
full connection strings, env dumps, or credential values.
"""
from __future__ import annotations

import argparse
import os
import subprocess
import sys
import time
from pathlib import Path

REPO = Path(__file__).resolve().parents[3]
BACKEND = REPO / "aojuai-main" / "backend"
ART = Path(__file__).resolve().parent


def _safe_url_facts(url: str, expected_path: Path) -> dict:
    scheme = url.split(":", 1)[0]
    # Do not echo the full URL; only scheme + whether expected path is embedded.
    return {
        "scheme": scheme,
        "is_sqlite_scheme": scheme.startswith("sqlite"),
        "contains_expected_abs_path": str(expected_path) in url,
        "url_length": len(url),
    }


def assert_isolation(db_path: Path) -> None:
    # Import only after env is set so Settings picks up override.
    sys.path.insert(0, str(BACKEND))
    from app.core.config import Settings

    s = Settings()
    url = s.DATABASE_URL
    facts = _safe_url_facts(url, db_path)
    override_present = bool((s.DATABASE_URL_OVERRIDE or "").strip())
    print("ISOLATION_ASSERT")
    print(f"  override_present={override_present}")
    print(f"  IS_SQLITE={s.IS_SQLITE}")
    print(f"  DB_DIALECT={s.DB_DIALECT}")
    print(f"  sqlite_path_setting_len={len((s.SQLITE_PATH or '').strip())}")
    print(f"  expected_db_path={db_path}")
    print(f"  expected_db_exists_before_tests={db_path.exists()}")
    for k, v in facts.items():
        print(f"  database_url_{k}={v}")
    print(f"  gemini_model_effective={s.GEMINI_MODEL!r}")
    print(
        "  gemini_equals_source_default_gemini-3.1-pro-preview="
        f"{s.GEMINI_MODEL == 'gemini-3.1-pro-preview'}"
    )
    ok = (
        override_present
        and s.IS_SQLITE
        and facts["is_sqlite_scheme"]
        and facts["contains_expected_abs_path"]
    )
    if not ok:
        print("ISOLATION_ASSERT_FAILED", file=sys.stderr)
        sys.exit(2)
    print("ISOLATION_ASSERT_OK")


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--suite", choices=["security", "full"], required=True)
    ap.add_argument("--log", type=Path, required=True)
    args = ap.parse_args()

    stamp = time.strftime("%Y%m%dT%H%M%S")
    tmp_root = Path(f"/tmp/issue110-iso-{stamp}-{args.suite}")
    tmp_root.mkdir(parents=True, exist_ok=False)
    db_path = (tmp_root / "aoju-issue110.sqlite").resolve()

    env = os.environ.copy()
    # Explicit override wins over DB_DRIVER/SQLITE_PATH and over backend/.env values.
    override = f"sqlite+aiosqlite:///{db_path}"
    env["DATABASE_URL_OVERRIDE"] = override
    env["DB_DRIVER"] = "sqlite"
    env["SQLITE_PATH"] = str(db_path)
    env["AOJ_ENABLED_MODULES"] = "realphotos"
    # Ensure cwd-independent python
    py = BACKEND / ".venv" / "bin" / "python"
    if not py.is_file():
        print("missing backend venv python", file=sys.stderr)
        return 3

    print("CMD_META")
    print(f"  suite={args.suite}")
    print(f"  cwd={BACKEND}")
    print(f"  interpreter={py}")
    print(f"  tmp_root={tmp_root}")
    print(f"  db_path={db_path}")
    print("  DATABASE_URL_OVERRIDE=present(sqlite file; value not printed)")
    print("  fixture_note=tests/conftest.py:39-65 session bootstrap_sqlite_schema uses settings.IS_SQLITE + init_db/seed_initial_data")
    print("  fixture_note=tests/security/conftest.py provides additional in-memory fixtures for some security tests; global settings/engine still govern session bootstrap")
    print("  config_note=app/core/config.py:57-63 reads backend/.env; :196-215 DATABASE_URL_OVERRIDE precedes DB_DRIVER/SQLITE_PATH")

    # Fail-fast isolation assert in a child with the same env.
    assert_cmd = [
        str(py),
        "-c",
        (
            "import os,sys; from pathlib import Path; "
            f"sys.path.insert(0,{str(BACKEND)!r}); "
            "from app.core.config import Settings; s=Settings(); "
            f"db=Path({str(db_path)!r}); url=s.DATABASE_URL; "
            "ok=bool((s.DATABASE_URL_OVERRIDE or '').strip()) and s.IS_SQLITE and url.startswith('sqlite') and str(db) in url; "
            "print('CHILD_ASSERT', 'override_present='+str(bool((s.DATABASE_URL_OVERRIDE or '').strip())), "
            "'IS_SQLITE='+str(s.IS_SQLITE), 'scheme='+url.split(':',1)[0], "
            "'contains_expected_path='+str(str(db) in url), "
            "'gemini='+repr(s.GEMINI_MODEL), "
            "'gemini_is_source_default='+str(s.GEMINI_MODEL=='gemini-3.1-pro-preview')); "
            "sys.exit(0 if ok else 2)"
        ),
    ]
    print("CMD: isolation child assert")
    p = subprocess.run(assert_cmd, cwd=BACKEND, env=env, text=True, capture_output=True)
    print(p.stdout)
    if p.stderr:
        print(p.stderr, file=sys.stderr)
    print(f"EXIT_ISOLATION={p.returncode}")
    if p.returncode != 0:
        return p.returncode

    if args.suite == "security":
        pytest_args = ["-m", "pytest", "tests/security", "-q", "--tb=short"]
    else:
        pytest_args = ["-m", "pytest", "-q", "--tb=short"]

    cmd = [str(py), *pytest_args]
    print("CMD:", " ".join(cmd))
    print("START", time.strftime("%Y-%m-%dT%H:%M:%S%z"))
    with args.log.open("w", encoding="utf-8") as fh:
        fh.write(f"tmp_root={tmp_root}\n")
        fh.write(f"db_path={db_path}\n")
        fh.write("DATABASE_URL_OVERRIDE=present(sqlite file; value not printed)\n")
        fh.write(f"CMD={' '.join(cmd)}\n")
        fh.flush()
        proc = subprocess.run(cmd, cwd=BACKEND, env=env, text=True, stdout=fh, stderr=subprocess.STDOUT)
        fh.write(f"\nEXIT={proc.returncode}\n")
    print("END", time.strftime("%Y-%m-%dT%H:%M:%S%z"))
    print(f"EXIT_PYTEST={proc.returncode}")
    print(f"LOG={args.log}")
    # post: db file existence (created by tests)
    print(f"db_exists_after={db_path.exists()} db_size={db_path.stat().st_size if db_path.exists() else 0}")
    return proc.returncode


if __name__ == "__main__":
    raise SystemExit(main())
