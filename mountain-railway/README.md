# 山间铁路 · 云岭邮路

一个可以双击打开的像素风加载动画。五名工人在车头前铺轨，邮车用约 36 秒穿过山谷。到达 100% 后，邮差下车交信，孩子放飞星灯。

[六步 Codex 提示词（含视频时间）](prompts.txt) · [完整版单文件 HTML](index.html) · [完整版可编辑源码](src/)

## 跟着教程做

将六段提示词按顺序发到同一个 Codex 对话。每完成一步，可下载表里对应的 HTML，双击打开，对照效果。

| 步骤 | 效果 | 离线 HTML 源码 |
| --- | --- | --- |
| 01 | 火车和车头气泡跟随同一个进度值 | [火车行驶](steps/01-train.html) |
| 02 | 工人在石桥上边走边铺轨 | [铁轨随车铺开](steps/02-track.html) |
| 03 | 五人配合，将枕木吊到施工位置 | [五人铺轨队](steps/03-crew.html) |
| 04 | 放大工人和机械，点击人物起跳、车头鸣笛 | [动作与点击反馈](steps/04-interactions.html) |
| 05 | 火车从清晨开到夜晚 | [清晨驶入夜色](steps/05-day-to-night.html) |
| 06 | 山雀投信、邮差交信、星灯与烟花 | [通车庆典完整版](index.html) |

在 GitHub 文件页点击 **Download raw file** 下载单个 HTML，也可以从仓库首页选择 **Code → Download ZIP** 下载全部文件。完整版首次点击画面会启用声音，空格暂停或继续，M 切换声音，R 重新发车。

## 修改完整版

解压后，双击 [src/preview.html](src/preview.html) 可预览分文件源码。修改同目录的 JavaScript 后刷新页面，就能看到改动。在仓库根目录运行以下命令，可将这些模块重新打包为独立的 `mountain-railway/index.html`。

```sh
python3 mountain-railway/src/build.py
```
