extends Node3D
# Patient-local coordinates for the existing supine Daniel model.
const CONTACT={"open":Vector3(-.06,1.076,-.626),"opa":Vector3(-.06,1.145,-.682),"o2":Vector3(-.06,1.24,-.85),"bag":Vector3(-.06,1.169,-.701),"tube":Vector3(-.06,1.15,-.68),"sga":Vector3(-.06,1.15,-.68),"iv":Vector3(.247,.967,-.114),"io":Vector3(.057,.998,.487),"pads":Vector3(-.166,1.08,-.473),"other":Vector3(.119,.981,-.305),"cpr":Vector3(-.055,1.106,-.343)}
var kind=""
var placed={}
var ghost
var bulb
var target
var touched=false
var held=false
var angle=0
func item(a,k):
	var obj=Node3D.new()
	add_child(obj)
	var b=preload("res://kit.gd").new()
	b.prepare()
	var ink="153548"
	var aqua="16aeaf"
	var pearl="e2edea"
	var steel="b2c5d0"
	var orange="ff9134"
	if k in ["pads","other","iv","io"]:
		# Local training window on the clothed model.
		b.part(Vector3(0,-.009,0),Vector3(.126,.017,.166) if k in ["pads","other"] else Vector3(.077,.015,.124),"b9846b")
	if k in ["pads","other"]:
		b.part(Vector3.ZERO,Vector3(.102,.009,.137),pearl)
		b.part(Vector3(0,.005,0),Vector3(.092,.005,.122),ink)
		b.part(Vector3(0,.008,0),Vector3(.082,.004,.112),Color("d2924c").to_html(false))
		b.rod(Vector3(0,.014,0),.014,.014,Vector3.UP,steel,1)
		for i in 10: b.rod(Vector3(0,.017+i*.002,-i*.014),.003,.016,Vector3.FORWARD,orange)
	elif k in ["cpr","open"]:
		for j in 2:
			var hand=Node3D.new()
			obj.add_child(hand)
			hand.rotation.y=j*1.46
			hand.position=Vector3(0,j*.039,0) if k=="cpr" else Vector3(0,.087*j,-.155*j)
			var mat=a.material(Color("1388a9"))
			a.oval(hand,Vector3(0,.026,0),Vector3(.105,.053,.09),mat)
			for i in 4: a.oval(hand,Vector3(.058,.024,.019*(i-1.5)),Vector3(.086-.007*absf(i-1.5),.021,.019),mat)
			a.oval(hand,Vector3(.02,.03,.045),Vector3(.065,.025,.022),mat).rotation.y=-.57
			a.oval(hand,Vector3(-.053,.072,0),Vector3(.071,.128,.064),mat).rotation.z=.5
	elif k=="bag":
		a.oval(obj,Vector3(0,.02,0),Vector3(.116,.059,.143),a.material(Color("8bbbc1"),.25))
		b.rod(Vector3(0,.066,0),.023,.058,Vector3.UP,pearl)
		b.rod(Vector3(0,.092,-.044),.018,.103,Vector3.FORWARD,ink)
		bulb=a.oval(obj,Vector3(0,.096,-.185),Vector3(.134,.128,.235),a.material(Color("058e9f"),.3))
		for i in [-1,1]: b.rod(Vector3(0,.096,-.185+.108*i),.029,.023,Vector3.FORWARD,pearl)
	elif k=="o2":
		b.rod(Vector3(0,.025,0),.013,.05,Vector3.UP,aqua)
		for j in 34:
			b.rod(Vector3(.01*j,.043-.00017*j*j,.015*sin(j*.18)),.003,.012,Vector3(1,-.034*j,.27*cos(j*.18)).normalized(),aqua)
	elif k in ["tube","sga","opa"]:
		var length=.058 if k=="opa" else .154
		for j in 20:
			var u=j/20.
			b.rod(Vector3(.047*u*u,.009+length*u,-.033*u),.012 if k!="tube" else .008,length*.072,Vector3(.094*u,length,-.033).normalized(),pearl if j%5 else ink)
		b.rod(Vector3(0,.01,0),.024,.01,Vector3.UP,orange if k=="opa" else aqua)
		b.rod(Vector3(.047,length+.01,-.033),.015,.025,Vector3.UP,aqua)
	else:
		b.rod(Vector3(0,.007,0),.003,.077,Vector3.BACK,steel,1)
		b.part(Vector3(0,.012,.028),Vector3(.044,.008,.018),aqua)
		b.rod(Vector3(0,.013,.043),.007,.04,Vector3.BACK,orange)
		if k=="io":
			b.rod(Vector3(0,.046,0),.014,.08,Vector3.UP,ink)
			b.part(Vector3(0,.101,0),Vector3(.053,.041,.102),orange)
			b.part(Vector3(.0,.126,.064),Vector3(.047,.083,.04),ink)
		else:
			for j in 12: b.rod(Vector3(.0004*j*j,.014,.065+j*.009),.0028,.014,Vector3(j*.09,0,1).normalized(),pearl)
	b.commit(a,obj)
	return obj
func cancel():
	if is_instance_valid(ghost): ghost.free()
	ghost=null
	kind=""
	held=false
func prepare(a,k):
	cancel()
	kind=k
	target=CONTACT[k]
	angle=0
	touched=false
	ghost=item(a,k)
	# Supine patient with head toward -Z and anterior toward +Y.
	# Patient right is -X, left is +X. Follow the lateral wall.
	if k=="pads": ghost.rotation.z=.32
	if k=="other": ghost.rotation.z=-1.28
	ghost.position=target+Vector3(.179,.037,.08)
	var distance=.86 if k in ["other","pads","cpr"] else .64
	a.camera.position=target+Vector3(.09,distance,.27)
	a.camera.look_at(target+Vector3(.055,.025,.042))
func move_to(a,pos):
	if ghost==null: return
	var ray=a.camera.project_ray_origin(pos)
	var hit=Plane(Vector3.UP,target.y+.027).intersects_ray(ray,a.camera.project_ray_normal(pos))
	if hit!=null:
		ghost.position=hit
		touched=true
func rotate_item():
	angle=(angle+1)%4
	ghost.basis=Basis(Vector3.BACK,(-1.28 if kind=="other" else (.32 if kind=="pads" else 0.)))*Basis(Vector3.UP,angle*PI*.5)
func aligned():
	if not touched: return false
	var err=ghost.position-target
	return Vector2(err.x,err.z).length()<(.072 if kind in ["pads","other"] else .052) and (angle==0 or (kind in ["pads","other","cpr"] and angle==2))
func accept():
	ghost.position=target
	if placed.has(kind): placed[kind].free()
	placed[kind]=ghost
	ghost=null
	kind=""
	held=false
func remove_item(k):
	if placed.has(k):
		placed[k].free()
		placed.erase(k)
func animate(m,compression,expansion):
	if placed.has("cpr"):
		placed.cpr.visible=m.compressing
		placed.cpr.position.y=CONTACT.cpr.y-compression
	if placed.has("bag"):
		placed.bag.visible=not m.clear or m.advanced_air()
		if m.advanced_air():
			placed.bag.get_child(0).hide()
			placed.bag.position=Vector3(-.013,1.269,-.713)
	if is_instance_valid(bulb): bulb.scale.x=.134*(1.-.45*expansion)
	for k in ["pads","other"]:
		if placed.has(k): placed[k].position.y=CONTACT[k].y-compression*(.06 if k=="other" else .35)+.008*expansion
