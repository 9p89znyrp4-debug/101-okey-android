package com.okey101.app;

import android.app.Activity;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import com.google.firebase.FirebaseApp;
import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.database.*;
import com.google.firebase.functions.FirebaseFunctions;
import com.google.firebase.functions.FirebaseFunctionsException;
import org.json.*;
import java.util.*;

final class OnlineBridge {
    private final Activity activity;
    private final WebView web;
    private DatabaseReference ref, connection;
    private ValueEventListener listener, connectionListener;
    private boolean destroyed;
    private int generation;
    OnlineBridge(Activity a, WebView w){activity=a;web=w;}

    private void send(String method,String... args){
        activity.runOnUiThread(()->{
            if(destroyed)return;
            StringJoiner json=new StringJoiner(",");
            for(String arg:args)json.add(JSONObject.quote(arg==null?"":arg));
            web.evaluateJavascript("window."+method+" && window."+method+"("+json+")",null);
        });
    }
    private String error(Exception e){
        if(e instanceof FirebaseFunctionsException){
            FirebaseFunctionsException x=(FirebaseFunctionsException)e;
            if(x.getCode()==FirebaseFunctionsException.Code.NOT_FOUND)
                return "Oda veya sunucu bulunamadı. Oda kodunu ve okeyRoom dağıtımını kontrol et.";
            if(x.getCode()==FirebaseFunctionsException.Code.UNAVAILABLE || x.getCode()==FirebaseFunctionsException.Code.DEADLINE_EXCEEDED)
                return "Bağlantı kesildi. İnterneti kontrol edip tekrar dene.";
        }
        String v=e==null?null:e.getMessage();
        return v==null||v.isEmpty()?"Çevrimiçi işlem başarısız. Firebase ayarlarını kontrol et.":v;
    }
    private boolean configured(){
        return !FirebaseApp.getApps(activity).isEmpty();
    }
    @JavascriptInterface public String versionName() {
        return BuildConfig.VERSION_NAME;
    }
    @JavascriptInterface public void request(String token,String input){
        if(token==null||!token.matches("[a-zA-Z0-9-]{1,80}")||input==null||input.length()>6000)return;
        activity.runOnUiThread(()->{
            if(destroyed)return;
            if(!configured()){send("onlineReply",token,"","Firebase bağlı değil. google-services.json ve sunucu kurulumu gerekiyor.");return;}
            try{
                JSONObject object=new JSONObject(input);
                Map<String,Object> data=map(object);
                FirebaseAuth auth=FirebaseAuth.getInstance();
                Runnable call=()->{
                    if(destroyed)return;
                    FirebaseFunctions.getInstance("europe-west1").getHttpsCallable("okeyRoom").call(data)
                      .addOnSuccessListener(r->{
                          Object result=r.getData();
                          if(result instanceof Map)send("onlineReply",token,new JSONObject((Map<?,?>)result).toString(),"");
                          else send("onlineReply",token,"","Sunucudan geçersiz yanıt geldi.");
                      })
                      .addOnFailureListener(e->send("onlineReply",token,"",error(e)));
                };
                if(auth.getCurrentUser()!=null)call.run();
                else auth.signInAnonymously().addOnSuccessListener(r->call.run())
                    .addOnFailureListener(e->send("onlineReply",token,"","Anonim giriş tamamlanamadı. "+error(e)));
            }catch(Exception e){send("onlineReply",token,"",error(e));}
        });
    }
    private static Object value(Object o)throws JSONException{
        if(o==JSONObject.NULL)return null;
        if(o instanceof JSONObject)return map((JSONObject)o);
        if(o instanceof JSONArray){
            JSONArray a=(JSONArray)o;List<Object> l=new ArrayList<>();
            for(int i=0;i<a.length();i++)l.add(value(a.get(i)));return l;
        }
        return o;
    }
    private static Map<String,Object> map(JSONObject o)throws JSONException{
        Map<String,Object> result=new HashMap<>();
        Iterator<String> it=o.keys();while(it.hasNext()){String k=it.next();result.put(k,value(o.get(k)));}return result;
    }
    @JavascriptInterface public void watch(String code,String tag){
        if(code==null||!code.matches("[0-9]{6}")||tag==null||!tag.matches("[a-zA-Z0-9-]{1,80}"))return;
        activity.runOnUiThread(()->{
            detach();
            if(destroyed||!configured())return;
            try{
                if(FirebaseAuth.getInstance().getCurrentUser()==null)return;
                String uid=FirebaseAuth.getInstance().getCurrentUser().getUid();
                int gen=generation;
                FirebaseDatabase db=FirebaseDatabase.getInstance();
                ref=db.getReference("okeyRooms").child(code).child("views").child(uid);
                listener=new ValueEventListener(){
                    public void onDataChange(DataSnapshot s){
                        if(gen!=generation)return;
                        String v=s.getValue(String.class);
                        if(v!=null)send("onlineUpdate",tag,v);
                    }
                    public void onCancelled(DatabaseError e){
                        if(gen==generation)send("onlineStatus",tag,"Masa bağlantısı kesildi. Yeniden bağlan.");
                    }
                };
                ref.addValueEventListener(listener);
                connection=db.getReference(".info/connected");
                connectionListener=new ValueEventListener(){
                    public void onDataChange(DataSnapshot s){
                        if(gen==generation)send("onlineStatus",tag,Boolean.TRUE.equals(s.getValue(Boolean.class))?"":"Bağlantı bekleniyor…");
                    }
                    public void onCancelled(DatabaseError e){}
                };
                connection.addValueEventListener(connectionListener);
            }catch(Exception e){send("onlineStatus",tag,error(e));}
        });
    }
    @JavascriptInterface public void unwatch(){activity.runOnUiThread(this::detach);}
    @JavascriptInterface public void share(String code){
        if(code==null||!code.matches("[0-9]{6}"))return;
        activity.runOnUiThread(()->{
            android.content.Intent intent=new android.content.Intent(android.content.Intent.ACTION_SEND);
            intent.setType("text/plain");
            intent.putExtra(android.content.Intent.EXTRA_TEXT,"OKEY Furkan masama katıl! Oda kodu: "+code);
            activity.startActivity(android.content.Intent.createChooser(intent,"Oda daveti"));
        });
    }
    private void detach(){
        generation++;
        if(ref!=null&&listener!=null)ref.removeEventListener(listener);
        if(connection!=null&&connectionListener!=null)connection.removeEventListener(connectionListener);
        ref=null;listener=null;connection=null;connectionListener=null;
    }
    void destroy(){destroyed=true;detach();}
}
