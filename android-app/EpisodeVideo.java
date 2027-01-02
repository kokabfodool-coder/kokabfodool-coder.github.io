package com.kokabfodool.shell;

import android.app.Activity;
import android.graphics.Color;
import android.net.Uri;
import android.webkit.*;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.Toast;
import java.util.Collections;

/** The player never shares the app's native bridge, trusted URL loader or navigation. */
final class EpisodeVideo {
    private final Activity activity;
    private final LinearLayout root;
    private final WebView app;
    private LinearLayout panel;
    private WebView player;
    private String lesson;
    private boolean arabic;

    EpisodeVideo(Activity activity, LinearLayout root, WebView app) {
        this.activity=activity;
        this.root=root;
        this.app=app;
        root.addOnLayoutChangeListener((v,l,t,r,b,ol,ot,or,ob)->{
            if (player!=null && (r-l!=or-ol || b-t!=ob-ot)) resize();
        });
    }
    private int dp(int n) {
        return Math.round(n * activity.getResources().getDisplayMetrics().density);
    }
    private void resize() {
        int w=root.getWidth()-root.getPaddingLeft()-root.getPaddingRight();
        int h=root.getHeight()-root.getPaddingTop()-root.getPaddingBottom();
        boolean side=w>h && w>=dp(550);
        root.setOrientation(side?LinearLayout.HORIZONTAL:LinearLayout.VERTICAL);
        app.setLayoutParams(new LinearLayout.LayoutParams(side?0:-1,side?-1:0,1));
        int height=Math.max(dp(200),Math.min(h*40/100,w*9/16))+dp(44);
        panel.setLayoutParams(new LinearLayout.LayoutParams(side?w*47/100:-1,side?-1:height));
    }
    void open(String id) {
        String current=app.getUrl();
        if(id==null || !id.matches("[A-Za-z0-9_-]{11}") || current==null ||
                !current.matches("https://appassets[.]androidplatform[.]net/(en/)?play-app/#v5-lesson-"+id)) return;
        close();
        lesson=current;
        arabic=!current.contains("/en/");
        String url="https://www.youtube-nocookie.com/embed/"+id+"?playsinline=1";
        panel=new LinearLayout(activity);
        panel.setOrientation(LinearLayout.VERTICAL);
        panel.setBackgroundColor(Color.WHITE);
        Button closeButton=new Button(activity);
        closeButton.setText(arabic?"إغلاق الفيديو  ×":"Close video  ×");
        closeButton.setAllCaps(false);
        closeButton.setTextColor(Color.rgb(78,42,144));
        closeButton.setBackgroundColor(Color.WHITE);
        closeButton.setOnClickListener(v->close());
        player=new WebView(activity);
        player.setBackgroundColor(Color.BLACK);
        WebSettings s=player.getSettings();
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setJavaScriptEnabled(true);
        s.setJavaScriptCanOpenWindowsAutomatically(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setMediaPlaybackRequiresUserGesture(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(player,false);
        player.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest req) {
                Uri to=req.getUrl();
                return !"https".equals(to.getScheme()) || (req.isForMainFrame() && !url.equals(to.toString()));
            }
            @Override public void onReceivedError(WebView v,WebResourceRequest req,WebResourceError e) {
                if(req.isForMainFrame()) fail(v);
            }
            @Override public void onReceivedHttpError(WebView v,WebResourceRequest req,WebResourceResponse res) {
                if(req.isForMainFrame()) fail(v);
            }
            @Override public boolean onRenderProcessGone(WebView v,RenderProcessGoneDetail detail) {
                fail(v);
                return true;
            }
        });
        panel.addView(player,new LinearLayout.LayoutParams(-1,0,1));
        panel.addView(closeButton,new LinearLayout.LayoutParams(-1,dp(44)));
        root.addView(panel,0);
        resize();
        app.evaluateJavascript("window.dispatchEvent(new Event('episode-start'));",null);
        player.loadUrl(url,Collections.singletonMap("Referer","https://"+activity.getPackageName()+"/"));
    }
    private void fail(WebView source) {
        app.post(()->{
            if (source!=player) return;
            close();
            Toast.makeText(activity,arabic?"تعذّر تشغيل المقطع. يمكنك متابعة التمارين.":"Video unavailable. You can still try the exercises.",Toast.LENGTH_SHORT).show();
        });
    }
    void locationChanged(String current) {
        if (lesson!=null && !lesson.equals(current)) close();
    }
    boolean close() {
        if (player==null) return false;
        WebView old=player;
        player=null;
        lesson=null;
        root.removeView(panel);
        panel.removeView(old);
        panel=null;
        old.destroy();
        root.setOrientation(LinearLayout.VERTICAL);
        app.setLayoutParams(new LinearLayout.LayoutParams(-1,0,1));
        app.evaluateJavascript("window.dispatchEvent(new Event('episode-stop'));",null);
        return true;
    }
}
