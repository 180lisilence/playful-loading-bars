# 全量代码审查报告 · 2.2.2 / code18

- 审查范围：`src/` 引擎与编码器、`extension/` 扩展、`tools/` 运维脚本、`scripts/` 构建/测试脚本、`android-app/` 安卓壳（MainActivity + Manifest）
- 基线：2.2.2 / versionCode 18，APK `dist/PlayfulLoadingBars-2.2.2.apk`（301046 B，sha256 efa36fc5…）
- 审查方式：静态通读 + 对照 20 项检查点；未跑真机，真机相关结论单独标注为阻塞项
- 结论分级：中 / 低 / 信息；完成度分「已到位 / 待修 / 阻塞于真机」

## 一、20 项检查点映射

| # | 检查点 | 结论 | 说明 |
|---|--------|------|------|
| 1 | 功能与规格一致 | 已到位 | 状态机 work→incident→work→stuck→resolve→complete→reset 闭环；收集目标、助推、品牌插槽、导出格式与规格一致 |
| 2 | 边界条件（空值/0/最大值/超长） | 基本到位 | 进度/速度/时长均 clamp01；编码器空帧有抛错或兜底；剩余缺口见低危 P3、EXT-1 |
| 3 | 异常分支与错误路径 | 基本到位 | 引擎 renderFrame try/catch 后继续 raf；发版各步骤 verify 容错；缺口见 M1、R2 |
| 4 | 算法与数据结构/复杂度 | 已到位 | LZW 字典封顶 4096、码长上限 12；粒子/帧率有上限；进度低通滤波单调不降 |
| 5 | 并发/竞态/共享状态/锁 | 基本到位 | JS 单线程；扩展下载监听幂等复用行；缺口见 M4（多下载并发覆盖期望值） |
| 6 | 模块职责单一/分层 | 基本到位 | 纯数学层（download-progress.js）与 DOM/引擎分离；缺口见 E5（单文件过长） |
| 7 | 耦合度/依赖方向/循环依赖 | 已到位 | 无循环依赖；progress-themes 仅可选读取 root.ThemedAudio；编码器/粒子各自独立挂 root |
| 8 | 扩展性/过度或不足设计 | 信息 | 主题配置已集中到 THEME_CONFIG；场景坐标仍分散；未见过度设计 |
| 9 | 命名清晰一致 | 信息 | 驼峰一致；引擎内 e/state/q/o 等缩写偏短 |
| 10 | 函数长度/圈复杂度 | 信息 | 1530 行单文件，各主题 draw 函数偏长；无高圈复杂度分支 |
| 11 | 重复代码/可复用抽象 | 基本到位 | 音频/编码器/进度数学复用；少量数组反向复制（E2） |
| 12 | 魔法数字/硬编码常量 | 信息 | 配色/时长/stop 已集中；场景美术坐标、速率、样本窗口仍分散 |
| 13 | 注释与文档同步 | 已到位 | 模块头注释与实现一致；URID/U MD 导出说明在位 |
| 14 | 输入校验/注入（SQL/XSS/命令） | 基本到位 | 前端全部 textContent，无 innerHTML/eval；扩展无 host 权限；缺口见 R1（远端命令拼接）、M3（JS 字符串未转义） |
| 15 | 认证授权/权限边界 | 已到位 | 扩展仅 downloads/storage；安卓仅 INTERNET；WebView 文件三开关收紧；下载无期望值不放行 |
| 16 | 敏感信息/密钥管理 | 基本到位 | 口令/Token 不入库、走 env 或未入库本地文件；缺口见 SC1（扫描脚本内明文口令）、R3（进程行可见） |
| 17 | 依赖库版本/已知漏洞 | 信息 | 前端/安卓零第三方运行时依赖；Python paramiko 版本未锁定、无 requirements.txt |
| 18 | 性能与资源释放（内存/句柄/连接） | 基本到位 | JS 侧 destroy 取消 raf、disconnect observer、移除监听；缺口见 E1、P1、R2 |
| 19 | 测试覆盖/可测试性 | 部分到位 | 14 份 verify 覆盖编码器/音频/主要玩法；缺口见第四节测试覆盖清单 |
| 20 | 代码规范/lint/构建/CI 一致 | 基本到位 | static_check C1–C5 离线可跑；构建脚本幂等；无 lint 配置文件 |

## 二、中危问题（建议修）

### M1 下载期望值异常后不清空，二次下载可能沿用旧包校验值
- 定位：`android-app/.../MainActivity.java:274-278`
- 现状：`fetchExpectations` 成功时写 `expectedSha/expectedSize`；`catch (Exception ignored)` 分支与初始化处不清空旧值。version.json 二次拉取失败时，会沿用上一个包的 sha256/size 去校验新包，可能误判放行或误删。
- 修复方向：catch 块与方法入口把 `expectedSha = null; expectedSize = -1;`；`pendingDownloadId` 同步重置。
- 完成度：**待修**。

