# 服务器下线应急预案

> 适用对象：像素加载动画（PlayfulLoadingBars，包名 `com.playful.loadingbars`，市场编号 12）。
> 适用场景：站点 / 更新服务器到期、失联、被回收或不可再用。
> 编写时线上版本：1.2 / versionCode 3。
> 本文档只记录路径、角色与处置步骤；服务器口令、keystore 口令、GitHub Token 等敏感信息一律不写入本文件，按本地既有保管位置留存。

## 1. 当前架构与服务器角色

当前更新与官网链路全部落在同一台服务器上，属于单点：

| 角色 | 服务器路径 / 地址 | 说明 |
| --- | --- | --- |
| 官网托管 | `/www/wwwroot/loadingbars/` | 官网页、根跳转页、历史 APK、版本与记录 JSON |
| 更新检查源 | `https://lizyi.asia/loadingbars/version.json` | 壳内「检查更新」拉取版本号、下载地址、大小、SHA-256 |
| 更新器市场服务端 | `/www/wwwroot/updater/` | 扫描器 `scan.py`、注册表 `apps.json`、清单 `manifest.json`、`inbox/` 投递目录 |
| 应用包投递目录 | `/www/wwwroot/updater/inbox/` | 本应用以 `12_com.playful.loadingbars_<code>_<ver>.apk` + 同名 `.json` 投递 |

### 1.1 服务器上本应用相关文件清单

站点目录 `/www/wwwroot/loadingbars/`：

- `PlayfulLoadingBars-1.0.apk`、`PlayfulLoadingBars-1.1.apk`、`PlayfulLoadingBars-1.2.apk`
- `version.json`（当前版本、下载包、大小、SHA-256、灰度比例）
- `releases.json`（更新记录列表）
- `official/index.html`（官网下载与记录页）
- `index.html`（根目录跳转页，跳转到 `official/index.html`）

市场目录 `/www/wwwroot/updater/inbox/` 中本应用条目：

- `12_com.playful.loadingbars_1_1.0.apk` + `.json`
- `12_com.playful.loadingbars_2_1.1.apk` + `.json`
- `12_com.playful.loadingbars_3_1.2.apk` + `.json`
- `apps.json` 中 `com.playful.loadingbars` 的编号与展示名条目

### 1.2 不依赖该服务器的资产

- GitHub fork 仓库：`180lisilence/playful-loading-bars`（源码、提交历史）。
- GitHub Release：各版本安装包附件（`PlayfulLoadingBars-<ver>.apk`）。
- 本地工程源码、签名 keystore、发版脚本（`tools/`）、官网源页（`website/index.html`）。
- 已安装到用户设备上的应用：五款动画资源打包在本地 assets，离线可运行。

## 2. 下线影响评估

| 功能 / 能力 | 是否依赖服务器 | 服务器下线后表现 |
| --- | --- | --- |
| 本地播放五款动画 | 否 | 不受影响，离线照常运行 |
| 壳内检查更新 | 是 | 拉取 `version.json` 失败，提示更新检查失败，收不到新版本 |
| 官网页访问 | 是 | 站点不可达，官网打不开 |
| 更新器市场分发 | 是 | 市场扫描器与清单在该机，本应用无法被扫描、安装或升级 |
| 源码获取 | 否 | GitHub 仓库仍可拉取 |
| 历史版本安装包 | 部分 | GitHub Release 附件仍可手动下载；官网 APK 副本随服务器丢失 |
| 自动覆盖安装升级 | 是 | 链路中断；新包若签名不一致则无法覆盖安装（见第 4 节红线） |

## 3. 下线前必须备份的资产

| 资产 | 服务器 / 本地位置 | 备份去向 | 备注 |
| --- | --- | --- | --- |
| 站点整目录 | `/www/wwwroot/loadingbars/` | 本地压缩包 + 异地副本 | 含 APK、两个 JSON、官网页、跳转页 |
| 市场本应用条目 | `inbox/12_com.playful.loadingbars_*`、`apps.json` 条目 | 本地留存 | 迁移市场时按条目还原 |
| 市场公共服务配置 | `scan.py`、`manifest.json`、`apps.json` | 本地留存 | 该市场被多个应用共用，迁移时整体保留，勿只迁本应用 |
| 签名 keystore | `android-app/keystore/loadingbars.jks`、`keystore.properties` | 本地 `E:\new-address\keyroom`，再异地存一份 | **红线，见下** |
| 发版脚本与配置 | `tools/release.py`、`tools/gen_releases.py`、`tools/setup_nginx.py`、`website/index.html` | 已在 Git 仓库 | 记录其中 HOST、路径、`BASE_URL` 等参数 |
| GitHub Token | `E:\workaddress\github-token.env` | 本地安全保管 | 不入库、不写进文档 |

### 3.1 红线：签名 keystore 不可丢失

- keystore 一旦丢失，后续新包只能换一套签名；签名与已安装版本不一致时，系统不允许覆盖安装，用户必须先卸载旧版再装新版。
- 现有 `loadingbars.jks` 与 `keystore.properties` 已复制到 `E:\new-address\keyroom`，应再做一份异地备份（网盘或另一台机器）。
- 备份时连同别名、store 口令、key 口令一起保管；口令不写进任何入库文档。

## 4. 应急分级与处置

### 4.1 等级 0：到期前预警（服务器仍在线）

服务器尚未下线，优先做预防动作：

