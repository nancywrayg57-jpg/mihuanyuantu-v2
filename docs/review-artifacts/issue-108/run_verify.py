#!/usr/bin/env python3
"""Re-runnable Issue #108 verification. Exit nonzero on failure."""
from __future__ import annotations
import csv, re, subprocess, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[3]
ART = Path(__file__).resolve().parent
ALLOWED_STATUS = {"TODO", "DOING", "BLOCKED", "CODE_DONE", "CODEX_PASS", "ACCEPTED"}
LEGACY_STATUS = {"BLOCKED_ND001"}
def run(cmd):
    p = subprocess.run(cmd, cwd=ROOT, text=True, capture_output=True)
    return p.returncode, (p.stdout or "") + (p.stderr or "")
failures=[]; log=[]
def note(s):
    log.append(s); print(s)
rc, out = run(["git", "rev-parse", "HEAD"])
note("CMD: git rev-parse HEAD"); note("EXIT: %s" % rc); note(out.strip())
head = out.strip() if rc == 0 else ""
if rc != 0: failures.append("git rev-parse failed")
rc, out = run(["git", "status", "--short", "--branch"])
note("CMD: git status --short --branch"); note("EXIT: %s" % rc); note(out)
rc, out = run(["git", "diff", "origin/main...HEAD", "--check"])
note("CMD: git diff origin/main...HEAD --check"); note("EXIT: %s" % rc); note(out or "(no whitespace issues)")
if rc != 0: failures.append("git diff --check failed")
rc, out = run(["bash", "scripts/ci/secret_scan.sh"])
note("CMD: bash scripts/ci/secret_scan.sh"); note("EXIT: %s" % rc); note(out)
if rc != 0: failures.append("secret_scan failed")
required = ["AGENTS.md","anchor.md","checkpoint.md","handoff.md","agent-worklog.md","docs/v3_prd_v1_0.md","docs/蜜獾原图-v3-待裁决清单-v1.0.md","docs/蜜獾原图-v3-开发路线图-v1.0.md","docs/蜜獾原图-v3-MVP详细开发规划-v1.0.md","docs/蜜獾原图-v3-项目架构图-v1.0.md","docs/蜜獾原图-v3-技术栈选型-v1.0.md","docs/蜜獾原图-v3-生产物料清单-v1.0.md","docs/蜜獾原图V3-任务清单-v1.0.csv","docs/mihuanyuantu-v2/DEV_INSTRUCTIONS.md","docs/mihuanyuantu-v2/progress.yaml","docs/mihuanyuantu-v2/wiki.md"]
note("CMD: existence checks")
for f in required:
    ok=(ROOT/f).is_file(); note(("OK " if ok else "MISSING ")+f)
    if not ok: failures.append("missing "+f)
note("CMD: WBS csv validation")
rows=list(csv.DictReader((ROOT/"docs/蜜獾原图V3-任务清单-v1.0.csv").open(encoding="utf-8")))
ids=[r["id"] for r in rows]; note("row_count=%d unique=%s" % (len(rows), len(set(ids))==len(ids)))
if len(set(ids))!=len(ids): failures.append("duplicate WBS ids")
idset=set(ids); deps_map={}
for r in rows:
    st=r["status"]
    if st not in ALLOWED_STATUS and st not in LEGACY_STATUS:
        failures.append("illegal status %s=%s" % (r["id"], st)); note("BAD status %s=%s" % (r["id"], st))
    elif st in LEGACY_STATUS: note("LEGACY_EXCEPTION %s=%s" % (r["id"], st))
    deps=[d.strip() for d in r["depends_on"].split(",") if d.strip() and d.strip()!="无"]
    deps_map[r["id"]]=deps
    if r["id"] in deps: failures.append("self-dep "+r["id"])
    for d in deps:
        if d not in idset: failures.append("missing dep %s->%s" % (r["id"], d))
vis={}
def dfs(n, stack):
    vis[n]="g"
    for d in deps_map.get(n, []):
        if vis.get(d)=="g": failures.append("cycle "+"->".join(stack+[d])); return
        if vis.get(d)!="b": dfs(d, stack+[d])
    vis[n]="b"
for i in idset:
    if vis.get(i)!="b": dfs(i,[i])
note("WBS ok structural check done")
targets=[ROOT/"AGENTS.md",ROOT/"anchor.md",ROOT/"checkpoint.md",ROOT/"handoff.md",ROOT/"docs/v3_prd_v1_0.md",ROOT/"docs/蜜獾原图-v3-MVP详细开发规划-v1.0.md",ROOT/"docs/蜜獾原图-v3-开发路线图-v1.0.md",ROOT/"docs/蜜獾原图-v3-生产物料清单-v1.0.md"]
smells=[("正向多桶账本","多桶积分账本"),("订阅状态机现行","沙箱模拟支付与订阅状态机"),("租户白底待决","跳过白底租户默认待"),("白底全局待决","白底全局开关待"),("租户级待决","租户级默认开关保持只读占位（待决）"),("FR011待决","NEW_DECISION_REQUIRED`（`FR-011"),("ADR待决","待 `ADR-WHITEBG`"),("US012仍12-03切流","并在 `2026-12-03T23:59:59+08:00` 前完成 R7 检测出口切换"),("零容忍仍12-03流量","R7 临期出口在 2026-12-03 后仍承接生产流量"),("BLOCKED_RESOURCE越界","BLOCKED_RESOURCE")]
note("CMD: residual scan"); note("FILES: "+", ".join(str(p.relative_to(ROOT)) for p in targets))
note("PATTERNS: "+", ".join(n for n,_ in smells))
bad=[]
for p in targets:
    for i,ln in enumerate(p.read_text(encoding="utf-8").splitlines(),1):
        for name,pat in smells:
            if pat in ln: bad.append("%s:%d:%s:%s" % (p.relative_to(ROOT), i, name, ln.strip()[:120]))
