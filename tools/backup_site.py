# -*- coding: utf-8 -*-
"""站点与市场条目离线备份（不触达真机，仅 SSH 拉取服务器静态资产）。

用法：
    python tools/backup_site.py            # 打包远端并下载到本地 backups/
    python tools/backup_site.py --list     # 只列出远端待备份文件，不下载

备份内容：
    - 站点整目录 /www/wwwroot/loadingbars（历史 APK、version.json、releases.json、官网页）
    - 市场本应用条目 inbox/12_com.playful.loadingbars_*
    - 市场公共配置 apps.json / manifest.json / scan.py（多应用共用，整体保留）

产物落在本地 backups/（已 gitignore），文件名带时间戳；下载后打印大小与 SHA-256。
"""
import argparse
import hashlib
import subprocess
import sys
import time
from pathlib import Path

from _secrets import load_ssh_pwd

ROOT = Path(__file__).resolve().parent.parent
BACKUP_DIR = ROOT / "backups"
HOST = "206.187.214.190"
SSH_USER = "root"
SITE_DIR = "/www/wwwroot/loadingbars"
UPDATER_DIR = "/www/wwwroot/updater"
PKG_PREFIX = "12_com.playful.loadingbars"

REMOTE_TAR = "/tmp/lb-backup-{ts}.tar.gz"


def sha256_of(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--list", action="store_true", help="只列远端待备份文件")
    args = ap.parse_args()

    import paramiko
    c = paramiko.SSHClient()
    c.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    c.connect(HOST, 22, SSH_USER, load_ssh_pwd(), timeout=20)

    targets = [
        SITE_DIR,
        "%s/inbox/%s_*" % (UPDATER_DIR, PKG_PREFIX),
        "%s/apps.json" % UPDATER_DIR,
        "%s/manifest.json" % UPDATER_DIR,
        "%s/scan.py" % UPDATER_DIR,
    ]
    if args.list:
        for t in targets:
            _, o, _ = c.exec_command("ls -1 %s 2>&1" % t)
            print(o.read().decode("utf-8", "replace").strip())
        c.close()
        return

    ts = time.strftime("%Y%m%d%H%M%S")
    tar = REMOTE_TAR.format(ts=ts)
    cmd = "tar czf %s %s 2>&1" % (tar, " ".join(targets))
    _, o, e = c.exec_command(cmd, timeout=180)
    out = (o.read().decode("utf-8", "replace") + e.read().decode("utf-8", "replace")).strip()
    if out:
        print("tar:", out)

    BACKUP_DIR.mkdir(exist_ok=True)
    local = BACKUP_DIR / Path(tar).name
    sftp = c.open_sftp()
    sftp.get(tar, str(local))
    sftp.remove(tar)
    sftp.close()
    c.close()

    size = local.stat().st_size
    print("备份完成: %s (%d B, sha256=%s)" % (local, size, sha256_of(local)[:16]))


if __name__ == "__main__":
    main()
