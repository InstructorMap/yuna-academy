shader_type spatial;
render_mode diffuse_burley, specular_schlick_ggx;
// Coordinates are millimetres on the corneal plane. UV2.x identifies the eye.
uniform vec2 diameters = vec2(3.5);
uniform vec2 lamp = vec2(0.);
uniform float closure = 0.;
uniform vec3 lid_tone : source_color = vec3(.71,.51,.41);
void fragment(){
	float side=step(.5,UV2.x);
	float beam=mix(lamp.x,lamp.y,side);
	vec2 p=UV;
	float r=length(p);
	float aa=clamp(fwidth(r)*.65,.06,.65);
	float theta=atan(p.y,p.x+.00001);
	float fiber=.5+.24*sin(61.*theta+1.6*sin(r*1.8))+.16*cos(113.*theta-r*.8)+.10*sin(36.*theta+r);
	fiber=mix(fiber,.5,smoothstep(.08,.5,aa));
	float radius=.5*mix(diameters.x,diameters.y,side);
	vec3 iris=mix(vec3(.067,.028,.015),vec3(.31,.149,.052),fiber);
	iris*=.56+.44*smoothstep(radius,radius+.7,r);
	iris*=1.-.72*smoothstep(4.45,5.55,r);
	vec3 sclera=vec3(.74,.716,.681)*(.89-.36*smoothstep(5.,14.,r));
	sclera*=vec3(1.,.99,.97)-vec3(.005,.049,.052)*smoothstep(7.,13.,r);
	vec3 base=mix(iris,sclera,smoothstep(5.5-aa,5.5+aa,r));
	base=mix(vec3(.009,.007,.006),base,smoothstep(radius-aa,radius+aa,r));
	float rim=.012*p.x*p.x;
	float upper=mix(-4.2+rim,9.5,closure);
	float cover=1.-smoothstep(upper-aa,upper+aa,p.y);
	float cast=smoothstep(upper,upper+2.4,p.y);
	base*=.54+.46*cast;
	vec2 shine=(p-vec2(-1.72,-1.33))/vec2(.72,.45);
	float sparkle=exp(-dot(shine,shine))+.22*exp(-3.*dot(p-vec2(1.,1.),p-vec2(1.,1.)));
	float seam=exp(-pow(abs(p.y-2.1+rim)*2.1,2.));
	vec3 lid=lid_tone*(.91+.06*cast-.45*seam*closure);
	ALBEDO=mix(base*(1.+.43*beam),lid,cover);
	EMISSION=(1.-cover)*vec3(.91,.96,1.)*(.51+.44*beam)*sparkle;
	ROUGHNESS=mix(.21,.59,cover);
	SPECULAR=mix(.58,.28,cover);
}
