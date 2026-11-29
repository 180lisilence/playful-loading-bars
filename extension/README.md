# 像素下载进度条 · 浏览器扩展

把同一套像素动画接到**真实下载字节**上：下载多快，工人搬得多快；下完了，火箭升空、森林盛放、火车到站。MV3，仅需 `downloads` 与 `storage` 两个权限。

![监视窗口](../../assets/extension-monitor.png)

## 安装（本地加载）

1. 打开 `edge://extensions` 或 `chrome://extensions`。
2. 打开右上角「开发人员模式」。
3. 点「加载解压缩的扩展」，选择本目录 `extension/`。
4. 随便下载一个文件，监视窗口会自动弹出并跟着真实进度走。

也可以先加载 `dist/pixel-download-bar-*.zip` 解压后的目录（内容与 `extension/` 相同）。

## 三个界面

| 界面 | 作用 |
| --- | --- |
| 监视窗口 | 常驻小窗，显示当前下载的文件名、百分比、已下载/总大小、速度、剩余时间，动画跟随字节。结束播放结局后自动关闭。 |
| 工具栏弹窗 | 同时进行多个下载时，每个下载一条 mini 动画，点任意一条切到监视窗口。 |
| 设置页 | 主题、最短展示时长、自动弹出、完成后关闭、合计进度、音效。 |

![工具栏弹窗](../../assets/extension-popup.png)
![设置页](../../assets/extension-options.png)

## 进度口径

| 场景 | 数据来源 | 动画表现 |
| --- | --- | --- |
| 有 Content-Length | `bytesReceived / totalBytes` | 真实比例，人物按进度前沿走位 |
| 没有 Content-Length（chunked） | 仍是真实 `bytesReceived`，按 12 MB 尺度缓动 | 封顶 92%，完成时补满 |
| 暂停 | `paused: true` | 场景静止，与网页版的暂停一致 |
| 中断 | `state: 'interrupted'` | 进度冻结、顶部标红显示原因 |
| 完成 | `state: 'complete'` | 冲到 100%，播放该主题的结局，停留「最短展示时长 + 2.2 秒」后关窗 |

显示层做了低通平滑并强制单调递增，避免 `onChanged` 抖动；新下载会重置到 0。

## 权限

- `downloads`：读取 `bytesReceived / totalBytes / state`，发起测试下载。
- `storage`：记住主题与开关。
- 不请求 `host_permissions`，不注入任何网页，不修改浏览器自带下载 UI（那层不可定制）。

## 构建与验证

动画代码不手改：`extension/engine/` 由 `src/` 复制而来，保证网页演示与扩展完全同源。

```sh
python scripts/build.py            # 重建 demos/
python scripts/build_extension.py  # 复制引擎到 extension/engine 并打包 dist/*.zip
node src/verify-download-progress.cjs   # 进度换算单测（26 项）
node src/verify-space-motion.cjs ...     # 原有 5 个动画/音效回归
```

端到端（真实 HTTP 下载 + 无头 Edge 加载扩展）：

```sh
python scripts/slow-server.py &     # 本地限速下载源，端口 8099
node scripts/e2e-download.cjs       # 断言真实比例、完成 100%、自动关窗、chunked 封顶
```

验证脚本不依赖第三方 Node 包；无头截图用 `scripts/capture-page.cjs`（CDP 直连）。

## 已知限制

- 只能覆盖扩展自己的窗口；Chrome/Edge 自带的下载气泡无法替换。
- `totalBytes` 由响应头决定，晚到或缺失时走 92% 封顶曲线，属预期行为。
- 浏览器若把窗口判定为遮挡，rAF 会被降频，脚本用 220 ms 定时器兜底推进字节时钟。
