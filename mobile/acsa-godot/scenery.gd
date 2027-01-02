extends "res://cabin_trim.gd"
# The case owns geometry. Materials are shared by all 50 loads.
var a
var root
var detail
const INK="1c3041"
const SILVER="b7c9cf"
const WHITE="edf2ec"
const TEAL="007a78"
const OAK="955e3f"

static func materials(scene):
	var result=[]
	var atlas=Image.new()
	if atlas.load_jpg_from_buffer(FileAccess.get_file_as_bytes("res://scenery.bin"))!=OK: return result
	for i in 9:
		var tile=atlas.get_region(Rect2i(i%3*512+5,int(i/3)*341+5,502,331))
		tile.generate_mipmaps()
		var mat=scene.material(Color.WHITE,[.49,.64,.9,.9,.9,.9,.36,.45,.56][i],.24 if i in [1,6,7] else 0.)
		mat.albedo_texture=ImageTexture.create_from_image(tile)
		if i<3:
			tile.clear_mipmaps()
			tile.convert(Image.FORMAT_L8)
			tile.bump_map_to_normal_map(1.35)
			tile.generate_mipmaps()
			mat.normal_enabled=true
			mat.normal_texture=ImageTexture.create_from_image(tile)
			mat.normal_scale=.56
		if i in [3,4,5,7,8]:
			mat.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
			mat.albedo_color=Color("c8d6dc") if i in [3,4,5] else Color("dce7ee")
		result.append(mat)
	return result

func panel(parent,p,w,h,yaw,id):
	var q=a.panel3(parent,p,w,h,yaw,0)
	q.material_override=a.finishes[id]
	return q

# Sample a continuous span across adjacent panes instead of tiling a horizon.
func span(q,start,width,top,height,reverse=false):
	var mat=q.material_override.duplicate()
	mat.uv1_scale=Vector3(-width if reverse else width,height,1.)
	mat.uv1_offset=Vector3(start+width if reverse else start,top,0.)
	mat.albedo_color=Color("a6bdc9")
	q.material_override=mat

func lamp(p,color,power,radius):
	var l=OmniLight3D.new()
	l.light_color=Color(color)
	l.light_energy=power
	l.omni_range=radius
	l.position=p
	detail.add_child(l)
	return l

func trim(x,y,z,w,h,d,color,r=.012,finish=0,angle=0.):
	part(Vector3(x,y,z),Vector3(w,h,d),color,r,finish,angle)

func build_room(scene,room,place):
	a=scene
	root=room
	detail=room.extra
	prepare()
	if place=="street":
		road()
	elif place=="ambulance":
		cabin_detail()
	else:
		interior(place)
	# Recessed edge lights and castors on the transport frame in all rooms.
	var tone={"street":"9dbcef","home":"ffd6ac","helicopter":"9dddea","hospital":"cbf3ff"}.get(place,"b6e7f2")
	lamp(Vector3(-.61,1.68,-1.02),tone,.16,1.74)
	for side in [-1,1]:
		var x=-.05+.277*side
		trim(x,.657,.05,.033,.059,1.86,"273d4c",.012,1)
		trim(x,.659,.05,.036,.012,1.78,tone,.003)
		for end in [-1,1]:
			var z=.05+end*.798
			trim(x,.482,z,.033,.321,.05,"909fac",.008,1)
			trim(x,.294,z,.067,.072,.094,"24374a")
			trim(x,.621,z,.046,.029,.136,"e49332")
			for j in 3: trim(x,.634,z+.023*(j-1),.049,.012,.006,"30383c",.002)
	commit(a,detail)

