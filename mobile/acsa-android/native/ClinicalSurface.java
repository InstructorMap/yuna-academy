package ar.com.acsaedu.app;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.*;
import android.media.Image;
import android.opengl.*;
import android.os.Bundle;
import android.os.SystemClock;
import android.view.*;
import android.widget.*;
import com.google.ar.core.*;
import com.google.ar.core.Camera;
import com.google.ar.core.exceptions.NotYetAvailableException;
import com.google.mediapipe.framework.image.BitmapImageBuilder;
import com.google.mediapipe.framework.image.MPImage;
import com.google.mediapipe.tasks.core.BaseOptions;
import com.google.mediapipe.tasks.vision.core.RunningMode;
import com.google.mediapipe.tasks.vision.handlandmarker.HandLandmarker;
import com.google.mediapipe.tasks.vision.handlandmarker.HandLandmarkerResult;
import java.nio.*;
import org.json.*;

import com.getcapacitor.JSObject;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.Arrays;

// The camera surface sits below the existing WebView. No Activity change, camera frames
// or student audio cross the bridge. All poses use the rendering viewport's coordinates.
final class ClinicalSurface extends GLSurfaceView implements GLSurfaceView.Renderer {
 interface Listener { void frame(JSObject data); void failed(String reason); }
 private final Activity activity;
 private final Listener listener;
 private final Session session;
 private final boolean depthSupported;
 private volatile boolean running=false,placing,resetting,closed=false;
 private volatile long revision=0;
 private int width,height,texture,program;
 private long lastFrame=0,lastInfer=0,lastPacket=0;
 private Anchor anchor;
 private HandLandmarker hands;
 private final AtomicBoolean occupied=new AtomicBoolean();
 private final ExecutorService vision=Executors.newSingleThreadExecutor();
 private volatile Result latest;
 private volatile String visionState="starting";
 private static final class Result {
  final HandLandmarkerResult data;
  final long time,rev;
  Result(HandLandmarkerResult data,long t,long rev){this.data=data;time=t;this.rev=rev;}
 }
 private final FloatBuffer quad=buffer(-1,-1,1,-1,-1,1,1,1),uv=buffer(0,0,0,0,0,0,0,0);
 private static FloatBuffer buffer(float... a){FloatBuffer b=ByteBuffer.allocateDirect(a.length*4).order(ByteOrder.nativeOrder()).asFloatBuffer();b.put(a).rewind();return b;}

