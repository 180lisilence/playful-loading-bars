# 运维与安全待办台账

> 记录本工程收尾后仍未闭环的运维 / 安全事项。不依赖真机的静态项已落地为脚本或规则；
> 标注「未执行 / 阻塞」的需在对应条件具备时手动完成，不得判为已通过。
> 最近核查：2026-12-05。

## 备份与容灾

| 编号 | 事项 | 现状 | 下一步 | 状态 |
| --- | --- | --- | --- | --- |
| O-1 | 站点 / 市场条目定期备份 | 已完成首次离线快照：`backups/lb-backup-20261203224437.tar.gz`（1330235 B，21 条目，sha256 `20EB3CE0F2400E909892295BF728AD9CD1FCE3E6420748F3FA5FFC229DC4425E`），含站点整目录、12 号 inbox 条目、公共 `apps.json`/`manifest.json`/`scan.py`。脚本 `tools/backup_site.py` 可复跑 | 确定备份周期（建议每周或每次发版后）；服务器现有 `backup_yunye.sh` 只备份 yunye 数据库，不覆盖本工程站点/市场条目 | 🟡 首次备份完成，周期未固化 |
| O-2 | 域名 `lizyi.asia` 注册商 / 到期日 / 是否随 VPS | 已核实：注册商**阿里云万网 HiChina**（IANA 1599，NS `dns13/dns14.hichina.com`），注册 2026-08-01，**到期 2027-08-01**，状态 ok，DNSSEC unsigned；注册地河南，隐私脱敏。域名在万网账号下独立管理，不随当前 VPS 自动失效 | 到期前在万网控制台续费 / 确认转出条件；VPS 换机不影响域名解析，只需改 NS 指向 | ✅ 已核实 |
| O-3 | keystore 异地副本 | 本地副本已在 `E:\new-address\keyroom`（`loadingbars.jks` + `keystore.properties`） | 异地副本缺载体：本机无网盘 / 第二台机器 / 私有加密备份仓库；指定载体后再存第二份，口令不写入任何入库文档 | 🟡 本地副本完成，异地副本阻塞于载体 |
| O-4 | 市场 `scan.py` 是否被其它应用共用 | 已核实：`apps.json` 共 **31 个应用**，`scan.py` 是全市场共用的清单扫描器（扫 inbox/apk、探测源站、提取图标截图、透传详情字段） | 迁移市场时 `scan.py`/`apps.json`/`manifest.json`/`sign.py` 等公共服务整体保留，不能只迁本应用条目 | ✅ 已核实（公共服务，多应用共用） |
| O-5 | 证书签发与自动续期 | 已核实：证书为 Let's Encrypt `/etc/letsencrypt/live/lizyi.asia/`，有效期 **2026-11-10 → 2027-02-08**；服务器无 certbot/acme.sh 二进制、无 `renewal/` 配置、无 OS 续期定时器，面板 `renewCert.json` 缺失 → **自动续期未配置** | 到期前在宝塔面板开启 SSL 定时续期，或手动续签；换机时新机需 80/443 可达 + 域名解析到位后重新申请证书 | 🟡 现状已记录，自动续期待开启 |

## 安全债

| 编号 | 事项 | 现状 | 下一步 | 状态 |
| --- | --- | --- | --- | --- |
| S-1 | 发版脚本口令外置 | 已完成：SSH 口令改由环境变量 `RELEASE_SSH_PWD` 或未入库 `tools/release.local.env` 读取，共享读取在 `tools/_secrets.py`；源码无明文 | 后续新增服务器脚本复用 `_secrets.load_ssh_pwd()` | ✅ 已完成 |
| S-2 | 服务器 GitHub Token 位置说明 | 已完成：`gen_releases.py` 记录 `/root/.gh_token` 路径与迁移要求 | 换机时先还原该 token（或改 `TOKEN_PATH`） | ✅ 已完成 |
| S-3 | release 混淆与资源压缩 | 已完成：`minifyEnabled true` + `shrinkResources true`，规则见 `app/proguard-rules.pro`；release 构建通过 | 发版前用静态检查与构建产物复核 | ✅ 已完成 |
| S-4 | 签名方案 | 已完成：v2、v3 签名启用（apksigner 验证 v2/v3 true）；v1 在 minSdk 24 下被 AGP 默认关闭（仅兼容 API <24，对本工程无增量） | 若后续下调 minSdk 到 24 以下，再评估补 v1 | ✅ 已完成（v1 不适用） |
| S-5 | WebView 文件访问收紧 | 已完成：`allowFileAccessFromFileURLs` / `allowUniversalAccessFromFileURLs` 关闭，仅保留读取本地 assets 所需的 `allowFileAccess`；release 构建通过、静态检查 5/5 | 运行期页面加载与更新链路待真机回归（并入 TT-2/TT-5） | ✅ 代码已收紧，运行期待实测 |
| S-6 | 运行监控 / 崩溃异常上报 | 定案：**不引入**监控 / 崩溃上报 SDK。工程已收尾，保持零第三方业务 SDK；除手动检查更新外不主动联网，隐私页已说明 | 若未来重启迭代再评估；当前不埋点、不上报 | ✅ 定案（不引入） |
| S-7 | 用户反馈收集入口 | 定案：**不加**独立反馈入口，沿用源码仓库反馈；收尾版本不扩渠道 | 隐私页维持「通过源码仓库反馈」表述 | ✅ 定案（不加） |
| S-8 | 第三方授权凭证入库记录 | 已完成：`source-info.json` 补 `license_scope` / `license_evidence`，`THIRD_PARTY_NOTICES.md` 补授权范围 | 原始授权沟通凭证仍本地保管，不入库 | ✅ 已完成 |

