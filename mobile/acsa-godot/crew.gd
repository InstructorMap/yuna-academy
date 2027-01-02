extends Node3D
var rig=Skeleton3D.new()
var arms=[]
var legs=[]
var knees=[]
var lean=0.
var response=0.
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
var profile_mat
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
	var count=24 if not region else 32
	var back=SurfaceTool.new()
	if region: back.begin(Mesh.PRIMITIVE_TRIANGLES)
	var rows3d=[]
	for j in rows.size():
		var row=rows[j]
		for k in count+1:
			var ang=(float(k)/count-.5)*TAU
			var u=sin(ang)
			var f=cos(ang)
			var v=Vector3(row[1]*u,row[0],row[2]*f)
			if not region:
				var fold=.0017*sin(ang*5.+v.y*41.)+.001*sin(v.y*107.+sin(ang*3.))
				v.x+=fold*u
				v.z+=fold*f
				st.set_uv(Vector2(float(k)/count*2.,float(j)/(rows.size()-1)))
			if region==1 and f>0:
				v.z+=.018*exp(-u*u*26.-pow((v.y+.023)/.027,2))
			if region:
				var uv=Vector2(row[3]+row[4]*u,row[5])
				if f<0: uv=Vector2(.5,.064 if region==1 else .87)
				st.set_uv(uv)
			st.add_vertex(v)
			if region: rows3d.append(v)
			if j and k:
				var i=j*(count+1)+k
				for t in [i-count-2,i-count-1,i,i-count-2,i,i-1]:
					if region and (k<=8 or k>24):
						back.add_vertex(rows3d[t])
					else: st.add_index(t)
	st.generate_normals()
	if not region: st.generate_tangents()
	var mesh=MeshInstance3D.new()
	mesh.mesh=st.commit()
	if region:
		back.generate_normals()
		back.commit(mesh.mesh)
		mesh.set_surface_override_material(0,mat)
		mesh.set_surface_override_material(1,profile_mat)
	else: mesh.material_override=mat
	parent.add_child(mesh)
	return mesh
func face(skin,hair):
	profile_mat=hair.duplicate()
	profile_mat.cull_mode=BaseMaterial3D.CULL_DISABLED
	shape(head,Vector3(0,.043,-.023),Vector3(.184,.202,.182),hair)
	if female:
		shape(head,Vector3(0,-.029,-.115),Vector3(.12,.117,.119),hair)
		shape(head,Vector3(0,-.125,-.115),Vector3(.082,.205,.075),hair)
	var c=.505 if female else .52
	var factor=1. if female else 1.5
	var rows=[]
	for section in [[.137,.022,.031,.036],[.121,.066,.075,.066],[.084,.086,.095,.126],[.045,.087,.101,.193],[.006,.082,.1,.282],[-.026,.081,.098,.36],[-.05,.075,.097,.411],[-.071,.067,.094,.45],[-.091,.051,.083,.49],[-.108,.028,.066,.519],[-.111,.004,.035,.52]]:
		rows.append([section[0],section[1],section[2],c,section[1]*(1.90 if female else 1.35),section[3]*factor*(1.0 if female else .8)])
	loft(head,rows,face_mat,1)
	jaw=joint(head,Vector3(0,-.056,.098))
	mouth=shape(jaw,Vector3.ZERO,Vector3(.046,.002,.006),owner_scene.material(Color("#421e20")))
	for side in [-1,1]:
		shape(head,Vector3(.08*side,-.015,-.001),Vector3(.024,.054,.026),skin)
var face_driver=preload("res://face_motion.gd").new()
var digit_bones=[]
var pony=-1
func link(key):
	var n=BoneAttachment3D.new()
	rig.add_child(n)
	n.set_bone_idx(rig.find_bone(key))
	return n

