# 设备实测记录 — 2.1.0 / code9

> 被测包：`dist/PlayfulLoadingBars-2.1.0.apk`（271949 B，sha256 `5ce9c84c6fdab8bce70511b7af2b84e173fd2a70fd82a72cb5656b1be8ee8a8d`）。
> 记录日期：2026-12-05。未测项一律记「未执行」，不计通过。

## 基本信息

| 项 | 记录（真机 NTN-AN20） |
| --- | --- |
| 设备标识 | A2LV6R1A11001684 |
| 机型 | 华为 NTN-AN20 |
| Android 版本 | 12 |
| WebView / 内核 | com.huawei.webview 12.0.0.325 |
| 安装包来源 | 本地 dist 包，`adb install -r -g` Success |
| 安装结果 | code9 / 2.1.0，MainActivity 前台可见，crash buffer 无 FATAL / AndroidRuntime |
| 网络环境 | 无 SIM 卡，Wi-Fi 弱；`lizyi.asia` / `github.com` 在本机 DNS 解析失败（error_code -105，NXDOMAIN） |
| 短时内存采样 | TOTAL PSS ≈ 205 MB（含 WebView 进程），Native Heap ≈ 49.2 MB，Dalvik Heap ≈ 6.1 MB；长时观测未做 |

## 检查项记录

| 编号 | 检查项 | 预期 | 真机结果 | 备注 |
| --- | --- | --- | --- | --- |
| TT-1 | 七款内嵌播放与离屏懒加载 | 七款依次可播放；入视口才加载，离屏暂停，循环正常 | 通过 | 逐屏核对：01 SPACE 太空补给站、02 FOREST 森林生长、03 CATS 猫咪搬家、04 RAILWAY 山间铁路·云岭邮路、05 REFERENCE 盖房子参考、06 OCEAN 深海巡航、07 DESERT 沙漠驼队，卡片均渲染、进度走动并循环，无白屏 / 塌缩 |
| TT-2 | 关于页版本号 / 包名 / 署名 | 版本号、包名、自制与第三方署名完整可读、无错位 | 通过 | 关于页显示 v2.1.0（versionCode 9）、包名 `com.playful.loadingbars`；自制六款 + 第三方整理一款（noclipepe 盖房子参考）署名与授权说明齐全 |
| TT-3 | 下载校验端到端 | 触发下载后按 version.json 比对 SHA-256 与大小；不符则删包；Android 13+ 接收器标志位正确 | 未执行 | 本机已是最新版，且 DNS 不可达更新源，未触发真实下载；需旧版本包 / 强制下载路径 + 可联网环境补测 |
| TT-4 | 帧率 / 内存 / 发热 / 耗电 | 长时运行流畅，无明显卡顿、发热异常或耗电过快 | 未执行 | 仅短时 PSS 采样（见上）；长时流畅度、机身温度、耗电未观测 |
| TT-5 | 旧 WebView（Chrome ≤92）兼容 | 无 `roundRect` / `||=` / `svh` / `aspect-ratio` 塌缩 | 未执行 | 本机内核华为 webview 12.0.0.325，非旧内核；roundRect polyfill 已静态注入，旧内核运行期行为未覆盖 |
| TT-6 | 直达链接外链唤起 | http/https 链接由外部浏览器打开，不留在壳内 WebView | 部分通过 | 点仓库链接后前台切到 `com.microsoft.emmx` ChromeTabbedActivity，跳出壳链路成立；`github.com` 在本机 DNS NXDOMAIN，落地页未验证；官网 `lizyi.asia/loadingbars` 链接未在本网络单独落地核对 |
| TT-7 | 点按助推交互（本轮新增） | work 阶段点按小幅推进进度，冷却内连点不涨，不越 stop，停顿 / 收尾阶段不助推，external 模式不触发 | 部分通过 | 真机连点 canvas，触摸事件均被 WebView 接收（hwschromium mouse_event），无 Uncaught / JS Exception / FATAL；进度正常循环、未越界。助推数值断言（冷却、上限、阶段约束、不破坏自动完成）由 `src/verify-boost.cjs` 离线覆盖；release 包未开放 JS 调试桥，内部 raw / boost 与增量手感未能在真机直读复核 |

## 本轮发现的待修项

| 编号 | 事项 | 现状 | 建议 |
| --- | --- | --- | --- |
| B-1 | 隐私页版本标注陈旧（已闭环，2.1.1/code10，真机复核通过） | 原 `privacy.html` 静态写「适用版本：2.0.2 ｜ 更新日期：2026-12-04」；2.1.1 起改为读 `window.__APP_INFO__` 动态填充版本号，兜底「版本暂无」。NTN-AN20 覆盖安装 code10/2.1.1 后，隐私页显示「适用版本：v2.1.1 ｜ 更新日期：2026-12-04」，动态注入生效，crash buffer 无 FATAL、进程存活 | 已闭环；后续改版保持 `__APP_INFO__` 注入口径即可 |

## 结论

- 本轮真机已通过：TT-1 七款渲染循环、TT-2 关于页版本 / 包名 / 署名、TT-6 外链跳出壳；TT-7 交互链路正常、无崩溃，数值手感待可调试环境复核。
- 未执行：TT-3 下载校验端到端、TT-4 长时性能、TT-5 旧内核矩阵；官网外链落地受本机 DNS 限制未验证。未执行项不得计为通过。
- 是否达到上线标准：**否**。本轮新增助推的离线断言与真机交互链路已过；下载校验端到端、长时性能、旧内核兼容、助推数值手感真机复核尚未闭环。

## 截图留证（dist/shots/）

- `real-2.1.0-launch.png` 启动页 + 版本说明弹窗（SPACE 31%）
- `real-2.1.0-list2.png` 弹窗关闭后列表（SPACE / FOREST 100%）
- `real-2.1.0-boost1.png` / `boost2.png` 点按助推前后（交互链路观测）
- `real-2.1.0-about.png` / `about2.png` 关于页版本、包名、署名与直达链接
- `real-2.1.0-link2.png` 外链唤起外部 Chrome（GitHub DNS 不可达页）
- `real-2.1.0-anim1~4.png` 七款逐屏渲染
- `real-2.1.0-cats2.png` CATS / RAILWAY 画面
- `real-2.1.0-update2.png` 检查更新失败降级提示
- `real-2.1.0-privacy.png` 隐私说明页（2.1.0 实拍含陈旧版本标注 B-1，已在 2.1.1 修复）
- `real-2.1.1-about.png` 关于页 v2.1.1/code10、包名、署名复核
- `real-2.1.1-privacy2.png` 隐私页动态版本「适用版本：v2.1.1」（B-1 真机复核通过）
