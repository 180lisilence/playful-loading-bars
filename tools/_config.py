# -*- coding: utf-8 -*-
"""工程非敏感固定配置的单一来源（不存口令 / Token 明文）。

跨发版、运维脚本共用的应用身份、主源与旧机地址、远端目录集中在此，
避免同一台主机、同一条目录在多份脚本里各自重复声明。
需要按本机环境覆盖的路径，在使用处用环境变量优先读取，此处只给默认兜底。
"""

# ---------------- 应用身份 ----------------
APP_NAME = "PlayfulLoadingBars"
APP_DISPLAY_NAME = "像素加载动画"
PKG = "com.playful.loadingbars"
APP_NO = 12
REPO = "180lisilence/playful-loading-bars"

# ---------------- 主源 ECS（阿里云） ----------------
PRIMARY_HOST = "59.110.105.227"
BASE_URL = "https://lizyi.asia/loadingbars"
SITE_BASE = "http://59.110.105.227:8081/loadingbars"
SSH_USER = "root"
SITE_DIR = "/www/wwwroot/loadingbars"
UPDATER_DIR = "/www/wwwroot/updater"
INBOX_DIR = UPDATER_DIR + "/inbox"

# ---------------- 旧机（浪浪云，历史备份 / nginx 工具沿用） ----------------
LEGACY_HOST = "206.187.214.190"

# ---------------- 本机路径兜底（环境变量可覆盖；不含敏感值） ----------------
DEFAULT_SSH_KEY = r"C:\Users\Administrator\.ssh\yun.pem"
DEFAULT_TOKEN_ENV = r"E:\workaddress\github-token.env"
