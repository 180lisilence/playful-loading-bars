# 像素加载动画（PlayfulLoadingBars）

> **项目状态：持续维护中**。七款离线加载动画本地内置，检查更新与安装包完整性校验保留；应用不依赖在线素材，后续按需迭代维护。
>
> 应用包名 `com.playful.loadingbars`，市场编号 12，当前版本 versionCode **17** / versionName **2.2.1**；minSdk 24 / targetSdk 35 / compileSdk 35。

太空补给站、森林生长、猫咪搬家、山间铁路、深海巡航、沙漠驼队六款自制主题，以及一个提供创作灵感的第三方盖房子参考。动画使用 Canvas 2D 逐帧绘制，音效由 Web Audio 在本地实时合成；每份演示 HTML 都可以独立、离线打开。

## 动画清单

| 动画 | 内容 | HTML 源码 |
| --- | --- | --- |
| 太空补给站 | 宇航员搬运补给、电池充能，天空有流星和卫星，完成后火箭升空。 | [space-station.html](demos/space-station.html) |
| 森林生长 | 精灵沿进度前沿浇水，树木、动物逐渐出现，完成时整片森林盛放。 | [forest-growth.html](demos/forest-growth.html) |
| 猫咪搬家 | 多只猫咪往返搬箱子，送到当前进度处放下，家具按原尺寸逐层出现。 | [cat-moving.html](demos/cat-moving.html) |
| 深海巡航 | 潜艇随进度前沿下潜巡航，气泡上浮、鱼群随行，完成后鱼群掠过。 | [ocean.html](demos/ocean.html) |
| 沙漠驼队 | 骆驼沿沙脊走向绿洲，飞鸟掠过，抵达后棕榈成荫。 | [desert.html](demos/desert.html) |
| 山间铁路 · 云岭邮路 | 工人沿石桥铺轨，邮车从清晨驶入夜色，到站交信、放星灯。 | [完整 HTML](mountain-railway/index.html) · [六步提示词](mountain-railway/prompts.txt) · [分步源码](mountain-railway/) |
| 盖房子参考（第三方作品） | 小工人搬砖施工、点击互动和程序合成音效。保留原作品的加载与结局机制。 | [construction-reference.html](demos/construction-reference.html) |

