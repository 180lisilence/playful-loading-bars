# -*- coding: utf-8 -*-
"""从 GitHub Releases 生成更新记录数据文件 releases.json（在服务器上运行）。

规则：
- 正文为空，或命中安装包归档模板特征（包名：/签名：/提交号：）的版本，
  不进入 items，只累加 archiveCount；
- 有真实说明的版本进入 items，正文压缩空白并截断；
- archiveLatest 取归档列表中最新的一个 tag。

凭证位置（迁移必看）：
- GitHub Token 放在服务器 /root/.gh_token，文件内容仅为 token 字符串，权限 600，不入库、不写文档。
- 换机/重建服务器时，必须先把该 token 还原到同路径（或改 TOKEN_PATH 指向新位置），
  否则本脚本拉取 Releases 会 401。本地保管位置见 SERVER_DISASTER_RECOVERY.md 第 3 章。
"""
import json
import urllib.request

REPO = "180lisilence/playful-loading-bars"
TOKEN_PATH = "/root/.gh_token"
TOKEN = open(TOKEN_PATH).read().strip()
OUT = "/www/wwwroot/loadingbars/releases.json"
TPL_MARKS = ("包名：", "签名：", "提交号：")


def api(path):
    req = urllib.request.Request("https://api.github.com" + path)
    req.add_header("Authorization", "token " + TOKEN)
    req.add_header("User-Agent", "loadingbars-release")
    req.add_header("Accept", "application/vnd.github+json")
    return json.loads(urllib.request.urlopen(req, timeout=30).read().decode())


def main():
    rels = api("/repos/%s/releases?per_page=30" % REPO)
    items = []
    archive = []
    for x in rels:
        tag = (x.get("tag_name") or "")
        tag = tag[1:] if tag.startswith("v") else tag
        body = (x.get("body") or "").strip()
        if not tag:
            continue
        if not body or any(m in body for m in TPL_MARKS):
            archive.append(tag)
            continue
        text = " ".join(s.strip().lstrip("-*").strip()
                        for s in body.split("\n") if s.strip())
        if len(text) > 400:
            text = text[:396] + "…"
        items.append({"tag": tag, "text": text})

    out = {
        "items": items,
        "archiveCount": len(archive),
        "archiveLatest": archive[0] if archive else "",
    }
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
    print("WROTE", OUT, "real", len(items), "archive", len(archive))


if __name__ == "__main__":
    main()