 ClinicalSurface(Activity a,Listener l) throws Exception {
  super(a);activity=a;listener=l;
  session=new Session(a);
  boolean supports=false;
  try {
   Config c=new Config(session);
   c.setPlaneFindingMode(Config.PlaneFindingMode.HORIZONTAL);
   c.setUpdateMode(Config.UpdateMode.LATEST_CAMERA_IMAGE);
   supports=session.isDepthModeSupported(Config.DepthMode.AUTOMATIC);
   if(supports)c.setDepthMode(Config.DepthMode.AUTOMATIC);
   session.configure(c);session.resume();
  }catch(Exception e){session.close();throw e;}
  depthSupported=supports;
  setEGLContextClientVersion(2);setPreserveEGLContextOnPause(true);
  setRenderer(this);setRenderMode(GLSurfaceView.RENDERMODE_CONTINUOUSLY);
  running=true;
  vision.execute(()->{
   try{
    hands=HandLandmarker.createFromOptions(activity,HandLandmarker.HandLandmarkerOptions.builder()
     .setBaseOptions(BaseOptions.builder().setModelAssetPath("hand_landmarker.task").build())
     .setRunningMode(RunningMode.VIDEO).setNumHands(2)
     .setMinHandDetectionConfidence(.60f).setMinHandPresenceConfidence(.58f).setMinTrackingConfidence(.58f).build());
    visionState="ready";
   }catch(RuntimeException e){visionState="unavailable";}
  });
 }
 void place(){placing=true;}
 void resetAnchor(){resetting=true;}
 void release(){
  if(closed)return;closed=true;running=false;onPause();
  if(anchor!=null){anchor.detach();anchor=null;}
  try{session.pause();}catch(RuntimeException ignored){}
  vision.execute(()->{if(hands!=null)hands.close();session.close();});vision.shutdown();
 }
 private int shader(int type,String source){int s=GLES20.glCreateShader(type);GLES20.glShaderSource(s,source);GLES20.glCompileShader(s);int[] ok=new int[1];GLES20.glGetShaderiv(s,GLES20.GL_COMPILE_STATUS,ok,0);if(ok[0]==0)throw new IllegalStateException(GLES20.glGetShaderInfoLog(s));return s;}
 @Override public void onSurfaceCreated(javax.microedition.khronos.opengles.GL10 unused,javax.microedition.khronos.egl.EGLConfig config){
  if(closed)return;try{
  int[] id=new int[1];GLES20.glGenTextures(1,id,0);texture=id[0];GLES20.glBindTexture(GLES11Ext.GL_TEXTURE_EXTERNAL_OES,texture);
  GLES20.glTexParameteri(GLES11Ext.GL_TEXTURE_EXTERNAL_OES,GLES20.GL_TEXTURE_MIN_FILTER,GLES20.GL_LINEAR);GLES20.glTexParameteri(GLES11Ext.GL_TEXTURE_EXTERNAL_OES,GLES20.GL_TEXTURE_MAG_FILTER,GLES20.GL_LINEAR);GLES20.glTexParameteri(GLES11Ext.GL_TEXTURE_EXTERNAL_OES,GLES20.GL_TEXTURE_WRAP_S,GLES20.GL_CLAMP_TO_EDGE);GLES20.glTexParameteri(GLES11Ext.GL_TEXTURE_EXTERNAL_OES,GLES20.GL_TEXTURE_WRAP_T,GLES20.GL_CLAMP_TO_EDGE);
  program=GLES20.glCreateProgram();int vs=shader(GLES20.GL_VERTEX_SHADER,"attribute vec2 p;attribute vec2 uv;varying vec2 v;void main(){gl_Position=vec4(p,0.,1.);v=uv;}"),fs=shader(GLES20.GL_FRAGMENT_SHADER,"#extension GL_OES_EGL_image_external : require\nprecision mediump float;uniform samplerExternalOES camera;varying vec2 v;void main(){gl_FragColor=texture2D(camera,v);}");GLES20.glAttachShader(program,vs);GLES20.glAttachShader(program,fs);GLES20.glLinkProgram(program);GLES20.glDeleteShader(vs);GLES20.glDeleteShader(fs);
  int[] linked=new int[1];GLES20.glGetProgramiv(program,GLES20.GL_LINK_STATUS,linked,0);if(linked[0]==0)throw new IllegalStateException("camera_shader_link");
  }catch(RuntimeException e){running=false;listener.failed("camera_graphics_unavailable");}
 }
 @Override public void onSurfaceChanged(javax.microedition.khronos.opengles.GL10 unused,int w,int h){width=w;height=h;revision++;latest=null;GLES20.glViewport(0,0,w,h);}
 private void drawCamera(Frame frame){quad.rewind();uv.rewind();frame.transformCoordinates2d(Coordinates2d.OPENGL_NORMALIZED_DEVICE_COORDINATES,quad,Coordinates2d.TEXTURE_NORMALIZED,uv);quad.rewind();uv.rewind();GLES20.glDisable(GLES20.GL_DEPTH_TEST);GLES20.glUseProgram(program);GLES20.glActiveTexture(GLES20.GL_TEXTURE0);GLES20.glBindTexture(GLES11Ext.GL_TEXTURE_EXTERNAL_OES,texture);GLES20.glUniform1i(GLES20.glGetUniformLocation(program,"camera"),0);int a=GLES20.glGetAttribLocation(program,"p"),b=GLES20.glGetAttribLocation(program,"uv");GLES20.glEnableVertexAttribArray(a);GLES20.glEnableVertexAttribArray(b);GLES20.glVertexAttribPointer(a,2,GLES20.GL_FLOAT,false,0,quad);GLES20.glVertexAttribPointer(b,2,GLES20.GL_FLOAT,false,0,uv);GLES20.glDrawArrays(GLES20.GL_TRIANGLE_STRIP,0,4);GLES20.glDisableVertexAttribArray(a);GLES20.glDisableVertexAttribArray(b);}
 private static int clamp(int v){return Math.max(0,Math.min(255,v));}
 // Sample the YUV_420_888 planes directly with their actual row/pixel strides.
 private Bitmap rgb(Image im){int w=im.getWidth(),h=im.getHeight(),step=Math.max(1,(Math.max(w,h)+479)/480),ow=w/step,oh=h/step;int[] colors=new int[ow*oh];Image.Plane[] p=im.getPlanes();ByteBuffer y=p[0].getBuffer(),u=p[1].getBuffer(),v=p[2].getBuffer();for(int j=0;j<oh;j++)for(int i=0;i<ow;i++){int a=i*step,b=j*step;int yy=(y.get(b*p[0].getRowStride()+a*p[0].getPixelStride())&255)-16,uu=(u.get(b/2*p[1].getRowStride()+a/2*p[1].getPixelStride())&255)-128,vv=(v.get(b/2*p[2].getRowStride()+a/2*p[2].getPixelStride())&255)-128;int c=Math.max(0,yy)*298;colors[j*ow+i]=Color.rgb(clamp((c+409*vv+128)>>8),clamp((c-100*uu-208*vv+128)>>8),clamp((c+516*uu+128)>>8));}return Bitmap.createBitmap(colors,ow,oh,Bitmap.Config.ARGB_8888);}

