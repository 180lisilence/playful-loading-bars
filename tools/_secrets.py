# -*- coding: utf-8 -*-
"""发版 / 运维脚本的本地密钥读取（不入库）。

口令来源优先级：环境变量 RELEASE_SSH_PWD → 未入库的 tools/release.local.env。
源码与公开文档中不写任何明文口令。
"""
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LOCAL_ENV = ROOT / "tools" / "release.local.env"


def load_ssh_pwd():
    pwd = os.environ.get("RELEASE_SSH_PWD", "").strip()
    if not pwd and LOCAL_ENV.is_file():
        for line in LOCAL_ENV.read_text(encoding="utf-8").splitlines():
            if "=" in line:
                k, v = line.strip().split("=", 1)
                if k.strip() == "SSH_PWD":
                    pwd = v.strip()
                    break
    if not pwd:
        sys.exit("未提供 SSH 口令：设置环境变量 RELEASE_SSH_PWD，或在 tools/release.local.env 写 SSH_PWD=...")
    return pwd