盖房子参考来自 [noclipepe 的原始演示](https://noclipepe.pages.dev/loading/)，并非本仓库的原创作品。来源和整理记录见 [第三方说明](THIRD_PARTY_NOTICES.md)。

## 本地预览

GitHub 打开 `.html` 文件时通常显示源码，不能直接操作里面的动画。请按以下步骤在本地预览：

1. 点击仓库上方 **Code → Download ZIP**。
2. 解压后双击根目录的 [index.html](index.html)，选择想看的动画。
3. 山间铁路也可以直接双击 [mountain-railway/index.html](mountain-railway/index.html)，六步教程的每个版本都可单独打开。

无需安装依赖、启动服务器或联网下载素材，建议使用 Chrome、Edge 或 Safari 等现代浏览器。[五个同源主题总览](demos/themes-overview.html) 可在同一页面比较太空、森林、猫咪、深海和沙漠五款。[加载器工坊](demos/workshop-preview.html) 可切换主题并实时调整背景、边框四色、节奏与品牌名/标语；可导出当前帧 PNG、12 帧序列拼图、12 帧循环 GIF 与可嵌入 HTML 片段，预览只保存在本页会话内。

## 交互与声音

- 首次打开后，**点击一下进度条启用声音**（浏览器需要用户操作后才能播放音频）。
- 点击角色会跳跃；搬运中的角色还可能掉落物品。点击空白处会让整条按压、抖动并回弹。
- 搬运推进阶段，点按角色或场景会**小幅推进一步进度**（点角色增量更高）；带短暂冷却，快速连点不会瞬间填满。冷却窗口内连续点按会累计连击，单次助推小幅递增并伴随更强分镜反馈，超时连击清零。剧情停顿、卡住和收尾阶段不计助推；浏览器扩展接入真实下载字节的模式也不触发手动助推。
- 搬运角色走到当前进度前沿卸货，再空手返回；精灵浇水的落点跟随植被生长前沿。
- 长按进度条加快演示，拖动会产生倾斜和回弹。
- **M** 静音/恢复声音；**空格** 暂停/继续动画及声音；**R** 重新开始。
- 各主题末尾停留约 2.5 秒后自动继续到 100%，无需点击催促；完成后自动循环。
- 总览页只播放最近点击的那条进度条的声音，避免多个主题同时发声。

太空主题有金属脚步、补给落货、电子充能和发射声；森林主题有落叶脚步、浇水、鸟鸣、雨声及开花提示；猫咪主题有轻脚步、纸箱沙沙声、卡通猫叫和完成提示。声音与人物动作、点击和结局同步。第三方盖房子参考保留原作控制方式，末尾机制与同源主题不同。这些都是演示进度，没有绑定实际下载、文件处理或后台任务。

## 浏览器扩展：真实下载进度

`extension/` 是把同一套动画接到真实下载字节的 MV3 扩展：`chrome.downloads` 的 `bytesReceived / totalBytes` 直接驱动人物走位，下载完成时播放结局再自动关窗。只有 `downloads` 和 `storage` 两个权限，不注入网页。在 `edge://extensions` 或 `chrome://extensions` 打开开发人员模式，选择「加载解压缩的扩展」指向 `extension/` 即可，详见 [扩展说明](extension/README.md)。

## 安卓应用

单 `MainActivity` + WebView 承载本地 assets 页面，无第三方业务 SDK。技术栈：Gradle 8.9 / AGP 8.5.2 / Java 17，compileSdk 35 / targetSdk 35 / minSdk 24。

- 本地页面走 `file:///android_asset/`；首页七款动画以同目录 iframe 嵌入，离屏卡片用 `IntersectionObserver` 懒加载并暂停 rAF。
- 外链（http/https）由外部浏览器 `ACTION_VIEW` 打开，内部 file 页面留在 WebView。
- 手动「检查更新」拉取静态 `version.json`，`versionCode` 更高时给出下载入口；下载完成后比对 SHA-256 与文件大小，不一致移除下载记录并删除文件。
- 权限仅 `android.permission.INTERNET`；无定位、存储、通讯录等敏感权限。

### 源码与重建

```text
index.html                         本地七款预览入口
src/progress-themes.js             七款主题绘图、人物运动与故事状态
src/theme-audio.js                 主题 Web Audio 音效
src/verify-*.cjs                   无外部依赖的 Node.js 验证脚本
android-app/                       安卓 WebView 壳（MainActivity、assets、构建配置）
extension/                         MV3 下载进度扩展（engine/ 由 src/ 生成）
demos/                             可独立打开的完整 HTML
mountain-railway/                  铁路完整版、六步提示词、分步 HTML 和可编辑源码
scripts/build.py                   从公共源码重建自制主题 HTML
scripts/build_extension.py         同步引擎到扩展并打包 dist/*.zip
scripts/sync_android_assets.py    把重建后的引擎同步进安卓 WebView assets
tools/release.py                   一条命令发版流水线
tools/static_check.py              发版前五项静态检查 C1–C5
reference/construction/            第三方盖房子参考原始 HTML 与来源信息
assets/                            预览图片
```

在仓库根目录重建五款同源自制主题和总览页（无需第三方 Python 包）：

```sh
python3 scripts/build.py
python3 scripts/build_extension.py
python3 scripts/sync_android_assets.py
```

使用 Node.js 验证运动、自动完成和音效同步：

```sh
node src/verify-space-motion.cjs
node src/verify-forest-motion.cjs
node src/verify-cat-motion.cjs
node src/verify-auto-complete.cjs
node src/verify-audio-sync.cjs
node src/verify-download-progress.cjs
node src/verify-boost.cjs
node src/verify-theme-override.cjs
node src/verify-gif-encoder.cjs
node src/verify-apng-encoder.cjs
node src/verify-brand.cjs
node src/verify-particles.cjs
node src/verify-tap-pose.cjs
node src/verify-play-targets.cjs
```

发版前静态检查：

```sh
python tools/static_check.py
```

扩展真实下载链路可本地复现：先 `python3 scripts/slow-server.py` 启动限速源，再 `node scripts/e2e-download.cjs`，会加载未打包扩展、跑一次 24 MB 真实下载，并断言比例、完成、自动关窗和无长度下载的 92% 封顶。

## 安全与边界

- 不引入监控、崩溃上报、广告或第三方统计 SDK；应用保持离线运行，除手动「检查更新」外不主动联网。
- 入库源码不含明文口令；签名密钥、本地口令文件、构建产物与临时脚本不进 git。
- 站点历史安装包只增不删；版本号只增不减，编译 0 错误才发版。
- 不改动第三方参考作品的动画、交互、音效与结局机制，仅整理标题、返回按钮与状态提示文字。

## 文档索引

- [开发记录](docs/DEVELOPMENT-LOG.md)：版本迭代链、各版本改动与实测结论。
- [后期方向展望](docs/ROADMAP.md)：可玩加载器、工坊导出、生成式、品牌定制等方向与前置重构。
- [AI 开发对话总结记录](docs/AI-DEV-SUMMARY.md)：AI 协作脉络、关键决策、约束红线与未决项。
- [运维与安全待办台账](docs/ops-backlog.md)：备份容灾、安全债、真机测试缺口（TT-3/4/5/7）。
- [生命周期台账](docs/LIFECYCLE.md)：需求、方案、测试、上线、运维全阶段记录。
- [发版前静态检查清单](docs/pre-release-checklist.md)：自动检查 C1–C5 与人工核对 M1–M5。
- [第三方授权说明](THIRD_PARTY_NOTICES.md)：盖房子参考作品的来源、授权范围与校验值。
- [服务器下线预案](SERVER_DISASTER_RECOVERY.md)：在线预警、失联兜底、换机迁移、去服务器化分级预案。

## 来源与授权记录

本仓库没有设置统一的开源许可证。六款自制主题与第三方盖房子参考分别整理，不将第三方代码标注为自制作品，也不为它另行授予许可证。该参考作品已取得原作者授权，允许收录并随本应用分发；原始 HTML、来源、下载日期和校验值均予保留，详情见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
