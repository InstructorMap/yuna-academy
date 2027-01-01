extends RefCounted
# Bake the modular trim once, grouped by finish.
var batches=[]
var used=[false,false,false]
var source
var flat=BoxMesh.new().get_mesh_arrays()
func part(center:Vector3,size:Vector3,color:String,r=.008,finish=0,angle=0.):
	var rot=Basis(Vector3.FORWARD,angle)
	var batch=batches[finish]
	used[finish]=true
	var radius=minf(r,size[size.min_axis_index()]*.48)
	var inner=size*.5-Vector3.ONE*radius
	var tint=Color(color)
	if size.length()>1.8 and radius<.04:
		for i in flat[Mesh.ARRAY_INDEX]:
			batch.set_normal(rot*flat[Mesh.ARRAY_NORMAL][i])
			batch.set_color(tint)
			batch.add_vertex(center+rot*(flat[0][i]*size))
		return
	for i in source[Mesh.ARRAY_INDEX]:
		var v:Vector3=source[0][i]
		var core=v.sign()*inner
		var n=(v*2.-v.sign()*.33333333).normalized()
		batch.set_normal(rot*n)
		batch.set_color(tint)
		batch.add_vertex(center+rot*(core+radius*n))
func prepare():
	var box=BoxMesh.new()
	box.subdivide_width=2
	box.subdivide_height=2
	box.subdivide_depth=2
	source=box.get_mesh_arrays()
	for i in 3:
		var st=SurfaceTool.new()
		st.begin(Mesh.PRIMITIVE_TRIANGLES)
		batches.append(st)
func build(a):
	prepare()
	var seal="172b39"
	var trim="a6bdca"
	var white="d8e3e7"
	var teal="008781"
	for s in [-1,1]:
		var x=s*.56
		part(Vector3(x,1.13,-2.132),Vector3(1.106,2.21,.07),seal,.032)
		part(Vector3(x,1.13,-2.09),Vector3(1.071,2.16,.056),white,.026)
		part(Vector3(x,1.47,-2.058),Vector3(.95,.851,.072),seal,.035)
		part(Vector3(x,1.47,-2.021),Vector3(.876,.765,.022),"304e65",.011,1)
		for k in 3: part(Vector3(x,1.47,-2.003),Vector3(.083,.356,.014),"93bbce",.006,0,k*PI/3)
		part(Vector3(x,.953,-2.044),Vector3(1.066,.086,.041),teal)
		part(Vector3(x,.425,-2.054),Vector3(.954,.64,.046),trim,.022,1)
		for j in 5: part(Vector3(x,.25+j*.075,-2.028),Vector3(.755,.023,.018),seal)
		for y in [.82,1.85]:
			part(Vector3(s*1.05,y,-2.026),Vector3(.115,.09,.087),trim,.02,1)
		for y in [.64,.82]: part(Vector3(s*.113,y,-2.002),Vector3(.046,.046,.145),seal)
		part(Vector3(s*.113,.73,-1.932),Vector3(.052,.236,.048),"efac30",.022)
		part(Vector3(s*.425,2.231,0),Vector3(.235,.079,4.36),seal,.036)
		for z in [-1.42,0.,1.42]:
			part(Vector3(s*.425,2.184,z),Vector3(.178,.027,1.27),white,.013,2)
	part(Vector3(0,2.047,-2.048),Vector3(.76,.132,.061),seal,.028)
	part(Vector3(0,2.047,-2.012),Vector3(.65,.064,.016),white,.007,2)
	# Recessed service bay, regulator housings and colour coded connections.
	part(Vector3(-1.095,1.152,-.66),Vector3(.141,.424,1.19),seal,.046)
	part(Vector3(-1.021,1.152,-.66),Vector3(.037,.365,1.135),trim,.018,1)
	for i in 4:
		var z=-1.056+i*.257
		part(Vector3(-.993,1.16,z),Vector3(.045,.267,.211),white,.019)
		part(Vector3(-.968,1.107,z),Vector3(.042,.117,.114),seal,.02)
		part(Vector3(-.942,1.107,z),Vector3(.048,.079,.074),[teal,"e0a43b","4c83bb",teal][i],.023)
		part(Vector3(-.961,1.246,z),Vector3(.033,.026,.126),seal)
	# Soft medical pack, edging, zipper, reflective webbing.
	part(Vector3(-.866,.839,0),Vector3(.492,.341,.634),"932830",.082)
	part(Vector3(-.607,.826,0),Vector3(.106,.25,.54),"c73c35",.048)
	for z in [-.192,.192]:
		part(Vector3(-.554,.824,z),Vector3(.023,.229,.052),seal)
		part(Vector3(-.539,.824,z),Vector3(.012,.072,.058),"e8ca54")
	for dim in [Vector3(.018,.135,.042),Vector3(.018,.042,.135)]: part(Vector3(-.551,.823,0),dim,white)
	part(Vector3(-.85,1.026,0),Vector3(.057,.041,.34),seal,.019)
	for z in [-.15,.15]: part(Vector3(-.85,.998,z),Vector3(.055,.081,.048),seal,.018)
	commit(a,a.props)