func interior(place):
	var air=place=="helicopter"
	var home=place=="home"
	var x=1.52 if air else 3.4
	var back=-2.42 if air else -3.9
	var height=2.28 if air else 3.15
	var paint=a.material(Color("425361" if air else ("ebd8ba" if home else "d2e1e4")))
	var ground=a.finishes[1 if air else 0].duplicate() if home or air else a.material(Color("8eafbe"),.32)
	ground.uv1_scale=Vector3(4.,6.,1.)
	root.box(0,-.07,0,2*x+.1,.14,9,ground)
	root.box(0,height,0,2*x,.09,9,paint if air else a.white)
	for side in [-1,1]:
		root.box(side*x,height*.5,0,.1,height,9,paint)
		trim(side*(x-.05),.1,0,.07,.2,8.9,INK if air else WHITE)
		trim(side*x*.48,height-.07,0,.21,.064,6.6,INK if air else SILVER)
		for z in [-1.8,.0,1.8]:
			trim(side*x*.48,height-.111,z,.165,.024,1.69,WHITE,.009,2)
	# Solid reveals and a recessed sill leave an actual aperture to the exterior.
	var bottom=1.03 if air else .78
	var top=1.92 if air else 2.49
	var wide=1.15 if air else 2.53
	var mid=(bottom+top)*.5
	root.box(0,bottom*.5,back,2*x,bottom,.17,paint)
	root.box(0,(top+height)*.5,back,2*x,height-top,.17,paint)
	root.box(0,mid,back,.16,top-bottom,.17,paint)
	for side in [-1,1]:
		var span=x-wide-.08
		var center=side*(.08+wide*.5)
		root.box(side*(x-span*.5),mid,back,span,top-bottom,.17,paint)
		for y in [bottom,top]:
			trim(center,y,back+.08,wide+.13,.086,.21,INK if air else WHITE)
		for dx in [-1,1]: trim(center+dx*wide*.5,mid,back+.08,.088,top-bottom,.208,INK if air else WHITE)
		if not air:
			trim(center,mid,back+.067,.048,top-bottom,.128,WHITE)
			trim(center,bottom,back+.16,wide+.18,.083,.38,OAK if home else SILVER)
		trim(center,top+.12,back+.18,wide+.15,.12,.22,INK if air else WHITE)
	panel(root,Vector3(0,1.52,back-1.58),x*4.5,5.8 if not air else 3.9,0,4 if air else (3 if home else 5))
	if home: living()
	elif air: aircraft()
	else: ward()

func living():
	lamp(Vector3(-2.06,1.51,-2.35),"ffba68",1.26,3.4)
	trim(-2.7,.3,-.42,1.16,.46,2.72,"544039",.045)
	for j in [-1,0,1]:
		trim(-2.66,.57,-.42+j*.8,1.02,.26,.785,"496674",.117)
		trim(-3.06,.93,-.42+j*.8,.32,.82,.79,"426372",.147,0,.12)
		if j!=0:
			trim(-2.74,.938,-.42+j*.8,.29,.53,.552,"c19063" if j>0 else "a9bfbb",.141,0,.23)
	for z in [-1.77,.93]: trim(-2.7,.61,z,1.13,.76,.22,"466877",.101)
	trim(-1.86,.54,-2.54,.79,.094,.67,OAK,.03)
	for dx in [-.28,.28]:
		for dz in [-.24,.24]: trim(-1.86+dx,.27,-2.54+dz,.074,.54,.074,OAK)
	trim(-1.86,.61,-2.54,.31,.047,.31,INK)
	trim(-1.86,.916,-2.54,.046,.61,.046,"b68b5f",.02,1)
	var shade=MeshInstance3D.new()
	shade.mesh=CylinderMesh.new()
	shade.mesh.top_radius=.19
	shade.mesh.bottom_radius=.307
	shade.mesh.height=.39
	shade.position=Vector3(-1.86,1.34,-2.54)
	shade.material_override=a.material(Color("ffda97"))
	shade.material_override.emission_enabled=true
	shade.material_override.emission=Color("ffb45c")
	detail.add_child(shade)
	for side in [-1.,1.]:
		for j in 8:
			trim(side*(2.48+.064*j),1.49,-3.57+.045*sin(j*2.),.085,2.37,.12,"b09271" if j%2 else "d7bc92",.041)
	trim(2.8,1.19,-2.29,1.,2.38,.52,OAK)
	for row in 5:
		trim(2.8,.31+row*.43,-2.016,.87,.369,.03,"482f24")
		for j in 9:
			var h=.18+.15*absf(sin(j*3.41+row))
			trim(2.44+j*.089,.13+h*.5+row*.43,-1.931,.079,h,.176,[INK,"b06b43","aa9c75",TEAL][(row+j)%4])
	for i in 3:
		trim(-3.32,1.93,-1.4+i*.98,.09,1.16,.91,OAK)
		span(panel(detail,Vector3(-3.265,1.93,-1.4+i*.98),.79,1.04,PI/2,3),.658-i*.316,.292,.12,.68)
	a.shade(detail,Vector3(-2.63,.015,-.42),2.15,3.69)

