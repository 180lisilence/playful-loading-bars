# 接续开发交接说明（像素加载动画，截至 2.1.4/code13）

## 一、工程身份与当前状态

- 工程根：`E:\new-address\13-加载动画`（Windows / LC 本机，PowerShell）
- 应用名「像素加载动画」，包名 `com.playful.loadingbars`，市场编号 12
- 当前版本：versionCode **13** / versionName **2.1.4**，minSdk 24 / targetSdk 35 / compileSdk 35
- 当前产物：`dist/PlayfulLoadingBars-2.1.4.apk`，272464 B，sha256 `577d81b915fd9127b947b8cecaaa569b3c3d4611d67d842d55548f1ce9ea3f9f`
- git fork：`180lisilence/playful-loading-bars`（remote 名 `fork`），当前 HEAD `2ef8523`；上游只读 `Nero0001-wei/playful-loading-bars`
- 已闭环：2.1.4/code13 编译 0 错误、apksigner v2/v3 true；主源站点/inbox、自有 Release v2.1.4、GitHub 归档仓库 `180lisilence/yunshen-apks`、Gitee `lcllllllliiiiiii/yunshen-apks` 四端哈希 MATCH；真机覆盖安装后关于页/隐私页版本与署名正确、无 FATAL、进程存活。
- 离线回归基线：`src/verify-*.cjs` 七份 Node 校验全绿；`tools/static_check.py` 五项 C1–C5 全 PASS。

### 目录与关键文件

- `src/progress-themes.js`：七款 Canvas 程序化动画引擎（太空/森林/猫咪/铁路/深海/沙漠/盖房子参考），助推 `boostStory`、阶段 `STOPS/THEMES`、常量 `BOOST_ACTOR=.011 / BOOST_BAR=.007 / BOOST_COOLDOWN=.25`
- `src/theme-audio.js`：本地合成音效
- `src/verify-*.cjs`：离线引擎校验（auto-complete / audio-sync / boost / cat-motion / download-progress / forest-motion / space-motion）
- `android-app/app/src/main/java/com/playful/loadingbars/MainActivity.java`：WebView 壳、下载与完整性校验
- `android-app/app/src/main/assets/{space,forest,cats,ocean,desert,railway,construction}.html`：壳内页面；更新地址在 `index.html:142` 的 `UPDATE_URL`
- `scripts/build.py`：重建 demos 六页；`scripts/build_extension.py`：同步引擎到 extension 并打 zip
- `android-app/scripts/inject_polyfill.py`：向五款同源 html 注入 roundRect polyfill（幂等，MARK 注释 `/* roundRect-polyfill */`）
- `tools/release.py`：一条命令发版，步骤 `bump→build→site→inbox→web→repo→release→records→verify`；`--only` 可补跑单步
- `docs/ops-backlog.md`：运维/安全/测试缺口台账（TT-3/4/5/7 细节以此为准）

### 工具链与凭据（不写值）

- JDK `D:\TOOL\jdk`（21，JAVA_HOME 已设）；Android SDK `D:\Android\Sdk`（ANDROID_HOME 已设）
- gradle `E:\tool\gradle-8.9\bin\gradle.bat`；adb `D:\Android\Sdk\platform-tools\adb.exe`
- apksigner `D:\TOOL\Android\Sdk\build-tools\35.0.0\apksigner.bat`（注意 `D:\Android\Sdk\build-tools` 下无 35.0.0）
- GitHub token：`E:\workaddress\github-token.env`（键 `GITHUB_TOKEN` 等）；Gitee token：`E:\workaddress\gitee-token.env`（键 `GITEE_USER`/`GITEE_TOKEN`）
- 主源 ECS `59.110.105.227`：SSH root:22，私钥 `C:\Users\Administrator\.ssh\yun.pem`（env `MARKET_KEY`）；只读 HTTP `http://59.110.105.227:8081/loadingbars/`
- 真机现状（2026-12-05 复核）：在线设备 `127.0.0.1:7555`，V2245A（vivo），**Android 15 / SDK 35**，WebView 包 `com.android.webview`；历史真机 `A2LV6R1A11001684`（NTN-AN20 / Android 12，华为 webview 12.0.0.325）当前离线。adb 命令必须带 `-s <设备>`；当前在线设备无 `curl`/`wget`，仅 `ping`（ICMP）可用。

### 发版口径（改动后必须照做）

1. 升 `android-app/app/build.gradle` 的 versionCode（只增）/ versionName
2. 跑七份 verify + 静态检查全绿；`gradle :app:assembleRelease` 0 错误
3. apksigner 验签 v2/v3 true；复制产物到 `dist/PlayfulLoadingBars-<ver>.apk`，算 size/sha256
4. 投递四端并哈希比对：主源站点 + 市场 inbox（命名 `12_com.playful.loadingbars_<code>_<ver>.apk`，只增不删旧包）、自有 Release、GitHub 归档、Gitee inbox
5. 真机覆盖安装，复核关于页版本/包名/署名、隐私页动态版本、crash buffer 无 FATAL
6. 台账 `docs/ops-backlog.md` 补记录后提交推送 fork main

## 二、未闭环缺口（不得判通过，需对应条件具备后完成）

### TT-3 下载校验端到端（SHA-256 / 大小比对、不符删包、Android 13+ 接收器标志位）

