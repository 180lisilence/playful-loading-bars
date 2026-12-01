# -*- coding: utf-8 -*-
import paramiko

c = paramiko.SSHClient()
c.set_missing_host_key_policy(paramiko.AutoAddPolicy())
c.connect("206.187.214.190", 22, "root", "LIli186137lc", timeout=20)

def run(cmd):
    i, o, e = c.exec_command(cmd, timeout=30)
    return o.read().decode("utf-8", "replace"), e.read().decode("utf-8", "replace")

for title, cmd in [
    ("conf 含 loadingbars", "grep -c 'loadingbars' /www/server/panel/vhost/nginx/blog2.1.conf"),
    ("nginx 进程 reload 时间", "ps -o lstart= -p $(cat /run/nginx.pid 2>/dev/null) 2>/dev/null || echo no-pid"),
    ("本机 80 version.json", "curl -s -o /dev/null -w '%{http_code} %{content_type}\\n' http://127.0.0.1/loadingbars/version.json"),
    ("域名 443 version.json", "curl -s -k -o /dev/null -w '%{http_code} %{content_type}\\n' https://lizyi.asia/loadingbars/version.json"),
]:
    out, err = run(cmd)
    print("==== %s ====" % title)
    print((out + err).strip())

c.close()
