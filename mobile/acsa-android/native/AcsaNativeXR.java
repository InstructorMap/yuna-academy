package ar.com.acsaedu.app;
import android.Manifest;
import android.content.Intent;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.annotation.ActivityCallback;
import com.google.ar.core.ArCoreApk;
import android.content.pm.PackageManager;
import android.os.Build;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.PermissionState;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import android.view.ViewGroup;
import android.widget.FrameLayout;
import android.graphics.Color;
import android.webkit.WebView;

@CapacitorPlugin(name = "AcsaNativeXR",permissions={@Permission(alias="camera",strings={Manifest.permission.CAMERA})})
public class AcsaNativeXR extends Plugin {
 @PluginMethod public void getCapabilities(PluginCall call) {
  PackageManager pm = getContext().getPackageManager();
  JSObject out = new JSObject();
  out.put("schema","acsa.native-capabilities.v1");
  out.put("platform","android");
  out.put("sdk",Build.VERSION.SDK_INT);
  out.put("cameraHardware",pm.hasSystemFeature(PackageManager.FEATURE_CAMERA_ANY));
  out.put("cameraPermission",getContext().checkSelfPermission(Manifest.permission.CAMERA)==PackageManager.PERMISSION_GRANTED);
  out.put("microphonePermission",getContext().checkSelfPermission(Manifest.permission.RECORD_AUDIO)==PackageManager.PERMISSION_GRANTED);
  ArCoreApk.Availability availability=ArCoreApk.getInstance().checkAvailability(getContext());
  out.put("arCoreAvailability",availability.name());
  out.put("nativeARCore",availability.isSupported());
  out.put("nativeMediaPipe",true);
  out.put("nativeDiagnostic",true);
  out.put("worldInteraction",surface!=null);
  out.put("clinicalAR",availability.isSupported()&&pm.hasSystemFeature(PackageManager.FEATURE_CAMERA_ANY));
  out.put("recognizer",android.speech.SpeechRecognizer.isRecognitionAvailable(getContext()));
  out.put("offlineRecognizer",Build.VERSION.SDK_INT>=31&&android.speech.SpeechRecognizer.isOnDeviceRecognitionAvailable(getContext()));
  call.resolve(out);
 }
 @PluginMethod public void openDiagnostic(PluginCall call) {
  startActivityForResult(call,new Intent(getContext(),NativeARActivity.class),"diagnosticResult");
 }
 @ActivityCallback private void diagnosticResult(PluginCall call,ActivityResult result) {
  if(call==null)return;
  JSObject out=new JSObject();
  String observation=result.getData()==null?null:result.getData().getStringExtra("observation");
  try {if(observation!=null&&!observation.isEmpty())out.put("observation",new org.json.JSONObject(observation));}
  catch(org.json.JSONException ignored){}
  out.put("closed",true);call.resolve(out);
 }

