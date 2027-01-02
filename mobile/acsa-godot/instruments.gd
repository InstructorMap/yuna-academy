extends Node3D
# Patient-local coordinates for the existing supine Daniel model.
const CONTACT={"sensor":Vector3(.245,.938,.11),"cuff":Vector3(.209,.953,-.318),"open":Vector3(-.06,1.076,-.626),"opa":Vector3(-.06,1.145,-.682),"o2":Vector3(-.06,1.24,-.85),"bag":Vector3(-.06,1.169,-.701),"tube":Vector3(-.06,1.15,-.68),"sga":Vector3(-.06,1.15,-.68),"iv":Vector3(.247,.967,-.114),"io":Vector3(.057,.998,.487),"pads":Vector3(-.166,1.08,-.473),"other":Vector3(.119,.981,-.305),"cpr":Vector3(-.055,1.106,-.343)}
var surface
func build_contact(a):
	if surface or not a.motion.attached: return
	var faces=PackedVector3Array()
	for mesh in a.human.find_children("*","MeshInstance3D",true,false):
		if "casualsuit" in mesh.name or mesh==a.motion.skin_face:
			faces.append_array(a.motion.frame*mesh.mesh.get_faces())
	if not faces.is_empty():
		surface=TriangleMesh.new()
		surface.create_from_faces(faces)
var attempt
func keep_attempt():
	if not is_instance_valid(ghost): return
	if is_instance_valid(attempt): attempt.free()
	attempt=ghost
	ghost=null
	kind=""
	held=false
func clear_attempt():
	if is_instance_valid(attempt): attempt.free()
	attempt=null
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
		for j in 12:
			b.part(Vector3(-.031+j*.0055,.011,.041),Vector3(.002,.001,.012 if j%3 else .018),ink)
		for j in 6: b.rod(Vector3(0,.018,-.013-j*.004),.006-j*.00045,.003,Vector3.FORWARD,ink)
		var prev=Vector3(0,.018,-.034)
		for j in range(1,33):
			var u=j/32.
			var end=Vector3(-.23*u*u,.018+.05*sin(PI*u)-.065*u*u,-.034-.37*u)
			b.rod((prev+end)*.5,.0032,prev.distance_to(end)+.001,(end-prev).normalized(),orange,0,8)
			prev=end
	elif k in ["cpr","open"]:
		for i in 32:
			var u=i*TAU/32.
			b.rod(Vector3(.042*cos(u),.009,.042*sin(u)),.0028,.009,Vector3(-sin(u),0,cos(u)),aqua if i%8 else pearl)
		b.part(Vector3(0,.009,0),Vector3(.004,.005,.036),pearl)
		b.part(Vector3(0,.009,0),Vector3(.036,.005,.004),pearl)
	elif k=="bag":
		a.oval(obj,Vector3(0,.02,0),Vector3(.116,.059,.143),a.material(Color("8bbbc1"),.25))
		b.rod(Vector3(0,.066,0),.023,.058,Vector3.UP,pearl)
		b.rod(Vector3(0,.092,-.044),.018,.103,Vector3.FORWARD,ink)
		for j in 8:
			b.rod(Vector3(0,.092,-.026-j*.005),.020,.0025,Vector3.FORWARD,steel,1)
		for i in 16:
			var u=i*TAU/16.
			b.rod(Vector3(.023*cos(u),.071,.023*sin(u)),.0018,.019,Vector3.UP,aqua)
		bulb=a.oval(obj,Vector3(0,.096,-.185),Vector3(.134,.128,.235),a.material(Color("058e9f"),.3))
		for i in [-1,1]: b.rod(Vector3(0,.096,-.185+.108*i),.029,.023,Vector3.FORWARD,pearl)
	elif k=="sensor":
		for side in [-1,1]:
			b.part(Vector3(0,.012*side,0),Vector3(.034,.012,.06),ink)
		b.part(Vector3(0,.02,0),Vector3(.021,.004,.037),aqua)
		b.rod(Vector3(0,0,-.023),.007,.037,Vector3.RIGHT,steel,1)
		for i in 24:
			b.rod(Vector3(.009*i,.01-.00038*i*i,-.026),.0026,.023,Vector3(1,-.085*i,0).normalized(),ink,0,8)
	elif k=="cuff":
		b.rod(Vector3.ZERO,.073,.133,Vector3.BACK,ink,0,36)
		for side in [-1,1]: b.rod(Vector3(0,0,side*.063),.074,.005,Vector3.BACK,aqua,0,36)
		b.part(Vector3(0,.072,0),Vector3(.049,.006,.09),pearl)
		for j in 8: b.part(Vector3(.012,.076,-.033+j*.009),Vector3(.016 if j%2 else .026,.002,.002),ink)
	elif k=="o2":
		a.oval(obj,Vector3(0,.017,0),Vector3(.106,.056,.134),a.material(Color("73bdca"),.27))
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
		for i in 5: b.rod(Vector3(0,.013,.038+.004*i),.008,.0019,Vector3.BACK,ink)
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
	build_contact(a)
	clear_attempt()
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
		# Finite reach and separation of the handles while dragging. Preserve
		# lateral mistakes for assessment, never snap a miss onto the target.
		var offset=(hit-target).limit_length(.34)
		ghost.position=target+offset
		if surface:
			var contact=surface.intersect_ray(ghost.position+Vector3.UP*.5,Vector3.DOWN)
			if not contact.is_empty():
				ghost.position.y=contact.position.y+.014
			elif Vector2(offset.x,offset.z).length()>.072:
				ghost.position.y=.84
		for key in placed:
			if key=="cpr": continue
			var other=placed[key].position
			if ghost.position.distance_to(other)<.045:
				ghost.position.y=other.y+.045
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
	if kind in ["cpr","open"]: ghost.hide()
	if kind=="o2": ghost.get_child(0).hide()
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
		placed.cpr.visible=false
		placed.cpr.position.y=CONTACT.cpr.y-compression
	if placed.has("bag"):
		placed.bag.visible=not m.clear or m.advanced_air()
		if m.advanced_air():
			placed.bag.get_child(0).hide()
			placed.bag.position=Vector3(-.013,1.269,-.713)
	if is_instance_valid(bulb): bulb.scale.x=.134*(1.-.45*expansion)
	for k in ["pads","other"]:
		if placed.has(k): placed[k].position.y=CONTACT[k].y-compression*(.06 if k=="other" else .35)+.008*expansion

# Render the device from the case state. No secondary physiology clock.
func sync_case(a):
	var flags={"bag":a.cardio.bag,"o2":a.cardio.oxygen,"sensor":a.monitoring,"cuff":a.evidence.has("pressure")}
	for k in flags:
		if not flags[k]:
			remove_item(k)
		elif not placed.has(k):
			placed[k]=item(a,k)
			placed[k].position=CONTACT[k]
	if placed.has("o2"):
		placed.o2.position=CONTACT.o2 if flags.bag else CONTACT.bag
		placed.o2.get_child(0).visible=not flags.bag
func reset_devices():
	clear_attempt()
	cancel()
	for k in placed.keys(): remove_item(k)