func bind_model(who):
	var path="res://"+who.to_lower()+".glb"
	if not ResourceLoader.exists(path): return false
	var obj=load(path).instantiate()
	var skeletons=obj.find_children("*","Skeleton3D",true,false)
	var keys=["Head","Spine","Jaw"]
	for h in ["R","L"]:
		for key in ["Thigh","Shin","UpperArm","Forearm","Hand"]: keys.append(key+h)
		for i in 5: keys.append_array(["Finger"+h+str(i),"Tip"+h+str(i)])
	if skeletons.is_empty() or not keys.all(func(key): return skeletons[0].find_bone(key)>=0):
		obj.free()
		return false
	add_child(obj)
	rig.free()
	rig=skeletons[0]
	face_driver.bind(obj,female)
	rig.reset_bone_poses()
	torso=link("Spine")
	head=link("Head")
	jaw=link("Jaw")
	pony=rig.find_bone("Ponytail")
	for h in ["R","L"]:
		legs.append(link("Thigh"+h))
		knees.append(link("Shin"+h))
		arms.append(link("UpperArm"+h))
		elbows.append(link("Forearm"+h))
		hands.append(link("Hand"+h))
		for i in 5:
			digit_bones.append([rig.find_bone("Finger"+h+str(i)),rig.find_bone("Tip"+h+str(i)),-1. if h=="R" else 1.,i])
	scale=Vector3.ONE*(.96 if female else 1.02)
	return true

func build(a,who):
	owner_scene=a
	female=who=="Sophia"
	texture=a.portraits.get(who)
	if bind_model(who): return
	add_child(rig)
	face_mat=a.material(Color.WHITE,.81)
	face_mat.albedo_texture=texture
	face_mat.cull_mode=BaseMaterial3D.CULL_DISABLED
	var navy=a.material(Color("#18263c"))
	var teal=a.surfaces[1]
	navy=a.surfaces[1].duplicate()
	navy.albedo_color=Color("#b5c0d7")
	var lime=a.material(Color("#ccd4d8"),.37,.28)
	var skin=a.material(Color("#be896d" if female else "#b47e5c"))
	var black=a.material(Color("#171b22"))
	var hair=a.material(Color("#35251e" if female else "#251b18"))
	var glove=a.material(Color("#397fba"))
	var width=.17 if female else .2
	for side in [-1,1]:
		var leg=joint(self,Vector3(side*.105,.91,0))
		loft(leg,[[0,.098,.124],[-.1,.109,.128],[-.33,.09,.102],[-.41,.084,.091],[-.448,.089,.096],[-.46,.08,.09]],navy)
		legs.append(leg)
		var knee=joint(leg,Vector3(0,-.43,0))
		knees.append(knee)
		loft(knee,[[0,.083,.091],[-.09,.084,.099],[-.28,.072,.079],[-.34,.074,.08],[-.37,.063,.07]],navy)
		slab(leg,Vector3(side*.089,-.24,.012),Vector3(.033,.135,.142),teal)
		loft(knee,[[-.218,.08,.088],[-.255,.078,.085]],lime)
		shape(knee,Vector3(0,-.411,.041),Vector3(.159,.134,.281),black)
		slab(knee,Vector3(0,-.457,.048),Vector3(.14,.036,.235),black)
	torso=joint(self,Vector3(0,.886,0))
	shape(torso,Vector3(0,.035,0),Vector3(.422,.247,.291),navy)
	loft(torso,[[.59,.07,.08],[.552,width*.78,.111],[.514,width*.99,.13],[.48,width*1.03,.145],[.435,width*1.035,.154],[.398,width,.155],[.346,width*.98,.151],[.296,width*.94,.139],[.242,width*.91,.135],[.217,width*.92,.134],[.194,width*.95,.138],[.175,width*.94,.13],[.146,width,.141],[.104,.188,.14],[.045,.182,.133]],teal)
	var seam=a.material(Color("#38485e"))
	loft(torso,[[.583,.075,.082],[.56,.095,.1],[.53,.134,.124]],navy)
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
		loft(pivot,[[.07,.018,.03],[.057,.055,.064],[.033,.076,.083],[-.018,.085,.091],[-.089,.078,.084],[-.166,.071,.082],[-.19,.068,.072],[-.204,.074,.077],[-.232,.063,.067],[-.26,.058,.062]],teal)
		loft(pivot,[[-.122,.085,.092],[-.157,.083,.09]],lime)
		slab(pivot,Vector3(side*.028,.036,.035),Vector3(.081,.027,.106),a.material(Color("#a12d3b")))
		var elbow=joint(pivot,Vector3(0,-.245,0))
		elbows.append(elbow)
		loft(elbow,[[.035,.058,.063],[-.012,.065,.067],[-.04,.061,.07],[-.062,.066,.071],[-.101,.059,.06],[-.171,.047,.05],[-.19,.053,.053],[-.214,.047,.048]],navy)
		var hand=joint(elbow,Vector3(0,-.217,0))
		hands.append(hand)
		shape(hand,Vector3(0,-.04,0),Vector3(.082,.134,.108),glove)
		for digit in 4:
			var knuckle=Node3D.new()
			hand.add_child(knuckle)
			knuckle.position=Vector3(-side*.009,-.074,.031-digit*.021)
			var length=.044-absf(1.-digit)*.004
			shape(knuckle,Vector3(0,-length*.5,0),Vector3(.023,length+.009,.021),glove)
			var tip=shape(knuckle,Vector3(0,-length-.013,0),Vector3(.021,.039,.019),glove)
			fingers.append([knuckle,tip,side,digit,length])
		shape(hand,Vector3(-side*.032,-.069,.04),Vector3(.036,.088,.036),glove)
	shape(torso,Vector3(0,.59,0),Vector3(.111,.228,.123),skin)
	head=joint(torso,Vector3(0,.708,0))
	face(skin,hair)
	var badge=Label3D.new()
	torso.add_child(badge)
	badge.position=Vector3(-.078 if female else .078,.345,.157)
	badge.text="ACSA"
	badge.font_size=42
	badge.pixel_size=.00065
	scale=Vector3.ONE*(.96 if female else 1.02)
