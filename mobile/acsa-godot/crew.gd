extends Node3D
var rig=Skeleton3D.new()
var arms=[]
var elbows=[]
var head
var torso
var jaw
var clock=0.
var gesture=0.
var female=false
var owner_scene
var mouth
var cord=[]
var swing=0.
var velocity=0.
var texture
var face_mat
func joint(p,v):
	var idx=rig.get_bone_count()
	rig.add_bone("joint"+str(idx))
	if p!=self: rig.set_bone_parent(idx,p.get_bone_idx())
	rig.set_bone_rest(idx,Transform3D(Basis.IDENTITY,v))
	rig.set_bone_pose_position(idx,v)
	var n=BoneAttachment3D.new()
	rig.add_child(n)
	n.set_bone_idx(idx)
	return n
func pose(p,x,y=0.,z=0.):
	rig.set_bone_pose_rotation(p.get_bone_idx(),Quaternion.from_euler(Vector3(x,y,z)))
func shape(p,v,s,m):
	return owner_scene.oval(p,v,s,m)
func slab(p,v,s,m):
	return owner_scene.block(p,v,s,m)
# Cross-sections from top to bottom. UV coordinates are measured on ACSA neutral portraits.
func loft(parent,rows,mat,region=0):
	mat.cull_mode=BaseMaterial3D.CULL_DISABLED
	var st=SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var count=32
	for j in rows.size():
		var row=rows[j]
		for k in count+1:
			var ang=(float(k)/count-.5)*TAU
			var u=sin(ang)
			var f=cos(ang)
			var v=Vector3(row[1]*u,row[0],row[2]*f)
			if region==1 and f>0:
				v.z+=.018*exp(-u*u*26.-pow((v.y+.023)/.027,2))
			if region:
				var uv=Vector2(row[3]+row[4]*u,row[5])
				if f<0: uv=Vector2(.5,.064 if region==1 else .87)
				st.set_uv(uv)
			st.add_vertex(v)
			if j and k:
				var i=j*(count+1)+k
				for t in [i-count-2,i-count-1,i,i-count-2,i,i-1]: st.add_index(t)
	st.generate_normals()
	var mesh=MeshInstance3D.new()
	mesh.mesh=st.commit()
	mesh.material_override=mat
	parent.add_child(mesh)
	return mesh
func face(skin,hair):
	shape(head,Vector3(0,.018,-.027),Vector3(.177,.229,.164),hair)
	if female:
		shape(head,Vector3(0,-.029,-.115),Vector3(.12,.117,.119),hair)
		shape(head,Vector3(0,-.125,-.115),Vector3(.082,.205,.075),hair)
	var c=.505 if female else .52
	var factor=1. if female else 1.5
	var rows=[]
	for section in [[.137,.022,.031,.036],[.121,.066,.075,.066],[.084,.086,.095,.126],[.045,.087,.101,.193],[.006,.082,.1,.282],[-.026,.081,.098,.36],[-.05,.075,.097,.411],[-.071,.067,.094,.45],[-.091,.051,.083,.49],[-.108,.028,.066,.519],[-.111,.004,.035,.52]]:
		rows.append([section[0],section[1],section[2],c,section[1]*1.84,section[3]*factor*(1.0 if female else .8)])
	loft(head,rows,face_mat,1)
	jaw=joint(head,Vector3(0,-.056,.098))
	mouth=shape(jaw,Vector3.ZERO,Vector3(.046,.002,.006),owner_scene.material(Color("#421e20")))
	for side in [-1,1]:
		shape(head,Vector3(.08*side,-.015,-.001),Vector3(.024,.054,.026),skin)
