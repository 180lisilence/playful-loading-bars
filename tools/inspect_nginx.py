# -*- coding: utf-8 -*-
import paramiko

c = paramiko.SSHClient()
c.set_missing_host_key_policy(paramiko.AutoAddPolicy())
c.connect("206.187.214.190", 22, "root", "LIli186137lc", timeout=20)
i, o, e = c.exec_command("grep -nE 'server_name|listen |location |# ----' /www/server/panel/vhost/nginx/blog2.1.conf", timeout=30)
print(o.read().decode("utf-8", "replace"))
c.close()