## 测试缺口（依赖真机 / 模拟器，见 device-test-template.md）

2.0.3/code8 冒烟结果见 `docs/device-test-2.0.3.md`：模拟器已过 TT-1 七款渲染循环、TT-2 关于页版本/包名/署名、TT-6 外链跳出壳 WebView。

2.1.0/code9 真机（NTN-AN20，Android 12，华为 webview 12.0.0.325）结果见 `docs/device-test-2.1.0.md`：TT-1 七款逐屏渲染循环通过；TT-2 关于页 v2.1.0/code9、包名、署名通过；TT-6 外链跳出壳到外部 Chrome 通过（GitHub/官网域名受本机 DNS 限制落地未验证）；TT-7 助推交互链路正常、无崩溃，数值手感待可调试环境复核。

2.1.1/code10：修复 B-1，隐私页版本号改为读取 `window.__APP_INFO__` 动态显示（兜底「版本暂无」），不再随版本陈旧；静态检查 5/5、七份 Node 校验全绿，主源与双镜像哈希一致。真机 NTN-AN20 覆盖安装 code10/2.1.1 后复核：隐私页显示「适用版本：v2.1.1 ｜ 更新日期：2026-12-04」，动态注入生效，crash buffer 无 FATAL、进程存活；截图 `dist/shots/real-2.1.1-privacy2.png`。

2.1.2/code11：修复 OCEAN 深海巡航小鱼头尾镜像——`oceanFish` 朝右(dir=1)时尾鳍与眼睛左右分支写反，对调后鱼群尾鳍在左、头眼在右，随前进方向朝右游动；潜艇尾桨在左、观察窗在右，朝向本就正确未改。静态检查 5/5、七份 Node 校验全绿，主源与双镜像哈希 MATCH。真机 NTN-AN20 安装 code11/2.1.2 复核：11% 与 71% 两帧鱼群均尾左头右朝右，crash 无 FATAL、进程存活；截图 `dist/shots/real-2.1.2-ocean2.png`、`ocean3.png`、`ocean-fish-zoom.png`、`ocean-fish-zoom2.png`。

2.1.3/code12：为旧版 WebView 补视口高度 vh 兜底（svh 不识别时回退 vh），引擎与交互未变。离线七份 verify 全绿、静态检查 5/5；自有 Release v2.1.3、GitHub 归档、Gitee 镜像三端哈希 MATCH。主源 ECS 22 恢复后补跑 site/inbox/web/records/verify 全 PASS：站点 version.json 与 APK、市场 inbox 条目 `12_com.playful.loadingbars_12_2.1.3.apk/.json`、官网页、releases.json 首条 2.1.3、公共 manifest 12 号 code12/2.1.3（size 272232，sha256 `c045c380…`）均核对一致；站点 APK 下载回读哈希 MATCH。真机 NTN-AN20 覆盖安装 code12/2.1.3：关于页「版本 v2.1.3（versionCode 12）」、包名 com.playful.loadingbars、署名（自制六款 + 第三方 noclipepe）完整正确；隐私页动态注入「适用版本：v2.1.3 ｜ 更新日期：2026-12-04」生效；截图 `dist/shots/code12-about.png`、`code12-privacy3.png`。

