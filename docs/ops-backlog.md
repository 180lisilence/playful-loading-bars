# 运维与安全待办台账

> 记录本工程收尾后仍未闭环的运维 / 安全事项。不依赖真机的静态项已落地为脚本或规则；
> 标注「未执行」的需在对应条件具备时手动完成，不得判为已通过。

## 备份与容灾

| 编号 | 事项 | 现状 | 下一步 | 状态 |
| --- | --- | --- | --- | --- |
| O-1 | 站点 / 市场条目定期备份 | 备份脚本已备：`tools/backup_site.py`（拉取站点整目录、本应用 inbox 条目、公共市场配置到本地 `backups/`） | 择机跑一次手动备份校验大小 / SHA-256；再确定周期或挂定时任务 | 🟡 脚本就绪，未执行备份 |
| O-2 | 域名 `lizyi.asia` 注册商 / 到期日 / 是否随 VPS 赠送 | 未核实 | 到注册商侧查到期日与转出条件；若为主机赠送域名，到期会随主机失效 | ⬜ 未执行 |
| O-3 | keystore 异地副本 | 本地副本已补到 `E:\new-address\keyroom`（jks + properties） | 再存一份到网盘或另一台机器；口令不写入任何入库文档 | 🟡 本地副本完成，异地副本未执行 |
| O-4 | 市场 `scan.py` 是否被其它应用共用 | 未核实 | 迁移市场前确认公共服务整体保留，避免影响其它条目 | ⬜ 未执行 |
| O-5 | 新机 HTTPS 证书签发与自动续期 | 未记录 | 换机前确定证书申请方式与自动续期（如 acme / certbot） | ⬜ 未执行 |

## 安全债

| 编号 | 事项 | 现状 | 下一步 | 状态 |
| --- | --- | --- | --- | --- |
| S-1 | 发版脚本口令外置 | 已完成：SSH 口令改由环境变量 `RELEASE_SSH_PWD` 或未入库 `tools/release.local.env` 读取，共享读取在 `tools/_secrets.py`；源码无明文 | 后续新增服务器脚本复用 `_secrets.load_ssh_pwd()` | ✅ 已完成 |
| S-2 | 服务器 GitHub Token 位置说明 | 已完成：`gen_releases.py` 记录 `/root/.gh_token` 路径与迁移要求 | 换机时先还原该 token（或改 `TOKEN_PATH`） | ✅ 已完成 |
| S-3 | release 混淆与资源压缩 | 已完成：`minifyEnabled true` + `shrinkResources true`，规则见 `app/proguard-rules.pro`；release 构建通过 | 发版前用静态检查与构建产物复核 | ✅ 已完成 |
| S-4 | 签名方案 | 已完成：v2、v3 签名启用；v1 在 minSdk 24 下被 AGP 默认关闭（v1 仅兼容 API <24，对本工程无增量） | 若后续下调 minSdk 到 24 以下，再评估补 v1 | ✅ 已完成（v1 不适用） |
| S-5 | WebView 文件访问收紧 | 当前仅加载本地 assets，`allowFileAccessFromFileURLs` / `allowUniversalAccessFromFileURLs` 偏宽 | 接入任何远程 HTML 前收紧这两项；现状不构成远程风险 | ⬜ 条件项，暂不动 |
| S-6 | 运行监控 / 崩溃异常上报 | 未落地；当前刻意不接统计 SDK | 需先决策是否引入；不引入则保持现状并在隐私页说明 | ⬜ 待决策 |
| S-7 | 用户反馈收集入口 | 隐私页标注「通过源码仓库反馈」，无独立渠道 | 需决策是否加独立反馈入口；收尾版本默认不加 | ⬜ 待决策 |
| S-8 | 第三方授权凭证入库记录 | 已完成：`source-info.json` 补 `license_scope` / `license_evidence`，`THIRD_PARTY_NOTICES.md` 补授权范围 | 原始授权沟通凭证仍本地保管，不入库 | ✅ 已完成 |

## 测试缺口（依赖真机 / 模拟器，见 device-test-template.md）

TT-1 五款播放与懒加载、TT-2 页面导航与署名展示、TT-3 下载校验端到端、TT-4 性能压测、TT-5 旧 WebView 兼容矩阵、TT-6 外链唤起，全部待设备释放后按模板实测，未测不得判通过。
