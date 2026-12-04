# 像素加载动画 · Android 壳

WebView 本地壳 App，内嵌仓库里的七款离线像素加载动画，竖屏运行，无需联网、无第三方依赖。

## 内置动画（assets/）

| 文件 | 主题 |
| --- | --- |
| index.html | 手机端入口选择页 |
| space.html | 太空补给站 |
| forest.html | 森林生长 |
| cats.html | 猫咪搬家 |
| railway.html | 山间铁路 · 云岭邮路 |
| construction.html | 盖房子参考（第三方整理版） |
| ocean.html | 深海巡航 |
| desert.html | 沙漠驼队 |

## 工程

- 包名：`com.playful.loadingbars`
- minSdk 24 / targetSdk 35 / compileSdk 35
- 纯 Java + 系统 WebView，未引入 AndroidX 或第三方库
- 竖屏锁定；系统返回键在动画页回退到入口页
- 五款同源主题在 `</head>` 内注入了 `roundRect` polyfill，兼容 Chrome 92 及以下内核

## 构建

```sh
gradle -p android-app assembleDebug
```

产物：`app/build/outputs/apk/debug/app-debug.apk`，已复制一份为 `PlayfulLoadingBars-debug.apk`。

## 安装到手机

```sh
adb install -r PlayfulLoadingBars-debug.apk
```

## 交互说明

- 音效需先在动画里点击进度条启用（浏览器自动播放策略）。
- 触屏点击角色 / 进度条可互动；搬运推进阶段点按还会小幅推进一步进度（带冷却，连点不会瞬间填满），剧情停顿与收尾阶段不计助推。`M` 静音、空格暂停、`R` 重开为键盘快捷键，手机端不适用。

## 兼容处理记录

- `roundRect`（Chrome 99+）：`scripts/inject_polyfill.py` 向 space/forest/cats/ocean/desert 注入兼容实现。
- 铁路页 `100svh`：补 `100vh` 回退，避免旧内核识别失败导致布局塌缩。
- 铁路页两处 `||=` 逻辑空赋值改写为等价 `if` 语句，兼容旧引擎。

## 更新与发版

版本号唯一来源是 `app/build.gradle` 的 `versionCode` / `versionName`，代码、页面、脚本里不写第二处版本号。

一条命令发布（在仓库根目录）：

```sh
python tools/release.py <版本名> <版本码> <更新说明>
```

步骤固定顺序：`bump` 写版本号 → `build` 构建 release 包 → `site` 上传安装包与 `version.json` → `inbox` 投递更新器市场 → `web` 上传官网/更新记录页 → `repo` 提交并推送远端 → `release` 建 tag/Release 并传附件 → `records` 刷新 `releases.json` → `verify` 逐项核对。

- 中断后不要整条重跑：先用 `--only verify` 只读核对，再用 `--only <步骤>` 补跑剩余步骤。
- `version.json` 字段：`versionCode`、`versionName`、`apk`、`note`、`size`、`sha256`、`rollout`。
- 更新器市场 inbox 命名：`{编号}_{包名}_{versionCode}_{versionName}.apk`，同名单 `.json` 为 `{"notes": "...", "force": false}`；只新增不覆盖旧包。
- 更新记录页 `website/index.html` 数据驱动：先取 `releases.json`，失败回退 GitHub Release 接口，再失败显示兜底文案；空正文或命中归档模板特征的版本归入 `archiveCount` 折叠展示。
- 生成器 `tools/gen_releases.py` 在服务器上由 `release.py` 自动上传并执行，发版后无需手改页面。