2.1.4/code13：加固下载校验竞态——`prepareAndEnqueue` 先在子线程拉 version.json 填好期望值（sha256/size），就绪后再回主线程入队下载；期望值获取失败不入队；`verifyDownload` 在期望值缺失时删除安装包且不放行（原行为为空期望值直接放行）。离线七份 verify 全绿、静态检查 5/5；自有 Release v2.1.4、GitHub 归档、Gitee 镜像、主源站点/inbox 四端哈希 MATCH（size 272464，sha256 `577d81b9…`）。真机 NTN-AN20 覆盖安装 code13/2.1.4：关于页「版本 v2.1.4（versionCode 13）」、包名、署名完整正确；隐私页动态「适用版本：v2.1.4 ｜ 更新日期：2026-12-04」生效；crash 无 FATAL、进程存活；截图 `dist/shots/code13-about.png`、`code13-privacy.png`。真实下载→校验→安装端到端链路仍待可触发新版环境复核。

2.1.5/code14：点按连击助推（combo 窗口内累计、封顶 5、助推随连击增强、burst 分镜放大、超时清零）；主题配置集中化与品牌名/标语插槽；扩展 monitor 六态标签；帧统计回调；工坊离线 GIF 编码器（Web 工坊侧，不进 APK）。离线九份 verify（含 `verify-gif-encoder`）全绿、静态检查 5/5；apksigner v2/v3 true、证书 SHA-256 `80aa44c2…` 沿用；自有 Release v2.1.5、GitHub 归档 `apk-archive-2026-12-19`、Gitee inbox、主源站点/inbox 四端哈希 MATCH（size 278656，sha256 `64e8f2db…`），站点 APK 下载回读哈希 MATCH，市场 manifest 12 号 code14/2.1.5。本轮未做真机覆盖安装：关于页/隐私页版本与连击主观手感待下一轮可调试设备复核（并入 TT-7）。

2.1.6/code15：工坊导出补 WebP 单帧（canvas toBlob）与 12 帧 PNG 序列 ZIP（存储型 ZIP + CRC32，离线生成）；品牌名/标语/Logo 字符画入导出帧，按背景相对亮度自动选墨水色；一句话描述离线关键词映射主题与节奏（无在线 AI）；配置经 URL hash 编码还原；分享携带当前帧 PNG；阶段标签补齐 offline/离线待命态；`options.maxFps` 节流与 reduced-motion 降帧静态加固。离线十份 verify（含新增 `verify-brand`）全绿、静态检查 5/5；apksigner v2/v3 true、证书 SHA-256 `80aa44c2…` 沿用；自有 Release v2.1.6、GitHub 归档 `apk-archive-2026-12-19`、Gitee inbox、主源站点/inbox 四端哈希 MATCH（size 285356，sha256 `008ffab4…`），站点 APK 下载回读哈希 MATCH，市场 manifest 12 号 code15/2.1.6。本轮未做真机覆盖安装：关于页/隐私页版本、品牌条可见性、WebP/序列帧在旧内核 WebView 的表现待下一轮可调试设备复核（并入 TT-2/TT-5/TT-7）。APNG 受浏览器原生 PNG/deflate 编码能力限制，暂以 WebP 与 PNG 序列覆盖，未单独实现 APNG 编码器。

2.2.0/code16：工坊图片 Logo 上传成形（data URL 裁圆贴入徽标位，离屏导出前 await 解码）；描述生成可选在线模型（OpenAI 兼容 chat/completions，端点/密钥仅存本机会话，失败降级离线关键词映射）；导出补离线 APNG（独立 `src/apng-encoder.js`，zlib 存储块 + 自带 CRC32/Adler32，不依赖浏览器原生 PNG/deflate）与循环 WebM（captureStream + MediaRecorder vp9/vp8 探测）；新增隔离粒子流场门面页 `src/particles.js`（不进扩展、不进 APK）；五主题配色抽离到 `THEME_CONFIG.palette`；软阴影改预绘制离屏缓存并去掉每帧 `filter=blur`；角色点按专属动作分镜钩子（tapActor/tapKind/tapAge）；补 APNG/GIF 编码器单测与色板回归校验。离线十一份 verify（含新增 `verify-apng-encoder`）全绿、静态检查 5/5；apksigner v2/v3 true、证书 SHA-256 `80aa44c2…` 沿用；自有 Release v2.2.0、GitHub 归档 `apk-archive-2026-12-19`、Gitee inbox、主源站点/inbox 五端哈希 MATCH（size 292544，sha256 `8e00c4ed…`），站点 APK 下载回读哈希 MATCH，市场 manifest 12 号 code16/2.2.0。本轮未做真机覆盖安装：图片 Logo 与 WebM/APNG 在旧内核 WebView 表现、品牌条可见性、关于页/隐私页版本待下一轮可调试设备复核（并入 TT-2/TT-5/TT-7）。工坊导出、粒子门面、在线生成均为 Web 侧，不进 APK。

