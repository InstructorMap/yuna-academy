package org.godotengine.godot;
import android.app.Activity;
import android.content.Intent;
import android.os.*;
import android.speech.*;
import java.util.ArrayList;
import java.util.concurrent.atomic.AtomicReference;

public final class AcsaSpeech implements RecognitionListener {
    private static final AtomicReference<String> result = new AtomicReference<>("");
    private static AcsaSpeech current;
    private SpeechRecognizer recognizer;
    public static String poll(){return result.getAndSet("");}
    public static void stop(){
        new Handler(Looper.getMainLooper()).post(()->{
            if(current!=null) current.finish("");
            result.set("");
        });
    }
    public static void listen(Activity activity){
        activity.runOnUiThread(()->{
            if(current!=null || activity.isFinishing()) return;
            result.set("");
            AcsaSpeech s=current=new AcsaSpeech();
            try {
                if(Build.VERSION.SDK_INT<31 || !SpeechRecognizer.isOnDeviceRecognitionAvailable(activity)){
                    s.finish("#local");return;
                }
                s.recognizer=SpeechRecognizer.createOnDeviceSpeechRecognizer(activity);
                s.recognizer.setRecognitionListener(s);
                Intent i=new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
                i.putExtra(RecognizerIntent.EXTRA_LANGUAGE,"es-AR");
                i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL,RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
                i.putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE,true);
                s.recognizer.startListening(i);
            }catch(Exception e){s.finish("#local");}
        });
    }
    private void finish(String text){
        if(current!=this)return;
        current=null;
        if(recognizer!=null)recognizer.destroy();
        result.set(text);
    }
    public void onResults(Bundle b){
        ArrayList<String> lines=b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
        finish(lines==null || lines.isEmpty()?"#retry":lines.get(0));
    }
    public void onError(int e){finish(e==6||e==7?"#retry":"#error"+e);}
    public void onReadyForSpeech(Bundle b){}
    public void onBeginningOfSpeech(){}
    public void onRmsChanged(float v){}
    public void onBufferReceived(byte[] b){}
    public void onEndOfSpeech(){}
    public void onPartialResults(Bundle b){}
    public void onEvent(int i,Bundle b){}
}
