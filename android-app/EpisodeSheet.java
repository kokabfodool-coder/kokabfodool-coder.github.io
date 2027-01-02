package com.kokabfodool.shell;

import android.app.Activity;
import android.content.Intent;
import android.graphics.*;
import android.graphics.pdf.PdfDocument;
import android.net.Uri;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.ParcelFileDescriptor;
import android.print.*;
import android.text.*;
import java.io.*;

/** One local A4 lesson. Only public text is accepted, never a file path or child input. */
final class EpisodeSheet {
    static void open(Activity activity, String here, Uri uri) {
        String id=uri.getQueryParameter("id");
        if (id==null || !id.matches("[A-Za-z0-9_-]{11}") || here==null ||
            !here.matches("https://appassets[.]androidplatform[.]net/(en/)?play-app/#v5-lesson-"+id)) return;
        String[] fields={"title","prompt","first","second","think","activity"};
        String[] values=new String[fields.length];
        for(int i=0;i<fields.length;i++){
            String s=uri.getQueryParameter(fields[i]);
            if (s==null || s.trim().isEmpty() || s.length()>600 || s.contains("<") || s.contains(">")) return;
            values[i]=s.replaceAll("[\\p{Cntrl}\\p{Zl}\\p{Zp}]+"," ").trim();
        }
        activity.startActivity(new Intent(activity,WorksheetActivity.class)
                .putExtra("episodeSheet",values).putExtra("arabic",!here.contains("/en/")));
    }

    private final boolean ar;
    private final Canvas c;
    private final Paint paint=new Paint(Paint.ANTI_ALIAS_FLAG);
    private static final int PURPLE=0xff582c97, INK=0xff2e234d, GREEN=0xff07655e, LINE=0xffcec6e4;
    private int y=0;
    private EpisodeSheet(Canvas canvas,boolean arabic){c=canvas;ar=arabic;}
    private String t(String a,String en){return ar?a:en;}
    private void box(int left,int top,int right,int bottom,int color,boolean fill){
        paint.setStyle(fill?Paint.Style.FILL:Paint.Style.STROKE);
        paint.setStrokeWidth(1.4f);paint.setColor(color);
        c.drawRoundRect(left,top,right,bottom,11,11,paint);
    }
    private void text(String value,int x,int width,float size,int color,boolean bold){
        TextPaint p=new TextPaint(Paint.ANTI_ALIAS_FLAG);
        p.setTextSize(size);p.setColor(color);p.setFakeBoldText(bold);
        StaticLayout layout=StaticLayout.Builder.obtain(value,0,value.length(),p,width)
                .setAlignment(Layout.Alignment.ALIGN_NORMAL)
                .setTextDirection(ar?TextDirectionHeuristics.RTL:TextDirectionHeuristics.LTR)
                .setIncludePad(true).build();
        if(c!=null){c.save();c.translate(x,y);layout.draw(c);c.restore();}
        y+=layout.getHeight()+5;
    }
    private void option(String value,float size){
        if(c!=null){
            paint.setStyle(Paint.Style.STROKE);paint.setColor(PURPLE);paint.setStrokeWidth(1.5f);
            c.drawCircle(ar?545:50,y+size,6,paint);
        }
        text(value,ar?40:70,485,size,INK,false);
    }
    private int contents(String[] values,float size){
        y=35;
        text(t("كوكب فضول   /   ورقة الحلقة","Kokab Fodool   /   Episode worksheet"),40,515,13,PURPLE,true);
        text(values[0],40,515,size+3,INK,true);
        y+=9;
        text(t("١    ضع دائرة حول الإجابة الصحيحة","1    Circle the correct answer"),40,515,14,GREEN,true);
        text(values[1],40,515,size,INK,true);
        option(values[2],size);option(values[3],size);
        y+=10;
        text(t("٢    فكّر واكتب أو ارسم","2    Think, write or draw"),40,515,14,GREEN,true);
        text(values[4],40,515,size,INK,false);
        if(c!=null){
            paint.setColor(LINE);paint.setStrokeWidth(1);
            for(int i=1;i<=2;i++)c.drawLine(40,y+i*27,555,y+i*27,paint);
        }
        y+=74;
        text(t("٣    نشاط الحلقة","3    Episode activity"),40,515,14,GREEN,true);
        text(values[5],40,515,size,INK,false);
        return y;
    }
    static void write(File file,boolean ar,String[] values) throws IOException{
        float size=17;
        while(size>9 && new EpisodeSheet(null,ar).contents(values,size)>662) size--;
        PdfDocument doc=new PdfDocument();
        try(FileOutputStream out=new FileOutputStream(file)){
            PdfDocument.Page page=doc.startPage(new PdfDocument.PageInfo.Builder(595,842,1).create());
            try{
                Canvas canvas=page.getCanvas();
                EpisodeSheet sheet=new EpisodeSheet(canvas,ar);
                sheet.box(40,25,555,28,PURPLE,true);
                int bottom=new EpisodeSheet(null,ar).contents(values,size);
                float scale=Math.min(1f,665f/bottom);
                canvas.save();canvas.scale(1,scale);sheet.contents(values,size);canvas.restore();
                sheet.box(40,Math.round(bottom*scale)+8,555,795,LINE,false);
                sheet.y=800;
                sheet.text("kokabfodool.com",40,515,11,PURPLE,true);
            }finally{doc.finishPage(page);}
            doc.writeTo(out);
        }finally{doc.close();}
    }
    static void print(Activity activity,File file){
        PrintManager manager=(PrintManager)activity.getSystemService(Activity.PRINT_SERVICE);
        if(manager==null || file==null)return;
        manager.print("Kokab Fodool",new PrintDocumentAdapter(){
            @Override public void onLayout(PrintAttributes oldAttrs,PrintAttributes newAttrs,CancellationSignal cancel,
                    LayoutResultCallback callback,Bundle extras){
                if(cancel.isCanceled()){callback.onLayoutCancelled();return;}
                callback.onLayoutFinished(new PrintDocumentInfo.Builder("Kokab-Fodool.pdf")
                        .setContentType(PrintDocumentInfo.CONTENT_TYPE_DOCUMENT).setPageCount(1).build(),false);
            }
            @Override public void onWrite(PageRange[] pages,ParcelFileDescriptor target,CancellationSignal cancel,WriteResultCallback callback){
                new Thread(()->{
                    try(FileInputStream input=new FileInputStream(file);
                        OutputStream output=new ParcelFileDescriptor.AutoCloseOutputStream(target)){
                        byte[] buffer=new byte[8192];int count;
                        while(!cancel.isCanceled() && (count=input.read(buffer))!=-1)output.write(buffer,0,count);
                    }catch(IOException e){callback.onWriteFailed(null);return;}
                    if(cancel.isCanceled())callback.onWriteCancelled();
                    else callback.onWriteFinished(new PageRange[]{new PageRange(0,0)});
                },"FudoolSheetPrint").start();
            }
        },new PrintAttributes.Builder().setMediaSize(PrintAttributes.MediaSize.ISO_A4).build());
    }
}
