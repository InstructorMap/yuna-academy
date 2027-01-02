extends Node3D
var lid
var drawer
var opening=false
var sliding=false
var cut=false
var spread=false
var width=0.
var fabric=[]
var drops=[]
var hose
var clock=0.
func setup(a):
	var navy=a.material(Color("#18364b"))
	var red=a.material(Color("#ad3b38"))
	var bag=Node3D.new()
	add_child(bag)
	bag.position=Vector3(-.922,.25,-.68)
	for side in [-1,1]:
		a.block(bag,Vector3(side*.17,.14,0),Vector3(.023,.28,.51),red)
		a.block(bag,Vector3(0,.14,side*.245),Vector3(.34,.28,.022),red)
	for i in 3:
		a.block(bag,Vector3(0,.15,-.15+i*.15),Vector3(.29,.21,.127),a.white if i!=1 else navy)
	lid=Node3D.new()
	bag.add_child(lid)
	lid.position=Vector3(-.18,.29,0)
	a.block(lid,Vector3(.18,0,0),Vector3(.37,.035,.52),red)
	a.block(lid,Vector3(.18,.027,0),Vector3(.05,.024,.19),navy)
	drawer=Node3D.new()
	add_child(drawer)
	drawer.position=Vector3(-.92,.27,-.136)
	a.block(drawer,Vector3.ZERO,Vector3(.35,.042,.38),navy)
	a.block(drawer,Vector3(.166,.143,0),Vector3(.023,.305,.38),navy)
	a.block(drawer,Vector3(.193,.19,0),Vector3(.033,.022,.14),a.steel)
	for i in 4:
		a.block(drawer,Vector3(0,.061,-.123+i*.08),Vector3(.24,.079,.068),a.white)
	hose=preload("res://lead.gd").new()
	hose.start=Vector3(.92,.84,-1.48)
	hose.end_point=Vector3(-.025,1.23,-.74)
	add_child(hose)
	hose.setup(a)
	hose.hide()
	var wet=a.material(Color("#790f19"),.18)
	if a.motion.wound_points.size()==192:
		var vertices=a.motion.wound_points
		for i in 8:
			var path=[]
			for ring in 6: path.append(vertices[ring*32+i*4])
			var drop=a.oval(self,path[0],Vector3(.014,.007,.018),wet)
			drops.append([drop,path])
			drop.hide()
func reset():
	opening=false
	sliding=false
	cut=false
	spread=false
	width=0.
	clock=0.
	if not lid: return
	lid.rotation.z=0.
	drawer.position.x=-.92
	hose.hide()
	for pair in drops: pair[0].hide()
	for mat in fabric: mat.set_shader_parameter("gap",0.)
func operate(a,id):
	match id:
		"lid26": opening=not opening
		"drawer26": sliding=not sliding
		"cut26":
			if cut: spread=true
			cut=true
	if id=="cut26":
		a.camera.position=Vector3(.28,1.56,.56)
		a.camera.look_at(Vector3(.07,1.,.42))
		a.record("Prenda apartada en el muslo." if spread else "Corte longitudinal en la prenda del muslo.")
	else:
		a.camera.position=Vector3(-.395,.69,-.22)
		a.camera.look_at(Vector3(-.9,.46,-.49))
		a.record(("Bolso abierto." if opening else "Bolso cerrado.") if id=="lid26" else ("Cajón abierto." if sliding else "Cajón cerrado."))
	a.menu="access26"
	a.buttons()
func step(a,dt):
	if not lid: return
	lid.rotation.z=move_toward(lid.rotation.z,1.75 if opening else 0.,dt*3.)
	drawer.position.x=move_toward(drawer.position.x,-.68 if sliding else -.92,dt*.44)
	var prior=width
	width=move_toward(width,.063 if spread else (.006 if cut else 0.),dt*.105)
	if prior!=width:
		for mat in fabric: mat.set_shader_parameter("gap",width)
	hose.visible=a.cardio.oxygen
	clock+=dt*(.35+.65*a.hr/90.)*(1.-a.trauma.load_index)
	for i in drops.size():
		var drop=drops[i][0]
		drop.visible=a.loss_active and a.trauma.load_index<.94
		if not drop.visible: continue
		var r=fposmod(clock*.83+i*.381,1.)*4.99
		var path=drops[i][1]
		drop.position=path[int(r)].lerp(path[int(r)+1],r-int(r))+Vector3.UP*(.003-a.applied.depth)
		drop.scale=Vector3(.012,.007,.017)*sin(PI*r/5.)
