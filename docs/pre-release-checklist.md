# 发版前静态检查清单

> 每个版本发版前逐项过一遍；可脚本化的项用 `tools/static_check.py` 自动核对，结果留痕。
> 本清单只覆盖离线静态项；真机 / 模拟器实测见 `docs/device-test-template.md`，不得互相替代。

## 自动检查

```sh
python tools/static_check.py
```

| 编号 | 检查项 | 通过标准 | 自动 / 人工 |
| --- | --- | --- | --- |
| C1 | 版本号唯一性 | `versionCode` / `versionName` 只在 `android-app/app/build.gradle` 声明；assets 与 Java 无第二处硬编码版本号 | 自动 |
| C2 | 权限最小化 | Manifest 仅 `INTERNET`，无定位 / 存储 / 通讯录等敏感权限 | 自动 |
| C3 | 离线素材 | assets 页面不引用外部 script / link / img / audio / video（`<a>` 外链允许，由壳内浏览器唤起） | 自动 |
| C4 | 无明文密钥 | 入库源码不含 SSH 口令 / Token 明文；`tools/release.local.env` 已被 gitignore | 自动 |
| C5 | 第三方署名 | 第三方作品授权范围与署名在 `THIRD_PARTY_NOTICES.md` 与 `source-info.json` 齐全 | 自动 |

## 人工核对

| 编号 | 检查项 | 通过标准 | 结果 |
| --- | --- | --- | --- |
| M1 | 更新说明 | 非空、≤200 字、无中文引号、无 emoji（release.py 入口已校验） |  |
| M2 | 第三方改动边界 | 整理版未改动原作动画 / 交互 / 音效 / 结局机制，仅标题、返回按钮、状态提示文字 |  |
| M3 | 旧内核兼容 | 未新增 `||=`、`roundRect`、`svh`、`aspect-ratio` 等旧 WebView 不支持写法；必要处有回退 |  |
| M4 | 构建产物 | `assembleRelease` 构建成功；APK 大小、SHA-256 与 `version.json` 预期一致 |  |
| M5 | 历史包保留 | 站点 / inbox / Release 旧版本只增不删，未覆盖旧包 |  |

## 留痕

- 静态检查时间：
- 静态检查结果：__ / 5 通过（`python tools/static_check.py` 输出存档）
- 人工核对结论：通过 / 不通过
- 核对人：
