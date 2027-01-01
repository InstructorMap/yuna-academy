package org.godotengine.godot;
import android.app.Activity;
import android.content.Intent;
import android.os.*;
import android.speech.*;
import java.util.ArrayList;
import java.util.concurrent.atomic.AtomicReference;

public final class AcsaSpeech implements RecognitionListener {
    private static final AtomicReference<String> result = new AtomicReference<>("");
    private static final AtomicReference<String> state = new AtomicReference<>("");
    private static AcsaSpeech current;
    private SpeechRecognizer recognizer;
    public static String poll(){return result.getAndSet("");}
    public static String pollState(){return state.getAndSet("");}
    public static void stop(){
        new Handler(Looper.getMainLooper()).post(()->{
            if(current!=null) current.finish("");
            result.set("");
            state.set("");
        });
    }
    // Network-capable recognizer is only selected after explicit consent in the UI.
    public static void listen(Activity activity, String language, boolean network){
        activity.runOnUiThread(()->{
            if(current!=null || activity.isFinishing()) return;
            result.set("");
            state.set("");
            AcsaSpeech s=current=new AcsaSpeech();
            try {
                if(network){
                    if(!SpeechRecognizer.isRecognitionAvailable(activity)){s.finish("#service");return;}
                    s.recognizer=SpeechRecognizer.createSpeechRecognizer(activity);
                }else{
                    if(Build.VERSION.SDK_INT<31 || !SpeechRecognizer.isOnDeviceRecognitionAvailable(activity)){
                        s.finish("#local");return;
                    }
                    s.recognizer=SpeechRecognizer.createOnDeviceSpeechRecognizer(activity);
                }
                s.recognizer.setRecognitionListener(s);
                Intent i=new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
                i.putExtra(RecognizerIntent.EXTRA_LANGUAGE,language);
                i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL,RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
                i.putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE,!network);
                i.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS,1);
                s.recognizer.startListening(i);
            }catch(SecurityException e){s.finish("#error9");}
            catch(Exception e){s.finish(network?"#service":"#local");}
        });
    }
    private void finish(String text){
        if(current!=this)return;
        current=null;
        state.set("");
        if(recognizer!=null)recognizer.destroy();
        result.set(text);
    }
    public void onResults(Bundle b){
        ArrayList<String> lines=b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
        finish(lines==null || lines.isEmpty()?"#retry":lines.get(0));
    }
    public void onError(int e){finish(e==6||e==7?"#retry":"#error"+e);}
    public void onReadyForSpeech(Bundle b){if(current==this)state.set("ready");}
    public void onBeginningOfSpeech(){if(current==this)state.set("speaking");}
    public void onRmsChanged(float v){}
    public void onBufferReceived(byte[] b){}
    public void onEndOfSpeech(){if(current==this)state.set("processing");}
    public void onPartialResults(Bundle b){}
    public void onEvent(int i,Bundle b){}
}
