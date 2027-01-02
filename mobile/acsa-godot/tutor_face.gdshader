shader_type spatial;
render_mode cull_disabled;
uniform sampler2D portrait : source_color, filter_linear_mipmap, repeat_disable;
uniform float concern = 0.;
uniform float sophia = 0.0;
// x,y = gaze in portrait pixels, z = lid closure, w = brow lift
uniform vec4 eyes = vec4(0.0);
// x = aperture, y = rounding, z = concentration
uniform vec3 speech_pose = vec3(0.0);

vec2 pixel(vec2 uv){
	return uv*vec2(1536.,1024.)-vec2(0.,512.*sophia);
}
vec2 pupil(vec2 p){
	vec2 a = mix(vec2(212.,226.),vec2(218.,221.),sophia);
	vec2 b = mix(vec2(323.,228.),vec2(330.,220.),sophia);
	return p.x < 269. ? a : b;
}
vec2 lips(){
	return mix(vec2(267.,343.),vec2(279.,340.),sophia);
}
float bell(vec2 d){
	return exp(-dot(d,d));
}
void vertex(){
	vec2 p = pixel(UV);
	if(p.x < 480.){
		vec2 e = p-pupil(p);
		vec2 m = p-lips();
		float brow = bell((e+vec2(0.,26.))/vec2(36.,16.));
		float cheek = bell((abs(e)-vec2(12.,34.))/vec2(33.,19.))*step(0.,e.y);
		VERTEX.y += .0028*eyes.w*brow+.0015*speech_pose.z*cheek;
		VERTEX.x -= sign(p.x-269.)*.0019*speech_pose.z*brow;
		float medial=bell(vec2((abs(p.x-271.)-28.)/24.,(e.y+23.)/14.));
		VERTEX.y += concern*(.0027*medial-.0014*brow+.001*cheek);
		VERTEX.x -= sign(p.x-271.)*concern*.002*medial;
		VERTEX.z += .0017*cheek*(concern+speech_pose.x);
		float corner=bell(vec2((abs(m.x)-38.)/11.,m.y/10.));
		VERTEX.y -= concern*.0026*corner;
		VERTEX.z -= .0011*corner*(concern+speech_pose.x);
		float mobile_lid = bell(e/vec2(25.,9.));
		VERTEX.y -= .0024*mobile_lid*eyes.z;
		VERTEX.z += .0011*mobile_lid*eyes.z;
		VERTEX.y += .0018*bell((abs(m)-vec2(40.,2.))/vec2(13.,9.))*eyes.w;
		float rim = bell(m/vec2(44.,16.));
		VERTEX.z += rim*.003*speech_pose.y;
		VERTEX.x -= rim*m.x*.00016*speech_pose.y;
		VERTEX.y += rim*.0016*speech_pose.x*(1.-smoothstep(-5.,4.,m.y));
	}
}
void fragment(){
	vec2 p = pixel(UV);
	vec2 q = p;
	vec2 d = p-pupil(p);
	float iris = 1.-smoothstep(.46,1.,length(d/vec2(27.,12.)));
	q -= eyes.xy*iris*(1.-eyes.z);
	vec2 m = p-lips();
	float arc = max(0.,1.-pow(min(1.,abs(m.x)/41.),2.));
	float line = m.y+.8*sin(.13*m.x)+sophia*m.x*.04;
	float gap = speech_pose.x*(7.3+2.*speech_pose.y)*arc;
	q.x+=m.x*speech_pose.y*.14*bell(m/vec2(45.,17.));
	q.y -= clamp(line,-gap,gap)*(1.-smoothstep(7.,24.,abs(line)));
	vec2 size_px = vec2(1536.,1024.);
	vec3 base = texture(portrait,UV+(q-p)/size_px).rgb;
	if(abs(d.x)<33. && abs(d.y)<18.){
		float span = max(0.,1.-d.x*d.x/870.);
		float bottom = 8.*span;
		float edge = mix(-12.*span-2.,bottom,eyes.z);
		float lid = (1.-smoothstep(edge-1.,edge+1.,d.y))*smoothstep(-17.,-10.,d.y);
		lid *= (1.-smoothstep(23.,32.,abs(d.x)))*smoothstep(0.,.23,eyes.z);
		vec3 lid_color = textureLod(portrait,UV+vec2(0.,(16.-d.y)/1024.),.7).rgb;
		base = mix(base,lid_color*(.84+.12*span),lid);
		base *= 1.-.7*eyes.z*span*(1.-smoothstep(.4,2.,abs(d.y-edge)));
	}
	float open_mask = smoothstep(.05,1.3,gap-abs(line));
	vec3 cavity = mix(vec3(.036,.006,.008),vec3(.21,.145,.12),smoothstep(.44,.93,-line/max(.1,gap)));
	float tooth=smoothstep(1.8,4.4,gap)*(1.-smoothstep(-.39,-.15,line/max(.1,gap)))*(1.-smoothstep(19.,35.,abs(m.x)));
	cavity=mix(cavity,vec3(.52,.42,.33)*(.92+.08*cos(m.x*.58)),tooth);
	ALBEDO = mix(base,cavity,open_mask);
	float front = 1.-step(480.,p.x);
	float wet = iris*(1.-eyes.z)*front;
	float mouth = bell(m/vec2(39.,12.))*front;
	float skin = front*smoothstep(102.,166.,p.y)*(1.-smoothstep(390.,430.,p.y));
	float cheeks = bell((abs(d)-vec2(16.,46.))/vec2(37.,29.))*step(0.,d.y);
	float pore = fract(sin(dot(floor(p*2.),vec2(12.9898,78.233)))*43758.5453)-.5;
	pore *= 1.-smoothstep(.35,1.45,length(fwidth(p)));
	ALBEDO *= vec3(1.)+skin*(vec3(.025,-.012,-.008)*cheeks+vec3(pore*.042));
	float lip=mouth*smoothstep(1.,4.,abs(line)-gap)*arc;
	float crease=bell(vec2(d.x/21.,(d.y-12.+.009*d.x*d.x)/2.3))*skin;
	float tear=bell(vec2(d.x/15.,(d.y-6.+.012*d.x*d.x)/1.25))*wet;
	ALBEDO *= vec3(1.)+vec3(.045,-.052,-.036)*lip-.087*crease;
	ALBEDO += vec3(.047,.059,.065)*tear;
	float furrow=bell(vec2((abs(p.x-271.)-8.)/4.,(d.y+26.)/19.));
	float nasolabial=bell(vec2((abs(m.x)-39.-.42*m.y)/5.,(m.y+11.)/23.));
	ALBEDO *= 1.-skin*(.115+.13*concern*furrow+.095*nasolabial*(concern+speech_pose.x));
	ROUGHNESS = mix(.75,.61+.08*pore,skin)-.29*wet-.10*mouth-.07*lip;
	SPECULAR = .31+.28*wet+.055*mouth;
	// Corneal glint follows the iris and disappears with the eyelids.
	vec2 glint=(d-eyes.xy-vec2(-3.,-2.))/vec2(1.6,1.35);
	ALBEDO=mix(ALBEDO,vec3(.87,.90,.94),.56*wet*bell(glint));
}
