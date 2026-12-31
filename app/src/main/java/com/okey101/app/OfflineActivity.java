package com.okey101.app;

import android.app.Activity;
import android.os.Bundle;
import android.view.View;
import android.webkit.*;
import android.annotation.SuppressLint;
import java.io.*;
import java.util.Collections;

/** Serves bundled assets at a stable local origin. Network loads are disabled in this WebView. */
public final class OfflineActivity extends Activity {
    private WebView game;
    private OnlineBridge online;
    private static final String ROOT = "https://appassets.androidplatform.net/";

    @Override @SuppressLint("SetJavaScriptEnabled")
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        game = new WebView(this);
        game.setBackgroundColor(0xff052722);
        WebSettings settings = game.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setBlockNetworkLoads(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        online = new OnlineBridge(this, game);
        game.addJavascriptInterface(online, "OkeyOnline");
        game.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                return true;
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest req) {
                String path = req.getUrl().getEncodedPath();
                if (req.getUrl().toString().startsWith(ROOT) && path != null && path.startsWith("/")) {
                    String file = path.substring(1);
                    if (file.matches("[a-z0-9_-]+[.](html|css|js|webp|png|ttf)")) {
                        String ext = file.substring(file.lastIndexOf('.') + 1);
                        String mime = ext.equals("ttf") ? "font/ttf" : ext.equals("js") ? "application/javascript" :
                            ext.equals("webp") || ext.equals("png") ? "image/" + ext : "text/" + ext;
                        try {
                            String encoding = mime.startsWith("text/") || ext.equals("js") ? "UTF-8" : null;
                            return new WebResourceResponse(mime, encoding, 200, "OK",
                                Collections.singletonMap("Cache-Control", "no-store"), getAssets().open(file));
                        } catch (IOException ignored) { }
                    }
                }
                return new WebResourceResponse("text/plain", "UTF-8", 404, "Not found",
                    Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
            }
        });
        game.setOnApplyWindowInsetsListener((v, insets) -> {
            if (android.os.Build.VERSION.SDK_INT >= 28 && insets.getDisplayCutout() != null) {
                android.view.DisplayCutout c = insets.getDisplayCutout();
                v.setPadding(c.getSafeInsetLeft(),c.getSafeInsetTop(),c.getSafeInsetRight(),c.getSafeInsetBottom());
            } else v.setPadding(0,0,0,0);
            return insets;
        });
        setContentView(game);
        // The versioned URL bypasses a previously cached page without changing the save-data origin.
        game.loadUrl(ROOT + "index.html?build=" + BuildConfig.VERSION_CODE);
    }

    @Override public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus) getWindow().getDecorView().setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN |
            View.SYSTEM_UI_FLAG_HIDE_NAVIGATION);
    }
    @Override protected void onPause() {
        game.evaluateJavascript("window.pauseGame && pauseGame()", null);
        game.onPause();
        super.onPause();
    }
    @Override protected void onResume() { super.onResume(); game.onResume(); }
    @Override public void onBackPressed() {
        game.evaluateJavascript("window.backGame && backGame()", result -> {
            if (!"true".equals(result)) finish();
        });
    }
    @Override protected void onDestroy() { online.destroy(); game.removeJavascriptInterface("OkeyOnline"); game.destroy(); super.onDestroy(); }
}