func build(a,who):
	owner_scene=a
	add_child(rig)
	female=who=="Sophia"
	texture=a.portraits.get(who)
	face_mat=a.material(Color.WHITE,.81)
	face_mat.albedo_texture=texture
	face_mat.cull_mode=BaseMaterial3D.CULL_DISABLED
	var navy=a.material(Color("#18263c"))
	var teal=a.material(Color("#24334c"))
	var lime=a.material(Color("#ccd4d8"),.37,.28)
	var skin=a.material(Color("#be896d" if female else "#b47e5c"))
	var black=a.material(Color("#171b22"))
	var hair=a.material(Color("#35251e" if female else "#251b18"))
	var glove=a.material(Color("#397fba"))
	var width=.176 if female else .202
	for side in [-1,1]:
		var leg=joint(self,Vector3(side*.105,.91,0))
		loft(leg,[[0,.098,.124],[-.1,.109,.128],[-.33,.09,.102],[-.41,.084,.091],[-.448,.089,.096],[-.46,.08,.09]],navy)
		var knee=joint(leg,Vector3(0,-.43,0))
		loft(knee,[[0,.083,.091],[-.09,.084,.099],[-.28,.072,.079],[-.34,.074,.08],[-.37,.063,.07]],navy)
		slab(leg,Vector3(side*.089,-.24,.012),Vector3(.033,.135,.142),teal)
		loft(knee,[[-.218,.08,.088],[-.255,.078,.085]],lime)
		shape(knee,Vector3(0,-.411,.041),Vector3(.159,.134,.281),black)
		slab(knee,Vector3(0,-.457,.048),Vector3(.14,.036,.235),black)
	torso=joint(self,Vector3(0,.886,0))
	shape(torso,Vector3(0,.035,0),Vector3(.422,.247,.291),navy)
	loft(torso,[[.59,.078,.084],[.548,width,.115],[.467,width*1.1,.145],[.39,width*1.045,.155],[.24,.166,.128],[.156,.18,.132],[.088,.193,.14],[.045,.188,.133]],teal)
	var seam=a.material(Color("#38485e"))
	loft(torso,[[.613,.079,.084],[.565,.095,.105],[.53,.134,.124]],navy)
	slab(torso,Vector3(0,.322,.154),Vector3(.009,.38,.01),black)
	for side in [-1,1]:
		slab(torso,Vector3(.055*side,.51,.128),Vector3(.075,.138,.021),navy).rotation.z=-side*.47
		slab(torso,Vector3(.088*side,.335,.141),Vector3(.126,.109,.019),navy)
		slab(torso,Vector3(.088*side,.39,.148),Vector3(.127,.027,.018),seam)
		slab(torso,Vector3(.088*side,.273,.13),Vector3(.126,.019,.014),lime)
		slab(torso,Vector3(.148*side,.539,.046),Vector3(.096,.024,.11),a.material(Color("#a12d3b"))).rotation.z=-side*.19
	var radio_x=.126 if female else -.126
	slab(torso,Vector3(radio_x,.465,.135),Vector3(.072,.088,.034),black)
	for i in 5: slab(torso,Vector3(radio_x,.453+i*.009,.154),Vector3(.052,.004,.005),seam)
	for i in 12:
		cord.append(shape(torso,Vector3(radio_x+.013*sin(i*.34),.42-i*.012,.161),Vector3(.016,.018,.014),black))
	var star=a.material(Color("#2865a4"))
	for ang in [0.,PI/3,-PI/3]:
		slab(torso,Vector3(-radio_x,.455,.142),Vector3(.024,.068,.009),star).rotation.z=ang
	loft(torso,[[.135,.198,.148],[.08,.201,.147]],black)
	slab(torso,Vector3(0,.11,.15),Vector3(.072,.047,.014),a.steel)
	for side in [-1,1]:
		slab(torso,Vector3(side*.16,.123,.091),Vector3(.073,.114,.066),black)
		var pivot=joint(torso,Vector3(side*width,.48,0))
		arms.append(pivot)
		loft(pivot,[[.061,.02,.034],[.038,.071,.08],[-.024,.082,.092],[-.207,.067,.072],[-.268,.061,.061]],teal)
		loft(pivot,[[-.122,.078,.085],[-.157,.076,.082]],lime)
		slab(pivot,Vector3(side*.028,.036,.035),Vector3(.081,.027,.106),a.material(Color("#a12d3b")))
		var elbow=joint(pivot,Vector3(0,-.245,0))
		elbows.append(elbow)
		loft(elbow,[[.022,.057,.063],[-.048,.065,.065],[-.191,.045,.048],[-.214,.05,.053]],navy)
		var hand=joint(elbow,Vector3(0,-.217,0))
		shape(hand,Vector3(0,-.04,0),Vector3(.082,.134,.108),glove)
		for digit in 4:
			shape(hand,Vector3(-side*.009,-.111,.031-digit*.021),Vector3(.026,.096-absf(1.-digit)*.009,.023),glove)
		shape(hand,Vector3(-side*.032,-.069,.04),Vector3(.036,.088,.036),glove)
	shape(torso,Vector3(0,.59,0),Vector3(.104,.218,.117),skin)
	head=joint(torso,Vector3(0,.714,0))
	face(skin,hair)
	var badge=Label3D.new()
	torso.add_child(badge)
	badge.position=Vector3(-.078 if female else .078,.345,.157)
	badge.text="ACSA"
	badge.font_size=42
	badge.pixel_size=.00065
	scale=Vector3.ONE*(.96 if female else 1.02)
func motion(dt,speaking,working,level=0.):
	clock+=dt
	var h=minf(dt,.032)
	velocity+=((.019*gesture-swing)*105.-velocity*9.)*h
	swing+=velocity*h
	for i in cord.size(): cord[i].position.z=.161+swing*sin(i*PI/11.)
	gesture=move_toward(gesture,1. if speaking or working else 0.,dt*2.4)
	pose(head,.12+.036*sin(clock*2)+gesture*.06*sin(clock*6),.08*sin(clock*.86))
	pose(torso,.014*sin(clock*2)+(.13 if working else 0.))
	pose(jaw,level*.14)
	rig.set_bone_pose_position(jaw.get_bone_idx(),Vector3(0,-.056-level*.004,.098))
	mouth.scale.y=.001+level*.012
	mouth.visible=level>.03
	for i in 2:
		pose(arms[i],-.13-gesture*(.52 if working or i==0 else .07),0.,(-1 if i==0 else 1)*.13)
		pose(elbows[i],-.32-gesture*(.65+.19*sin(clock*4+i))*(1. if i==0 or working else .25))
