#!/usr/bin/env python3
"""一鍵流水線：Node 測試 → 三語檢查 → 密鑰掃描 → 打包 zip+SHA-256 → manifest → 合併報告。
用法：python3 scripts/automate.py（喺專案根目錄或任何位置都得）"""
import hashlib, json, pathlib, re, subprocess, sys, zipfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
VERSION = "2.0.2"
DIST = ROOT / "dist"
EXCLUDE_DIRS = {"dist", "__pycache__", ".git"}
EXCLUDE_FILES = {"automation_report.md", "manifest.json"}

def run(cmd):
    r = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True)
    print(r.stdout[-3000:])
    if r.returncode != 0:
        print(r.stderr[-2000:]); sys.exit(f"FAILED: {' '.join(cmd)}")
    return r.stdout

def main():
    steps = []
    out = run(["node", "tests/run_tests.js"])
    m = re.search(r"(\d+) passed, 0 failed", out); assert m, "node tests not all green"
    steps.append(f"Node 測試 {m.group(1)} 項全通過")
    m2 = re.search(r"i18n strings per language: (\d+)", out)
    steps.append(f"三語字串每語 {m2.group(1)} 條、key 齊全（Node 測試內驗證）")
    # secret scan (exclude screenshots/dist)
    pat = re.compile(r"(sk-[A-Za-z0-9]{20,}|ghp_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY-----|api[_-]?key\s*[:=]\s*['\"][^'\"]{8,}['\"])", re.I)
    hits = []
    for p in ROOT.rglob("*"):
        if p.is_dir() or any(d in p.parts for d in EXCLUDE_DIRS): continue
        if p.suffix.lower() in {".png", ".zip", ".sha256"}: continue
        if "docs/screenshots" in str(p): continue
        try: text = p.read_text(encoding="utf-8", errors="ignore")
        except Exception: continue
        found=[m.group(0) for m in pat.finditer(text) if not re.search(r"EXAMPLE|REDACTED|dummy|placeholder", m.group(0), re.I)]
        if found: hits.append(str(p.relative_to(ROOT)))
    assert not hits, f"secret scan hits: {hits}"
    steps.append("密鑰掃描乾淨（無 API Key／token／私鑰）")
    # package
    DIST.mkdir(exist_ok=True)
    zip_path = DIST / f"SmallShopCashier-v{VERSION}.zip"
    files = []
    for p in sorted(ROOT.rglob("*")):
        if p.is_dir(): continue
        rel = p.relative_to(ROOT)
        if any(d in rel.parts for d in EXCLUDE_DIRS): continue
        if rel.name in EXCLUDE_FILES and rel.parent == pathlib.Path("."): continue
        if rel.suffix.lower() in {".zip", ".sha256"}: continue
        files.append(rel)
    with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as z:
        for rel in files:
            z.write(ROOT / rel, f"SmallShopCashier/{rel}")
    sha = hashlib.sha256(zip_path.read_bytes()).hexdigest()
    (DIST / (zip_path.name + ".sha256")).write_text(f"{sha}  {zip_path.name}\n")
    steps.append(f"打包 {zip_path.name}（{len(files)} 檔）SHA-256 {sha[:16]}…")
    manifest = {"name": "街坊小店一站式 ShopTill HK", "version": VERSION,
                "zip": zip_path.name, "sha256": sha, "files": [str(f) for f in files],
                "tests": steps}
    (DIST / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2))
    report = "# 自動化流水線合併報告 v" + VERSION + "\n\n" + "\n".join(f"- ✅ {s}" for s in steps) + \
        "\n- 瀏覽器測試另行執行：python3 tests/browser_test.py（需 playwright）\n"
    (DIST / "automation_report.md").write_text(report)
    print(report)
    print("PIPELINE OK")

if __name__ == "__main__":
    main()