func commit(a,parent):
	for i in 3:
		if not used[i]: continue
		var node=MeshInstance3D.new()
		batches[i].index()
		node.mesh=batches[i].commit()
		var m=a.material(Color.WHITE,[.57,.32,.4][i],.45 if i==1 else 0.)
		m.vertex_color_use_as_albedo=true
		m.vertex_color_is_srgb=true
		if i==2:
			m.emission_enabled=true
			m.emission=Color("d7f2ff")
			m.emission_energy_multiplier=1.25
		node.material_override=m
		parent.add_child(node)

func streetscape(a,parent):
	prepare()
	var ink="213243"
	var curb="b6b6b1"
	for i in range(-3,4):
		var x=4.5*i
		var z=-7.15-abs(i%3)*.56
		var h=4.3+float((i+4)%3)*2.16
		var facade=["ad795d","b8c5c0","d1b88e","9aabae"][(i+4)%4]
		part(Vector3(x,h*.5,z),Vector3(4.47,h,3.45),facade,.037)
		part(Vector3(x,h,z),Vector3(4.48,.23,3.65),curb)
		for level in range(1,int((h-1.)/2.)):
			for dx in [-1.,1.]:
				var p=Vector3(x+dx,1.51+2.*level,z+1.74)
				part(p,Vector3(1.4,1.34,.15),ink)
				part(p+Vector3(0,0,.085),Vector3(1.29,1.23,.044),"59778a",.01,1)
				part(p+Vector3(0,0,.121),Vector3(.052,1.23,.049),curb)
				part(p+Vector3(0,-.665,.135),Vector3(1.55,.091,.27),curb)
		part(Vector3(x,1.22,z+1.74),Vector3(4.13,2.44,.101),ink)
		for k in [-1,0,1]:
			part(Vector3(x+1.31*k,1.27,z+1.808),Vector3(1.22,2.22,.052),["4d6471","354e5b","48636c"][k+1],.01,1)
		part(Vector3(x,2.41,z+2.16),Vector3(4.26,.25,1.18),"19666b" if i%2 else "974738")
		part(Vector3(x,2.259,z+2.51),Vector3(3.91,.029,.085),"ffe4b5",.01,2)
		part(Vector3(x,.091,-5.91),Vector3(4.49,.182,3.14),curb)
		part(Vector3(x,.112,-4.32),Vector3(4.48,.221,.13),"dbb043")
		part(Vector3(-8.1,h*.5,4.4*i),Vector3(4.8,h,4.37),facade)
		for j in [-1,0,1]:
			part(Vector3(-5.66,1.43,i*4.4+j*1.39),Vector3(.15,2.56,1.32),ink)
			part(Vector3(-5.56,1.49,i*4.4+j*1.39),Vector3(.051,2.27,1.15),"42657a",.014,1)
		part(Vector3(-5.53,2.83,i*4.4),Vector3(.74,.23,4.38),curb)
	for x in [-4.,2.8]:
		part(Vector3(x,1.96,-4.77),Vector3(.14,3.92,.14),ink,.063,1)
		part(Vector3(x,3.94,-4.31),Vector3(.18,.17,1.17),ink)
		part(Vector3(x,3.837,-4.1),Vector3(.16,.043,.65),"fff0ba",.01,2)
	# Parked rescue van with recessed glazing and light bar
	for z in [-1.78,1.22]:
		for y in [.38]:
			part(Vector3(-3.68,y,z),Vector3(.27,.71,.71),ink,.133)
		part(Vector3(-3.525,.38,z),Vector3(.044,.35,.35),curb,.02,1)
	part(Vector3(-4.38,1.03,-.35),Vector3(1.58,1.07,4.65),"dce3df",.12)
	part(Vector3(-4.38,1.788,-.72),Vector3(1.55,.93,3.84),"e6e9e8",.13)
	part(Vector3(-3.58,1.06,-.35),Vector3(.041,.27,4.39),"007877")
	for z in [-1.89,-.69,.51]:
		part(Vector3(-3.594,1.786,z),Vector3(.082,.687,1.055),ink,.039,1)
	part(Vector3(-4.38,1.802,1.192),Vector3(1.42,.687,.101),"324e60",.044,1)
	for x in [-4.86,-3.9]:
		part(Vector3(x,2.303,.66),Vector3(.433,.141,.247),"1566c8",.061,1)
		part(Vector3(x,1.012,1.985),Vector3(.413,.171,.082),"f7f2db",.039,2)
	commit(a,parent)
