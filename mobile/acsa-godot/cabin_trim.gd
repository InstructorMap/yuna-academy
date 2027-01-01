extends RefCounted
# Bake the modular trim once, grouped by finish.
var batches=[]
var source
func part(center:Vector3,size:Vector3,color:String,r=.008,finish=0,angle=0.):
	var rot=Basis(Vector3.FORWARD,angle)
	var batch=batches[finish]
	var radius=minf(r,size[size.min_axis_index()]*.48)
	var inner=size*.5-Vector3.ONE*radius
	var tint=Color(color)
	for i in source[Mesh.ARRAY_INDEX]:
		var v:Vector3=source[0][i]
		var core=v.sign()*inner
		var n=(v*2.-v.sign()*.33333333).normalized()
		batch.set_normal(rot*n)
		batch.set_color(tint)
		batch.add_vertex(center+rot*(core+radius*n))
func build(a):
	var box=BoxMesh.new()
	box.subdivide_width=2
	box.subdivide_height=2
	box.subdivide_depth=2
	source=box.get_mesh_arrays()
	for i in 3:
		var st=SurfaceTool.new()
		st.begin(Mesh.PRIMITIVE_TRIANGLES)
		batches.append(st)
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
	for i in 3:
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
		a.props.add_child(node)
