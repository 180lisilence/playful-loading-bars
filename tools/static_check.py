# -*- coding: utf-8 -*-
"""发版前静态检查（无第三方依赖，离线可跑）。

用法：
    python tools/static_check.py

检查项：
    C1 版本号唯一：versionCode / versionName 只出现在 app/build.gradle，assets 与 Java 不写第二处版本号
    C2 权限最小化：Manifest 仅声明 INTERNET
    C3 离线素材：assets 页面不引用外部 script/link/img/audio/video 资源（<a> 外链允许，由壳内浏览器唤起）
    C4 无明文密钥：入库源码不含 SSH 口令明文；release.local.env 必须被 gitignore
    C5 第三方署名：第三方作品授权范围与署名记录齐全

退出码：全部通过 0；存在 FAIL 1。本脚本不替代真机实测。
"""
import hashlib
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
APP_GRADLE = ROOT / "android-app" / "app" / "build.gradle"
MANIFEST = ROOT / "android-app" / "app" / "src" / "main" / "AndroidManifest.xml"
ASSETS = ROOT / "android-app" / "app" / "src" / "main" / "assets"
NOTICES = ROOT / "THIRD_PARTY_NOTICES.md"
SOURCE_INFO = ROOT / "reference" / "construction" / "source-info.json"
LOCAL_ENV = ROOT / "tools" / "release.local.env"

RESULTS = []


def record(code, status, detail):
    RESULTS.append((code, status, detail))
    print("[%s] %s %s" % (code, status, detail), flush=True)


def read(p):
    return p.read_text(encoding="utf-8", errors="replace")


def check_version_unique():
    gradle = read(APP_GRADLE)
    vc = re.search(r"versionCode\s+(\d+)", gradle)
    vn = re.search(r'versionName\s+"([^"]*)"', gradle)
    if not vc or not vn:
        record("C1", "FAIL", "build.gradle 缺 versionCode / versionName")
        return
    code, name = vc.group(1), vn.group(1)
    # 仅识别“声明式”第二处版本号：versionCode 数字赋值 / versionName 字符串赋值；
    # 读取 version.json 或 PackageManager 字段名（v.versionCode、pi.versionName）不算硬编码。
    decl = re.compile(r'versionCode\s+\d+|versionName\s+"[^"]*"')
    leaks = []
    for f in list(ASSETS.glob("*.html")) + list((ROOT / "android-app" / "app" / "src" / "main" / "java").rglob("*.java")):
        if decl.search(read(f)):
            leaks.append(f.name)
    if leaks:
        record("C1", "FAIL", "第二处版本号声明：%s" % ", ".join(leaks))
    else:
        record("C1", "PASS", "版本号仅 build.gradle（code=%s name=%s）" % (code, name))


def check_permissions():
    text = read(MANIFEST)
    perms = re.findall(r"<uses-permission[^>]*android:name=\"([^\"]+)\"", text)
    extra = [p for p in perms if p != "android.permission.INTERNET"]
    if extra:
        record("C2", "FAIL", "存在非预期权限：%s" % ", ".join(extra))
    else:
        record("C2", "PASS", "仅 INTERNET 权限（实际：%s）" % ", ".join(perms))


def check_offline_assets():
    external = re.compile(
        r"<(script|link|img|audio|video|source)\b[^>]*?(?:src|href)\s*=\s*[\"']https?://",
        re.I,
    )
    hits = []
    for f in ASSETS.glob("*.html"):
        for i, line in enumerate(read(f).splitlines(), 1):
            if external.search(line):
                hits.append("%s:%d" % (f.name, i))
    if hits:
        record("C3", "FAIL", "外部资源引用：%s" % ", ".join(hits[:10]))
    else:
        record("C3", "PASS", "assets 无外部 script/link/img/audio/video 资源")


def check_no_secret():
    # 历史口令仅以 SHA-256 摘要留存，仓内不落明文；扫描时按行/整体比对摘要。
    known_secret_sha256 = {
        "e69661408885012d88e572170af1589995972afb7e10c9cb7b90c24cc2a1e227",
    }

    def digest(s):
        return hashlib.sha256(s.encode("utf-8")).hexdigest()

    # 已知 SSH 口令不得出现在入库源码；本地配置文件必须被忽略
    secret_hits = []
    tracked_dirs = [ROOT / "tools", ROOT / "android-app" / "app" / "src"]
    for d in tracked_dirs:
        for f in d.rglob("*"):
            if f.is_file() and f.name != "static_check.py" and f.suffix in (".py", ".java", ".html", ".xml", ".properties"):
                try:
                    text = read(f)
                except Exception:
                    continue
                hit = digest(text.strip()) in known_secret_sha256
                if not hit:
                    for line in text.splitlines():
                        if digest(line.strip()) in known_secret_sha256:
                            hit = True
                            break
                if hit:
                    secret_hits.append(str(f.relative_to(ROOT)))
    ignored = False
    try:
        out = subprocess.run(["git", "check-ignore", str(LOCAL_ENV.relative_to(ROOT))],
                             cwd=str(ROOT), capture_output=True, text=True)
        ignored = out.returncode == 0
    except OSError:
        ignored = not LOCAL_ENV.is_file()
    if secret_hits:
        record("C4", "FAIL", "源码残留明文口令：%s" % ", ".join(secret_hits))
    elif LOCAL_ENV.is_file() and not ignored:
        record("C4", "FAIL", "release.local.env 未被 gitignore")
    else:
        record("C4", "PASS", "入库源码无明文口令，本地配置已忽略")


def check_attribution():
    ok = True
    detail = []
    notices = read(NOTICES) if NOTICES.is_file() else ""
    info = read(SOURCE_INFO) if SOURCE_INFO.is_file() else ""
    if "license_scope" not in info:
        ok = False
        detail.append("source-info.json 缺 license_scope")
    if "授权范围" not in notices:
        ok = False
        detail.append("THIRD_PARTY_NOTICES.md 缺授权范围说明")
    record("C5", "PASS" if ok else "FAIL", "；".join(detail) if detail else "第三方授权范围与署名记录齐全")


def main():
    check_version_unique()
    check_permissions()
    check_offline_assets()
    check_no_secret()
    check_attribution()

    fails = [r for r in RESULTS if r[1] == "FAIL"]
    print("\n===== 静态检查汇总：%d 通过 / %d 失败 =====" % (len(RESULTS) - len(fails), len(fails)))
    sys.exit(1 if fails else 0)


if __name__ == "__main__":
    main()