func motion(dt,speaking,working,level=0.):
	if owner_scene.mode=="paused": return
	clock+=dt
	var h=minf(dt,.032)
	velocity+=((.019*gesture-swing)*105.-velocity*9.)*h
	swing+=velocity*h
	for i in cord.size(): cord[i].position.z=.161+swing*sin(i*PI/11.)
	gesture=move_toward(gesture,1. if speaking or working else 0.,dt*2.4)
	var sign_side=1. if female else -1.
	response+=((float(working)-lean)*32.-response*10.)*h
	lean+=response*h
	var focus=owner_scene.camera.position.z<.2
	var gaze=.026 if speaking or focus else .145
	var eyes=.13 if female else -.12
	if not speaking and not focus: eyes=-.035 if female else .06
	pose(head,gaze+.025*sin(clock*2)+gesture*.045*sin(clock*6),eyes+.028*sin(clock*.86))
	for i in 2:
		pose(legs[i],-.055*lean,0.,(-1 if i==0 else 1)*.028)
		pose(knees[i],.11*lean)
	pose(torso,.061+.016*sin(clock*2)+.18*lean,-sign_side*(.058+.06*lean),.021*sin(clock*1.3))
	if mouth:
		pose(jaw,level*.14)
		rig.set_bone_pose_position(jaw.get_bone_idx(),Vector3(0,-.056-level*.004,.098))
		mouth.scale.y=.001+level*.012
		mouth.visible=level>.03
	else:
		pose(jaw,clampf(level,0.,1.)*.105)
		if pony>=0: rig.set_bone_pose_rotation(pony,Quaternion(Vector3.RIGHT,-.38*lean+swing*3.))
	for i in 2:
		pose(arms[i],-.31-.18*lean-gesture*(.43 if working or i==0 else .09),(.24 if i==0 else -.24),(-1 if i==0 else 1)*.09)
		pose(elbows[i],-.59-.12*sin(clock*1.3+i)-gesture*(.65+.19*sin(clock*4+i))*(1. if i==0 or working else .25))
	approach(dt,working)
	if face_driver.material:
		var point=owner_scene.camera.global_position
		if working: point=owner_scene.zone_pos["leg" if site=="Pierna" else "arm"]
		elif not speaking and not focus: point=owner_scene.zone_pos.talk
		var skull=rig.global_transform*rig.get_bone_global_pose(head.get_bone_idx())
		var urgency=0.
		if owner_scene.active: urgency=maxf(owner_scene.neuro.grade/7.,owner_scene.neuro.pain*.45)
		if owner_scene.mode=="station": urgency=.82
		face_driver.update(dt,clock,skull.affine_inverse()*point,working,level,owner_scene.rounding if level>.01 else 0.,urgency)

var fingers=[]
var hands=[]
var base_pos:Vector3
var base_yaw:float
var travel=0.
var site="Pierna"
var hand_error=0.
var shadow
func station():
	base_pos=position
	base_yaw=rotation.y
