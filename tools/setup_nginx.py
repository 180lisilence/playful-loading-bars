# -*- coding: utf-8 -*-
"""幂等为 /loadingbars/ 静态目录补 nginx location（80 跳转块 / 443 主站 / 80 IP 直连）。

用法：
    python setup_nginx.py            # 只打印计划，不改远端
    python setup_nginx.py --apply     # 备份 -> 写回 -> nginx -t -> reload；校验失败自动回滚
"""
import sys
import time
import paramiko

from _secrets import load_ssh_pwd
from _config import LEGACY_HOST, SSH_USER

HOST = LEGACY_HOST
CONF = "/www/server/panel/vhost/nginx/blog2.1.conf"
APPLY = "--apply" in sys.argv

c = paramiko.SSHClient()
c.set_missing_host_key_policy(paramiko.AutoAddPolicy())
c.connect(HOST, 22, SSH_USER, load_ssh_pwd(), timeout=20)
sftp = c.open_sftp()

with sftp.open(CONF, "r") as f:
    text = f.read().decode("utf-8")

if "location ^~ /loadingbars/" in text:
    print("nginx 已含 /loadingbars/ 映射，跳过")
    c.close()
    sys.exit(0)

lines = text.splitlines()

# 定位每个 coldsmoke location 块的结束行（大括号深度归零）
cold_start = []
for i, ln in enumerate(lines):
    if "location ^~ /coldsmoke/" in ln:
        cold_start.append(i)

insert_after = []
for start in cold_start:
    depth = 0
    j = start
    while j < len(lines):
        depth += lines[j].count("{") - lines[j].count("}")
        if depth == 0 and j > start:
            break
        j += 1
    insert_after.append(j)

BLOCK = [
    "    # ---- 像素加载动画 更新分发（静态目录）----",
    "    location ^~ /loadingbars/ {",
    "        alias /www/wwwroot/loadingbars/;",
    "        autoindex off;",
    "        index index.html;",
    "        default_type application/octet-stream;",
    "        types {",
    "            text/html html htm;",
    "            text/css css;",
    "            application/javascript js;",
    "            application/json json;",
    "            application/vnd.android.package-archive apk;",
    "            text/plain txt;",
    "            image/jpeg jpg jpeg;",
    "            image/png png;",
    "            image/svg+xml svg;",
    "            image/x-icon ico;",
    "        }",
    '        add_header Cache-Control "no-store" always;',
    "    }",
]

# 从后往前插入，避免行号偏移
new_lines = list(lines)
for end in sorted(insert_after, reverse=True):
    new_lines[end + 1:end + 1] = BLOCK

new_text = "\n".join(new_lines) + "\n"
print("计划在 %d 处 coldsmoke 块后插入 loadingbars 块" % len(insert_after))

if not APPLY:
    print("dry-run：未写远端。加 --apply 执行。")
    c.close()
    sys.exit(0)

# 备份
bak = CONF + ".bak-loadingbars-" + time.strftime("%Y%m%d%H%M%S")
with sftp.open(bak, "w") as f:
    f.write(text.encode("utf-8"))
print("已备份:", bak)

# 写回临时文件再 -t
tmp = "/tmp/loadingbars-nginx.conf"
with sftp.open(tmp, "w") as f:
    f.write(new_text.encode("utf-8"))

i, o, e = c.exec_command("nginx -t -c %s" % tmp, timeout=30)
t_out = o.read().decode("utf-8", "replace")
t_err = e.read().decode("utf-8", "replace")
print("nginx -t:", (t_out + t_err).strip())

# 用正式配置校验：先覆盖正式文件，再 nginx -t -c 正式路径
with sftp.open(CONF, "w") as f:
    f.write(new_text.encode("utf-8"))
i, o, e = c.exec_command("nginx -t", timeout=30)
t_out = o.read().decode("utf-8", "replace")
t_err = e.read().decode("utf-8", "replace")
if "successful" not in (t_out + t_err):
    print("nginx -t 失败，回滚备份")
    with sftp.open(bak, "r") as rf:
        rollback = rf.read()
    with sftp.open(CONF, "w") as wf:
        wf.write(rollback)
    c.close()
    sys.exit(1)

i, o, e = c.exec_command("nginx -s reload", timeout=30)
print("reload:", o.read().decode("utf-8", "replace").strip(), e.read().decode("utf-8", "replace").strip())
c.close()
print("done")
