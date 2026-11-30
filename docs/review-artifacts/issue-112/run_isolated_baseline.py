#!/usr/bin/env python3
"""Issue #112 · isolated backend baseline runner (test-subprocess only).

Design (vs #110 helper that forced DATABASE_URL_OVERRIDE):
- Explicitly clear DATABASE_URL_OVERRIDE for the child process so tests that
  monkeypatch DB_DRIVER/SQLITE_PATH still observe sqlite via driver/path.
- Point DB_DRIVER=sqlite + SQLITE_PATH at an exclusive temp file.
- Set non-sensitive GEMINI_MODEL for the test process only to match source
  default / test contract (does not change backend/.env or production policy).
- Fail-fast: import Settings in-child and assert resolved DATABASE_URL scheme
  and embedded temp path before pytest. Never print full URLs or env dumps.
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


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--suite", choices=["security", "full", "ruff"], required=True)
    ap.add_argument("--log", type=Path, required=True)
    args = ap.parse_args()

    stamp = time.strftime("%Y%m%dT%H%M%S")
    tmp_root = Path(f"/tmp/issue112-iso-{stamp}-{args.suite}")
    tmp_root.mkdir(parents=True, exist_ok=False)
    db_path = (tmp_root / "aoju-issue112.sqlite").resolve()

    py = BACKEND / ".venv" / "bin" / "python"
    if not py.is_file():
        print("missing backend venv python", file=sys.stderr)
        return 3

    env = os.environ.copy()
    # Critical: empty override so config falls through to DB_DRIVER/SQLITE_PATH.
    env["DATABASE_URL_OVERRIDE"] = ""
    env["DB_DRIVER"] = "sqlite"
    env["SQLITE_PATH"] = str(db_path)
    env["AOJ_ENABLED_MODULES"] = "realphotos"
    # Test-process-only model contract (source default config.py:373).
    env["GEMINI_MODEL"] = "gemini-3.1-pro-preview"

    print("CMD_META")
    print(f"  suite={args.suite}")
    print(f"  cwd={BACKEND}")
    print(f"  interpreter={py}")
    print(f"  tmp_root={tmp_root}")
    print(f"  db_path={db_path}")
    print("  DATABASE_URL_OVERRIDE=explicit_empty")
    print("  DB_DRIVER=sqlite")
    print("  SQLITE_PATH=task_temp_file")
    print("  GEMINI_MODEL=gemini-3.1-pro-preview (test process only)")
    print("  config_note=app/core/config.py:57-63 env_file backend/.env; :196-215 override precedes driver/path")
    print("  fixture_note=tests/conftest.py:39-65 bootstrap_sqlite_schema on settings.IS_SQLITE")

    if args.suite == "ruff":
        cmd = [str(py), "-m", "ruff", "check", "."]
        print("CMD:", " ".join(cmd))
        with args.log.open("w", encoding="utf-8") as fh:
            fh.write(f"tmp_root={tmp_root}\n")
            fh.write("NOTE: ruff does not open DB; isolation env still set for process parity\n")
            fh.write(f"CMD={' '.join(cmd)}\n")
            fh.flush()
            proc = subprocess.run(cmd, cwd=BACKEND, env=env, text=True, stdout=fh, stderr=subprocess.STDOUT)
            fh.write(f"\nEXIT={proc.returncode}\n")
        print(f"EXIT_RUFF={proc.returncode}")
        return proc.returncode

    assert_cmd = [
        str(py),
        "-c",
        (
            "import sys; from pathlib import Path; "
            f"sys.path.insert(0, {str(BACKEND)!r}); "
            "from app.core.config import Settings; "
            "s = Settings(); "
            f"db = Path({str(db_path)!r}); "
            "url = s.DATABASE_URL; "
            "override = (s.DATABASE_URL_OVERRIDE or '').strip(); "
            "ok = (override == '') and s.IS_SQLITE and url.startswith('sqlite') and str(db) in url; "
            "print('CHILD_ASSERT', "
            "'override_empty=' + str(override == ''), "
            "'IS_SQLITE=' + str(s.IS_SQLITE), "
            "'scheme=' + url.split(':', 1)[0], "
            "'contains_expected_path=' + str(str(db) in url), "
            "'gemini=' + repr(s.GEMINI_MODEL), "
            "'gemini_is_source_default=' + str(s.GEMINI_MODEL == 'gemini-3.1-pro-preview')); "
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
        fh.write("DATABASE_URL_OVERRIDE=explicit_empty\n")
        fh.write("DB_DRIVER=sqlite\n")
        fh.write("SQLITE_PATH=task_temp_file\n")
        fh.write("GEMINI_MODEL=gemini-3.1-pro-preview (test process only)\n")
        fh.write(f"CMD={' '.join(cmd)}\n")
        fh.flush()
        proc = subprocess.run(cmd, cwd=BACKEND, env=env, text=True, stdout=fh, stderr=subprocess.STDOUT)
        fh.write(f"\nEXIT={proc.returncode}\n")
    print("END", time.strftime("%Y-%m-%dT%H:%M:%S%z"))
    print(f"EXIT_PYTEST={proc.returncode}")
    print(f"LOG={args.log}")
    print(f"db_exists_after={db_path.exists()} db_size={db_path.stat().st_size if db_path.exists() else 0}")
    return proc.returncode


if __name__ == "__main__":
    raise SystemExit(main())
