package com.gorilla.boxlauncher;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

public class MainActivity extends Activity {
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

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                return handleUrl(req.getUrl().toString());
            }
        });

        web.loadUrl("file:///android_asset/index.html");
        web.requestFocus();
        hideSystemBars();
    }

    /** intent:// links start native apps / settings screens; everything else stays in the WebView. */
    private boolean handleUrl(String url) {
        if (!url.startsWith("intent:")) return false;
        try {
            Intent i = Intent.parseUri(url, Intent.URI_INTENT_SCHEME);
            Intent launch = null;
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

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        // Home pressed while already open: jump back to the top row.
        sendKey("Escape");
    }

    @Override
    public void onBackPressed() {
        // A launcher must never exit; Back just returns to the top.
        sendKey("Escape");
    }

    private void sendKey(String key) {
        web.evaluateJavascript(
            "window.dispatchEvent(new KeyboardEvent('keydown',{key:'" + key + "'}))", null);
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
