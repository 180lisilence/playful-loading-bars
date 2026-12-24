# 开发记录（像素加载动画）

> 工程：像素加载动画（PlayfulLoadingBars，包名 `com.playful.loadingbars`，市场编号 12）
> 仓库 fork：`180lisilence/playful-loading-bars`；上游只读 `Nero0001-wei/playful-loading-bars`
> 记录截至 2.2.3 / code19（2026-12-24）。版本号唯一来源为 `android-app/app/build.gradle`。

## 一、阶段脉络

主线「需求 → 开发 → 上线」已闭环，经历 1.x 四轮基础迭代、2.0 收尾、2.0.x 安全加固与新增主题、2.1.x 互动与兼容/校验加固。脚本化发版与线上核对能力成型；质量依据早期以静态走查、构建与线上核对为主，后期逐步补真机实测与离线引擎校验。

- 路线：原生安卓单 Activity + WebView 承载本地 HTML，零第三方业务 SDK；动画/音效均为本地文件，更新信息由静态 JSON 提供。
- 构建：Gradle 8.9 / AGP 8.5.2 / Java 17，compileSdk 35 / targetSdk 35 / minSdk 24。
- 迭代原则：版本号只增不减；离线七份 verify + 静态检查全绿、release 编译 0 错误才发版；发版后四端哈希比对并真机复核。

## 二、版本迭代记录