 private volatile ClinicalSurface surface;
 private final java.util.Map<android.view.View,android.graphics.drawable.Drawable> savedBackgrounds=new java.util.IdentityHashMap<>();
 private void clearCameraPath(WebView web,ViewGroup root){
  for(android.view.View v=web;v!=null&&v!=root;v=v.getParent() instanceof android.view.View?(android.view.View)v.getParent():null){
   if(v!=web&&v.getBackground()!=null){savedBackgrounds.put(v,v.getBackground());v.setBackground(null);}
  }
  web.setBackgroundColor(Color.TRANSPARENT);
 }
 private long generation;
 private volatile JSObject latest;
 private final java.util.concurrent.atomic.AtomicBoolean posted=new java.util.concurrent.atomic.AtomicBoolean();
 private boolean clinicalOrigin(){
  String url=getBridge().getWebView().getUrl();
  return url!=null&&url.split("[?#]",2)[0].equals("https://localhost/simulador.html");
 }
 @PluginMethod public void startClinical(PluginCall call){getActivity().runOnUiThread(()->{
  if(!clinicalOrigin()){call.reject("Abrí el simulador para usar la cámara.");return;}
  if(getPermissionState("camera")!=PermissionState.GRANTED){requestPermissionForAlias("camera",call,"cameraGranted");return;}
  launch(call);
 });}
 @PermissionCallback private void cameraGranted(PluginCall call){getActivity().runOnUiThread(()->{
  if(getPermissionState("camera")==PermissionState.GRANTED)launch(call);else call.reject("Permiso de cámara denegado.");
 });}
 private void launch(PluginCall call){
  if(!clinicalOrigin()||getActivity().isFinishing()){call.reject("Sesión cerrada.");return;}
  closeClinical();
  long ticket=++generation;
  try{
   if(ArCoreApk.getInstance().requestInstall(getActivity(),true)==ArCoreApk.InstallStatus.INSTALL_REQUESTED){call.reject("Completá la instalación de RA y volvé a iniciar.");return;}
   WebView web=getBridge().getWebView();
   android.widget.FrameLayout root=getActivity().findViewById(android.R.id.content);
   ClinicalSurface next=new ClinicalSurface(getActivity(),new ClinicalSurface.Listener(){
    public void frame(JSObject packet){
     latest=packet;
     if(!posted.compareAndSet(false,true))return;
     web.post(()->{
      posted.set(false);
      if(generation!=ticket||surface==null)return;
      if(!clinicalOrigin()){closeClinical();return;}
      JSObject next=latest;if(next!=null)notifyListeners("clinicalFrame",next);
     });
    }
    public void failed(String cause){web.post(()->{if(generation!=ticket)return;closeClinical();JSObject event=new JSObject();event.put("error",cause);notifyListeners("clinicalFrame",event);});}
   });
   surface=next;
   clearCameraPath(web,root);
   root.addView(next,0,params(call));call.resolve();
  }catch(Exception e){closeClinical();call.reject("RA no disponible en este equipo ("+e.getClass().getSimpleName()+").");}
 }
 private FrameLayout.LayoutParams params(PluginCall call){
  WebView web=getBridge().getWebView();
  int[] xy=new int[2],offset=new int[2];web.getLocationInWindow(xy);getActivity().findViewById(android.R.id.content).getLocationInWindow(offset);
  int ww=Math.max(1,web.getWidth()),hh=Math.max(1,web.getHeight());
  double scale=ww/Math.max(1.,call.getDouble("viewport",1.).doubleValue());
  int x=Math.max(0,Math.min(ww-1,(int)Math.round(scale*call.getDouble("left",0.))));
  int y=Math.max(0,Math.min(hh-1,(int)Math.round(scale*call.getDouble("top",0.))));
  int w=Math.max(1,Math.min(ww-x,(int)Math.round(scale*call.getDouble("width",1.))));
  int h=Math.max(1,Math.min(hh-y,(int)Math.round(scale*call.getDouble("height",1.))));
  FrameLayout.LayoutParams lp=new FrameLayout.LayoutParams(w,h,android.view.Gravity.TOP|android.view.Gravity.LEFT);
  lp.leftMargin=xy[0]-offset[0]+x;lp.topMargin=xy[1]-offset[1]+y;return lp;
 }
 @PluginMethod public void viewport(PluginCall call){getActivity().runOnUiThread(()->{if(!clinicalOrigin()){closeClinical();call.reject("Sesión XR fuera del simulador.");return;}if(surface!=null)surface.setLayoutParams(params(call));call.resolve();});}
 @PluginMethod public void place(PluginCall call){getActivity().runOnUiThread(()->{if(!clinicalOrigin()){closeClinical();call.reject("Sesión XR fuera del simulador.");return;}if(surface!=null){if(Boolean.TRUE.equals(call.getBoolean("reset",false)))surface.resetAnchor();else surface.place();}call.resolve();});}
 private void closeClinical(){
  generation++;ClinicalSurface current=surface;surface=null;latest=null;
  if(current==null)return;
  current.release();if(current.getParent() instanceof ViewGroup)((ViewGroup)current.getParent()).removeView(current);
  savedBackgrounds.forEach((v,background)->v.setBackground(background));savedBackgrounds.clear();
  getBridge().getWebView().setBackgroundColor(Color.rgb(8,27,48));
 }
 @PluginMethod public void stopClinical(PluginCall call){getActivity().runOnUiThread(()->{closeClinical();call.resolve();});}
 @Override protected void handleOnStop(){if(surface!=null){closeClinical();JSObject event=new JSObject();event.put("error","paused");notifyListeners("clinicalFrame",event);}}
 @Override protected void handleOnDestroy(){closeClinical();}
}
