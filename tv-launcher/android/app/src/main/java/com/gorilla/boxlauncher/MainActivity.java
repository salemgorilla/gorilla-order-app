package com.gorilla.boxlauncher;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import java.util.List;
import android.os.Bundle;
import android.view.KeyEvent;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

public class MainActivity extends Activity {
    private static final String HOME_PAGE = "file:///android_asset/index.html";
    private WebView web;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        web = new WebView(this);
        setContentView(web);
        web.setBackgroundColor(0xFF000000);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);

        // The page calls Launcher.open(url) to start an app.
        web.addJavascriptInterface(new Object() {
            @JavascriptInterface
            public void open(final String url) {
                runOnUiThread(new Runnable() {
                    @Override public void run() {
                        if (!handleUrl(url)) web.loadUrl(url);
                    }
                });
            }
        }, "Launcher");

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                return handleUrl(req.getUrl().toString());
            }
        });

        web.loadUrl(HOME_PAGE);
        web.requestFocus();
        hideSystemBars();
    }

    private boolean onHomePage() {
        String u = web.getUrl();
        return u != null && u.startsWith("file:///android_asset");
    }

    /** intent:// links start native apps / settings screens; everything else stays in the WebView. */
    private boolean handleUrl(String url) {
        if (url.startsWith("app:")) {              // "app:Blue VOD" = find the installed app by its name
            String wanted = url.substring(4);
            if (!launchByLabel(wanted)) {
                Toast.makeText(this, "Can't find \"" + wanted + "\" on this box", Toast.LENGTH_LONG).show();
            }
            return true;
        }
        if (!url.startsWith("intent:")) return false;
        try {
            Intent i = Intent.parseUri(url, Intent.URI_INTENT_SCHEME);
            Intent launch;
            // Package-only link (no explicit action): open that app's main screen.
            if (i.getPackage() != null && !url.contains("action=")) {
                launch = getPackageManager().getLeanbackLaunchIntentForPackage(i.getPackage());
                if (launch == null) launch = getPackageManager().getLaunchIntentForPackage(i.getPackage());
            } else {
                launch = i;
            }
            if (launch == null) throw new IllegalStateException("not installed");
            launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(launch);
        } catch (Exception e) {
            Toast.makeText(this, "Can't open that on this device", Toast.LENGTH_SHORT).show();
        }
        return true;
    }

    private static String norm(String s) { return s.toLowerCase().replaceAll("[^a-z0-9]", ""); }

    /** Start the installed app whose name contains the given text (spaces and case ignored). */
    private boolean launchByLabel(String wanted) {
        String w = norm(wanted);
        PackageManager pm = getPackageManager();
        String[] cats = { Intent.CATEGORY_LEANBACK_LAUNCHER, Intent.CATEGORY_LAUNCHER };
        for (String cat : cats) {
            Intent q = new Intent(Intent.ACTION_MAIN).addCategory(cat);
            List<ResolveInfo> apps = pm.queryIntentActivities(q, 0);
            for (ResolveInfo ri : apps) {
                if (norm(ri.loadLabel(pm).toString()).contains(w)) {
                    Intent go = new Intent(Intent.ACTION_MAIN).addCategory(cat);
                    go.setClassName(ri.activityInfo.packageName, ri.activityInfo.name);
                    go.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    try { startActivity(go); return true; } catch (Exception ignored) { }
                }
            }
        }
        return false;
    }

    /** Read the remote ourselves so it works on any WebView version. */
    @Override
    public boolean dispatchKeyEvent(KeyEvent e) {
        if (!onHomePage()) return super.dispatchKeyEvent(e);   // other pages keep normal key handling
        String name = null;
        switch (e.getKeyCode()) {
            case KeyEvent.KEYCODE_DPAD_LEFT:   name = "Left"; break;
            case KeyEvent.KEYCODE_DPAD_RIGHT:  name = "Right"; break;
            case KeyEvent.KEYCODE_DPAD_UP:     name = "Up"; break;
            case KeyEvent.KEYCODE_DPAD_DOWN:   name = "Down"; break;
            case KeyEvent.KEYCODE_DPAD_CENTER:
            case KeyEvent.KEYCODE_ENTER:
            case KeyEvent.KEYCODE_NUMPAD_ENTER:
            case KeyEvent.KEYCODE_BUTTON_A:    name = "Enter"; break;
            case KeyEvent.KEYCODE_ESCAPE:
            case KeyEvent.KEYCODE_DEL:         name = "Back"; break;
        }
        if (name == null) return super.dispatchKeyEvent(e);
        if (e.getAction() == KeyEvent.ACTION_DOWN && e.getRepeatCount() == 0) {
            sendKey(name, e.getKeyCode());
        }
        return true;   // swallow both DOWN and UP so the WebView never double-handles it
    }

    private void sendKey(String name, int code) {
        web.evaluateJavascript("window.launcherKey&&launcherKey('" + name + "'," + code + ")", null);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        // Home pressed while already open: go back to the launcher's top row.
        if (!onHomePage()) web.loadUrl(HOME_PAGE); else sendKey("Back", -1);
    }

    @Override
    public void onBackPressed() {
        // A launcher must never exit. Away from the home page, Back returns to it.
        if (!onHomePage()) { if (web.canGoBack()) web.goBack(); else web.loadUrl(HOME_PAGE); }
        else sendKey("Back", KeyEvent.KEYCODE_BACK);
    }

    private void hideSystemBars() {
        getWindow().getDecorView().setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
            | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemBars();
    }
}
