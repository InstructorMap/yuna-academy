shader_type spatial;
render_mode cull_disabled;
uniform sampler2D portrait : source_color, filter_linear_mipmap, repeat_disable;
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
	float gap = speech_pose.x*6.4*arc;
	q.y -= clamp(line,-gap,gap)*(1.-smoothstep(7.,24.,abs(line)));
	vec2 size_px = vec2(1536.,1024.);
	vec3 base = texture(portrait,UV+(q-p)/size_px).rgb;
	if(abs(d.x)<33. && abs(d.y)<18.){
		float span = max(0.,1.-d.x*d.x/870.);
		float bottom = 8.*span;
		float edge = mix(-12.*span-2.,bottom,eyes.z);
		float lid = (1.-smoothstep(edge-1.,edge+1.,d.y))*smoothstep(-17.,-10.,d.y);
		lid *= (1.-smoothstep(23.,32.,abs(d.x)))*smoothstep(0.,.23,eyes.z);
		vec3 skin = textureLod(portrait,UV+vec2(0.,(16.-d.y)/1024.),.7).rgb;
		base = mix(base,skin*(.84+.12*span),lid);
		base *= 1.-.7*eyes.z*span*(1.-smoothstep(.4,2.,abs(d.y-edge)));
	}
	float open_mask = smoothstep(.05,1.3,gap-abs(line));
	vec3 cavity = mix(vec3(.036,.006,.008),vec3(.21,.145,.12),smoothstep(.44,.93,-line/max(.1,gap)));
	ALBEDO = mix(base,cavity,open_mask);
	ROUGHNESS = .82-.32*iris*(1.-eyes.z);
}
