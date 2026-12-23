package com.rubezh.game;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.*;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import java.util.regex.*;

/** Full-screen shell around the game's site. The site keeps a copy of itself on the phone, so later starts are quick and work offline. */
public class MainActivity extends Activity {
  static final String HOST = "rubezh-pcft.onrender.com", HOME = "https://" + HOST + "/?app=1";
  WebView web; FrameLayout root; LinearLayout cover; TextView text; ProgressBar bar; Button again; boolean failed; long lastBack; int tries;
  final Handler ui = new Handler(Looper.getMainLooper());

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    if (Build.VERSION.SDK_INT >= 28) { WindowManager.LayoutParams p = getWindow().getAttributes(); p.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES; getWindow().setAttributes(p); }
    setVolumeControlStream(android.media.AudioManager.STREAM_MUSIC);
    root = new FrameLayout(this); root.setBackgroundColor(Color.rgb(38, 24, 28)); setContentView(root); makeWeb(); makeCover(); hideBars(); open();
  }

  void makeWeb() {
    web = new WebView(this); web.setBackgroundColor(Color.rgb(38, 24, 28)); web.setOverScrollMode(View.OVER_SCROLL_NEVER); web.setVerticalScrollBarEnabled(false); web.setLongClickable(false); web.setHapticFeedbackEnabled(false); web.setOnLongClickListener(v -> !(v.findFocus() != null && imeOpen()));
    WebSettings s = web.getSettings(); s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setMediaPlaybackRequiresUserGesture(false); s.setTextZoom(100); s.setSupportZoom(false); s.setAllowFileAccess(false); s.setAllowContentAccess(false); s.setUserAgentString(s.getUserAgentString() + " RubezhApp/1");
    web.setWebChromeClient(new WebChromeClient());
    web.setWebViewClient(new WebViewClient() {
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
        Uri u = r.getUrl(); if (HOST.equals(u.getHost()) && "https".equals(u.getScheme())) return false;
        if ("https".equals(u.getScheme())) try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception e) { }
        return true;
      }
      @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) { if (r.isForMainFrame()) fail(); }
      @Override public void onReceivedHttpError(WebView v, WebResourceRequest r, WebResourceResponse e) { if (r.isForMainFrame() && e.getStatusCode() >= 500) fail(); }
      @Override public void onPageFinished(WebView v, String url) { if (!failed) { tries = 0; cover.animate().alpha(0f).setDuration(300).withEndAction(() -> cover.setVisibility(View.GONE)); } }
      @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { root.removeView(web); web.destroy(); makeWeb(); open(); return true; }
    });
    root.addView(web, 0, new FrameLayout.LayoutParams(-1, -1));
  }

  boolean imeOpen() { return Build.VERSION.SDK_INT >= 30 && root.getRootWindowInsets() != null && root.getRootWindowInsets().isVisible(WindowInsets.Type.ime()); }
  int dp(int v) { return Math.round(v * getResources().getDisplayMetrics().density); }

  void makeCover() {
    cover = new LinearLayout(this); cover.setOrientation(LinearLayout.VERTICAL); cover.setGravity(Gravity.CENTER); cover.setBackgroundColor(Color.rgb(38, 24, 28)); cover.setClickable(true);
    ImageView i = new ImageView(this); i.setImageResource(R.mipmap.ic_launcher); cover.addView(i, new LinearLayout.LayoutParams(dp(96), dp(96)));
    text = new TextView(this); text.setTextColor(Color.rgb(255, 246, 230)); text.setTextSize(17); text.setGravity(Gravity.CENTER); text.setPadding(dp(24), dp(14), dp(24), dp(10)); cover.addView(text);
    bar = new ProgressBar(this); cover.addView(bar, new LinearLayout.LayoutParams(dp(36), dp(36)));
    again = new Button(this); again.setText("Повторить"); again.setOnClickListener(v -> { tries = 0; open(); }); cover.addView(again, new LinearLayout.LayoutParams(-2, -2));
    root.addView(cover, new FrameLayout.LayoutParams(-1, -1));
  }

  void show(String t, boolean busy) { cover.animate().cancel(); cover.setAlpha(1f); cover.setVisibility(View.VISIBLE); text.setText(t); bar.setVisibility(busy ? View.VISIBLE : View.GONE); again.setVisibility(busy ? View.GONE : View.VISIBLE); }

  void open() {
    Matcher m = Pattern.compile("Chrome/(\\d+)").matcher(web.getSettings().getUserAgentString()); if (m.find() && Integer.parseInt(m.group(1)) < 92) { show("Обновите «Android System WebView» в Google Play и откройте игру снова.", false); return; }
    failed = false; show("Загружаю игру…", true); web.loadUrl(HOME); ui.postDelayed(() -> { if (cover.getVisibility() == View.VISIBLE && !failed) text.setText("Сервер просыпается, это займёт около минуты…"); }, 7000);
  }

  void fail() { failed = true; if (++tries < 6) { show("Подключаюсь…", true); ui.postDelayed(this::open, 4000); } else show("Не получилось загрузить игру. Проверьте интернет.", false); }

  void hideBars() {
    if (Build.VERSION.SDK_INT >= 30) { getWindow().setDecorFitsSystemWindows(false); WindowInsetsController c = root.getWindowInsetsController(); if (c != null) { c.hide(WindowInsets.Type.systemBars()); c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE); } }
    else getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
  }

  @Override public void onWindowFocusChanged(boolean f) { super.onWindowFocusChanged(f); if (f) hideBars(); }
  @Override protected void onPause() { super.onPause(); web.onPause(); }
  @Override protected void onResume() { super.onResume(); web.onResume(); hideBars(); }
  @Override protected void onDestroy() { ui.removeCallbacksAndMessages(null); root.removeAllViews(); web.destroy(); super.onDestroy(); }

  @SuppressWarnings("deprecation") @Override public void onBackPressed() { // first press opens the pause menu, a second one leaves
    long t = SystemClock.uptimeMillis(); if (t - lastBack < 2200) { finish(); return; } lastBack = t; web.evaluateJavascript("dispatchEvent(new KeyboardEvent('keydown',{code:'KeyP'}))", null); Toast.makeText(this, "Нажмите ещё раз, чтобы выйти", Toast.LENGTH_SHORT).show();
  }
}
