package ar.com.acsaedu.app;

import android.os.Bundle;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.view.ViewGroup;
import android.widget.FrameLayout;
import android.widget.ImageView;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
 private FrameLayout opening;
 private final Runnable dismissOpening=()->{if(opening!=null){if(opening.getParent() instanceof ViewGroup)((ViewGroup)opening.getParent()).removeView(opening);opening=null;}};
 @Override public void onCreate(Bundle state) {
  registerPlugin(AcsaNativeXR.class);
  registerPlugin(AcsaNativeVoice.class);
  super.onCreate(state);
  if(state==null)showOpening();
 }
 private void showOpening(){
  try(java.io.InputStream in=getAssets().open("public/assets/pantalla_de_lanzamiento_acsa_en_azul_y_oro.png")){
   Bitmap art=BitmapFactory.decodeStream(in);if(art==null)return;
   FrameLayout parent=findViewById(android.R.id.content);
   if(parent==null)return;
   opening=new FrameLayout(this);opening.setBackgroundColor(Color.rgb(5,20,45));opening.setClickable(true);
   ImageView image=new ImageView(this);image.setImageBitmap(art);image.setScaleType(ImageView.ScaleType.FIT_CENTER);
   image.setContentDescription("ACSA Academia de Ciencias de la Salud");
   opening.addView(image,new FrameLayout.LayoutParams(-1,-1));parent.addView(opening,new FrameLayout.LayoutParams(-1,-1));
   opening.postDelayed(dismissOpening,1700);
  }catch(java.io.IOException ignored){}
 }
 @Override public void onDestroy(){if(opening!=null){opening.removeCallbacks(dismissOpening);dismissOpening.run();}super.onDestroy();}
}