### SC1 明文历史口令写进入库静态检查脚本
- 定位：`tools/static_check.py:95`
- 现状：扫描残留口令时把已知历史口令明文 `"LIli186137lc"` 作为常量写进入库脚本，等于明文口令进源码仓。
- 修复方向：改为比对口令的 SHA-256 摘要（仓内只存摘要），扫描时对文件内容算摘要比对；或从未入库 env 读取待查口令。
- 完成度：**待修**。

### R1 发版脚本远端命令拼接，版本名未做字符集白名单
- 定位：`tools/release.py:170,199,393`（`step_inbox` / `step_verify`）；`ver_name/ver_code` 来自命令行
- 现状：远端 `exec_command` 用字符串拼接目录与文件名；`ver_name` 仅在 note 上做了引号/emoji 校验，未限 `[0-9A-Za-z._-]`。受控内部脚本、当前版本号安全，但存在理论 shell 注入面。
- 修复方向：入口对 `ver_name` 做正则白名单校验（非法直接退出）；远端文件名固定部分走参数化，避免拼接用户可控片段。
- 完成度：**待修**。

## 三、低危问题

### M2 安卓壳流在异常路径未关闭
- 定位：`MainActivity.java:265-270`（InputStream）、`332-336`（FileInputStream）
- 现状：流 close 写在 try 内，read 抛异常时流不关闭；连接在 finally disconnect，但流句柄靠 GC 回收。
- 修复方向：流移入 try-with-resources 或 finally 关闭。
- 完成度：**待修**。