| 版本 / code | 主要改动 | 校验与投递 | 真机 / 实测结论 |
| --- | --- | --- | --- |
| 1.0 / code1 | Android WebView 壳打包五款离线加载动画，含签名 release、自适应图标与启动页；首页二级跳转 | 构建成功，签名 release | — |
| 1.1 / code2 | 首页内嵌五款直接播放、卡片文字缩小；离屏懒加载暂停渲染；收紧 construction 画布；补 APK 下载 SHA-256 校验；新增最小隐私说明页与首页入口；音效解锁提示 | 构建通过 | — |
| 1.2 / code3 | 新增动画/关于底部导航；关于页标清自制与第三方作者来源；关于页三个直达链接；第三方授权措辞更新；隐私页补全作者署名 | 线上版本/大小/摘要/页面/附件只读核对一致 | — |
| 1.3 | 旧 WebView 兼容：WebView 83 不识别 `aspect-ratio`，补按宽度计算高度的回退脚本，避免铁路卡片空白 | 离线校验通过 | — |
| 2.0 / code5 | 功能闭环收尾：五款离线动画、检查更新、安装包完整性校验、隐私说明、关于页全部落地；新增进入应用的「项目收尾公告」；宣告 2.0 后不再新增功能，仅保留必要维护 | 四端上线，基线只读核对一致 | — |
| 2.0.1 / code6 | 收紧 WebView 文件访问：关闭 `allowFileAccessFromFileURLs` / `allowUniversalAccessFromFileURLs`，仅保留读取本地 assets 所需 `allowFileAccess`；投递主机迁到阿里云 ECS，SSH 改私钥认证 | 静态检查通过 | 运行期页面加载与更新链路并入后续真机回归 |
| 2.0.2 / code7 | 新增深海巡航（ocean）、沙漠驼队（desert）两款同源加载动画及本地合成音效；重建 demos 并同步 assets / 扩展 / 入口页 | 离线校验全绿，多端哈希一致 | — |
| 2.0.3 / code8 | 设备冒烟基线；补设备实测记录模板与发版前静态检查清单 | 静态检查落地 | 模拟器过 TT-1 七款渲染循环、TT-2 关于页版本/包名/署名、TT-6 外链跳出壳 WebView |
| 2.1.0 / code9 | 落地「可玩加载器」最小闭环：work 阶段点按助推（角色增量更高），带冷却与 stop 上限，停顿/卡住/收尾不助推，external 受控模式不触发 | 离线 `verify-boost.cjs` 覆盖冷却/上限/阶段门控 | 真机 NTN-AN20（Android 12）：TT-1 七款逐屏渲染通过；TT-2 关于页 v2.1.0/code9、包名、署名通过；TT-6 外链跳出壳到外部浏览器通过；TT-7 助推交互链路正常、无崩溃，数值手感待可调试环境复核 |
| 2.1.1 / code10 | B-1 隐私页版本动态化：版本号改读 `window.__APP_INFO__` 注入（兜底「版本暂无」），不再随版本陈旧 | 静态检查 5/5、七份 Node 校验全绿，主源与双镜像哈希一致 | 真机覆盖安装 code10/2.1.1：隐私页动态版本注入生效，crash buffer 无 FATAL、进程存活 |
| 2.1.2 / code11 | 修复 OCEAN 深海巡航小鱼头尾镜像：`oceanFish` 朝右（dir=1）时尾鳍与眼睛左右分支写反，对调后鱼群尾鳍在左、头眼在右随前进方向游动；潜艇朝向本就正确未改 | 静态检查 5/5、七份 Node 校验全绿，主源与双镜像 MATCH | 真机 code11/2.1.2：11% 与 71% 两帧鱼群均尾左头右朝右，无 FATAL、进程存活 |
| 2.1.3 / code12 | 旧内核兼容加固：唯一超前 CSS 单位 `svh`（Chrome 108+）在 `scripts/build.py` 模板补 `vh` 在前、`svh` 在后双声明兜底；`roundRect` polyfill 注入五款 assets；引擎与交互未变 | 七份 verify 全绿、静态检查 5/5；自有 Release、GitHub 归档、Gitee 镜像三端 MATCH；主源 22 恢复后补跑 site/inbox/web/records/verify 全 PASS，站点 APK 下载回读哈希 MATCH | 真机 code12/2.1.3：关于页版本/包名/署名完整正确，隐私页动态版本生效 |
| 2.1.4 / code13 | 下载校验竞态加固：`prepareAndEnqueue` 先在子线程拉 version.json 填好期望值（sha256/size），就绪后回主线程入队下载；期望值获取失败不入队；`verifyDownload` 在期望值缺失时删除安装包且不放行（原行为为空期望值直接放行） | 七份 verify 全绿、静态检查 5/5；自有 Release、GitHub 归档、Gitee 镜像、主源站点/inbox 四端哈希 MATCH（size 272464，sha256 `577d81b9…`） | 真机 NTN-AN20 覆盖安装 code13/2.1.4：关于页版本/包名/署名正确，隐私页动态版本生效，crash 无 FATAL、进程存活；真实下载→校验→安装端到端链路仍待可触发新版环境复核 |
| 2.1.5 / code14 | 点按连击助推：冷却窗口内连续点击累计 combo（封顶 5），助推幅度随连击增强，burst 分镜随连击放大，超时清零；主题配色/时长/停点/速度集中到 `THEME_CONFIG`，品牌名/标语插槽进覆写白名单；扩展 monitor 六态标签；帧统计 `onFrame/stats`；工坊离线零依赖 GIF 编码器（Web 工坊侧，不进 APK） | 九份 verify（含新增 `verify-gif-encoder`）全绿、静态检查 5/5；自有 Release、GitHub 归档、Gitee 镜像、主源站点/inbox 四端哈希 MATCH（size 278656，sha256 `64e8f2db…`）；站点 APK 下载回读哈希 MATCH | 本轮未做真机覆盖安装复核：关于页/隐私页版本与连击主观手感待下一轮可调试设备验证（并入 TT-7） |
| 2.1.6 / code15 | 工坊导出补 WebP 单帧与 12 帧 PNG 序列 ZIP（存储型 ZIP + CRC32，离线生成）；品牌名/标语/Logo 字符画入导出帧，按背景相对亮度自动选墨水色；一句话描述离线匹配主题与节奏（关键词映射，无在线 AI）；配置经 URL hash 编码可还原；分享携带当前帧 PNG；阶段标签补齐离线待命态；`options.maxFps` 节流与 reduced-motion 降帧静态加固 | 十份 verify（含新增 `verify-brand`）全绿、静态检查 5/5；自有 Release、GitHub 归档、Gitee 镜像、主源站点/inbox 四端哈希 MATCH（size 285356，sha256 `008ffab4…`）；站点 APK 下载回读哈希 MATCH；v2/v3 签名，证书 SHA-256 `80aa44c2…` 沿用 | 本轮未做真机覆盖安装复核：关于页/隐私页版本、品牌条可见性、WebP/序列帧在旧内核 WebView 的表现待下一轮可调试设备验证（并入 TT-2/TT-5/TT-7） |
| 2.2.0 / code16 | 工坊图片 Logo 上传成形（data URL 裁圆贴入徽标位，离屏导出前 await 解码）；描述生成可选在线模型（OpenAI 兼容 chat/completions，端点/密钥仅存本机会话，失败降级离线关键词映射）；导出补离线 APNG（zlib 存储块 + 自带 CRC32/Adler32，独立 `src/apng-encoder.js`）与循环 WebM 视频（captureStream + MediaRecorder）；新增隔离的粒子流场门面页 `src/particles.js`；五主题配色抽离到 `THEME_CONFIG.palette` 子表；软阴影改为预绘制离屏缓存，去掉每帧 `filter=blur` 昂贵滤镜；角色点按触发专属动作分镜钩子（tapActor/tapKind/tapAge）；补 APNG/GIF 编码器单测与色板回归校验 | 十一份 verify（含新增 `verify-apng-encoder`）全绿、静态检查 5/5；自有 Release v2.2.0、GitHub 归档、Gitee 镜像、主源站点/inbox 五端哈希 MATCH（size 292544，sha256 `8e00c4ed…`）；站点 APK 下载回读哈希 MATCH；v2/v3 签名，证书 SHA-256 `80aa44c2…` 沿用 | 本轮未做真机覆盖安装复核：图片 Logo 与 WebM/APNG 在旧内核 WebView 表现、品牌条可见性、关于页/隐私页版本待下一轮可调试设备验证（并入 TT-2/TT-5/TT-7）；粒子门面与工坊导出均为 Web 侧，不进 APK |
| 2.2.1 / code17 | 粒子门面补 WebGL 点精灵 GPU 路径（gl.POINTS + 点精灵着色器、点大小/颜色/alpha 属性、半透明背景拖尾），上下文缺失或着色器/链接异常自动回退 2D 流场；五主题角色点按补本体专属动作 beat：space 举手、cats 抬尾、forest 抬手、ocean 上浮气泡、desert 抬头，随 tapAge 信封衰减；新增 `verify-particles` / `verify-tap-pose` 两份离线校验 | 十三份 verify 全绿、静态检查 5/5；apksigner v2/v3 true，证书 SHA-256 `80aa44c2…` 沿用；size 294878，sha256 `999789c7…`；自有 Release v2.2.1、GitHub 归档、Gitee 镜像、主源站点/inbox 五端哈希 MATCH，站点 APK 下载回读哈希 MATCH，fork main `93341038` | 粒子门面为 Web 侧不进 APK；WebGL/2D 两条路径在旧内核 WebView 的渲染与降级仍缺真机实测（并入 TT-5）；角色更细动作帧与循环待美术增量 |
| 2.2.2 / code18 | A-1 收集闭环：五主题顶部三款可收集物件（space 补给箱、cats 纸箱、forest 种子、ocean 气泡囊、desert 水囊），点按收集计数并按同一冷却与停止点上限计入进度增量（每收集 +0.016），收满 3 个触发庆祝标记 celebrate（随帧衰减）；收集与点按助推共享 `BOOST_COOLDOWN`、同受 stop 上限与 work 阶段门控，external 受控模式不触发；进度牌旁显示 x/3 计数；story 扩 collect/collectTotal/collectBoost/celebrate，新增纯函数 createPlayTargets/playTargetAt/collectPlayTarget/advancePlayTargets/drawParcelMark/drawPlayTargets；新增 `verify-play-targets` 离线校验 | 十四份 verify 全绿、静态检查 5/5；apksigner v2/v3 true，证书 SHA-256 `80aa44c2…` 沿用；size 301046，sha256 `efa36fc5…`；自有 Release v2.2.2、GitHub 归档 `apk-archive-2026-12-19`、Gitee inbox、主源站点/inbox 五端哈希 MATCH，站点 APK 下载回读哈希 MATCH，fork main `473b20c1` | 本轮未做真机覆盖安装：收集与庆祝分镜手感、旧内核 WebView 目标可见性待下一轮可调试设备复核（并入 TT-7）；目标物件专属造型与角色搬运动作帧仍待美术增量 |
| 2.2.3 / code19 | 全量代码审查修复：安卓壳下载期望值在拉取失败与入队入口清空旧残留，避免沿用上一包 sha/size 校验新包；输入流与文件流改 try-with-resources；版本名注入 JS 前转义引号/反斜杠/控制字符；静态检查历史口令改 SHA-256 摘要比对、仓内不落明文；发版脚本版本名加字符集白名单，SFTP 句柄改 try/finally，token env 文件 with 读取；移除扩展构建脚本远程 URL 豁免魔法串；Logo 图片缓存限 8 条淘汰；WebGL shader/program/buffer 显式释放并监听 webglcontextlost，colors 空数组回退默认色板；扩展速率样本 Map 随活动下载清理；popup 消息回调读取 lastError | 十四份 verify 全绿、静态检查 5/5；apksigner v2/v3 true，证书 SHA-256 `80aa44c2…` 沿用；size 301970，sha256 `7220cfd9…`；站点 APK 待投递后回读核对 | 本轮未做真机覆盖安装：WebGL/2D 降级、图片 Logo 与 WebM/APNG 旧内核表现、收集手感仍待可调试设备复核（并入 TT-5/TT-7） |

