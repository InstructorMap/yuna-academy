package ar.com.acsaedu.app;

import android.Manifest;
import android.content.Intent;
import android.media.AudioAttributes;
import android.os.Build;
import android.os.Bundle;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.Locale;
import java.util.Set;

@CapacitorPlugin(name="AcsaNativeVoice",permissions={@Permission(alias="microphone",strings={Manifest.permission.RECORD_AUDIO})})
public class AcsaNativeVoice extends Plugin {
 private SpeechRecognizer recognizer;
 private PluginCall recognitionCall, speechCall;
 private TextToSpeech tts;
 private boolean ttsReady, ttsFailed, destroyed;
 private String speechId;
 private void ui(Runnable job){getActivity().runOnUiThread(job);}
 private String id(PluginCall call){return call.getString("requestId","");}
 private void event(String name,PluginCall call,String phase,String text){JSObject out=new JSObject();out.put("id",id(call));out.put("phase",phase);if(text!=null)out.put("text",text);notifyListeners(name,out);}
 private void completeRecognition(String error,String text){
  PluginCall call=recognitionCall;recognitionCall=null;
  if(recognizer!=null){SpeechRecognizer old=recognizer;recognizer=null;try{old.cancel();old.destroy();}catch(RuntimeException ignored){}}
  if(call!=null){JSObject out=new JSObject();if(error!=null)out.put("error",error);else out.put("text",text);call.resolve(out);}
 }
 @PluginMethod public void listen(PluginCall call){ui(()->{
  completeRecognition("aborted",null);recognitionCall=call;
  if(destroyed){completeRecognition("aborted",null);return;}
  if(getPermissionState("microphone")==PermissionState.GRANTED)startRecognition(call);
  else requestPermissionForAlias("microphone",call,"microphoneResult");
 });}
 @PermissionCallback private void microphoneResult(PluginCall call){ui(()->{
  if(recognitionCall!=call)return;
  if(getPermissionState("microphone")==PermissionState.GRANTED)startRecognition(call);else completeRecognition("not-allowed",null);
 });}
 private String first(Bundle b){ArrayList<String> texts=b==null?null:b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);return texts==null||texts.isEmpty()?"":texts.get(0);}
 private String errorCode(int code){switch(code){
  case SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS:return "not-allowed";
  case SpeechRecognizer.ERROR_RECOGNIZER_BUSY:return "busy";
  case SpeechRecognizer.ERROR_AUDIO:return "audio-capture";
  case SpeechRecognizer.ERROR_NETWORK:case SpeechRecognizer.ERROR_NETWORK_TIMEOUT:case SpeechRecognizer.ERROR_SERVER:return "network";
  case SpeechRecognizer.ERROR_NO_MATCH:case SpeechRecognizer.ERROR_SPEECH_TIMEOUT:return "no-speech";
  case SpeechRecognizer.ERROR_LANGUAGE_NOT_SUPPORTED:case SpeechRecognizer.ERROR_LANGUAGE_UNAVAILABLE:return "language-not-supported";
  default:return "service-unavailable";
 }}
 private void startRecognition(PluginCall call){
  if(recognitionCall!=call)return;
  try{
   boolean local=Boolean.TRUE.equals(call.getBoolean("local",false));
   if(local){if(Build.VERSION.SDK_INT<31||!SpeechRecognizer.isOnDeviceRecognitionAvailable(getContext())){completeRecognition("language-not-supported",null);return;}recognizer=SpeechRecognizer.createOnDeviceSpeechRecognizer(getContext());}
   else {if(!SpeechRecognizer.isRecognitionAvailable(getContext())){completeRecognition("service-unavailable",null);return;}recognizer=SpeechRecognizer.createSpeechRecognizer(getContext());}
   SpeechRecognizer current=recognizer;
   current.setRecognitionListener(new RecognitionListener(){
    private boolean valid(){return recognitionCall==call&&recognizer==current;}
    public void onReadyForSpeech(Bundle params){if(valid())event("recognition",call,"ready",null);}
    public void onBeginningOfSpeech(){if(valid())event("recognition",call,"ready",null);}
    private long lastLevel;
    public void onRmsChanged(float rms){
     long now=android.os.SystemClock.elapsedRealtime();
     if(valid()&&Boolean.TRUE.equals(call.getBoolean("meter",false))&&Float.isFinite(rms)&&now-lastLevel>=80){
      lastLevel=now;
      JSObject out=new JSObject();out.put("id",id(call));out.put("phase","level");
      out.put("level",Math.round(100f*Math.max(0f,Math.min(1f,(rms+2f)/14f))));
      notifyListeners("recognition",out);
     }
    }
    public void onBufferReceived(byte[] buffer){}
    public void onEndOfSpeech(){}
    public void onError(int error){if(valid())completeRecognition(errorCode(error),null);}
    public void onResults(Bundle results){if(valid()){String text=first(results);completeRecognition(text.trim().isEmpty()?"no-speech":null,text);}}
    public void onPartialResults(Bundle results){if(valid())event("recognition",call,"partial",first(results));}
    public void onEvent(int type,Bundle params){}
   });
   Intent intent=new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
   intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL,RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
   intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE,"es-AR");
   intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS,true);intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS,1);
   intent.putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE,local);
   current.startListening(intent);
  }catch(RuntimeException e){completeRecognition("service-unavailable",null);}
 }
 private boolean matches(PluginCall actual,PluginCall command){return actual!=null&&id(actual).equals(id(command));}
 @PluginMethod public void stopListening(PluginCall call){ui(()->{if(matches(recognitionCall,call)){if(recognizer!=null){try{recognizer.stopListening();}catch(RuntimeException ignored){completeRecognition("aborted",null);}}else completeRecognition("aborted",null);}call.resolve();});}
 @PluginMethod public void cancelListening(PluginCall call){ui(()->{if(matches(recognitionCall,call))completeRecognition("aborted",null);call.resolve();});}
 private void finishSpeech(String result){PluginCall call=speechCall;speechCall=null;speechId=null;if(call!=null){JSObject out=new JSObject();out.put("result",result);call.resolve(out);}}
 private void cancelSpeechInternal(){finishSpeech("cancelled");if(tts!=null&&ttsReady)tts.stop();}
 private void initVoice(){if(tts!=null||ttsFailed)return;try{tts=new TextToSpeech(getContext(),status->ui(()->{
  if(destroyed)return;
  if(status!=TextToSpeech.SUCCESS){ttsFailed=true;finishSpeech("unavailable");return;}
  ttsReady=true;
  tts.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build());
  tts.setOnUtteranceProgressListener(new UtteranceProgressListener(){
   public void onStart(String utterance){ui(()->{if(utterance.equals(speechId)&&speechCall!=null)event("speech",speechCall,"start",null);});}
   public void onDone(String utterance){ui(()->{if(utterance.equals(speechId))finishSpeech("spoken");});}
   public void onError(String utterance){ui(()->{if(utterance.equals(speechId))finishSpeech("error");});}
   public void onStop(String utterance,boolean interrupted){ui(()->{if(utterance.equals(speechId))finishSpeech("cancelled");});}
  });
  playSpeech();
 }));}catch(RuntimeException e){ttsFailed=true;finishSpeech("unavailable");}}
 private void playSpeech(){
  PluginCall call=speechCall;if(call==null)return;if(ttsFailed){finishSpeech("unavailable");return;}if(!ttsReady)return;
  try{
   Set<Voice> available=tts.getVoices();ArrayList<Voice> voices=new ArrayList<>();
   if(available!=null)for(Voice voice:available)if(!voice.isNetworkConnectionRequired()&&"es".equals(voice.getLocale().getLanguage())&&(voice.getFeatures()==null||!voice.getFeatures().contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED)))voices.add(voice);
   voices.sort(Comparator.<Voice>comparingInt(v->"AR".equals(v.getLocale().getCountry())?0:1).thenComparing(Comparator.comparingInt(Voice::getQuality).reversed()).thenComparing(Voice::getName));
   if(voices.isEmpty()){finishSpeech("unavailable");return;}
   String who=call.getString("who","system");int index="sophia".equals(who)?1:"patient".equals(who)?2:0;
   boolean selected=false;
   for(int offset=0;offset<voices.size();offset++){
    try{
     if(tts.setVoice(voices.get((index+offset)%voices.size()))==TextToSpeech.SUCCESS){selected=true;break;}
    }catch(RuntimeException ignored){}
   }
   if(!selected){finishSpeech("unavailable");return;}
   tts.setSpeechRate((float)call.getDouble("rate",1.0).doubleValue());tts.setPitch((float)call.getDouble("pitch",1.0).doubleValue());
   speechId=id(call);String message=call.getString("text","");
   if(message.trim().isEmpty()||message.length()>TextToSpeech.getMaxSpeechInputLength()){finishSpeech("error");return;}
   if(tts.speak(message,TextToSpeech.QUEUE_FLUSH,null,speechId)!=TextToSpeech.SUCCESS)finishSpeech("error");
  }catch(RuntimeException e){finishSpeech("error");}
 }
 @PluginMethod public void speak(PluginCall call){ui(()->{cancelSpeechInternal();if(destroyed){JSObject out=new JSObject();out.put("result","cancelled");call.resolve(out);return;}speechCall=call;
 if(ttsFailed){if(tts!=null)tts.shutdown();tts=null;ttsReady=false;ttsFailed=false;}
 if(tts==null&&!ttsFailed)initVoice();else playSpeech();});}
 @PluginMethod public void cancelSpeech(PluginCall call){ui(()->{if(matches(speechCall,call))cancelSpeechInternal();call.resolve();});}
 @Override protected void handleOnStop(){ui(()->{completeRecognition("aborted",null);cancelSpeechInternal();});}
 @Override protected void handleOnDestroy(){ui(()->{destroyed=true;completeRecognition("aborted",null);cancelSpeechInternal();if(tts!=null){tts.shutdown();tts=null;}});}
}
