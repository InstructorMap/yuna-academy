extends RefCounted

var material:ShaderMaterial
var gaze=Vector2.ZERO
var blink=0.
var next_blink=0.
var sequence=0
var female=false
var focus=0.
var concern=0.
var articulation=Vector2.ZERO
var lift=0.

func bind(obj,f):
	female=f
	next_blink=1.68 if f else 2.75
	for item in obj.find_children("*","MeshInstance3D",true,false):
		for i in item.mesh.get_surface_count():
			var source=item.mesh.surface_get_material(i)
			if not source is StandardMaterial3D or source.resource_name!="Portrait": continue
			material=ShaderMaterial.new()
			material.shader=preload("res://tutor_face.gdshader")
			material.set_shader_parameter("portrait",source.albedo_texture)
			material.set_shader_parameter("sophia",float(female))
			item.set_surface_override_material(i,material)
			return

func update(dt,t,local_target,working,level,rounding,urgency=0.):
	if not material: return
	var elapsed=t-next_blink
	if elapsed>.21:
		next_blink=t+[3.74,2.8,4.25,3.17][sequence%4]+(.23 if female else 0.)
		sequence+=1
	blink=smoothstep(0.,.065,elapsed)*(1.-smoothstep(.083,.21,elapsed))
	var look=local_target.normalized()
	var shift=Vector2(look.x*9.,-look.y*7.)
	shift+=Vector2(.6,.28)*tanh(6.*sin(2.17*t+(1.7 if female else 0.)))
	gaze=gaze.lerp(shift.clamp(Vector2(-4.,-3.),Vector2(4.,3.)),1.-exp(-18.*dt))
	focus=lerpf(focus,float(working),1.-exp(-5.*dt))
	concern=lerpf(concern,clampf(urgency,0.,1.),1.-exp(-dt*4.))
	var target=Vector2(clampf(level,0.,1.),clampf(rounding,0.,1.)*smoothstep(.01,.21,level))
	articulation=articulation.lerp(target,1.-exp(-dt*(32. if level>articulation.x else 21.)))
	lift=lerpf(lift,articulation.x*.84-.54*focus+.09*sin(t*2.),1.-exp(-11.*dt))
	material.set_shader_parameter("concern",concern)
	material.set_shader_parameter("eyes",Vector4(gaze.x,gaze.y,maxf(blink,.11*focus),lift))
	material.set_shader_parameter("speech_pose",Vector3(articulation.x,articulation.y,focus))
