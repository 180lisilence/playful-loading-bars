# AI 开发对话总结记录（像素加载动画）

> 记录 AI 辅助开发过程中的协作脉络、关键决策、约束红线与交接要点，供后续 AI 或开发者接续。
> 截至 2.1.4 / code13（2026-12-05）。本文件不含任何口令、令牌或密钥明文。

## 一、协作方式

- 工程在 LC 本机 Windows 开发，工作目录 `E:\new-address\13-加载动画`；源码通过 git 推送到 fork `180lisilence/playful-loading-bars`（remote 名 `fork`），上游 `Nero0001-wei/playful-loading-bars` 只读。
- AI 承担：静态走读、离线校验脚本维护、构建与签名核对、四端投递哈希比对、真机观测采样、台账与文档整理；不替用户做产品边界外的决策。
- 发版为一条流水线 `tools/release.py`：`bump → build → site → inbox → web → repo → release → records → verify`，支持 `--only` 分步补跑与 `--dry-run`。
- 每轮开工先核对执行环境与工程目录；跨环境续做复用已加载上下文，不重复读已确认的文件。

## 二、关键决策记录

1. **技术路线**：原生安卓单 Activity + WebView 承载本地 HTML，零第三方业务 SDK；动画/音效本地文件，更新信息由静态 JSON 驱动。
2. **收尾定位**：2.0 达成功能闭环后宣告收尾，不再新增功能版本；后续只做必要维护与缺陷修复。
3. **助推最小闭环（2.1.0）**：work 阶段点按计入进度增量，角色增量高于场景；带 0.25s 冷却与 stop 上限；停顿/卡住/收尾阶段不助推；external 受控模式不触发手动助推；自动完成不依赖助推输入。
4. **下载校验竞态加固（2.1.4）**：先在子线程拉 version.json 填好期望值（sha256/size），就绪后再回主线程入队下载；期望值获取失败不入队；期望值缺失时删除安装包且不放行，避免空期望值跳过校验。
5. **兼容兜底**：超前 CSS 单位 `svh` 用 `vh` 在前、`svh` 在后双声明兜底；`roundRect` polyfill 注入五款 assets；避免旧内核不支持的写法。
6. **安全取舍**：不引入监控/崩溃上报/广告/统计 SDK；WebView 文件访问收紧；release 开混淆与资源压缩；签名 v2/v3 启用。
7. **第三方边界**：盖房子参考为 noclipepe 授权收录的整理版，不改其动画/交互/音效/结局机制，仅整理标题、返回按钮与状态提示；授权范围与校验值单独留档。

## 三、约束与红线（后续必须遵守）

- 版本号只增不减；编译 0 错误才发版，失败停下回报。
- 不碰底层动画引擎核心逻辑；不引入监控/崩溃/广告/第三方统计 SDK；应用保持离线，除手动「检查更新」外不主动联网。
- 产物与中间脚本放 `dist/`（已 gitignore）；入库源码不含明文口令；本地密钥不写入任何入库文档。
- 汇报范围仅限主源 ECS `59.110.105.227`；站点历史安装包只增不删。
- 发版口径：升 versionCode/versionName → 七份 verify + 静态检查全绿 → `assembleRelease` 0 错误 → apksigner 验签 v2/v3 true → 四端投递哈希比对 → 真机复核 → 台账补记录后提交推送。

## 四、工具链与凭据位置（不写值）

- JDK `D:\TOOL\jdk`（21，JAVA_HOME 已设）；Android SDK `D:\Android\Sdk`（ANDROID_HOME 已设）。
- Gradle `E:\tool\gradle-8.9\bin\gradle.bat`；adb `D:\Android\Sdk\platform-tools\adb.exe`；apksigner 在 build-tools 目录下。
- GitHub token：`E:\workaddress\github-token.env`（键 `GITHUB_USER` / `GITHUB_TOKEN` / `GITHUB_TOKEN_CLASSIC`）；Gitee token：`E:\workaddress\gitee-token.env`。
- 主源 ECS `59.110.105.227`：SSH root:22，私钥 `C:\Users\Administrator\.ssh\yun.pem`（env `MARKET_KEY`）；只读 HTTP `http://59.110.105.227:8081/loadingbars/`。
- 推送用内嵌 PAT 的 HTTPS 一次性 URL 绕开 GCM 账户选择弹窗；SSH 22 被拒。
- 签名 keystore 本地副本在 `E:\new-address\keyroom`；异地副本尚缺载体。

## 五、真机与环境备注

- 历史真机 `A2LV6R1A11001684`（NTN-AN20，Android 12，华为 webview 12.0.0.325）；后续在线设备 `127.0.0.1:7555`（V2245A，Android 15 / SDK35，WebView 包 `com.android.webview`）。adb 命令必须带 `-s <设备>`。
- 设备无 `curl`/`wget`；ICMP 可能被禁，连通性以 TCP 实测为准。
- 壳层未开放 JS 调试桥；release 包内部 story/raw/boost 状态不可直读；uiautomator dump 读不到 WebView 内部 DOM 文本，触摸落在 WebView 区可能被吞，需从屏幕边缘起手滑动。

## 六、未决项与下一步

| 编号 | 事项 | 当前状态 | 下一步 |
| --- | --- | --- | --- |
| TT-3 | 下载校验端到端（SHA-256/大小比对、不符删包、Android 13+ 接收器标志位） | 代码层竞态已加固；端到端未在真机跑通。2026-12-05 实测：主源 8081 本机可达、设备 TCP 可达、明文标志已进包；失败点定位为 WebView `file://` 页面跨域 fetch http 资源无 CORS 头被拦，下载/校验代码未被触发 | 服务端补 `Access-Control-Allow-Origin`，或壳层改原生拉取 version.json 回传 JS；换可访问主源的设备，降版本触发完整下载→校验→安装链路；SDK35 设备复核接收器注册 |
| TT-4 | 长时帧率/发热/耗电 | 15 分钟满采样内存/温度/电量趋平无爬升；janky 高位观察项，根因未深入 | 定位掉帧来源并优化图层/离屏渲染后复测；补插电/放电净耗与低端机对比 |
| TT-5 | 旧 WebView（Chrome ≤92）兼容矩阵 | 静态面已审计并补兜底；旧内核运行期塌缩未实测 | 接入旧内核设备或可降级 WebView 环境核对布局/动画 |
| TT-7 | 点按助推数值手感真机复核 | 离线校验与静态走读覆盖约束；无调试桥不可直读内部状态 | debug 构建开 WebView 调试或暴露只读句柄，连 DevTools 逐项核对 |

## 七、本轮（2.1.4 收尾阶段）对话要点

- 复核四端投递与真机安装结论，确认 code13 产物哈希与关于/隐私页版本、署名、进程存活一致。
- 构造过临时测试包定位 TT-3 阻塞：临时改 `UPDATE_URL` 指向 IP:8081、放行明文、降 versionCode，release 签名编译装机；逐项排除网络层与明文策略后，定位到跨域读取被拦；随后全部临时改动还原、测试包卸载，工作树回到基线，未发版、未提交临时改动、未写入库文档。
- 源码已全部提交并推送到 fork main；未入库项为签名密钥、本地口令、`local.properties` 与构建产物/临时脚本。