### M3 注入 WebView 的版本名未转义
- 定位：`MainActivity.java:140-141`
- 现状：`pi.versionName` 直接拼进 JS 双引号字符串，未转义 `"`、`\`、换行。当前版本名 `2.2.2` 无特殊字符，属防御性缺口。
- 修复方向：版本名按 JS 字符串转义（反斜杠、引号、控制字符）后再拼接。
- 完成度：**待修**。

### M4 多下载并发时期望值/下载 ID 被覆盖
- 定位：`MainActivity.java:47-49,219,240,249`
- 现状：`expectedSha/expectedSize/pendingDownloadId` 为单值字段，后到线程覆盖先到；应用内下载入口单一，实际并发概率低。
- 完成度：**待修（低优先级）**。

### E1 Logo 缓存模块级只增不删
- 定位：`src/progress-themes.js`（`logoImgCache`，约 26 行声明）
- 现状：以 data URL 为 key 的模块级缓存，工坊反复上传不同 logo 时只增不删，长时间使用累积内存。
- 修复方向：限容量 LRU 或在 reset/destroy 时清理。
- 完成度：**待修**。

### P1 WebGL 资源未显式释放，缺 context-lost 监听
- 定位：`src/particles.js`（mountGL / destroy）
- 现状：shader/program/buffer/GL context 未在 destroy 显式 delete/close；mountGL 抛错回退 2D 时已建资源未清理；无 `webglcontextlost` 监听，旧内核 WebView 上下文丢失时粒子停帧。
- 完成度：**待修**。

### P2 粒子配色空数组越界
- 定位：`src/particles.js`（options.colors → `p.ci` 取色）
- 现状：调用方传空 colors 数组时 `colors[ci]` 取到 undefined；默认值非空，属调用方风险。
- 完成度：**待修**。

### EXT-1 下载速率样本 Map 擦除后不清理
- 定位：`extension/monitor/monitor.js:41,77-91`
- 现状：`speedSamples` 按下载 id 累积，下载完成/擦除后不删除，长挂轻微累积。
- 完成度：**待修**。

### EXT-2 扩展消息回调未处理 lastError
- 定位：`extension/popup/popup.js:109-112`
- 现状：`sendMessage` 回调未读 `chrome.runtime.lastError`，目标窗口已关闭场景会静默失败。
- 完成度：**待修**。

### R2 发版脚本 sftp/文件句柄异常路径未释放
- 定位：`tools/release.py:68-76`（load_token 未 with）、`158-163/173-198/226-231`（sftp 未在 finally close）
- 现状：sftp 步骤抛异常时通道未显式关闭（随连接回收）；token env 文件未用 with。
- 完成度：**待修**。

### R3 Token 出现在进程命令行
- 定位：`tools/release.py:256-257`（git push URL 内嵌 token）、`321-325`（curl `-H Authorization: token`）
- 现状：本机进程列表/命令行日志可短暂看到 token；token 本身不入库。
- 完成度：**待修（低优先级）**。

### B1 扩展构建脚本的 URL 豁免魔法串
- 定位：`scripts/build_extension.py:38`
- 现状：远程 URL 扫描用 `'noclipepe'` 作为豁免标记，语义不明，易被误用来绕过离线检查。
- 完成度：**信息**，建议改为明确的白名单注释/常量。

## 四、测试覆盖缺口（第 19 项细化）

已覆盖（14 份 verify）：apng-encoder、gif-encoder、audio-sync、auto-complete、boost、brand、cat-motion、forest-motion、space-motion、download-progress 数学、particles、play-targets、tap-pose、theme-override。

未覆盖：
1. **ocean / desert 两段主题运动**无独立 verify（仅 space/forest/cat 有）。
2. **WebGL 粒子路径**无断言；现有 verify 大概率只测 2D 兜底与降级分支。
3. **WebM 序列导出**、图片 Logo 上传成形、分享链接同源校验，无离线单测。
4. **Java 壳**（下载校验、文件名净化、路径安全）无单元测试，靠 e2e/真机覆盖。
5. Python 运维脚本无测试用例。

## 五、阻塞于真机（本轮静态审查不能判通过）

1. 旧内核 WebView 上 WebGL/2D 粒子、图片 Logo、WebM/APNG 表现。
2. 品牌条可见性、关于/隐私页版本号展示。
3. 长时帧率/发热/耗电（TT-4）、助推与收集手感（TT-7）。
4. 明文 http 下载在 targetSdk 35 默认网络策略下的可达性（Manifest 未配 networkSecurityConfig）。
5. Manifest：`allowBackup=true`；未声明 `enableOnBackInvokedCallback`。

## 六、已到位的安全/质量基线（无需返工）

- 前端零 innerHTML/eval，下载文件名与页面路径均有净化；扩展 MV3 最小权限，无 host/scripting/cookies。
- 版本号唯一源（build.gradle），versionCode 只增不减；发版幂等登记，inbox 同名包不覆盖，Release 已存在则 PATCH。
- 凭证不入库：SSH 口令走 env/未入库 local.env，GitHub token 走未入库 env 与服务器 `/root/.gh_token`。
- JS 资源回收：destroy 取消 raf、disconnect ResizeObserver、移除 keydown/pointer 监听；音频 voice 上限、context 关闭防抖、重复绑定标志位。
- 发版后七项 verify 核对（version.json / APK HEAD / 页面类型 / inbox 双文件 / Release 附件 / releases.json / 远端提交）。
- e2e 脚本 finally 内 kill 浏览器与慢服务器、删临时 profile；slow-server 仅绑 127.0.0.1，路径白名单。
- 前端与安卓零第三方运行时 SDK，无监控/崩溃/广告/统计上报，离线可运行。

## 七、建议修复优先级

1. 先修 M1（校验值残留）、SC1（明文口令入库）、R1（版本名白名单）。
2. 再补 M2/M3/R2 句柄与转义、E1/P1 资源释放。
3. 测试缺口 ocean/desert 与 WebGL 断言补进 verify；真机项按授权排期复测。

## 八、2.2.3 / code19 修复落实情况（2026-12-24）

| 编号 | 处置 | 落点 |
| --- | --- | --- |
| M1 校验值残留 | 已修 | `MainActivity.java`：入队入口与 catch 分支清空 `expectedSha/expectedSize/pendingDownloadId` |
| M2 流句柄 | 已修 | `fetchExpectations` 输入流 finally 关闭；`sha256File` 改 try-with-resources |
| M3 版本名转义 | 已修 | 新增 `escapeJs`，版本名注入 JS 前转义引号/反斜杠/控制字符 |
| M4 并发覆盖 | 部分缓解 | 每次下载前重置单值字段；应用内下载入口单一，未改 Map 结构，低危保留 |
| SC1 明文口令 | 已修 | `static_check.py` 改 SHA-256 摘要比对，仓内不落明文 |
| R1 版本名白名单 | 已修 | `release.py` 入口校验 `^[0-9A-Za-z._-]+$` |
| R2 sftp/文件句柄 | 已修 | site/inbox/web/records 四个 sftp 改 try/finally；`load_token` 改 with |
| R3 token 命令行 | 保留 | 沿用既定 HTTPS 一次性 URL 与 curl 链路，本机单用户环境，低危已知 |
| E1 Logo 缓存 | 已修 | `progress-themes.js` 缓存上限 8 条，超量淘汰最老 |
| P1 WebGL 释放 | 已修 | `particles.js` destroy 删 shader/program/buffer；监听 `webglcontextlost`；初始化失败回退前清理半成品 |
| P2 colors 越界 | 已修 | GL/2D 路径空配色数组回退默认色板 |
| EXT-1 样本 Map | 已修 | `monitor.js` 轮询后清掉非活动下载的速率样本 |
| EXT-2 lastError | 已修 | `popup.js` 消息回调读取并处理 `chrome.runtime.lastError` |
| B1 魔法串 | 已修 | 移除 `build_extension.py` 远程 URL 豁免标记 |
| 测试缺口（第四节） | 未补 | 列入后续：ocean/desert 独立 motion 断言、WebGL 分支断言、WebM/Logo/同源单测、Java 壳与脚本单测 |
| 真机阻塞项（第五节） | 未动 | 需授权设备复测，静态不判通过 |

发版基线：2.2.3 / code19，size 301970，sha256 `7220cfd996eadb265afda3158745cea898bf64f91cf43e797b1b7cfac2467623`，证书 SHA-256 `80aa44c2…` 沿用；14 份 verify 全绿、静态检查 5/5；主源/市场/fork/Release/GH 归档/Gitee 六端核对一致。
