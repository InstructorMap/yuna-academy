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

public class NativeARActivity extends Activity implements GLSurfaceView.Renderer {
 private GLSurfaceView surface; private TextView status; private Overlay overlay;
 private Session session; private Anchor anchor; private HandLandmarker hands;
 private boolean installRequested=false,depthSupported=false; private volatile boolean resumed=false;
 private volatile boolean place=false,reset=false; private int width,height,texture,program;
 private long lastInfer=0,lastStatus=0,lastDepth=0; private String depthStatus="sin medición"; private String handStatus="MediaPipe: iniciando";
 private float[][] marks=new float[0][]; private volatile String lastObservation="";
 private final FloatBuffer quad=buffer(-1,-1,1,-1,-1,1,1,1),uv=buffer(0,0,0,0,0,0,0,0);
 private static final int[][] EDGES={{0,1},{1,2},{2,3},{3,4},{0,5},{5,6},{6,7},{7,8},{5,9},{9,10},{10,11},{11,12},{9,13},{13,14},{14,15},{15,16},{13,17},{0,17},{17,18},{18,19},{19,20}};
 private static FloatBuffer buffer(float... a){FloatBuffer b=ByteBuffer.allocateDirect(a.length*4).order(ByteOrder.nativeOrder()).asFloatBuffer();b.put(a).rewind();return b;}
 @Override public void onCreate(Bundle b){super.onCreate(b);getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
  FrameLayout root=new FrameLayout(this);surface=new GLSurfaceView(this);surface.setEGLContextClientVersion(2);surface.setPreserveEGLContextOnPause(true);surface.setRenderer(this);surface.setRenderMode(GLSurfaceView.RENDERMODE_CONTINUOUSLY);root.addView(surface);
  overlay=new Overlay();root.addView(overlay,new FrameLayout.LayoutParams(-1,-1));
  LinearLayout top=new LinearLayout(this);top.setOrientation(LinearLayout.VERTICAL);top.setPadding(16,16,16,12);top.setBackgroundColor(0xcc102538);status=new TextView(this);status.setTextColor(Color.WHITE);status.setText("ACSA Native XR · comprobando cámara");top.addView(status);root.addView(top,new FrameLayout.LayoutParams(-1,-2,Gravity.TOP));
  LinearLayout bar=new LinearLayout(this);bar.setGravity(Gravity.CENTER);bar.setBackgroundColor(0xdd102538);Button p=new Button(this);p.setText("Anclar 1,77 m");p.setOnClickListener(v->place=true);bar.addView(p);Button r=new Button(this);r.setText("Reubicar");r.setOnClickListener(v->reset=true);bar.addView(r);Button e=new Button(this);e.setText("Salir");e.setOnClickListener(v->finish());bar.addView(e);root.addView(bar,new FrameLayout.LayoutParams(-1,-2,Gravity.BOTTOM));setContentView(root);
 }
 private void message(String s){runOnUiThread(()->status.setText(s));}
 @Override protected void onResume(){super.onResume();if(checkSelfPermission(Manifest.permission.CAMERA)!=PackageManager.PERMISSION_GRANTED){requestPermissions(new String[]{Manifest.permission.CAMERA},7);return;}startSession();}
 @Override public void onRequestPermissionsResult(int code,String[] p,int[] g){super.onRequestPermissionsResult(code,p,g);if(code==7){if(g.length>0&&g[0]==PackageManager.PERMISSION_GRANTED)startSession();else message("Permiso de cámara denegado. Salí para volver al campus.");}}
 private void startSession(){if(resumed||isFinishing())return;try{
  if(session==null){ArCoreApk.InstallStatus install=ArCoreApk.getInstance().requestInstall(this,!installRequested);if(install==ArCoreApk.InstallStatus.INSTALL_REQUESTED){installRequested=true;return;}session=new Session(this);Config c=new Config(session);c.setPlaneFindingMode(Config.PlaneFindingMode.HORIZONTAL);depthSupported=session.isDepthModeSupported(Config.DepthMode.AUTOMATIC);if(depthSupported)c.setDepthMode(Config.DepthMode.AUTOMATIC);session.configure(c);}
  session.resume();resumed=true;surface.onResume();message("Buscá una superficie horizontal · prueba nativa");
 }catch(Exception ex){message("ARCore no pudo iniciarse: "+ex.getClass().getSimpleName()+". Volvé al campus.");}}
 @Override protected void onPause(){surface.onPause();if(resumed){resumed=false;session.pause();}super.onPause();}
 @Override protected void onDestroy(){if(session!=null){if(anchor!=null)anchor.detach();session.close();session=null;}if(hands!=null){hands.close();hands=null;}super.onDestroy();}
 @Override public void finish(){Intent data=new Intent();data.putExtra("observation",lastObservation);setResult(RESULT_OK,data);super.finish();}
 private int shader(int type,String source){int s=GLES20.glCreateShader(type);GLES20.glShaderSource(s,source);GLES20.glCompileShader(s);int[] ok=new int[1];GLES20.glGetShaderiv(s,GLES20.GL_COMPILE_STATUS,ok,0);if(ok[0]==0)throw new IllegalStateException(GLES20.glGetShaderInfoLog(s));return s;}
 @Override public void onSurfaceCreated(javax.microedition.khronos.opengles.GL10 unused,javax.microedition.khronos.egl.EGLConfig config){
  int[] id=new int[1];GLES20.glGenTextures(1,id,0);texture=id[0];GLES20.glBindTexture(GLES11Ext.GL_TEXTURE_EXTERNAL_OES,texture);
  GLES20.glTexParameteri(GLES11Ext.GL_TEXTURE_EXTERNAL_OES,GLES20.GL_TEXTURE_MIN_FILTER,GLES20.GL_LINEAR);GLES20.glTexParameteri(GLES11Ext.GL_TEXTURE_EXTERNAL_OES,GLES20.GL_TEXTURE_MAG_FILTER,GLES20.GL_LINEAR);GLES20.glTexParameteri(GLES11Ext.GL_TEXTURE_EXTERNAL_OES,GLES20.GL_TEXTURE_WRAP_S,GLES20.GL_CLAMP_TO_EDGE);GLES20.glTexParameteri(GLES11Ext.GL_TEXTURE_EXTERNAL_OES,GLES20.GL_TEXTURE_WRAP_T,GLES20.GL_CLAMP_TO_EDGE);
  program=GLES20.glCreateProgram();int vs=shader(GLES20.GL_VERTEX_SHADER,"attribute vec2 p;attribute vec2 uv;varying vec2 v;void main(){gl_Position=vec4(p,0.,1.);v=uv;}"),fs=shader(GLES20.GL_FRAGMENT_SHADER,"#extension GL_OES_EGL_image_external : require\nprecision mediump float;uniform samplerExternalOES camera;varying vec2 v;void main(){gl_FragColor=texture2D(camera,v);}");GLES20.glAttachShader(program,vs);GLES20.glAttachShader(program,fs);GLES20.glLinkProgram(program);GLES20.glDeleteShader(vs);GLES20.glDeleteShader(fs);
  if(hands==null)try{hands=HandLandmarker.createFromOptions(this,HandLandmarker.HandLandmarkerOptions.builder().setBaseOptions(BaseOptions.builder().setModelAssetPath("hand_landmarker.task").build()).setRunningMode(RunningMode.VIDEO).setNumHands(2).setMinHandDetectionConfidence(.55f).setMinHandPresenceConfidence(.55f).setMinTrackingConfidence(.55f).build());handStatus="MediaPipe listo";}catch(Exception ex){handStatus="MediaPipe: "+ex.getClass().getSimpleName();}
 }
 @Override public void onSurfaceChanged(javax.microedition.khronos.opengles.GL10 unused,int w,int h){width=w;height=h;GLES20.glViewport(0,0,w,h);}
 private void drawCamera(Frame frame){quad.rewind();uv.rewind();frame.transformCoordinates2d(Coordinates2d.OPENGL_NORMALIZED_DEVICE_COORDINATES,quad,Coordinates2d.TEXTURE_NORMALIZED,uv);quad.rewind();uv.rewind();GLES20.glDisable(GLES20.GL_DEPTH_TEST);GLES20.glUseProgram(program);GLES20.glActiveTexture(GLES20.GL_TEXTURE0);GLES20.glBindTexture(GLES11Ext.GL_TEXTURE_EXTERNAL_OES,texture);GLES20.glUniform1i(GLES20.glGetUniformLocation(program,"camera"),0);int a=GLES20.glGetAttribLocation(program,"p"),b=GLES20.glGetAttribLocation(program,"uv");GLES20.glEnableVertexAttribArray(a);GLES20.glEnableVertexAttribArray(b);GLES20.glVertexAttribPointer(a,2,GLES20.GL_FLOAT,false,0,quad);GLES20.glVertexAttribPointer(b,2,GLES20.GL_FLOAT,false,0,uv);GLES20.glDrawArrays(GLES20.GL_TRIANGLE_STRIP,0,4);GLES20.glDisableVertexAttribArray(a);GLES20.glDisableVertexAttribArray(b);}
 private static int clamp(int v){return Math.max(0,Math.min(255,v));}
 // Sample the YUV_420_888 planes directly with their actual row/pixel strides.
 private Bitmap rgb(Image im){int w=im.getWidth(),h=im.getHeight(),step=Math.max(1,(Math.max(w,h)+479)/480),ow=w/step,oh=h/step;int[] colors=new int[ow*oh];Image.Plane[] p=im.getPlanes();ByteBuffer y=p[0].getBuffer(),u=p[1].getBuffer(),v=p[2].getBuffer();for(int j=0;j<oh;j++)for(int i=0;i<ow;i++){int a=i*step,b=j*step;int yy=(y.get(b*p[0].getRowStride()+a*p[0].getPixelStride())&255)-16,uu=(u.get(b/2*p[1].getRowStride()+a/2*p[1].getPixelStride())&255)-128,vv=(v.get(b/2*p[2].getRowStride()+a/2*p[2].getPixelStride())&255)-128;int c=Math.max(0,yy)*298;colors[j*ow+i]=Color.rgb(clamp((c+409*vv+128)>>8),clamp((c-100*uu-208*vv+128)>>8),clamp((c+516*uu+128)>>8));}return Bitmap.createBitmap(colors,ow,oh,Bitmap.Config.ARGB_8888);}
 private void infer(Frame f,long now){if(hands==null||now-lastInfer<200)return;lastInfer=now;marks=new float[0][];lastObservation="";try(Image img=f.acquireCameraImage()){Bitmap b=rgb(img);try{MPImage mp=new BitmapImageBuilder(b).build();try{HandLandmarkerResult result=hands.detectForVideo(mp,now);JSONArray observed=new JSONArray();float[][] next=new float[Math.min(2,result.landmarks().size())][];for(int i=0;i<next.length;i++){var pts=result.landmarks().get(i);if(pts.size()!=21)continue;float[] xy=new float[42];JSONArray landmarks=new JSONArray();for(int j=0;j<21;j++){var p=pts.get(j);xy[j*2]=p.x();xy[j*2+1]=p.y();JSONObject q=new JSONObject();q.put("x",p.x());q.put("y",p.y());q.put("z",p.z());landmarks.put(q);}FloatBuffer out=buffer(new float[42]);f.transformCoordinates2d(Coordinates2d.IMAGE_NORMALIZED,buffer(xy),Coordinates2d.VIEW,out);out.rewind();float[] mapped=new float[42];out.get(mapped);next[i]=mapped;double palm=Math.hypot((xy[0]-xy[18])*b.getWidth(),(xy[1]-xy[19])*b.getHeight());double pinch=Math.hypot((xy[8]-xy[16])*b.getWidth(),(xy[9]-xy[17])*b.getHeight());JSONObject item=new JSONObject();item.put("landmarks",landmarks);item.put("pinch",palm>4&&pinch/palm<.28);item.put("handedness",result.handedness().size()>i&&!result.handedness().get(i).isEmpty()?result.handedness().get(i).get(0).categoryName():"unknown");observed.put(item);}marks=next;JSONObject obs=new JSONObject();obs.put("schema","acsa.hand-observation.v1");obs.put("source","mediapipe-android");obs.put("space","image-normalized");obs.put("metricDepth",false);obs.put("time",now);obs.put("width",b.getWidth());obs.put("height",b.getHeight());obs.put("hands",observed);lastObservation=obs.toString();handStatus="Manos: "+observed.length()+" · diagnóstico 2D";}finally{mp.close();}}finally{b.recycle();}}catch(NotYetAvailableException e){handStatus="Esperando imagen de cámara";}catch(Exception e){handStatus="Visión: "+e.getClass().getSimpleName();}}
 // Diagnostic depth sample, not a hand distance or a collision measurement.
 private void sampleDepth(Frame f,long now){if(!depthSupported||now-lastDepth<500)return;lastDepth=now;
  try(Image image=f.acquireDepthImage16Bits()){Image.Plane plane=image.getPlanes()[0];ByteBuffer data=plane.getBuffer().order(ByteOrder.LITTLE_ENDIAN);int index=(image.getHeight()/2)*plane.getRowStride()+(image.getWidth()/2)*plane.getPixelStride();int mm=data.getShort(index)&0xffff;depthStatus=mm>0?String.format(java.util.Locale.US,"%.2f m (centro del mapa)",mm/1000f):"sin dato válido";}
  catch(Exception e){depthStatus="esperando mapa";}
 }
 private float[] screen(Camera cam,float[] world){float[] v=new float[16],p=new float[16],vp=new float[16],c=new float[4];cam.getViewMatrix(v,0);cam.getProjectionMatrix(p,0,.05f,50f);android.opengl.Matrix.multiplyMM(vp,0,p,0,v,0);android.opengl.Matrix.multiplyMV(c,0,vp,0,new float[]{world[0],world[1],world[2],1},0);if(c[3]<=.05f)return null;return new float[]{(c[0]/c[3]+1)*width/2,(1-c[1]/c[3])*height/2};}
 @Override public void onDrawFrame(javax.microedition.khronos.opengles.GL10 unused){GLES20.glClearColor(.03f,.08f,.13f,1);GLES20.glClear(GLES20.GL_COLOR_BUFFER_BIT);if(!resumed||session==null||width<1||height<1)return;try{session.setCameraTextureName(texture);session.setDisplayGeometry(getWindowManager().getDefaultDisplay().getRotation(),width,height);Frame f=session.update();if(f.getTimestamp()==0)return;drawCamera(f);Camera cam=f.getCamera();long now=SystemClock.uptimeMillis();boolean tracked=cam.getTrackingState()==TrackingState.TRACKING;
  if(reset){reset=false;if(anchor!=null){anchor.detach();anchor=null;}}
  if(place){place=false;if(tracked){for(HitResult hit:f.hitTest(width/2f,height/2f)){if(hit.getTrackable() instanceof Plane){Plane pl=(Plane)hit.getTrackable();if(pl.getType()==Plane.Type.HORIZONTAL_UPWARD_FACING&&pl.isPoseInPolygon(hit.getHitPose())){if(anchor!=null)anchor.detach();anchor=hit.createAnchor();break;}}}}}
  if(tracked){infer(f,now);sampleDepth(f,now);}else{marks=new float[0][];lastObservation="";depthStatus="seguimiento pausado";}float[] a=null,b=null;if(tracked&&anchor!=null&&anchor.getTrackingState()==TrackingState.TRACKING){Pose pose=anchor.getPose();a=screen(cam,pose.transformPoint(new float[]{-.885f,.02f,0}));b=screen(cam,pose.transformPoint(new float[]{.885f,.02f,0}));}
  final float[] aa=a,bb=b;final float[][] mm=marks;runOnUiThread(()->{overlay.a=aa;overlay.b=bb;overlay.points=mm;overlay.invalidate();});
  if(now-lastStatus>300){lastStatus=now;message("ACSA Native XR · "+cam.getTrackingState()+"\n"+(a!=null?"Referencia anclada de 1,77 m":anchor!=null?"Anclaje fuera de vista o pausado":"Apuntá al suelo y tocá Anclar")+" · profundidad "+(depthSupported?depthStatus:"no disponible")+"\n"+handStatus);}
 }catch(Exception e){message("Seguimiento nativo: "+e.getClass().getSimpleName());}}
 private final class Overlay extends View {float[] a,b;float[][] points=new float[0][];final Paint paint=new Paint(Paint.ANTI_ALIAS_FLAG);Overlay(){super(NativeARActivity.this);} @Override protected void onDraw(Canvas c){super.onDraw(c);paint.setColor(0xff66d5ec);paint.setStrokeWidth(2);c.drawLine(getWidth()/2f-14,getHeight()/2f,getWidth()/2f+14,getHeight()/2f,paint);c.drawLine(getWidth()/2f,getHeight()/2f-14,getWidth()/2f,getHeight()/2f+14,paint);if(a!=null&&b!=null){paint.setColor(0xffe2c17a);paint.setStrokeWidth(6);c.drawLine(a[0],a[1],b[0],b[1],paint);c.drawCircle(a[0],a[1],8,paint);c.drawCircle(b[0],b[1],8,paint);paint.setTextSize(30);c.drawText("1,77 m · referencia", (a[0]+b[0])/2,(a[1]+b[1])/2-12,paint);}paint.setColor(0xff4bd2ff);paint.setStrokeWidth(5);for(float[] p:points){if(p==null)continue;for(int[] e:EDGES)c.drawLine(p[e[0]*2],p[e[0]*2+1],p[e[1]*2],p[e[1]*2+1],paint);for(int i=0;i<42;i+=2)c.drawCircle(p[i],p[i+1],5,paint);}}}
}

