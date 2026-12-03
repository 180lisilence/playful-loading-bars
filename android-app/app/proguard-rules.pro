# 像素加载动画 · R8/混淆保留规则
# 本工程为单 Activity WebView 壳，无 addJavascriptInterface 桥接，无第三方业务库。

# 保留 Manifest 声明的入口组件（AGP 默认会保留，此处显式兜底）
-keep public class com.playful.loadingbars.MainActivity

# 保留 JNI 回调（当前无 JNI，兜底）
-keepclasseswithmembernames class * {
    native <methods>;
}

# 保留枚举 valueOf/values
-keepclassmembers enum * {
    public static **[] values();
    public static ** valueOf(java.lang.String);
}
