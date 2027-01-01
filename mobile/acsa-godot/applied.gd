extends Node3D
var device
var wraps=[]
var lever
var pad
var roll
var elapsed=0.
var depth=0.
var poor=false
var aim:Vector3
var last
func clear():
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
		device.add_child(strip)
		wraps.append(strip)
	if tour:
		a.block(device,Vector3(0,.014,0),Vector3(.092,.018,.053),dark)
		for x in [-.033,.033]:
			a.block(device,Vector3(x,.029,0),Vector3(.009,.025,.041),steel)
		lever=Node3D.new()
		device.add_child(lever)
		lever.position.y=.044
		a.block(lever,Vector3.ZERO,Vector3(.125,.014,.014),dark)
		a.block(lever,Vector3(.043,0,0),Vector3(.031,.016,.016),a.material(Color("#ed5037")))
	else:
		roll=MeshInstance3D.new()
		roll.mesh=CylinderMesh.new()
		roll.material_override=gauze
		roll.scale=Vector3(.045,.043,.045)
		roll.rotation.x=PI/2
		device.add_child(roll)
func advance(a,dt):
	var pressing=device and pad and a.target=="Pierna" and a.remaining and absf(aim.z-.44)<.01 and elapsed>2.25
	depth=move_toward(depth,.006 if pressing and not poor else 0.,dt*.028)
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
func resolve(success):
	if not device: return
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
