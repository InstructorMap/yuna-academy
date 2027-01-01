shader_type spatial;
render_mode unshaded, cull_disabled, shadows_disabled;
// Study light in view space, independent of the incident scene and camera roll.
uniform vec3 dye : source_color;
uniform bool picked = false;
void fragment(){
	vec3 n = normalize(NORMAL);
	if(n.z < 0.0) n = -n;
	vec3 key = normalize(vec3(-0.45,0.8,0.6));
	float diffuse = 0.39 + 0.54*max(0.,dot(n,key)) + 0.08*n.z;
	float sheen = pow(max(dot(n,normalize(key+vec3(0.,0.,1.))),0.),27.);
	vec3 color = picked ? vec3(1.,.71,.15) : dye;
	ALBEDO = color*diffuse + vec3(.105*sheen + .045*pow(1.-min(1.,n.z),2.));
}