note("POSITIVE_RESIDUAL_COUNT %d" % len(bad))
for b in bad: note("BAD "+b); failures.append("residual "+b)
presence=[("MVP 退出前", ROOT/"docs/蜜獾原图-v3-开发路线图-v1.0.md"),("T-004N", ROOT/"docs/蜜獾原图V3-任务清单-v1.0.csv"),("MVP-1.16", ROOT/"docs/蜜獾原图-v3-MVP详细开发规划-v1.0.md"),("MVP-1.16a", ROOT/"docs/蜜獾原图-v3-MVP详细开发规划-v1.0.md"),("节点延期例外", ROOT/"AGENTS.md"),("192.168.89.128", ROOT/"AGENTS.md"),("192.168.89.128", ROOT/"docs/蜜獾原图-v3-生产物料清单-v1.0.md"),("../生产物料/", ROOT/"docs/蜜獾原图-v3-生产物料清单-v1.0.md")]
note("CMD: presence")
for needle,p in presence:
    ok=needle in p.read_text(encoding="utf-8"); note(("%s %r in %s" % (("OK" if ok else "MISS"), needle, p.relative_to(ROOT))))
    if not ok: failures.append("missing presence %s" % needle)
note("CMD: markdown links")
note("RULE: public in-repo links must exist; private credential indexes (sibling ../生产物料 or in-repo gitignored /生产物料) are classified PRIVATE_* and never fail a clean checkout")
link_re=re.compile(r"\[([^\]]+)\]\(([^)]+)\)")
root_res=ROOT.resolve()
for rel in ["AGENTS.md","handoff.md","checkpoint.md","docs/蜜獾原图-v3-开发路线图-v1.0.md","docs/蜜獾原图-v3-生产物料清单-v1.0.md"]:
    p=ROOT/rel; base=p.parent
    for i,ln in enumerate(p.read_text(encoding="utf-8").splitlines(),1):
        for m in link_re.finditer(ln):
            url=m.group(2).strip()
            if url.startswith(("http://","https://","mailto:","#")): continue
            path_part=url.split("#",1)[0]
            if not path_part: continue
            target=(base/path_part).resolve()
            outside=False
            try:
                rel_to_root=target.relative_to(root_res)
            except ValueError:
                outside=True
                rel_to_root=None
            # Private = credential vault dir (repo-sibling or in-repo gitignored /生产物料/),
            # not public docs whose filename merely contains the words 生产物料清单.
            private = False
            if outside and ("/生产物料/" in path_part.replace("\\", "/") or path_part.replace("\\", "/").endswith("/生产物料") or "/生产物料/" in str(target).replace("\\", "/") or str(target).replace("\\", "/").rstrip("/").endswith("/生产物料")):
                private = True
            if (not outside) and rel_to_root is not None and rel_to_root.parts and rel_to_root.parts[0] == "生产物料":
                private = True
            if private:
                kind="PRIVATE_EXTERNAL_INDEX" if outside else "PRIVATE_IGNORED_INREPO"
                exists="present" if target.exists() else "absent"
                note("%s %s:%d -> %s (%s; not required for clean checkout)" % (kind, rel, i, url, exists))
                continue
            if outside:
                note("OUTSIDE %s:%d -> %s" % (rel, i, url))
                continue
            if not target.exists():
                note("BROKEN %s:%d -> %s" % (rel, i, url))
                failures.append("broken link %s:%d:%s" % (rel, i, url))
            else:
                note("OKLINK %s:%d -> %s" % (rel, i, url))
note("CMD: stable IDs")
prd=(ROOT/"docs/v3_prd_v1_0.md").read_text(encoding="utf-8")
wbs=(ROOT/"docs/蜜獾原图V3-任务清单-v1.0.csv").read_text(encoding="utf-8")
for sid in ["PG-V3-002","FR-011","FR-027","ND-006","ADR-WHITEBG","US-012","AC-012","T-004N"]:
    ok=sid in prd or sid in wbs; note(("%s %s" % (("OK" if ok else "MISS"), sid)))
    if not ok: failures.append("missing id "+sid)
(ART/'verify-run.log').write_text(chr(10).join(log)+chr(10), encoding='utf-8')
note("HEAD_UNDER_TEST="+head)
note("FAILURES=%d" % len(failures))
for f in failures: note("FAIL: "+f)
sys.exit(1 if failures else 0)
