package com.playful.loadingbars;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.AlertDialog;
import android.app.DownloadManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.DialogInterface;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.content.pm.PackageInfo;
import android.net.Uri;
import android.os.Bundle;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.view.KeyEvent;
import android.view.ViewGroup;
import android.webkit.DownloadListener;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.CheckBox;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.File;
import java.io.FileInputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;

public class MainActivity extends Activity {

    private static final String PREF_FINAL_NOTICE = "final_notice";
    private static final String KEY_HIDE_FINAL_NOTICE = "hidden";

    private WebView webView;
    private boolean finalNoticeShown = false;
    private String expectedSha;
    private long expectedSize = -1;
    private long pendingDownloadId = -1;
    private BroadcastReceiver downloadReceiver;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_splash);
        registerDownloadReceiver();

        if (savedInstanceState != null) {
            initWebView();
            webView.restoreState(savedInstanceState);
            showFinalNotice();
            return;
        }

        new Handler(Looper.getMainLooper()).postDelayed(new Runnable() {
            @Override
            public void run() {
                enterWeb();
            }
        }, 900);
    }

    @SuppressLint("SetJavaScriptEnabled")
    private void initWebView() {
        webView = new WebView(this);
        webView.setLayoutParams(new ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        // 仅保留读取本地 assets 所需的 file 访问；禁止 file 页面跨读其它本地文件与 Universal 跨域
        settings.setAllowFileAccess(true);
        settings.setAllowFileAccessFromFileURLs(false);
        settings.setAllowUniversalAccessFromFileURLs(false);
        // 本地页无 content:// 资源需求，关闭 Content Provider 访问面
        settings.setAllowContentAccess(false);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setLoadWithOverviewMode(true);
        settings.setUseWideViewPort(true);

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageFinished(WebView view, String url) {
                injectAppInfo();
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                if (url != null && (url.startsWith("http://") || url.startsWith("https://"))) {
                    try {
                        Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
                        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                        startActivity(intent);
                        return true;
                    } catch (Exception e) {
                        return false;
                    }
                }
                return false;
            }
        });
        webView.setBackgroundColor(0xFF_EE_E8_DD);
        webView.setDownloadListener(new DownloadListener() {
            @Override
            public void onDownloadStart(String url, String userAgent,
                                        String contentDisposition, String mimeType, long contentLength) {
                if (url == null || !url.toLowerCase().endsWith(".apk")) return;
                try {
                    final DownloadManager.Request req = new DownloadManager.Request(Uri.parse(url));
                    req.setMimeType("application/vnd.android.package-archive");
                    req.setTitle("下载更新安装包");
                    String fname = sanitizeDownloadName(Uri.parse(url).getLastPathSegment());
                    req.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, fname);
                    req.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
                    prepareAndEnqueue(url, req);
                } catch (Exception ignored) {
                }
            }
        });
    }

    private void injectAppInfo() {
        try {
            PackageInfo pi = getPackageManager().getPackageInfo(getPackageName(), 0);
            String js = "window.__APP_INFO__={code:" + pi.versionCode + ",name:\""
                    + escapeJs(pi.versionName) + "\"};";
            webView.evaluateJavascript(js, null);
        } catch (Exception ignored) {
        }
    }

    /** 转义版本名内的 JS 字符串特殊字符，避免拼进内联脚本时破坏引号/注入。 */
    private static String escapeJs(String s) {
        if (s == null) return "";
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            switch (c) {
                case '\\': sb.append("\\\\"); break;
                case '"': sb.append("\\\""); break;
                case '\'': sb.append("\\'"); break;
                case '\n': sb.append("\\n"); break;
                case '\r': sb.append("\\r"); break;
                case '\t': sb.append("\\t"); break;
                default:
                    if (c < 0x20) sb.append(String.format("\\u%04x", (int) c));
                    else sb.append(c);
            }
        }
        return sb.toString();
    }

    private void enterWeb() {
        if (isFinishing()) return;
        initWebView();
        setContentView(webView);
        String page = getIntent().getStringExtra("page");
        String url = "file:///android_asset/" + (isSafeAssetPage(page) ? page : "index.html");
        webView.loadUrl(url);
        showFinalNotice();
    }

    /* ---------- 首次进入版本说明弹窗 ---------- */

    private void showFinalNotice() {
        if (finalNoticeShown || isFinishing()) return;
        finalNoticeShown = true;
        final SharedPreferences sp = getSharedPreferences(PREF_FINAL_NOTICE, MODE_PRIVATE);
        if (sp.getBoolean(KEY_HIDE_FINAL_NOTICE, false)) return;

        float d = getResources().getDisplayMetrics().density;
        int pad = (int) (20 * d);

        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setPadding(pad, (int) (4 * d), pad, 0);

        TextView msg = new TextView(this);
        msg.setTextSize(14);
        msg.setTextColor(0xFF3E463C);
        msg.setLineSpacing(4 * d, 1.0f);
        msg.setText("七款离线加载动画、检查更新与安装包完整性校验均已内置；应用保持本地离线运行，后续按需维护更新。");
        box.addView(msg);

        final CheckBox cb = new CheckBox(this);
        cb.setText("不再提示");
        cb.setTextSize(12);
        cb.setTextColor(0xFF63695D);
        LinearLayout.LayoutParams cbLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        cbLp.topMargin = (int) (10 * d);
        box.addView(cb, cbLp);

        new AlertDialog.Builder(this)
                .setTitle("版本说明")
                .setView(box)
                .setPositiveButton("我知道了", new DialogInterface.OnClickListener() {
                    @Override
                    public void onClick(DialogInterface dialog, int which) {
                        if (cb.isChecked()) {
                            sp.edit().putBoolean(KEY_HIDE_FINAL_NOTICE, true).apply();
                        }
                    }
                })
                .setNegativeButton("查看关于", new DialogInterface.OnClickListener() {
                    @Override
                    public void onClick(DialogInterface dialog, int which) {
                        if (webView != null) {
                            webView.evaluateJavascript(
                                    "(function(){var t=document.querySelector('.tab[data-view=\"about\"]');"
                                            + "if(t)t.click();window.scrollTo(0,0);})()", null);
                        }
                    }
                })
                .show();
    }

    /* ---------- 更新包完整性校验 ---------- */

    private void registerDownloadReceiver() {
        downloadReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                long id = intent.getLongExtra(DownloadManager.EXTRA_DOWNLOAD_ID, -1);
                if (id != pendingDownloadId) return;
                verifyDownload(id);
            }
        };
        IntentFilter filter = new IntentFilter(DownloadManager.ACTION_DOWNLOAD_COMPLETE);
        if (android.os.Build.VERSION.SDK_INT >= 33) {
            registerReceiver(downloadReceiver, filter, Context.RECEIVER_NOT_EXPORTED);
        } else {
            registerReceiver(downloadReceiver, filter);
        }
    }

    /**
     * 先在子线程拉取 version.json 填好期望值（sha256/size），就绪后再回主线程入队下载，
     * 消除「下载完成早于期望值返回」导致校验被跳过的竞态；期望值获取失败则不入队。
     */
    private void prepareAndEnqueue(final String apkUrl, final DownloadManager.Request req) {
        new Thread(new Runnable() {
            @Override
            public void run() {
                // 每次下载前先清掉上一包的残留期望值与待校验 id，避免跨请求错配
                expectedSha = null;
                expectedSize = -1;
                pendingDownloadId = -1;
                fetchExpectations(apkUrl);
                final boolean ready = expectedSha != null && !expectedSha.isEmpty();
                new Handler(Looper.getMainLooper()).post(new Runnable() {
                    @Override
                    public void run() {
                        if (!ready) {
                            Toast.makeText(MainActivity.this, "更新校验信息获取失败，未下载", Toast.LENGTH_LONG).show();
                            return;
                        }
                        DownloadManager dm = (DownloadManager) getSystemService(DOWNLOAD_SERVICE);
                        if (dm != null) pendingDownloadId = dm.enqueue(req);
                    }
                });
            }
        }).start();
    }

    private void fetchExpectations(final String apkUrl) {
        expectedSha = null;
        expectedSize = -1;
        HttpURLConnection conn = null;
        InputStream is = null;
        try {
            int slash = apkUrl.lastIndexOf('/');
            String base = slash >= 0 ? apkUrl.substring(0, slash + 1) : apkUrl;
            URL u = new URL(base + "version.json");
            conn = (HttpURLConnection) u.openConnection();
            conn.setConnectTimeout(10000);
            conn.setReadTimeout(10000);
            is = conn.getInputStream();
            StringBuilder sb = new StringBuilder();
            byte[] buf = new byte[4096];
            int n;
            while ((n = is.read(buf)) > 0) sb.append(new String(buf, 0, n, "UTF-8"));
            JSONObject j = new JSONObject(sb.toString());
            String fname = Uri.parse(apkUrl).getLastPathSegment();
            if (fname.equals(j.optString("apk"))) {
                expectedSha = j.optString("sha256", "");
                expectedSize = j.optLong("size", -1);
            }
        } catch (Exception ignored) {
            // 拉取失败必须清空，禁止沿用旧包期望值去校验新包
            expectedSha = null;
            expectedSize = -1;
        } finally {
            if (is != null) {
                try { is.close(); } catch (Exception ignored) {}
            }
            if (conn != null) conn.disconnect();
        }
    }

    private void verifyDownload(long id) {
        DownloadManager dm = (DownloadManager) getSystemService(DOWNLOAD_SERVICE);
        if (dm == null) return;
        Cursor c = dm.query(new DownloadManager.Query().setFilterById(id));
        try {
            if (!c.moveToFirst()) return;
            int status = c.getInt(c.getColumnIndex(DownloadManager.COLUMN_STATUS));
            if (status != DownloadManager.STATUS_SUCCESSFUL) return;
            String path = c.getString(c.getColumnIndex(DownloadManager.COLUMN_LOCAL_FILENAME));
            if (path == null) return;
            File f = new File(path);
            if (expectedSha == null || expectedSha.isEmpty()) {
                // 无期望值不放行：删除安装包并提示，避免跳过完整性校验
                dm.remove(id);
                if (f.exists()) f.delete();
                Toast.makeText(this, "校验信息缺失，安装包已删除", Toast.LENGTH_LONG).show();
                return;
            }
            String actual = sha256File(f);
            boolean ok = actual != null && actual.equalsIgnoreCase(expectedSha);
            if (expectedSize > 0 && f.length() != expectedSize) ok = false;
            if (!ok) {
                dm.remove(id);
                if (f.exists()) f.delete();
                Toast.makeText(this, "安装包校验失败，已删除", Toast.LENGTH_LONG).show();
            }
        } finally {
            c.close();
        }
    }

    /** 仅允许已知本地 asset 页（字母数字/下划线/短横线 + .html），拒绝目录穿越与绝对路径。 */
    private static boolean isSafeAssetPage(String page) {
        if (page == null || page.isEmpty()) return false;
        if (page.contains("..") || page.contains("/") || page.contains("\\") || page.contains(":")) return false;
        return page.matches("[A-Za-z0-9_-]+\\.html");
    }

    /** 净化下载文件名：剔除路径分隔符与空字节，异常时回退通用名。 */
    private static String sanitizeDownloadName(String name) {
        if (name == null) return "update.apk";
        name = name.replaceAll("[\\\\/\\x00]", "_");
        if (name.equals(".") || name.equals("..") || name.isEmpty()) return "update.apk";
        return name;
    }

    private static String sha256File(File f) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            try (FileInputStream fis = new FileInputStream(f)) {
                byte[] buf = new byte[8192];
                int n;
                while ((n = fis.read(buf)) > 0) md.update(buf, 0, n);
            }
            byte[] d = md.digest();
            StringBuilder sb = new StringBuilder();
            for (byte b : d) sb.append(String.format("%02x", b));
            return sb.toString();
        } catch (Exception e) {
            return null;
        }
    }

    @Override
    public boolean onKeyDown(int keyCode, KeyEvent event) {
        if (keyCode == KeyEvent.KEYCODE_BACK && webView != null && webView.canGoBack()) {
            webView.goBack();
            return true;
        }
        return super.onKeyDown(keyCode, event);
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        if (webView != null) {
            webView.saveState(outState);
        }
    }

    @Override
    protected void onDestroy() {
        if (downloadReceiver != null) {
            try { unregisterReceiver(downloadReceiver); } catch (Exception ignored) {}
            downloadReceiver = null;
        }
        if (webView != null) {
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}