func ward():
	lamp(Vector3(-1.72,2.48,-1.37),"d3eeff",.88,4.6)
	for i in 3:
		var z=-2.38+1.36*i
		trim(-3.09,.46,z,.52,.92,1.34,"82abb3",.035)
		trim(-3.08,.94,z,.64,.065,1.36,WHITE)
		for j in 3:
			trim(-2.805,.22+j*.28,z,.066,.25,1.29,"d8e3e2")
			trim(-2.752,.26+j*.28,z,.043,.038,.36,SILVER,.014,1)
		trim(-3.133,2.13,z,.43,.86,1.34,WHITE)
		panel(detail,Vector3(-2.906,2.13,z),1.24,.77,PI/2,8)
		panel(detail,Vector3(-3.19,1.321,z),1.32,.67,PI/2,6)
	for x in [-1.42,1.42]:
		trim(x,2.31,-3.66,2.48,.25,.15,TEAL)
		for w in [Vector3(.19,.054,.018),Vector3(.054,.19,.018)]: part(Vector3(x,2.31,-3.577),w,WHITE)
	trim(1.82,2.82,-.46,.084,.074,5.65,SILVER,.03,1)
	for j in 17:
		trim(1.87+.07*cos(j*PI),2.705,-3.16+j*.156,.034,.224,.031,SILVER)
	panel(detail,Vector3(1.84,1.479,-1.901),2.71,2.45,-PI/2,2)
	trim(-1.91,.66,-2.15,.74,1.02,.53,"ad3935",.044)
	for j in 5:
		trim(-1.91,.33+.18*j,-1.864,.67,.161,.057,"db5141",.021)
		trim(-1.91,.36+.18*j,-1.817,.379,.033,.039,SILVER,.012,1)
	trim(-1.91,1.2,-2.15,.82,.07,.62,WHITE)
	for i in [-1.,1.]: trim(-1.91+i*.28,.105,-1.976,.128,.21,.21,INK,.061)
	a.shade(detail,Vector3(-1.91,.016,-2.15),1.73,1.21)

func aircraft():
	lamp(Vector3(-.93,1.97,-.26),"a3daff",.68,3.22)
	for side in [-1,1]:
		for i in 5:
			var z=-1.83+i*.89
			trim(side*1.402,1.04,z,.118,2.08,.108,SILVER,.03,1)
			trim(side*1.222,2.04,z,.118,.61,.117,SILVER,.027,1,-side*.78)
			trim(side*1.422,1.49,z+.433,.074,.88,.79,INK,.035)
			span(panel(detail,Vector3(side*1.371,1.49,z+.433),.683,.77,-side*PI/2,4),.01+.199*i,.17,.235,.367,side<0)
			trim(side*1.3,.682,z+.433,.194,.67,.78,"354859",.078)
			trim(side*1.19,.702,z+.433,.034,.64,.079,"c13b29")
			trim(side*1.161,.661,z+.433,.046,.11,.122,SILVER,.021,1)
		trim(side*.71,.56,-2.204,.89,.79,.161,INK,.055)
		panel(detail,Vector3(side*.71,.56,-2.115),.83,.68,0,7)
		trim(side*.86,2.159,-2.162,.41,.066,.115,"ffc386",.02,2)
		trim(side*.373,.013,0,.076,.025,4.59,SILVER,.008,1)
	panel(detail,Vector3(0,2.088,-2.291),1.19,.226,0,7)
	trim(0,1.49,-2.29,.107,1.91,.143,INK,.039)
	for i in 9: trim(.0,.26+i*.206,-2.204,.049,.049,.028,SILVER,.012,1)