 private void infer(Frame f,long now) {
  if(!"ready".equals(visionState)||now-lastInfer<82||!occupied.compareAndSet(false,true))return;
  lastInfer=now;long rev=revision;
  try(Image image=f.acquireCameraImage()){
   Bitmap b=rgb(image);
   try{vision.execute(()->{
    try{
     if(!closed){
      MPImage mp=new BitmapImageBuilder(b).build();
      try{latest=new Result(hands.detectForVideo(mp,now),now,rev);}finally{mp.close();}
     }
    }catch(RuntimeException e){latest=null;}
    finally{b.recycle();occupied.set(false);}
   });}catch(java.util.concurrent.RejectedExecutionException rejected){b.recycle();occupied.set(false);}
  }catch(Exception e){occupied.set(false);}
 }
 // Depth in metres along the optical axis. Reject holes, outliers and discontinuities.
 private double depth(Frame f,float x,float y){
  if(!depthSupported)return 0;
  try(Image image=f.acquireDepthImage16Bits()){
   if(Math.abs(f.getTimestamp()-image.getTimestamp())>150000000L)return 0;
   FloatBuffer dst=buffer(0,0);
   f.transformCoordinates2d(Coordinates2d.IMAGE_NORMALIZED,buffer(x,y),Coordinates2d.TEXTURE_NORMALIZED,dst);
   int u=(int)(dst.get(0)*image.getWidth()),v=(int)(dst.get(1)*image.getHeight());
   if(u<1||v<1||u>=image.getWidth()-1||v>=image.getHeight()-1)return 0;
   Image.Plane p=image.getPlanes()[0];
   ByteBuffer bytes=p.getBuffer().order(ByteOrder.LITTLE_ENDIAN);
   int count=0;int[] mm=new int[9];
   for(int dy=-1;dy<=1;dy++)for(int dx=-1;dx<=1;dx++){
    int value=bytes.getShort((v+dy)*p.getRowStride()+(u+dx)*p.getPixelStride())&65535;
    if(value>=150&&value<=2400)mm[count++]=value;
   }
   if(count<6)return 0;
   Arrays.sort(mm,0,count);
   if(mm[count-2]-mm[1]>65)return 0;
   return mm[count/2]/1000.;
  }catch(Exception e){return 0;}
 }
 private JSONArray mapHands(Frame f,Result r,long now) throws JSONException{
  JSONArray array=new JSONArray();
  if(r==null||r.rev!=revision||now-r.time>300)return array;
  for(int i=0;i<Math.min(r.data.landmarks().size(),2);i++){
   var pts=r.data.landmarks().get(i);if(pts.size()!=21)continue;
   float[] source=new float[42];
   for(int j=0;j<21;j++){source[j*2]=pts.get(j).x();source[j*2+1]=pts.get(j).y();}
   FloatBuffer dst=buffer(new float[42]);
   f.transformCoordinates2d(Coordinates2d.IMAGE_NORMALIZED,buffer(source),Coordinates2d.VIEW,dst);
   JSONArray positions=new JSONArray();
   for(int j=0;j<42;j+=2){positions.put(dst.get(j)/width);positions.put(dst.get(j+1)/height);}
   double palm=Math.hypot(dst.get(0)-dst.get(18),dst.get(1)-dst.get(19));
   if(palm<12)continue;
   double pinch=Math.hypot(dst.get(8)-dst.get(16),dst.get(9)-dst.get(17))/palm;
   String side=r.data.handedness().size()>i&&!r.data.handedness().get(i).isEmpty()?r.data.handedness().get(i).get(0).categoryName():"unknown";
   JSONObject item=new JSONObject();item.put("side",side);item.put("points",positions);item.put("ratio",pinch);
   item.put("depth",depth(f,source[16],source[17]));array.put(item);
  }
  return array;
 }
 private static JSONArray matrix(float[] m)throws JSONException{JSONArray out=new JSONArray();for(float v:m)out.put((double)v);return out;}
 private void clearAnchor(){if(anchor!=null)anchor.detach();anchor=null;latest=null;revision++;}
 @Override public void onDrawFrame(javax.microedition.khronos.opengles.GL10 gl){
  if(!running||width<1||height<1)return;
  try{
   session.setCameraTextureName(texture);session.setDisplayGeometry(activity.getWindowManager().getDefaultDisplay().getRotation(),width,height);
   Frame f=session.update();if(f.getTimestamp()==0)return;
   // GLSurfaceView swaps buffers even when ARCore reuses the last camera frame.
   drawCamera(f);
   if(GLES20.glGetError()!=GLES20.GL_NO_ERROR){running=false;listener.failed("camera_draw_failed");return;}
   if(f.getTimestamp()==lastFrame)return;
   lastFrame=f.getTimestamp();
   long now=SystemClock.uptimeMillis();
   Camera camera=f.getCamera();boolean valid=camera.getTrackingState()==TrackingState.TRACKING;
   if(resetting){resetting=false;clearAnchor();}
   HitResult hit=null;
   if(valid&&anchor==null){
    for(HitResult h:f.hitTest(width*.5f,height*.5f)){
     if(h.getTrackable() instanceof Plane){
      Plane pl=(Plane)h.getTrackable();
      if(pl.getTrackingState()==TrackingState.TRACKING&&pl.getType()==Plane.Type.HORIZONTAL_UPWARD_FACING&&pl.isPoseInPolygon(h.getHitPose())){hit=h;break;}
     }
    }
   }
   if(placing){placing=false;if(hit!=null)anchor=hit.createAnchor();}
   if(valid&&anchor!=null&&anchor.getTrackingState()==TrackingState.TRACKING)infer(f,now);
   else if(latest!=null){latest=null;revision++;}
   if(now-lastPacket<30)return;lastPacket=now;
   JSObject packet=new JSObject();packet.put("tracked",valid);packet.put("surface",hit!=null);
   packet.put("anchored",anchor!=null);packet.put("vision",visionState);packet.put("time",now);
   if(valid){
    float[] view=new float[16],projection=new float[16];
    camera.getViewMatrix(view,0);camera.getProjectionMatrix(projection,0,.03f,50f);
    packet.put("view",matrix(view));packet.put("projection",matrix(projection));
    if(anchor!=null&&anchor.getTrackingState()==TrackingState.TRACKING){
     float[] model=new float[16];anchor.getPose().toMatrix(model,0);packet.put("anchor",matrix(model));
     Result r=latest;
     if(r!=null&&r.time>0&&now-r.time<300&&r.rev==revision){
      packet.put("hands",mapHands(f,r,now));packet.put("sample",r.time);
     }
    }
   }
   listener.frame(packet);
  }catch(Exception e){
   running=false;listener.failed(e.getClass().getSimpleName());
  }
 }
}
