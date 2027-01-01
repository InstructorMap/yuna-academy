shader_type spatial;
uniform sampler2D pavement : source_color, filter_linear_mipmap, repeat_enable;
uniform sampler2D bumps : hint_normal, filter_linear_mipmap, repeat_enable;
uniform sampler2D sky : source_color, filter_linear_mipmap, repeat_enable;
uniform float clock_s=0.;
varying vec3 world;
void vertex(){ world=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz; }
void fragment(){
	vec2 p=world.xz;
	vec3 eye=normalize(world-CAMERA_POSITION_WORLD);
	vec3 reflected=reflect(eye,vec3(0.,1.,0.));
	vec3 grain=texture(pavement,p*.52).rgb;
	float wet=smoothstep(.1,1.2,sin(p.x*2.4+p.y)+cos(p.y*4.1)+grain.r*2.);
	vec2 ripple=sin(p*23.+clock_s*3.)*.004;
	vec2 env=vec2(.5+reflected.x*.51,.69-reflected.y*.54)+ripple+grain.rg*.04;
	vec3 shine=texture(sky,env).rgb;
	float glancing=pow(1.-abs(eye.y),3.);
	ALBEDO=grain*mix(.52,.16,wet);
	EMISSION=shine*(.05+.59*glancing)*wet;
	NORMAL_MAP=texture(bumps,p*.52).rgb;
	NORMAL_MAP_DEPTH=.55-.41*wet;
	ROUGHNESS=.64-.52*wet;
}