2.2.1/code17：粒子门面补 WebGL 点精灵 GPU 路径（gl.POINTS 点精灵着色器、点大小/颜色/alpha、半透明拖尾），上下文或着色器链接异常自动回退 2D 流场；五主题角色点按补本体专属动作 beat（space 举手、cats 抬尾、forest 抬手、ocean 上浮气泡、desert 抬头，随 tapAge 信封衰减）；新增 `verify-particles` / `verify-tap-pose`。离线十三份 verify 全绿、静态检查 5/5；apksigner v2/v3 true、证书 SHA-256 `80aa44c2…` 沿用；自有 Release v2.2.1、GitHub 归档、Gitee 镜像、主源站点/inbox 五端哈希 MATCH（size 294878，sha256 `999789c7…`），站点 APK 下载回读哈希 MATCH，市场 manifest 12 号 code17/2.2.1。粒子门面 Web 侧不进 APK；WebGL/2D 渲染与降级缺真机实测（并入 TT-5）；角色更细动作帧与循环待美术增量。

2.2.2/code18：A-1 收集闭环——五主题顶部三款可收集物件（space 补给箱、cats 纸箱、forest 种子、ocean 气泡囊、desert 水囊），点按收集计数、按同一冷却与停止点上限计入进度增量（每收集 +0.016），收满 3 个触发庆祝标记 celebrate（随帧衰减）；收集与点按助推共享 `BOOST_COOLDOWN`、同受 stop 上限与 work 阶段门控，external 受控模式不触发；进度牌旁 x/3 计数；story 扩 collect/collectTotal/collectBoost/celebrate，新增纯函数 createPlayTargets/playTargetAt/collectPlayTarget/advancePlayTargets/drawParcelMark/drawPlayTargets；新增 `verify-play-targets`。离线十四份 verify 全绿、静态检查 5/5；apksigner v2/v3 true、证书 SHA-256 `80aa44c2…` 沿用；自有 Release v2.2.2、GitHub 归档 `apk-archive-2026-12-19`、Gitee inbox、主源站点/inbox 五端哈希 MATCH（size 301046，sha256 `efa36fc5…`），站点 APK 下载回读哈希 MATCH，市场 manifest 12 号 code18/2.2.2。本轮未做真机覆盖安装：收集与庆祝分镜手感、旧内核 WebView 目标可见性待下一轮可调试设备复核（并入 TT-7）；目标物件专属造型与角色搬运动作帧仍待美术增量。

仍未闭环（未执行，不得判通过）：