func cabin_detail():
	for z in [-1.4,0.,1.4]:
		panel(detail,Vector3(-.881,1.72,z+.33),.596,.336,PI/2,8)
		span(panel(detail,Vector3(1.09,1.48,z),1.06,.594,-PI/2,3),.352+z*.234,.292,.35,.34)
		trim(1.076,1.475,z,.037,.62,.045,INK)
		for dx in [-1,1]:
			trim(dx*.86,2.208,z,.105,.036,1.33,TEAL)
	trim(-1.058,1.119,.576,.129,.516,.961,"c6d2d5",.033)
	panel(detail,Vector3(-.986,1.119,.576),.92,.48,PI/2,6)
	for x in [-.56,.56]:
		span(panel(detail,Vector3(x,1.47,-2.009),.847,.735,0,3),.29+x*.48,.398,.127,.56)
		for j in 3: trim(x,1.47,-1.981,.061,.277,.011,WHITE,.005,0,j*PI/3)
	trim(0,2.222,-.36,.256,.036,3.53,INK)
	for z in [-1.6,-.92,-.24,.44,1.12]:
		for x in [-.063,.063]: trim(x,2.195,z,.043,.028,.247,SILVER,.01,1)

func road():
	var wheels=preload("res://kit.gd").new()
	wheels.prepare()
	for z in [-1.78,1.22]:
		var hub=Vector3(-3.53,.372,z)
		wheels.rod(hub,.366,.154,Vector3.RIGHT,"141b24",0,32)
		wheels.rod(hub+Vector3.RIGHT*.085,.236,.038,Vector3.RIGHT,SILVER,1,24)
		wheels.rod(hub+Vector3.RIGHT*.114,.109,.028,Vector3.RIGHT,INK,0,20)
		for j in 8:
			var t=j*TAU/8
			wheels.rod(hub+Vector3(.108,.172*sin(t),.172*cos(t)),.036,.012,Vector3.RIGHT,INK,0,8)
	wheels.commit(a,detail)
	for i in range(-2,3):
		var x=i*4.5
		trim(x,1.16,-5.17,4.12,2.32,.076,INK)
		var pane=panel(detail,Vector3(x,1.18,-5.122),3.91,2.14,0,3 if i%2 else 5)
		span(pane,.12 if i%2 else .03,.79,.14,.67,i<0)
		pane.material_override.albedo_color=Color("688b9e")
		for d in [-1.34,0.,1.34]:
			trim(x+d,1.15,-5.081,.074,2.34,.116,INK)
			trim(x+d,1.91,-5.01,1.3,.11,.037,TEAL)
		trim(x,2.474,-4.957,4.39,.19,.804,"b46542" if i%2 else TEAL)
	for i in 7: trim(2.76,.012,-3.73+i*.41,3.6,.012,.234,"c3c8bc")
	for x in [-2.92,1.79]:
		trim(x,1.16,-4.3,.071,2.32,.071,SILVER,.029,1)
		trim(x,2.15,-4.23,.61,.52,.079,INK,.033)
		for j in [-1,1]: trim(x+.089*j,2.15,-4.181,.069,.281,.017,WHITE,.008,0,j*.69)
	for x in [-3.91,-3.71]:
		trim(x,2.301,.79,.156,.111,.094,"bfddff",.02,2)
