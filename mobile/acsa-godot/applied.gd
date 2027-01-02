extends Node3D
var device
var wraps=[]
var lever
var pad
var roll
var elapsed=0.
var depth=0.
var muscle=preload("res://elastic.gd").new()
var poor=false
var aim:Vector3
var last
func clear():
	muscle=preload("res://elastic.gd").new()
	for n in get_children(): n.free()
	device=null
	last=null
	wraps=[]
	lever=null
	pad=null
	roll=null
	elapsed=0.
func start(a,answers):
	if device and device!=last: device.free()
	wraps=[]
	lever=null
	pad=null
	roll=null
	elapsed=0.
	poor=answers[2]!=0
	var leg=a.target=="Pierna"
	aim=a.zone_pos.leg if leg else a.zone_pos.arm
	var dz=[-.071,0.,.103][answers[1]] if a.tool=="Torniquete" else [0.,.115,-.117][answers[1]]
	aim.z+=dz
	device=Node3D.new()
	add_child(device)
	device.position=aim
	device.visible=false
	var dark=a.material(Color("#141d26"),.79)
	var steel=a.material(Color("#adbcc1"),.28,.54)
	var gauze=a.material(Color("#eee8d7"),.96)
	var radius=.094 if leg else .061
	if a.tool=="Compresión":
		pad=Node3D.new()
		device.add_child(pad)
		for i in 4:
			a.block(pad,Vector3(0,.004*i,0),Vector3(.099,.005,.113),gauze).rotation.y=.04*i
		return
	var tour=a.tool=="Torniquete"
	var faces=garment(a) if leg else PackedVector3Array()
	for i in (1 if tour else 5):
		var strip=MeshInstance3D.new()
		var ring=CylinderMesh.new()
		ring.top_radius=radius+.002*i
		ring.bottom_radius=ring.top_radius
		ring.height=.048 if tour else .044
		ring.cap_top=false
		ring.cap_bottom=false
		ring.radial_segments=32
		strip.mesh=ring
		strip.material_override=dark if tour else gauze
		strip.rotation.x=PI/2
		strip.position=Vector3(.006,-radius+.006,(i-2)*.024 if not tour else 0.)
		if not faces.is_empty():
			strip.mesh=contour(faces,strip.position.z,ring.height,i*.0015)
			strip.transform=Transform3D.IDENTITY
			strip.material_override.cull_mode=BaseMaterial3D.CULL_DISABLED
		device.add_child(strip)
		wraps.append(strip)
	if tour:
		a.block(device,Vector3(0,.014,0),Vector3(.092,.018,.053),dark)
		for x in [-.033,.033]:
			a.block(device,Vector3(x,.029,0),Vector3(.009,.025,.041),steel)
		lever=Node3D.new()
		device.add_child(lever)
		lever.position.y=.044
		var grip=preload("res://kit.gd").new()
		grip.prepare()
		grip.rod(Vector3.ZERO,.008,.125,Vector3.RIGHT,"101d25")
		for j in range(-5,6):
			grip.rod(Vector3(j*.011,0,0),.009,.004,Vector3.RIGHT,"ec5234" if j>2 else "334250")
		grip.commit(a,lever)
		for x in [-.036,.036]:
			a.block(device,Vector3(x,.024,.022),Vector3(.016,.011,.01),steel)
		a.block(device,Vector3(-.02,.025,0),Vector3(.016,.004,.046),gauze)
	else:
		roll=MeshInstance3D.new()
		roll.mesh=CylinderMesh.new()
		roll.material_override=gauze
		roll.scale=Vector3(.045,.043,.045)
		roll.rotation.x=PI/2
		device.add_child(roll)
func advance(a,dt):
	var pressing=a.trauma.load_index
	depth=muscle.solve(.007*pressing,dt,.009,190. if a.trauma.fracture else 325.)
	for strip in wraps:
		if is_instance_valid(strip):
			strip.scale=Vector3.ONE-Vector3(1.,0.,1.)*depth*4.
	if a.motion.attached:
		a.motion.set_bone_pose_position(21,a.motion.frame.basis.inverse()*Vector3.DOWN*depth)
		a.bleeding.position.y=-depth
	if is_instance_valid(pad) and is_instance_valid(device): pad.position.y=-depth
	if a.loss_active:
		var flow=.5+.5*sin(a.elapsed+TAU*a.hr*(a.elapsed+a.timer)/60.)
		a.bleeding.material_override.albedo_color=Color(1.,.9,.88)*(.73+.15*flow+.12*a.stress())
	if not device or not a.remaining: return
	elapsed+=dt
	device.visible=elapsed>2.
	if not device.visible: return
	var t=clampf((elapsed-2.)/9.,0.,1.)
	for i in wraps.size(): wraps[i].visible=i<=int(t*5.)
	if lever: lever.rotation.y=t*(.21 if poor else TAU*2.)
	if roll:
		var theta=t*TAU*4.
		roll.position=Vector3(.105*sin(theta),.107*cos(theta)-.074,.098*t-.05)
	if pad: pad.scale.y=1.-.36*smoothstep(0.,.24,t)*(1. if not poor else absf(sin(t*12.)))
func resolve(success,completed=false):
	if not device: return
	if not success and completed:
		# Retain an ineffective placement for inspection until the next attempt.
		device.visible=true
		if roll: roll.visible=false
		return
	if not success:
		device.free()
		device=null
		pad=null
		return
	if last and last!=device: last.free()
	last=device
	device.visible=true
	if roll: roll.visible=false
	for item in wraps: item.visible=true
	if lever: lever.rotation.y=0.

# Sample each cross section from inside the trouser leg. Keep the first exit
# so a ray cannot wrap around the other leg. Coordinates are patient-local.
func garment(a):
	var triangles=PackedVector3Array()
	if not a.motion.attached: return triangles
	for m in a.human.find_children("*","MeshInstance3D",true,false):
		if not "casualsuit" in m.name: continue
		var f=a.motion.frame*m.mesh.get_faces()
		for j in range(0,f.size(),3):
			if absf(f[j].z-aim.z)<.22 and absf(f[j].x-aim.x)<.22:
				triangles.append_array(f.slice(j,j+3))
	return triangles
func contour(f,z,width,offset):
	var st=SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for row in 3:
		var origin=Vector3(.071,.919,aim.z+z+(row-1)*width*.5)
		for i in 32:
			var angle=i*TAU/32.
			var direction=Vector3(sin(angle),cos(angle),0)
			var length=1.
			for j in range(0,f.size(),3):
				var hit=Geometry3D.ray_intersects_triangle(origin,direction,f[j],f[j+1],f[j+2])
				if hit!=null: length=minf(length,origin.distance_to(hit))
			if length>.143: length=.092
			st.set_normal(direction)
			st.add_vertex(origin-aim+direction*(length+.004+offset))
			if row:
				var k=row*32+i
				var n=row*32+(i+1)%32
				for idx in [k-32,n-32,k,k,n-32,n]: st.add_index(idx)
	return st.commit()
