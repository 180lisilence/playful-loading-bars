# 像素加载动画 · Android 壳

WebView 本地壳 App，内嵌仓库里的五款离线像素加载动画，竖屏运行，无需联网、无第三方依赖。

## 内置动画（assets/）

| 文件 | 主题 |
| --- | --- |
| index.html | 手机端入口选择页 |
| space.html | 太空补给站 |
| forest.html | 森林生长 |
| cats.html | 猫咪搬家 |
| railway.html | 山间铁路 · 云岭邮路 |
| construction.html | 盖房子参考（第三方整理版） |

## 工程

- 包名：`com.playful.loadingbars`
- minSdk 24 / targetSdk 35 / compileSdk 35
- 纯 Java + 系统 WebView，未引入 AndroidX 或第三方库
- 竖屏锁定；系统返回键在动画页回退到入口页
- 三款同源主题在 `</head>` 内注入了 `roundRect` polyfill，兼容 Chrome 92 及以下内核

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
- 触屏点击角色 / 进度条可互动；`M` 静音、空格暂停、`R` 重开为键盘快捷键，手机端不适用。

## 兼容处理记录

- `roundRect`（Chrome 99+）：`scripts/inject_polyfill.py` 向 space/forest/cats 注入兼容实现。
- 铁路页 `100svh`：补 `100vh` 回退，避免旧内核识别失败导致布局塌缩。
- 铁路页两处 `||=` 逻辑空赋值改写为等价 `if` 语句，兼容旧引擎。
