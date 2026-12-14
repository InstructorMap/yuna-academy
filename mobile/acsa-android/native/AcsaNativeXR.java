package ar.com.acsaedu.app;
import android.Manifest;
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
  out.put("nativeARCore",false);
  out.put("nativeMediaPipe",false);
  out.put("worldInteraction",false);
  call.resolve(out);
 }
}