| 编号 | 事项 | 阻塞条件 | 下一步 |
| --- | --- | --- | --- |
| TT-3 | 下载校验端到端（SHA-256 / 大小比对、不符删包、Android 13+ 接收器标志位） | 2026-12-05 真机探测：`59.110.105.227:8081` 直连可达（version.json HTTP 200、apk HEAD 200、分段 GET 206）；但应用 `UPDATE_URL` 写死 `https://lizyi.asia/loadingbars/`，本机 DNS 对该域名解析失败（HTTP 000、remote_ip 空）、443 超时（IP 直连 443 亦 000）；设备已是最新版无新版触发；2026-12-05 在线设备已换为 V2245A（127.0.0.1:7555，Android 15 / SDK35），可覆盖 API33 `RECEIVER_NOT_EXPORTED` 注册分支，但该设备到 `59.110.105.227` ping 100% 丢包、无 wget/curl 测 TCP，下载链路在设备侧不可达；历史华为机 API31 离线。**静态走读（离线）**：接收器 `MainActivity.java:217-231` 已按 SDK_INT≥33 分 `RECEIVER_NOT_EXPORTED` / 两参注册；`verifyDownload:266-289` 取 `sha256`+`size` 比对，不符 `dm.remove(id)` 并删包 Toast；校验通过后由系统安装（应用内不弹安装 Intent）。**竞态已加固（2.1.4/code13）**：原 `fetchExpectationsAsync` 异步填期望值，下载早于期望值返回时空期望值放行跳过校验；现已改为 `prepareAndEnqueue` 先取期望值再入队、缺失期望值删包不放行，编译链路已回归、真机安装正常。**剩余端到端**：真实下载→SHA-256/大小比对→安装链路未在真机跑通 | 接入一台能访问主源 8081 的设备；临时调试包把 `UPDATE_URL` 指向 `http://IP:8081/loadingbars/` 并放行明文流量，先降版本到 code8，再走完整下载 → 校验 → 安装链路；SDK35 设备可在同一轮复核接收器标志位注册无 targetSdk 告警 |
| TT-4 | 长时帧率、发热、耗电观测 | 2.1.1 真机 3 分钟短时：PSS 173.9→180.9 MB（趋平），Native 37.3→38.9 MB，Dalvik 6.6→7.2 MB，温度 37.4→37.6℃，无 FATAL。2.1.3/code12 真机 11 分钟 11 轮：PSS 198.6→峰值 213.9→末段 202.4 MB 区间波动无爬升，Native 39.2→43.3 MB 趋平，Dalvik 7.5 MB 稳定，温度 39.2→38.7℃，电量 36% 未变，无 FATAL。**2.1.4/code13 真机（NTN-AN20，Android 12）前台列表轮播 15 分钟、15 轮满采样（16:13–16:28）**：PSS 196.9→峰值 216.2→末段 213.3 MB，60s 后在 204–216 MB 区间波动、无持续单调爬升；Native Heap 39.3→43.7 MB 趋平，Dalvik 7.4 MB 稳定；温度 36.3→37.4℃ 平稳微升；电量 36% 全程未变；全程进程存活、crash buffer 无 FATAL。**观察项**：`gfxinfo` 累计 janky 率 9.5%→62.0% 高位（累计口径），差分新增帧掉帧率仍偏高，WebView Canvas 2D 在该机型合成层掉帧；引擎自 2.1.2 未变，帧率表现同基线；掉帧根因（主线程 rAF vs 合成层）未深入。原始数据 `dist/shots/tt4-log.csv`，code12 11 轮备份 `tt4-log-code12-11round.csv` | 仍未覆盖：>15 分钟连续帧率/耗电净耗曲线、插电与放电工况分离、低端机对比；janky 偏高需结合合成层属性优化（并入 D6）后复测；耗电曲线受设备充电/统计粒度影响未取到净耗 |
| TT-5 | 旧 WebView（Chrome ≤92）兼容矩阵 | 现内核为华为 webview 12.0.0.325，非旧内核。**静态面已审计（2026-12-05，离线）**：JS 可选链 `?.`（18 处）、`globalThis`、幂运算 `**`、`??`（0 处）均在 Chrome ≤92 支持范围内；CSS 未用 `aspect-ratio`/`dvh`/`lvh`/`backdrop-filter`；唯一超前单位为 `svh`（Chrome 108+），已在 `scripts/build.py` 模板补 `vh` 在前、`svh` 在后双声明兜底（与 `railway.html` 既有口径一致），旧内核丢弃 `svh` 时回退 `vh`，避免 `min-height`/`max-height`/`clamp` 塌缩；`roundRect` polyfill 已注入五款 assets。离线七份 verify 全绿、静态检查 5/5；兜底改动已编译进 code12 并在本机华为 webview 12 真机安装、关于/隐私页加载正常；**旧内核运行期塌缩仍未实测** | 接入旧内核设备（或降级 WebView）核对兜底后布局/动画无塌缩；本机新内核已回归通过，旧内核运行期表现仍缺旧设备实测 |
| TT-7 | 点按助推数值手感真机复核 | release 包未开放 JS 调试桥，内部 raw/boost 不可直读；离线 `verify-boost.cjs` 已覆盖冷却/上限/阶段约束。**静态走读（2.1.4）**：`boostStory` 仅在 `phase==='work'` 放行，冷却 `BOOST_COOLDOWN=.25s`，增量 actor `.011`/bar `.007`，raw 不越过 `STOPS[theme]`；external 受控模式点击不调 `boostStory`（仅标记 `dataset.boost='external'`），incident/stuck 阶段拒绝助推；自动完成不依赖助推输入 | 具备可调试 WebView（开 setWebContentsDebuggingEnabled 或加调试桥）后，真机核对 work 阶段增量手感、冷却主观节奏、stop 上限、停顿/收尾不助推、external 不触发 |

S-5 收紧后的页面加载与更新链路一并并入 TT-2 / TT-5 回归。

## 方向迭代遗留（2026-12-17 盘点）