## 三、工程化与安全债落地记录

| 编号 | 事项 | 状态 |
| --- | --- | --- |
| S-1 | 发版脚本口令外置：SSH 口令改由环境变量或未入库 `tools/release.local.env` 读取，共享读取在 `tools/_secrets.py`，源码无明文 | 已完成 |
| S-2 | 服务器 GitHub Token 路径记录与迁移要求 | 已完成 |
| S-3 | release 开启 `minifyEnabled true` + `shrinkResources true`，规则见 `app/proguard-rules.pro` | 已完成 |
| S-4 | 签名方案 v2、v3 启用（apksigner v2/v3 true）；v1 在 minSdk 24 下由 AGP 默认关闭，对本工程无增量 | 已完成 |
| S-5 | WebView 文件访问收紧（见 2.0.1） | 代码已收紧，运行期待实测 |
| S-6 | 运行监控 / 崩溃异常上报 | 定案不引入，保持零第三方业务 SDK |
| S-7 | 独立用户反馈收集入口 | 定案不加，沿用源码仓库反馈 |
| S-8 | 第三方授权凭证与范围入库记录（`source-info.json` / `THIRD_PARTY_NOTICES.md`） | 已完成 |
| O-1 | 站点/市场条目首次离线快照，脚本 `tools/backup_site.py` 可复跑 | 首次完成，周期未固化 |
| O-2 | 域名 `lizyi.asia`：阿里云万网 HiChina，注册 2026-08-01，到期 2027-08-01，独立管理不随 VPS | 已核实 |
| O-3 | keystore 本地副本在 `E:\new-address\keyroom`；异地副本缺载体 | 本地完成，异地阻塞 |
| O-4 | 市场 `scan.py`/`apps.json`/`manifest.json` 为 31 应用共用公共服务，迁移时整体保留 | 已核实 |
| O-5 | Let's Encrypt 证书 2026-11-10 → 2027-02-08，自动续期未配置 | 现状已记录，待开启 |

