extends Node3D
# Schematic cutaway, separate from the patient mesh and collision hierarchy.
var layers={}
var lungs=[]
var heart
var pulse=0.
var caption=""
var mats={}
var active_layer=""
func paint(c):
	if not mats.has(c):
		var m=StandardMaterial3D.new()
		m.albedo_color=Color(c)
		m.roughness=.56
		mats[c]=m
	return mats[c]
func add_mesh(p,g,pos,col):
	var n=MeshInstance3D.new()
	n.mesh=g
	n.material_override=paint(col)
	n.position=pos
	n.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	p.add_child(n)
	return n
func bulb(p,pos,dim,col):
	var g=SphereMesh.new()
	g.radial_segments=16
	g.rings=9
	var n=add_mesh(p,g,pos,col)
	n.scale=dim
	return n
func line(p,start,end,r,c):
	var g=CylinderMesh.new()
	g.radial_segments=9
	g.top_radius=r
	g.bottom_radius=r
	g.height=start.distance_to(end)+r*.25
	var n=add_mesh(p,g,(start+end)*.5,c)
	n.quaternion=Quaternion(Vector3.UP,start.direction_to(end))
func route(p,pts,r,c):
	for j in range(1,pts.size()): line(p,pts[j-1],pts[j],r,c)
func build():
	position=Vector3(0,10,0)
	var light=OmniLight3D.new()
	add_child(light)
	light.position=Vector3(.33,1.,-.27)
	light.light_energy=.58
	light.omni_range=2.4
	var board=BoxMesh.new()
	board.size=Vector3(4,.05,6)
	add_mesh(self,board,Vector3(0,-.23,0),"0a2032")
	for key in ["bone","muscle","organ","vessel"]:
		var layer=Node3D.new()
		add_child(layer)
		layers[key]=layer
	var bone=layers.bone
	var muscle=layers.muscle
	var organ=layers.organ
	var vessel=layers.vessel
	var ivory="eadac3"
	var sinew="df846b"
	var red="df4243"
	var blue="338edd"
	bulb(bone,Vector3(0,0,-.785),Vector3(.159,.156,.202),ivory)
	bulb(bone,Vector3(0,.049,-.705),Vector3(.115,.109,.103),ivory)
	for i in 25: bulb(bone,Vector3(0,-.047,-.675+i*.030),Vector3(.05,.04,.028),ivory)
	line(bone,Vector3(0,.09,-.536),Vector3(0,.09,-.314),.014,ivory)
	for s in [-1.,1.]:
		bulb(bone,Vector3(.033*s,.076,-.755),Vector3(.043,.024,.04),"574b43")
		for i in 10:
			var z=-.534+i*.028
			var w=s*(.091+.066*sin(.31*i))
			var path=[]
			for j in 9:
				var angle=PI*j/8.
				path.append(Vector3(w*sin(angle),-.074*cos(angle)+.012,z+.035*sin(angle)))
			route(bone,path,.006,ivory)
		var shoulder=Vector3(.206*s,0,-.544)
		var elbow=Vector3(.278*s,0,-.232)
		var wrist=Vector3(.338*s,0,.023)
		route(bone,[Vector3(0,.083,-.534),shoulder,elbow],.015,ivory)
		bulb(bone,Vector3(.072*s,-.013,.011),Vector3(.156,.122,.149),ivory)
		var hip=Vector3(.11*s,0,.063)
		var knee=Vector3(.108*s,0,.42)
		var ankle=Vector3(.116*s,0,.797)
		line(bone,hip,knee,.021,ivory)
		for point in [shoulder,elbow,wrist,hip,knee,ankle]: bulb(bone,point,Vector3.ONE*.056,ivory)
		for d in [-.017,.017]:
			var dx=Vector3(d,0,0)
			line(bone,knee+dx,ankle+dx,.011,ivory)
			line(bone,elbow+dx,wrist+dx,.009,ivory)
		bulb(bone,ankle+Vector3(0,.05,.04),Vector3(.077,.167,.107),ivory)
		for j in 5:
			line(bone,wrist+Vector3(.011*(j-2),0,0),wrist+Vector3(.021*(j-2),0,.14-.01*abs(j-2)),.006,ivory)
		bulb(muscle,Vector3(s*.105,.106,-.441),Vector3(.203,.092,.192),"bf5345")
		bulb(muscle,shoulder,Vector3(.118,.151,.15),sinew)
		for j in 4: bulb(muscle,Vector3(s*.042,.089,-.298+.072*j),Vector3(.081,.07,.067),"cd604c")
		for pair in [[shoulder,elbow],[elbow,wrist],[hip,knee],[knee,ankle]]:
			var p=pair[0]
			var q=pair[1]
			for j in [-1,0,1]:
				var b=bulb(muscle,(p+q)*.5+Vector3(j*.037,.04,0),Vector3(.054,.096,.92*p.distance_to(q)),sinew if j==0 else "ac4339")
				b.quaternion=Quaternion(Vector3.BACK,p.direction_to(q))
		var lung=bulb(organ,Vector3(.101*s,.07,-.411),Vector3(.156,.17,.288),"e08b86")
		set_lung_angle(lung,s)
		lungs.append(lung)
		bulb(organ,Vector3(.043*s,.085,-.791),Vector3(.081,.096,.151),"ce8d9c")
		line(organ,Vector3(0,.156,-.483),Vector3(.087*s,.156,-.416),.012,"c1dfdc")
		bulb(organ,Vector3(.066*s,.029,-.129),Vector3(.056,.063,.104),"a34836")
		for color in [red,blue]:
			var x=.015 if color==red else -.015
			var a=Vector3(x,.182,-.465)
			route(vessel,[a,Vector3(s*.033+x,.178,-.615),Vector3(s*.035+x,.147,-.751)],.006,color)
			route(vessel,[a,Vector3(s*.201,.17,-.536+x),Vector3(s*.275+x,.078,-.237),Vector3(s*.335+x,.073,.052)],.006,color)
			route(vessel,[Vector3(x,.169,-.025),Vector3(s*.09+x,.13,.088),Vector3(s*.109+x,.087,.421),Vector3(s*.116+x,.072,.805)],.007,color)
	for color in [red,blue]:
		var x=.015 if color==red else -.015
		line(vessel,Vector3(x,.182,-.465),Vector3(x,.169,-.025),.011,color)
	line(organ,Vector3(0,.156,-.632),Vector3(0,.156,-.483),.015,"c1dfdc")
	heart=bulb(organ,Vector3(.028,.169,-.367),Vector3(.108,.103,.131),"bc3038")
	heart.rotation.y=.41
	bulb(organ,Vector3(-.056,.111,-.235),Vector3(.215,.116,.125),"883f35")
	bulb(organ,Vector3(.089,.119,-.217),Vector3(.087,.086,.119),"e5a996")
	for j in 4: bulb(organ,Vector3(0,.103,-.139+j*.038),Vector3(.185,.047,.041),"c08065")
	for layer in layers.values(): merge_static(layer)