func approach(dt,working):
	if owner_scene.mode=="paused": return
	if working: site=owner_scene.target
	travel=move_toward(travel,float(working),dt*.46)
	if owner_scene.mode=="ready": travel=0.
	var u=smoothstep(.13,.82,travel)
	var aim=owner_scene.zone_pos["leg" if site=="Pierna" else "arm"]
	if working and owner_scene.applied.device: aim=owner_scene.applied.aim-Vector3.UP*owner_scene.applied.depth
	var start=base_pos
	var side=Vector3(.52,.004,-1.32)
	if female:
		start=base_pos.lerp(Vector3(.15,.004,-1.83),smoothstep(0.,.22,owner_scene.crew.Apollo.travel))
	position=start.lerp(side,smoothstep(0.,.36,u)).lerp(Vector3(.526,.004,aim.z),smoothstep(.36,1.,u))
	rotation.y=lerp_angle(base_yaw,-PI/2,smoothstep(.48,1.,u))
	if shadow: shadow.position=position+Vector3(0,.023,0)
	for digit in fingers:
		var curl=.13+.05*digit[3]+smoothstep(.7,1.,travel)*(.12 if owner_scene.tool=="Compresión" else .49+.075*sin(clock*3.+digit[3]))
		digit[0].rotation.z=-digit[2]*curl
		digit[1].rotation.z=-digit[2]*curl*.75
		digit[1].position=Vector3(0,-digit[4],0)+Basis(Vector3.BACK,digit[1].rotation.z)*Vector3(0,-.014,0)
	for digit in digit_bones:
		var curl=.13+.05*digit[3]+smoothstep(.7,1.,travel)*(.12 if owner_scene.tool=="Compresión" else .49+.075*sin(clock*3.+digit[3]))
		rig.set_bone_pose_rotation(digit[0],Quaternion(Vector3.BACK,-digit[2]*curl))
		rig.set_bone_pose_rotation(digit[1],Quaternion(Vector3.BACK,-digit[2]*curl*.75))
	var stride=sin(travel*TAU*4)*sin(PI*u)
	for i in 2:
		var step=stride*(1. if i else -1.)
		pose(legs[i],-.33*step,0.,(-1 if i==0 else 1)*.028)
		pose(knees[i],.38*maxf(step,0.))
	var mix_amount=smoothstep(.69,1.,travel)
	if mix_amount>0.:
		pose(torso,lerpf(.23,.49 if site=="Pierna" else .24,mix_amount),0.,0.)
		pose(head,.175*mix_amount,-.22*mix_amount)
		for i in 2:
			var offset=(1 if i else -1)*(.048 if owner_scene.tool=="Compresión" else .071)
			var contact=aim+Vector3(.023,.046,offset)
			if owner_scene.tool!="Compresión":
				contact.x+=.021*sin(clock*3.+PI*i)
				contact.y+=.02*(1.+cos(clock*3.+PI*i))
			reach(i,contact,mix_amount)
	else:
		for hand in hands: pose(hand,0.)

func reach(i,contact,blend,palm=Basis(Vector3.RIGHT,-PI*.5)):
	# Two-link solver in rig coordinates. Hand extends 55 mm past the wrist.
	var upper=arms[i].get_bone_idx()
	var lower=elbows[i].get_bone_idx()
	var wrist=hands[i].get_bone_idx()
	var parent=rig.get_bone_global_pose(torso.get_bone_idx())
	var start=parent*rig.get_bone_pose_position(upper)
	var goal=to_local(contact)-palm*Vector3(0,-.055,0)
	var direction=(goal-start).normalized()
	var d=clampf(start.distance_to(goal),.031,.4619)
	var pole=Vector3(-1. if i==0 else 1.,-.45,-.25)
	var across=(pole-direction*direction.dot(pole)).normalized()
	var mid=(.245*.245-.217*.217+d*d)/(2.*d)
	var bend=direction*mid+across*sqrt(maxf(0.,.245*.245-mid*mid))
	var q1=Quaternion(Vector3.DOWN,bend.normalized())
	var q2=Quaternion(Vector3.DOWN,(direction*d-bend).normalized())
	var rotations=[parent.basis.get_rotation_quaternion().inverse()*q1,q1.inverse()*q2,q2.inverse()*palm.get_rotation_quaternion()]
	for j in 3:
		var bone=[upper,lower,wrist][j]
		var initial=Quaternion.IDENTITY if j==2 else rig.get_bone_pose_rotation(bone)
		rig.set_bone_pose_rotation(bone,initial.slerp(rotations[j],blend))
	hand_error=to_global(rig.get_bone_global_pose(wrist)*Vector3(0,-.055,0)).distance_to(contact)
