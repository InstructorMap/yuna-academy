shader_type spatial;
render_mode unshaded, cull_disabled, depth_draw_never;
uniform float clock_s = 0.;
varying float opacity;
void vertex(){
	vec3 p=INSTANCE_CUSTOM.xyz;
	float h=fract(p.y-clock_s*(1.6+.52*INSTANCE_CUSTOM.w));
	vec3 anchor=vec3((p.x-.5)*10.,.022+4.*h,(p.z-.63)*9.);
	anchor.x+=.38*(1.-h);
	float clear=smoothstep(.98,1.65,length(anchor.xz*vec2(1.,.69)));
	if(h<.056){
		float r=.02+.037*(1.-h/.056);
		VERTEX=vec3(VERTEX.x*r,0.,VERTEX.y*r);
		opacity=.43*(h/.056);
	}else{
		VERTEX.xy*=vec2(.004,.109);
		VERTEX.x-=.1*VERTEX.y;
		opacity=.39;
	}
	VERTEX+=anchor;
	opacity*=clear;
}
void fragment(){
	float m=1.-smoothstep(.12,.5,abs(UV.x-.5));
	ALBEDO=vec3(.65,.81,1.);
	ALPHA=opacity*m;
}
