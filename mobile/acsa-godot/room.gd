extends Node3D
var a
func box(x,y,z,w,h,d,m):
	return a.block(self,Vector3(x,y,z),Vector3(w,h,d),m)
func setup(scene,place):
	a=scene
	if place=="ambulance": return
	var wood=a.material(Color("#986448"))
	var window=a.material(Color("#6999aa"),.23,.33)
	var grey=a.material(Color("#505965"))
	var red=a.material(Color("#d94b32"))
	var wall=a.material(Color("#bccfd2"))
	var road=place=="street"
	var air=place=="helicopter"
	box(0,-.07,0,30,.14,30,grey if road or air else (wood if place=="home" else wall))
	box(-.94,.34,-.68,.52,.68,2.06,a.blue)
	box(-.94,.68,-.68,.56,.029,2.09,a.steel)
	if road:
		box(0,4,-12,34,10,.1,window)
		box(-8,4,0,.1,10,30,window)
		for i in range(-4,5):
			box(-2,.01,i*2,.1,.02,1.15,a.white)
			box(i*2.6,1.57,-6,2.54,3.14,.6,wall if i%2 else wood)
			box(i*2.6,1.62,-5.65,1.69,1.2,.05,window)
			box(-4,1.55,i*2,1.2,3.1,1.95,wall)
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
			box(-2.55,.37,z,.22,.082,.23,a.white)
		return
	var x=1.5 if air else 3.4
	var back=-2.35 if air else -3.9
	box(0,1.6,back,2*x,.035+3.2,.1,grey if air else wall)
	box(-x,1.6,0,.1,3.2,9,grey if air else wall)
	box(x,1.6,0,.1,3.2,9,grey if air else wall)
	box(0,3.15,0,2*x,.1,9,a.white)
	for i in [-1,1]:
		box(i*x*.49,1.55,back+.07,x*.76,1.2,.05,a.dark)
		box(i*x*.49,1.55,back+.11,x*.69,1.09,.04,window)
	if air:
		for z in [-1.6,-.8,0,.8,1.6]:
			box(-1.4,1.5,z,.15,3,.08,a.steel)
			box(-1.395,1.5,z+.39,.075,.69,.64,window)
		for i in [-1,1]:
			box(i*.77,.54,-2,.62,.93,.26,a.dark)
			box(i*.77,.62,-1.84,.1,.77,.046,red)
	elif place=="home":
		box(-2.64,.34,.1,.95,.6,2.4,wood)
		box(-3.09,.73,.1,.3,1.09,2.45,a.fabric)
		for i in [-1,0,1]: box(-2.58,.69,i*.79,.81,.23,.76,a.fabric)
		box(-3.27,1.94,.1,.17,1.1,1.8,wood)
		box(-3.16,1.94,.1,.08,.94,1.64,window)
		box(0,.009,-.4,3.8,.015,3.6,a.fabric)
	else:
		for z in [-2.5,-1, .5,2]:
			box(-3.31,1.26,z,.12,.21,1.49,a.blue)
			box(-3.14,1.99,z,.49,.88,1.45,a.white)
			box(-2.88,1.84,z,.04,.052,.57,a.steel)
		for i in range(16): box(1.85,1.42,-3.5+i*.18,.08,2.5,.19,window if i%2 else wall)
