shader_type spatial;
render_mode diffuse_burley, specular_schlick_ggx;
uniform sampler2D pigment : source_color, filter_linear_mipmap_anisotropic;
uniform sampler2D relief : hint_normal, filter_linear_mipmap_anisotropic;
uniform float tension : hint_range(0.,1.);
uniform vec3 physiology = vec3(0.); // low flow, oxygen burden, exertion
uniform vec3 expression = vec3(0.); // pain, concern, speech
float falloff(vec2 d){return exp(-dot(d,d));}
void fragment(){
	vec3 color=texture(pigment,UV).rgb;
	vec3 map=texture(relief,UV).rgb;
	vec2 tile=UV*2400.;
	float detail=1.-smoothstep(.7,3.,length(fwidth(tile)));
	vec3 fine=texture(relief,UV*9.).rgb;
	float edge=pow(clamp(1.-dot(NORMAL,VIEW),0.,1.),2.);
	vec2 p=UV2;
	float x=abs(p.x);
	float z=p.y+.078*p.x;
	float lip=falloff(vec2(x/21.,(z-57.)/7.));
	float cheek=falloff(vec2((x-41.)/22.,(z-26.)/18.));
	float orbital=falloff(vec2((x-32.)/18.,(z+1.)/10.));
	float ridge=falloff(vec2((x-6.)/3.,(z+18.)/11.));
	float fold=falloff(vec2((x-18.-.43*(z-35.))/2.5,(z-45.)/14.));
	float forehead=falloff(vec2(x/53.,(z+41.)/24.));
	float flush=cheek*(.41+.59*expression.x);
	float sweat=physiology.z*(.68*forehead+.34*cheek);
	color*=vec3(.89,.84,.81)+vec3(.036,-.026,-.018)*flush;
	color*=1.-.15*orbital-.12*ridge*expression.y-.16*fold*expression.x;
	color*=mix(vec3(1.),vec3(1.025,.81,.84),lip);
	color=mix(color,vec3(dot(color,vec3(.26,.63,.11)))*vec3(1.08,1.01,.95),.38*physiology.x);
	color=mix(color,color*vec3(.63,.78,1.19),physiology.y*lip);
	NORMAL_MAP=vec3(map.xy+.22*detail*(fine.xy-.5),map.z);
	NORMAL_MAP_DEPTH=.88;
	ALBEDO=color*(1.+vec3(.13,.04,.018)*edge);
	ROUGHNESS=clamp(.61+.10*(map.y-.5)+detail*.11*(fine.x-.5)-.037*tension-.17*sweat-.13*lip,.34,.74);
	SPECULAR=.27+.05*edge+.08*sweat+.05*lip;
}