1. 备份站点整目录、市场本应用条目与公共市场配置到本地并校验文件大小 / SHA-256。
2. 核实域名 `lizyi.asia` 的注册商、到期时间，以及域名是否独立于这台 VPS（若为服务器赠送域名，到期会随主机一起失效）。
3. 记录新机选型要求：可运行 nginx、开放 80/443、可申请 HTTPS 证书。
4. 确认 GitHub 仓库与 Release 附件完整可下载，作为离线兜底源。
5. 确认 keystore 已在本地与异地各存一份。

### 4.2 等级 1：服务器已失联，短期兜底（不迁移）

不换机、不重建服务时的最低可用状态：

- 已安装的旧版本继续离线使用，动画播放不受影响。
- 需要安装新版本时，手动到 GitHub Release 下载对应 APK 安装。
- 官网与更新器市场停止服务，应用内检查更新会提示失败，属预期表现。
- 此状态下不再产生自动更新；若之后需要恢复分发，走 4.3 或 4.4。

### 4.3 等级 2：换机迁移（推荐路径）

在新服务器上重建站点与市场投递能力，发版流水线原样复用。

前置条件：

- 一台新 VPS，装好 nginx，80/443 可达，已申请或可申请 HTTPS 证书。
- 域名 `lizyi.asia` 仍可控，可把解析重新指向新机 IP。

迁移步骤：

1. **迁站点目录**：把备份的 `/www/wwwroot/loadingbars/` 整目录还原到新机同路径，保留 APK、`version.json`、`releases.json`、`official/index.html`、根跳转页。
2. **迁市场条目**：还原 `inbox/12_com.playful.loadingbars_*` 三组 apk+json；在 `apps.json` 还原本应用编号 12 与展示名条目；公共 `scan.py`、`manifest.json` 整体迁移。
3. **重建 nginx 映射**：在新机按 `tools/setup_nginx.py` 的做法补 `/loadingbars/` 的 location 映射，`index index.html`、`autoindex off`，HTML/JSON/APK 的 MIME 类型与原配置一致。
4. **更新发版配置**：修改 `tools/release.py` 中的 `HOST`、`SSH_USER`、`SITE_DIR`、`INBOX_DIR`；若域名不变则 `BASE_URL` 不动，若换域名则同步改 `BASE_URL` 与壳内 `UPDATE_URL`。
5. **跑一次核验或发版**：优先用只读 `--only verify` 核对线上版本、APK 头、官网页、市场条目、Release、记录页、仓库推送；确认无误后再走完整发版流水线。

### 4.4 等级 3：去服务器化，GitHub 托管

不再依赖自有服务器，把更新源与下载包放到 GitHub。

改造要点：

- `version.json`、`releases.json` 放到 GitHub Pages 或仓库 raw 地址；APK 继续用 Release 附件。
- 改造 `tools/release.py` 的 `site`、`inbox`、`web` 步骤：由推服务器改为推 GitHub（Pages 仓库 / Release 附件）。
- 壳内 `UPDATE_URL` 从 `https://lizyi.asia/loadingbars/` 改为 GitHub 对应地址。
- 代价：国内访问 GitHub 下载可能较慢或不稳定；更新器市场通道需要另找替代方案，不能再依赖原服务器扫描器。

## 5. 迁移后验收清单

迁移完成后逐项核对，对应 `tools/release.py` 的 verify 步骤：

- [ ] `version.json` 可访问，`versionCode` / `versionName` / `size` / `sha256` 与当前包一致。
- [ ] 官网 APK 下载地址返回 200，`Content-Length` 与包大小一致。
- [ ] 官网页 `official/index.html` 返回 200 且 `Content-Type: text/html`。
- [ ] 市场 `inbox/` 中本应用最新版本 apk 与 json 双文件存在，扫描后清单可见。
- [ ] GitHub Release 对应 tag 附件包含最新 APK。
- [ ] `releases.json` 首条为最新版本，归档计数正常。
- [ ] 本地 HEAD 与远端仓库 main 一致。
- [ ] 真机装包后：本地动画可播放、检查更新链路可达、外链可唤起浏览器。

## 6. 待核实事项

- 域名 `lizyi.asia` 的注册商、到期日，以及是否随 VPS 赠送；到期前务必确认可转出或续费。
- 更新器市场 `scan.py` 是否被其它应用共用；迁移时公共服务整体保留，避免影响其它条目。
- 新机 HTTPS 证书签发与自动续期方式。
- 若走等级 3，需评估 GitHub 在目标用户网络环境下的可达性与下载速度。

## 7. 附录：关键参数速查

| 项 | 值 |
| --- | --- |
| 应用展示名 | 像素加载动画 |
| 应用包名 | `com.playful.loadingbars` |
| 市场编号 | 12 |
| GitHub fork 仓库 | `180lisilence/playful-loading-bars` |
| 上游仓库（无写权限） | `Nero0001-wei/playful-loading-bars` |
| 站点基址 | `https://lizyi.asia/loadingbars` |
| 站点目录 | `/www/wwwroot/loadingbars` |
| 市场投递目录 | `/www/wwwroot/updater/inbox` |
| 发版流水线 | `tools/release.py`（bump → build → site → inbox → web → repo → release → records → verify） |
| 记录生成器 | `tools/gen_releases.py` |
| nginx 映射脚本 | `tools/setup_nginx.py` |
| 签名 keystore（本地） | `android-app/keystore/loadingbars.jks` + `keystore.properties` |
| keystore 备份目录 | `E:\new-address\keyroom` |
