shader_type spatial;
render_mode diffuse_burley, specular_schlick_ggx;
uniform sampler2D pigment : source_color, filter_linear_mipmap_anisotropic;
uniform sampler2D relief : hint_normal, filter_linear_mipmap_anisotropic;
uniform float tension : hint_range(0.,1.);
void fragment(){
	vec3 color=texture(pigment,UV).rgb;
	vec3 map=texture(relief,UV).rgb;
	vec2 tile=UV*3600.;
	float detail=1.-smoothstep(.5,2.8,length(fwidth(tile)));
	vec3 fine=texture(relief,UV*13.).rgb;
	float incidence=1.-max(0.,dot(NORMAL,VIEW));
	float edge=incidence*incidence;
	NORMAL_MAP=vec3(map.xy+.12*detail*(fine.xy-.5),map.z);
	NORMAL_MAP_DEPTH=.78;
	ALBEDO=color*(1.+vec3(.081,.023,.014)*edge);
	ROUGHNESS=clamp(.54+.12*(map.y-.5)+detail*.1*(fine.x-.5)-.038*tension,.38,.68);
	SPECULAR=.33+.055*edge;
}
