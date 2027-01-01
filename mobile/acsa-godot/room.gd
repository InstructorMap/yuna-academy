extends Node3D
var a
func box(x,y,z,w,h,d,m):
	return a.block(self,Vector3(x,y,z),Vector3(w,h,d),m)
func setup(scene,place):
	a=scene
	extra=Node3D.new()
	extra.name="SceneryHD"
	add_child(extra)
	location=place
	if place!="ambulance":
		box(-.94,.34,-.68,.52,.68,2.06,a.blue)
		box(-.94,.68,-.68,.56,.029,2.09,a.steel)
	if place=="street":
		var grey=a.material(Color("#505965"))
		var red=a.material(Color("#d94b32"))
		var asphalt=a.surfaces[8].duplicate()
		asphalt.uv1_scale=Vector3(14,14,14)
		asphalt.albedo_color=Color("#a6a8ab")
		roadway=box(0,-.008,0,29,.024,29,asphalt)
		preload("res://cabin_trim.gd").new().streetscape(a,self)
		a.shade(self,Vector3(-4.35,.021,-.31),3.12,6.45)
		for i in range(-4,5):
			box(-2,.01,i*2,.1,.02,1.15,a.white)
		box(-4.94,.065,0,1.85,.13,12,grey)
		box(0,.065,-5.21,12,.13,1.5,grey)
		for i in 5:
			var z=-2.7+.91*i
			box(-2.55,.035,z,.44,.07,.44,a.dark)
			var cone=MeshInstance3D.new()
			cone.mesh=CylinderMesh.new()
			cone.mesh.top_radius=.045
			cone.mesh.bottom_radius=.19
			cone.mesh.height=.58
			cone.position=Vector3(-2.55,.35,z)
			cone.material_override=red
			add_child(cone)
			var stripe=MeshInstance3D.new()
			stripe.mesh=CylinderMesh.new()
			stripe.mesh.top_radius=.108
			stripe.mesh.bottom_radius=.132
			stripe.mesh.height=.092
			stripe.position=Vector3(-2.55,.36,z)
			stripe.material_override=a.white
			add_child(stripe)
		dry=asphalt
		setup_rain()
	preload("res://scenery.gd").new().build_room(scene,self,place)
	quality(not a.lite)

var location=""
var extra
var roadway
var dry
var wet
var drops
var raining=false
var clock=0.
var beacon
func setup_rain():
	build_haze()
	wet=ShaderMaterial.new()
	wet.shader=preload("res://wet.gdshader")
	wet.set_shader_parameter("pavement",dry.albedo_texture)
	wet.set_shader_parameter("bumps",dry.normal_texture)
	wet.set_shader_parameter("sky",a.finishes[3].albedo_texture)
	drops=MultiMeshInstance3D.new()
	var mm=MultiMesh.new()
	mm.transform_format=MultiMesh.TRANSFORM_3D
	mm.use_custom_data=true
	mm.mesh=QuadMesh.new()
	mm.instance_count=630
	mm.custom_aabb=AABB(Vector3(-6.,-.1,-6.),Vector3(12.,4.3,10.))
	var rng=RandomNumberGenerator.new()
	rng.seed=1515
	for i in mm.instance_count:
		mm.set_instance_transform(i,Transform3D.IDENTITY)
		mm.set_instance_custom_data(i,Color(rng.randf(),rng.randf(),rng.randf(),rng.randf()))
	drops.multimesh=mm
	drops.material_override=ShaderMaterial.new()
	drops.material_override.shader=preload("res://rain.gdshader")
	drops.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	extra.add_child(drops)
	beacon=OmniLight3D.new()
	beacon.position=Vector3(-3.37,2.31,.79)
	beacon.light_color=Color("317bff")
	beacon.omni_range=3.7
	extra.add_child(beacon)

func quality(high):
	extra.visible=high
	if drops:
		drops.visible=high and raining
		haze.visible=high and raining
		roadway.material_override=wet if drops.visible else dry
	a.key_light.light_color=Color({"street":"dceaff","helicopter":"cbe3ff","home":"ffebd4"}.get(location,"ffffff"))
	a.key_light.light_energy=(.44 if drops and drops.visible else .78) if location=="street" else .38

func _process(dt):
	if not drops or a.lite or a.mode=="paused": return
	clock=fmod(clock+dt,3600.)
	beacon.light_energy=.35+1.5*pow(.5+.5*sin(clock*4.),3.)
	if drops.visible:
		drops.material_override.set_shader_parameter("clock_s",clock)
		haze.material_override.set_shader_parameter("seconds",clock)
		wet.set_shader_parameter("clock_s",clock)

var haze
func build_haze():
	haze=MultiMeshInstance3D.new()
	var mm=MultiMesh.new()
	mm.transform_format=MultiMesh.TRANSFORM_3D
	mm.use_custom_data=true
	mm.mesh=QuadMesh.new()
	mm.instance_count=21
	mm.custom_aabb=AABB(Vector3(-5.,-.4,-3.),Vector3(3.,4.,3.))
	for i in 21:
		mm.set_instance_transform(i,Transform3D.IDENTITY)
		mm.set_instance_custom_data(i,Color(i/21.,0.,0.))
	haze.multimesh=mm
	haze.material_override=ShaderMaterial.new()
	haze.material_override.shader=preload("res://haze.gdshader")
	haze.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	extra.add_child(haze)
