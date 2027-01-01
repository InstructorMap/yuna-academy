shader_type spatial;
render_mode unshaded, cull_disabled, depth_draw_never;
uniform float seconds;
varying float density;
void vertex(){
	float seed=INSTANCE_CUSTOM.x;
	float f=fract(seconds*.21+seed);
	vec3 origin=vec3(-3.42-.54*f+.17*sin(23.*seed),.14+1.89*f,-2.32+.53*f+.28*cos(38.*seed));
	float size=.27+f*1.27;
	vec3 local=(VIEW_MATRIX*vec4(origin,1.)).xyz;
	POSITION=PROJECTION_MATRIX*vec4(local+vec3(VERTEX.xy*size,0.),1.);
	density=sin(f*3.14159)*.18;
}
void fragment(){
	vec2 uv=UV*2.-1.;
	float dist=length(uv)+.074*sin(uv.x*11.+seconds)*cos(uv.y*13.);
	ALBEDO=vec3(.58,.63,.66);
	ALPHA=(1.-smoothstep(.15,.98,dist))*density;
}
