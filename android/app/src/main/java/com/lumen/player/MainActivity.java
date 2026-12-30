package com.lumen.player;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ContentResolver;
import android.content.Intent;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.media.MediaMetadataRetriever;
import android.net.Uri;
import android.os.Bundle;
import android.provider.OpenableColumns;
import android.webkit.JavascriptInterface;
import android.webkit.JsPromptResult;
import android.webkit.JsResult;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.EditText;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;

/**
 * Lumen — pembungkus WebView ringan.
 * Aset web ada di app/src/main/assets; pemilih lagu memakai penyedia file sistem
 * lalu menyalinnya ke direktori privat aplikasi, jadi musik tetap 100% offline.
 */
public class MainActivity extends Activity {

    private WebView web;
    private SharedPreferences prefs;
    private static final int REQ_PICK = 101;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        prefs = getSharedPreferences("lumen", MODE_PRIVATE);
        web = new WebView(this);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(true);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);

        web.setWebViewClient(new WebViewClient());
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onJsConfirm(WebView view, String url, String message, JsResult result) {
                new AlertDialog.Builder(MainActivity.this)
                        .setMessage(message)
                        .setCancelable(false)
                        .setPositiveButton("Ya", (d, w) -> result.confirm())
                        .setNegativeButton("Batal", (d, w) -> result.cancel())
                        .show();
                return true;
            }

            @Override
            public boolean onJsAlert(WebView view, String url, String message, JsResult result) {
                new AlertDialog.Builder(MainActivity.this)
                        .setMessage(message)
                        .setCancelable(false)
                        .setPositiveButton("OK", (d, w) -> result.confirm())
                        .show();
                return true;
            }

            @Override
            public boolean onJsPrompt(WebView view, String url, String message,
                                      String defaultValue, final JsPromptResult result) {
                final EditText input = new EditText(MainActivity.this);
                input.setInputType(android.text.InputType.TYPE_CLASS_NUMBER);
                if (defaultValue != null) input.setText(defaultValue);
                new AlertDialog.Builder(MainActivity.this)
                        .setMessage(message)
                        .setView(input)
                        .setCancelable(false)
                        .setPositiveButton("OK", (d, w) -> result.confirm(input.getText().toString()))
                        .setNegativeButton("Batal", (d, w) -> result.cancel())
                        .show();
                return true;
            }
        });
        web.addJavascriptInterface(new NativeBridge(), "LumenNative");
        web.setKeepScreenOn(true);

        setContentView(web);
        try {
            web.loadUrl("file:///android_asset/index.html");
        } catch (Exception ignored) {
        }
    }

    private void safeEval(String js) {
        if (web == null || js == null) return;
        try {
            web.evaluateJavascript(js, null);
        } catch (Exception ignored) {
        }
    }

    @Override
    protected void onDestroy() {
        if (web != null) {
            try {
                web.removeJavascriptInterface("LumenNative");
                web.stopLoading();
                web.destroy();
            } catch (Exception ignored) {
            }
            web = null;
        }
        super.onDestroy();
    }

    @Override
    public void onBackPressed() {
        if (web != null && web.canGoBack()) {
            web.goBack();
        } else {
            super.onBackPressed();
        }
    }

    /** Jembatan ke JavaScript: dipanggil dari tombol "File" di halaman. */
    public class NativeBridge {

        @JavascriptInterface
        public void pickAudio() {
            runOnUiThread(() -> {
                Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType("audio/*");
                i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                try {
                    startActivityForResult(Intent.createChooser(i, "Pilih lagu"), REQ_PICK);
                } catch (Exception ignored) {
                }
            });
        }

        @JavascriptInterface
        public String loadPlaylist() {
            return prefs.getString("playlist", "[]");
        }

        @JavascriptInterface
        public void savePlaylist(String json) {
            runOnUiThread(() -> prefs.edit()
                    .putString("playlist", json == null ? "[]" : json)
                    .apply());
        }

        @JavascriptInterface
        public void removeFile(String path) {
            runOnUiThread(() -> {
                if (path != null) {
                    File f = new File(path);
                    if (f.exists()) f.delete();
                }
            });
        }

        @JavascriptInterface
        public void clearCache() {
            runOnUiThread(() -> {
                File dir = new File(getFilesDir(), "lumen");
                if (dir.exists() && dir.listFiles() != null) {
                    for (File f : dir.listFiles()) f.delete();
                }
                prefs.edit().remove("playlist").apply();
            });
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode != REQ_PICK || resultCode != RESULT_OK || data == null) return;
        try {
            JSONArray out = new JSONArray();
            File dir = new File(getFilesDir(), "lumen");
            dir.mkdirs();
            int idx = 0;
            if (data.getClipData() != null) {
                int n = data.getClipData().getItemCount();
                for (int i = 0; i < n; i++) {
                    Uri uri = data.getClipData().getItemAt(i).getUri();
                    JSONObject o = ingest(uri, dir, idx++);
                    if (o != null) out.put(o);
                }
            } else if (data.getData() != null) {
                JSONObject o = ingest(data.getData(), dir, idx++);
                if (o != null) out.put(o);
            }
            safeEval("window.lumenOnPicked && window.lumenOnPicked(" + out.toString() + ");");
        } catch (Exception e) {
            safeEval("window.lumenOnPicked && window.lumenOnPicked([]);");
        }
    }

    private JSONObject ingest(Uri uri, File dir, int idx) {
        InputStream in = null;
        FileOutputStream fos = null;
        try {
            String name = queryName(uri);
            if (name == null || name.isEmpty()) name = "lagu-" + idx + ".mp3";
            String safe = name.replaceAll("[^A-Za-z0-9._-]", "_");
            File dst = new File(dir, idx + "_" + safe);

            ContentResolver cr = getContentResolver();
            in = cr.openInputStream(uri);
            if (in == null) return null;
            fos = new FileOutputStream(dst);
            byte[] buf = new byte[64 * 1024];
            int r;
            while ((r = in.read(buf)) != -1) fos.write(buf, 0, r);

            long durMs = 0;
            try {
                MediaMetadataRetriever mmr = new MediaMetadataRetriever();
                mmr.setDataSource(this, uri);
                String d = mmr.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION);
                if (d != null) durMs = Long.parseLong(d);
                mmr.release();
            } catch (Exception ignored) {
            }

            JSONObject o = new JSONObject();
            o.put("name", name);
            o.put("path", dst.getAbsolutePath());
            o.put("durationMs", durMs);
            return o;
        } catch (Exception e) {
            return null;
        } finally {
            try { if (in != null) in.close(); } catch (Exception ignored) {}
            try { if (fos != null) fos.close(); } catch (Exception ignored) {}
        }
    }

    private String queryName(Uri uri) {
        Cursor c = null;
        try {
            c = getContentResolver().query(uri, null, null, null, null);
            if (c != null && c.moveToFirst()) {
                int i = c.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                if (i >= 0) return c.getString(i);
            }
        } catch (Exception ignored) {
        } finally {
            if (c != null) c.close();
        }
        return null;
    }
}
