shader_type spatial;
uniform sampler2D cloth : source_color, filter_linear_mipmap_anisotropic;
uniform sampler2D relief : hint_normal;
uniform float gap=0.;
varying vec3 point;
void vertex(){
	point=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
	float d=point.x-.07;
	float mask=smoothstep(.935,.99,point.y)*(1.-smoothstep(.066,.115,abs(point.z-.42)));
	float edge=exp(-pow(abs(abs(d)-gap)*64.,2.))*mask*smoothstep(0.,.02,gap);
	VERTEX+=transpose(mat3(MODEL_MATRIX))*vec3(sign(d)*edge*.005,edge*.012,0.)/max(dot(MODEL_MATRIX[0].xyz,MODEL_MATRIX[0].xyz),.0001);
}
void fragment(){
	float seam=gap*(1.-smoothstep(.066,.115,abs(point.z-.42)));
	if(point.y>.95 && abs(point.x-.07)<seam) discard;
	ALBEDO=texture(cloth,UV).rgb;
	NORMAL_MAP=texture(relief,UV).rgb;
	ROUGHNESS=.86;
}
