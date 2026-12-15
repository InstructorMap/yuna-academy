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
@CapacitorPlugin(name = "AcsaNativeXR")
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
  out.put("worldInteraction",false);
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
}