| 编号 | 方向遗留 | 阻塞条件 | 下一步 |
| --- | --- | --- | --- |
| D-1 | App 内绑定启动 / 资源加载阶段叙事 | 需安卓壳改造并接入启动加载时机；本轮扩展 monitor 六态标签（排队/下载中/已暂停/完成/中断/等待）已落地 | 壳层接入启动阶段后再扩叙事 |
| D-2 | 弱网 / 离线「排队 / 离线工作」叙事 | 需网络状态判定与服务端配合 | 具备网络判定接口后落地 |
| A-1 | 角色专属玩法分镜（搬箱 / 递补给 / 引骆驼） | 点按钩子与头顶图标叠加（上轮）；五主题本体专属动作 beat 已落地：space 举手、cats 抬尾、forest 抬手、ocean 上浮气泡、desert 抬头，随 tapAge 信封衰减；收集闭环已落地：顶部三款主题包裹，点按收集计数、按冷却与 stop 上限计入进度增量、收满庆祝分镜，进度牌旁 x/3 计数；更细的搬箱/递补给动作帧、角色肢体循环与目标物件专属美术仍待美术增量 | 重启玩法迭代时细化角色动作帧、目标物件专属造型与肢体循环 |
| C | 一句话描述→参数自动生成 | 需在线 AI 接口；工程红线不引在线素材，生成结果需人工校对 | 接入可选 AI 服务后先做半自动映射 |
| E-1 | 品牌 logo 成形进画布、明暗主题适配 | logo 图片异步加载进逐帧渲染未做；内部场景色板硬编码，无法靠覆写翻转明暗 | 随内部色板抽离一起做 |
| F | WebGL / 物理粒子门面款 | WebGL 点精灵 GPU 路径本轮已接入（gl.POINTS + 点精灵着色器、点大小/颜色/alpha 属性、半透明背景拖尾）；上下文缺失、着色器/链接异常自动回退 2D 流场；离线结构校验覆盖 GL 缺失与 GL 异常降级。粒子模块隔离在 `src/particles.js`，不进扩展、不进 APK。旧内核 WebGL/2D 表现仍缺真机实测 | 择机在旧内核设备实测两条路径渲染与降级；GPU 流体/可交互拖尾作为后续招牌增量 |
| B-1 | APNG / WebP / 独立序列帧打包 | GIF 已由离线零依赖编码器（`src/gif-encoder.js`，UMD，GIF89a + 固定 216 色调色板 + LZW）接入工坊导出；当前帧 PNG、12 帧序列拼图与 GIF 均可离线导出 | 后续再评估 APNG/WebP 编码器与序列帧打包 |

## Git 运维

- 2026-12-17 本机 `github.com` git 端口 TLS 被重置（`api.github.com` 200 通），底座重构经 REST contents API + Git Database API 落地 fork main；REST 逐文件产生多条相同 message 的碎提交。本地 HEAD（单 commit 13b66a2）与远程历史分叉、树内容一致。网络恢复后先 `git fetch fork && git rebase fork/main` 对齐历史，再正常 push；临时推送脚本在 `E:\workaddress\gh-push-temp\`（不含凭证，凭证从 `github-token.env` 读取）。
- 2026-12-17 晚 git over HTTPS 通道恢复：`git fetch fork` 正常。本地与远程因上轮 REST 碎提交历史分叉；内联 HTML/引擎产物在 rebase 时因 CRLF/LF 整文件冲突（忽略行尾后无内容差异、无远程独有内容），故用内嵌 PAT 的 HTTPS 一次性 URL `git push --force` 对齐个人 fork main 到本地干净链 `989d626`，远程 REST 碎提交已消除；入库 blob 仍为 LF（core.autocrlf=true，工作副本 CRLF）。后续正常 `git push fork main` 即可，凭证继续从 `github-token.env` 读取。
- 2026-12-18 `github.com:443` TCP 通但 HTTPS 握手间歇超时（git fetch/push 三次均 21s 超时），`api.github.com` 鉴权正常。本轮 GIF 编码器改动经 Git Database API 复刻单 commit 落地：建 blob → 基于远程 HEAD tree 建新 tree → 新 commit（parent=远程 HEAD）→ 更新 main ref。本地 `6f938c6` 与远程 `ce395a6` 树内容一致（规范化换行后逐文件比对通过），SHA 因提交元数据不同；临时脚本在 `E:\workaddress\blog-db-work\`（不含凭证，令牌从 `github-token.env` 读取）。待 github.com 通道恢复后 `git fetch fork && git rebase fork/main` 对齐本地历史即可。