**已完成（代码层）**
- 竞态已在 code13 修复：`MainActivity.prepareAndEnqueue`（234 行）先在子线程 `fetchExpectations`（255 行）拉 version.json 填 `expectedSha/expectedSize`，就绪后再回主线程入队下载；期望值获取失败不入队。
- `verifyDownload`（282 行）：期望值缺失时 `dm.remove(id)` + 删包 + Toast，不放行；否则比对 `sha256` 忽略大小写 + `size`，不符删包 Toast；校验通过交系统安装（应用内不弹安装 Intent）。
- 接收器 `registerDownloadReceiver`（213 行）按 `SDK_INT≥33` 分 `RECEIVER_NOT_EXPORTED` / 两参注册。

**仍未跑通的端到端**
- 真实下载 → SHA-256/大小校验 → 安装链路没在真机完整验证过。
- 阻塞条件：
  1. `UPDATE_URL` 写死 `https://lizyi.asia/loadingbars/`（`assets/index.html:142`）；本机 DNS 对该域名解析失败（HTTP 000）、443 超时，IP 直连 443 亦 000；`8081` 直连 IP 在本机可达，但应用未放行明文流量。
  2. 真机已是 code13 最新版，无更高版本触发更新。
  3. 在线 V2245A（SDK35）虽可覆盖 `RECEIVER_NOT_EXPORTED` 注册分支，但设备侧到主源 `59.110.105.227` ping 100% 丢包、无 wget/curl 测 TCP，下载链路在该设备不可达；历史华为机（API31）离线。
- 建议下一步：
  - 换一台能访问 `http://59.110.105.227:8081` 的设备；做临时调试包把 `UPDATE_URL` 指向该地址并放行明文；先降级安装 code8 旧包，再触发下载 → 校验 → 交安装全链路。
  - SDK35 设备可在同一轮复核接收器标志位注册无 targetSdk 告警。
- 验收：版本更高才下载；sha256/大小一致才交系统安装；不一致删包并 Toast；API33 设备接收器注册正确。

### TT-4 长时帧率、发热、耗电观测

**已完成**
- code13 真机前台列表轮播 15 分钟 / 15 轮满采样（`dist/shots/tt4-log.csv`）：PSS 196.9→峰值 216.2→末段 213.3 MB（区间波动、无单调爬升），Native 39.3→43.7 MB 趋平，Dalvik 7.4 MB 稳定，温度 36.3→37.4℃ 平稳微升，电量 36% 未变，进程存活、无 FATAL。

**观察项 / 未覆盖**
- `gfxinfo` 累计 janky 率 9.5%→62.0% 高位（累计口径），差分新增帧掉帧率仍偏高，判断为 WebView Canvas 2D 在该机型合成层掉帧；根因（主线程 rAF 阻塞 vs 合成层）未深入。
- 未覆盖：>15 分钟连续帧率/耗电净耗曲线、插电 vs 放电工况分离、低端机对比。
- 建议下一步：定位掉帧来源（rAF 主线程阻塞 / 分层合成 / Canvas 重绘面积），必要时优化图层与离屏渲染（并入 D6 合成层优化）；插电、放电分别采样净耗电；优化后复测 janky。

### TT-5 旧 WebView（Chrome ≤92）兼容矩阵

**已完成（静态面）**
- JS 可选链 `?.`、`globalThis`、幂运算 `**`、`??`（0 处）均在 Chrome ≤92 支持范围；CSS 未用 `aspect-ratio`/`dvh`/`lvh`/`backdrop-filter`。
- 唯一超前单位 `svh`（Chrome 108+）已在 `scripts/build.py` 模板补 `vh` 在前、`svh` 在后双声明兜底，旧内核丢弃 `svh` 时回退 `vh`；`roundRect` polyfill 已注入五款 assets。
- 新内核（华为 webview 12）真机安装、关于/隐私页加载正常。

**未覆盖**
- 旧内核运行期塌缩仍未实测：无 Chrome ≤92 旧内核设备，也无法在本机降级 WebView。
- 建议下一步：接入旧内核设备（或可降级 WebView 的环境）核对兜底后布局/动画无塌缩。

### TT-7 点按助推数值手感真机复核

**已完成（静态 + 离线）**
- 离线 `verify-boost.cjs` 覆盖冷却拦截、stop 上限、阶段门控、自动完成不受阻。
- 静态走读：`boostStory` 仅在 `phase==='work'` 放行；冷却 `.25s`；增量 actor `.011` / bar `.007`；raw 不越过 `STOPS[theme]`；external 受控模式点击不调 `boostStory`（仅标记 `dataset.boost='external'`）；incident/stuck 阶段拒绝助推；自动完成不依赖助推输入。

**未闭环**
- release 包未开放 JS 调试桥，内部 raw/boost 不可直读；真机主观手感（work 增量节奏、冷却手感、stop 上限、停顿/收尾不助推、external 不触发）未在真机核对。
- 建议下一步：debug 构建开 `setWebContentsDebuggingEnabled`，或在引擎暴露只读调试句柄；真机连 `chrome://inspect` 读取 story 状态逐项核对。

## 三、约束与红线

- 版本号只增不减；编译 0 错误才发版，失败停下回报。
- 不碰底层动画引擎核心逻辑；不引入监控 / 崩溃上报 / 广告 / 第三方统计 SDK；应用保持离线运行，除手动「检查更新」外不主动联网。
- 产物与中间脚本放 `dist/`（已 gitignore），入库源码不含明文口令；本地密钥不写入任何入库文档。
- 汇报范围仅限主源 ECS `59.110.105.227`；站点历史安装包只增不删。