## 四、质量基线

- 离线引擎校验：`src/verify-*.cjs` 七份（audio-sync / auto-complete / boost / cat-motion / download-progress / forest-motion / space-motion）无外部依赖，Node 运行全绿。
- 静态检查：`tools/static_check.py` 五项 C1 版本号唯一、C2 权限最小化、C3 离线素材、C4 无明文密钥、C5 第三方署名，全 PASS。
- 真机观测（code13，NTN-AN20，Android 12）：前台列表轮播 15 分钟 / 15 轮满采样，PSS 196.9→峰值 216.2→末段 213.3 MB 区间波动无单调爬升，Native 39.3→43.7 MB 趋平，Dalvik 7.4 MB 稳定，温度 36.3→37.4℃ 平稳微升，电量全程未变，进程存活、无 FATAL。原始数据见 `dist/shots/tt4-log.csv`。

## 五、仍未闭环（不得判通过）

详见 [运维与安全待办台账](ops-backlog.md)：

- **TT-3** 下载校验端到端：代码层竞态已加固；真实下载 → SHA-256/大小比对 → 安装链路未在真机完整跑通，阻塞于更新源可达性、明文/跨域与新版触发条件。
- **TT-4** 长时帧率/发热/耗电：janky 高位观察项，未覆盖 >15 分钟连续观测、插电/放电工况分离与低端机对比。
- **TT-5** 旧 WebView（Chrome ≤92）兼容矩阵：静态面已审计并补兜底，旧内核运行期塌缩缺旧设备实测。
- **TT-7** 点按助推数值手感真机复核：离线与静态走读已覆盖约束，release 包无调试桥，内部 raw/boost 不可直读。