func set_lung_angle(lung,s):
	lung.rotation.y=.10*s
func open(a,id):
	if layers.is_empty(): build()
	visible=true
	active_layer=id
	for k in layers: layers[k].visible=k==id or k=="bone" or (id=="vessel" and k=="organ")
	var cam=a.camera
	cam.position=position+Vector3(-.046,1.28,0)
	cam.look_at(position+Vector3(-.046,0,0),Vector3.RIGHT)
	caption={"bone":"Huesos · cráneo, columna, caja torácica, pelvis y extremidades","muscle":"Músculos · pectorales, abdomen y grupos de las extremidades","organ":"Órganos · encéfalo, pulmones, corazón, hígado y tubo digestivo","vessel":"Circulación sistémica · arterias en rojo y venas en azul"}[id]
	update(a,0.)
func update(a,dt):
	if not visible or layers.is_empty(): return
	pulse=fmod(pulse+dt*a.hr/60.,1.)
	heart.scale=Vector3(.108,.103,.131)*(1.-.11*pow(maxf(0.,sin(TAU*pulse)),3.))
	for lung in lungs: lung.scale.y=.17+.016*(1.-cos(a.phase))
func merge_static(layer):
	var batches={}
	for n in layer.get_children():
		if n==heart or n in lungs: continue
		var mat=n.material_override
		if mat not in batches:
			batches[mat]=SurfaceTool.new()
			batches[mat].begin(Mesh.PRIMITIVE_TRIANGLES)
		batches[mat].append_from(n.mesh,0,n.transform)
		n.free()
	for mat in batches:
		var n=MeshInstance3D.new()
		layer.add_child(n)
		n.mesh=batches[mat].commit()
		n.material_override=mat
		n.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
