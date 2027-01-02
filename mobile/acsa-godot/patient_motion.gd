extends Skeleton3D
# Imported meshes share one basis. Work in metres in the Patient coordinate frame.
var frame:Transform3D
var jaw_origin:Vector3
var attached:=0
var clock=0.
var pivots=[]
var eyes=[Vector3(-.093,1.144,-.736),Vector3(-.027,1.144,-.741)]
var iris:ShaderMaterial
var closure=0.
var visual_state=Vector3.ZERO
var affect=Vector3.ZERO
var eye_exam=false
var dermis:ShaderMaterial
var skin_face:MeshInstance3D
var ranges=[]
const MOVES=["LipRound","CheekTension","NasalFlare","MouthCorner"]
# Preserve topology, bone order and UV seams. Offsets in patient metres.
func sculpt_surface(data):
	var vertices=data[Mesh.ARRAY_VERTEX]
	var inv=frame.basis.inverse()
	for i in vertices.size():
		var p=frame*vertices[i]
		if p.z>-.527 or p.y<1.005: continue
		var x=absf(p.x+.060)
		var z=p.z+.739+.078*(p.x+.060)
		var surface=smoothstep(1.105,1.145,p.y)
		var relief=.0015*exp(-Vector2((x-.043)/.018,(z-.025)/.016).length_squared())
		relief+=.00074*exp(-Vector2((x-.004)/.0028,(z-.046)/.008).length_squared())
		relief-=.00069*exp(-Vector2(x/.003,(z-.045)/.008).length_squared())
		relief-=.00082*exp(-Vector2((x-.020-.41*(z-.035))/.0045,(z-.047)/.014).length_squared())
		relief+=.0011*exp(-Vector2(x/.022,(z-.082)/.009).length_squared())
		var neck=smoothstep(1.005,1.044,p.y)*exp(-pow((p.z+.585)/.048,2.))
		var cord=exp(-pow((x-.042+.36*(p.z+.598))/.008,2.))
		vertices[i]+=inv*Vector3.UP*(surface*relief+.0019*neck*cord)
	data[Mesh.ARRAY_VERTEX]=vertices
func corrective(data):
	var shapes=[]
	var inv=frame.basis.inverse()
	for k in MOVES.size():
		var delta=PackedVector3Array()
		var reach=0.
		for v in data[Mesh.ARRAY_VERTEX]:
			var p=frame*v
			var x=p.x+.060
			var z=p.z
			var d=Vector3.ZERO
			if p.y>1.09 and z<-.63 and z>-.77:
				var side=signf(x)
				var center=[Vector2(.014,-.682),Vector2(.039,-.711),Vector2(.013,-.702),Vector2(.024,-.682)][k]
				var span=[Vector2(.019,.009),Vector2(.023,.021),Vector2(.008,.009),Vector2(.012,.013)][k]
				var distance=(Vector2(absf(x),z)-center)/span
				var weight=exp(-distance.length_squared())*smoothstep(1.09,1.135,p.y)
				d=[Vector3(-.004*side,.003,0),Vector3(.001*side,.002,-.003),Vector3(.002*side,.001,0),Vector3(.002*side,-.0007,.003)][k]*weight
				if k==1:
					var crease=Vector2((absf(x)-.015)/.012,(z+.754+.078*x)/.008)
					d+=Vector3(-side*.002,-.0007,.0025)*exp(-crease.length_squared())*smoothstep(1.13,1.16,p.y)
				reach=maxf(reach,d.length())
			delta.append(inv*d)
		var shape=[]
		shape.resize(Mesh.ARRAY_MAX)
		shape[Mesh.ARRAY_VERTEX]=delta
		if data[Mesh.ARRAY_NORMAL]!=null:
			var normals=PackedVector3Array()
			normals.resize(delta.size())
			shape[Mesh.ARRAY_NORMAL]=normals
		if data[Mesh.ARRAY_TANGENT]!=null:
			var tangents=PackedFloat32Array()
			tangents.resize(delta.size()*4)
			shape[Mesh.ARRAY_TANGENT]=tangents
		shapes.append(shape)
		ranges.append(reach)
	return shapes

var fabric=[]
var wound_points=PackedVector3Array()
func setup(patient,human):
	var meshes=human.find_children("*","MeshInstance3D",true,false)
	if meshes.is_empty(): return
	human.add_child(self)
	global_transform=meshes[0].global_transform
	frame=patient.global_transform.affine_inverse()*global_transform
	jaw_origin=frame.affine_inverse()*Vector3(-.06,1.06,-.736)
	for label in ["Rest","Thorax","Abdomen","Mandible","Brow"]:
		add_bone(label)
		if get_bone_count()>1: set_bone_parent(get_bone_count()-1,0)
	for label in ["Neck","EyeL","EyeR","Lids"]:
		add_bone(label)
		set_bone_parent(get_bone_count()-1,0 if label=="Neck" else 5)
	for i in [3,4]: set_bone_parent(i,5)
	for side in [-1.,1.]:
		var x=-.05+side*.109
		for label in ["Shoulder","Elbow","Wrist","Hip","Knee","Ankle"]:
			add_bone(label+("L" if side<0 else "R"))
			var i=get_bone_count()-1
			set_bone_parent(i,0 if label in ["Shoulder","Hip"] else i-1)
		pivots.append_array([Vector3(-.05+side*.205,.97,-.51),Vector3(-.05+side*.28,.921,-.232),Vector3(-.05+side*.328,.89,.029),Vector3(x,.93,.021),Vector3(x,.925,.41),Vector3(x,.865,.797)])
	add_bone("LocalPressure")
	set_bone_parent(21,18)
	# Append controls so the pressure, contact and atlas indices stay stable.
	for label in ["CostalL","CostalR","ClavicleL","ClavicleR"]:
		add_bone(label)
		set_bone_parent(get_bone_count()-1,1)
	var binding=create_skin_from_rest_transforms()
	for m in meshes:
		if not m.global_transform.is_equal_approx(global_transform) or m.skin!=null: continue
		var kind=str(m.name)
		var ocular="high-poly" in kind
		var result=ArrayMesh.new()
		if kind=="lie_man_body":
			skin_face=m
			result.blend_shape_mode=Mesh.BLEND_SHAPE_MODE_RELATIVE
			for key in MOVES: result.add_blend_shape(key)
		for i in m.mesh.get_surface_count():
			var a=m.mesh.surface_get_arrays(i)
			if m==skin_face: sculpt_surface(a)
			var ids=PackedInt32Array()
			var weights=PackedFloat32Array()
			var uv=a[Mesh.ARRAY_TEX_UV]
			var landmark=PackedVector2Array()
			var index=-1
			for v in a[Mesh.ARRAY_VERTEX]:
				index+=1
				var p=frame*v
				var w=smoothstep(.85,1.067,p.y)*(1.-smoothstep(.157,.245,absf(p.x+.05)))
				var upper=w*smoothstep(-.642,-.46,p.z)*(1.-smoothstep(-.245,-.04,p.z))
				var lower=w*smoothstep(-.31,-.105,p.z)*(1.-smoothstep(.015,.17,p.z))
				lower=minf(lower,1.-upper)
				var brow="eyebrow" in kind or p.z<-.743
				var face=1. if "eyebrow" in kind else smoothstep(1.092,1.14,p.y)*(1.-smoothstep(-.757,-.747,p.z))*smoothstep(-.802,-.773,p.z)
				if not brow:
					face=smoothstep(-.678,-.665,p.z)*(1.-smoothstep(-.653,-.612,p.z))*smoothstep(1.025,1.125,p.y)*(1.-smoothstep(.03,.072,absf(p.x+.06)))
					if "teeth" in kind: face=smoothstep(-.689,-.678,p.z)
				var lateral=absf(p.x+.05)
				var first=9 if p.x<-.05 else 15
				var eye_id=0 if p.x<-.06 else 1
				var d=p-eyes[eye_id]
				var lid=smoothstep(1.146,1.156,p.y)*(1.-smoothstep(.008,.017,absf(d.x)))*(1.-smoothstep(.002,.007,absf(d.z+.004)))
				if m==skin_face:
					var uv_face=Vector2(p.x+.060,p.z+.739)*1000.
					if p.y<1.08: uv_face.y+=minf(1.,(1.08-p.y)*32.)*350.
					landmark.append(uv_face)
				var head=1.-smoothstep(-.666,-.585,p.z)
				var limb=smoothstep(.174,.235,lateral)*smoothstep(-.562,-.344,p.z)*(1.-smoothstep(.138,.225,p.z))
				if ocular:
					var side=eye_id
					uv[index]=Vector2(d.x,d.z)*1000.
					landmark.append(Vector2(float(side),0.))
					ids.append_array([6+side,0,0,0])
					weights.append_array([1.,0.,0.,0.])
				elif head>0.:
					if "eyelashes" in kind: lid=1.-smoothstep(.000,.003,d.z)
					var detail=8 if lid>face else (4 if brow else 3)
					var amount=maxf(face,lid)
					ids.append_array([0,5,detail,1])
					weights.append_array([(1.-head)*(1.-upper),head*(1.-amount),head*amount,upper*(1.-head)])
				elif limb>0.:
					var elbow=smoothstep(-.297,-.176,p.z)
					var wrist=smoothstep(-.025,.065,p.z)
					ids.append_array([0,first,first+1,first+2])
					weights.append_array([1.-limb,limb*(1.-elbow),limb*(elbow-wrist),limb*wrist])
				elif p.z>.085:
					var hip=smoothstep(.085,.18,p.z)
					var knee=smoothstep(.35,.47,p.z)
					var ankle=smoothstep(.745,.824,p.z)
					var press=smoothstep(.938,1.015,p.y)*(1.-smoothstep(.035,.117,Vector2(p.x-.07,p.z-.42).length()))
					if press>0. and first==15:
						ids.append_array([21,first+3,first+4,first+5])
						weights.append_array([press,(1.-press)*(hip-knee),(1.-press)*(knee-ankle),ankle])
					else:
						ids.append_array([0,first+3,first+4,first+5])
						weights.append_array([1.-hip,hip-knee,knee-ankle,ankle])
				else:
					var rib=smoothstep(.038,.151,lateral)
					var clavicle=1.-smoothstep(-.51,-.41,p.z)
					var detail=upper*rib
					var side=0 if first==9 else 1
					if clavicle>0. and detail>0.:
						ids.append_array([0,1,22+side,24+side])
						weights.append_array([1.-upper,upper-detail,detail*(1.-clavicle),detail*clavicle])
					else:
						ids.append_array([0,1,2,22+side])
						weights.append_array([maxf(0.,1.-upper-lower),upper-detail,lower,detail])
			if ocular: a[Mesh.ARRAY_TEX_UV]=uv
			if not landmark.is_empty(): a[Mesh.ARRAY_TEX_UV2]=landmark
			a[Mesh.ARRAY_BONES]=ids
			a[Mesh.ARRAY_WEIGHTS]=weights
			result.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,a,corrective(a) if m==skin_face else [])
			var mat=m.mesh.surface_get_material(i)
			if ocular:
				iris=ShaderMaterial.new()
				iris.shader=preload("res://iris.gdshader")
				mat=iris
			if m==skin_face:
				if mat.albedo_texture and mat.normal_texture:
					dermis=ShaderMaterial.new()
					dermis.shader=preload("res://dermis.gdshader")
					dermis.set_shader_parameter("pigment",mat.albedo_texture)
					dermis.set_shader_parameter("relief",mat.normal_texture)
					mat=dermis
			if "casualsuit" in kind:
				mat=mat.duplicate()
				mat.roughness=.86
				mat.normal_scale=1.16
				if mat.albedo_texture:
					var cloth=ShaderMaterial.new()
					cloth.shader=preload("res://garment26.gdshader")
					cloth.set_shader_parameter("cloth",mat.albedo_texture)
					cloth.set_shader_parameter("relief",mat.normal_texture)
					fabric.append(cloth)
					mat=cloth
			result.surface_set_material(i,mat)
		m.mesh=result
		m.skin=binding
		m.skeleton=m.get_path_to(self)
		m.extra_cull_margin=.025
		attached+=1
# Asymmetric cycle for animation only. One cycle per measured respiratory period.
func breath_wave(angle):
	var t=fposmod(angle,TAU)/TAU
	return smoothstep(0.,.39,t) if t<.39 else 1.-smoothstep(.39,1.,t)

func breathe(angle,enabled,effort,level,rounding,depth=1.):
	var volume=breath_wave(angle)*depth if enabled else 0.
	var belly=breath_wave(angle-.24)*depth if enabled else 0.
	var strain=clampf(effort,0.,1.)
	if skin_face:
		skin_face.set_blend_shape_value(0,clampf(level*rounding,0.,1.))
		skin_face.set_blend_shape_value(2,volume*(.12+.88*strain))
	pose(volume*(1.+.23*strain),level*(1.-.18*rounding))
	var inv=frame.basis.inverse()
	set_bone_pose_position(2,inv*Vector3.UP*.008*belly)
	for side in 2:
		var sign_x=-1. if side==0 else 1.
		set_bone_pose_position(22+side,inv*Vector3(sign_x*.005,-.003,0.)*volume)
		set_bone_pose_position(24+side,inv*Vector3(sign_x*.002,.005,-.004)*volume*strain)

func pose(inhale:float,level:float):
	var inv=frame.basis.inverse()
	set_bone_pose_position(1,inv*Vector3(0,.013,-.002)*inhale)
	set_bone_pose_position(2,inv*Vector3.UP*.007*inhale)
	var q=Quaternion(Vector3.RIGHT,.078*level)
	set_bone_pose_rotation(3,q)
	set_bone_pose_position(3,jaw_origin-q*jaw_origin)
	set_bone_pose_position(4,inv*Vector3(0,.0005,-.0018)*level)

func pivot(id,origin,axis,angle):
	var p=frame.affine_inverse()*origin
	var q=Quaternion((frame.basis.inverse()*axis).normalized(),angle)
	set_bone_pose_rotation(id,q)
	set_bone_pose_position(id,p-q*p)
func reset_portrait():
	visual_state=Vector3.ZERO
	affect=Vector3.ZERO
	closure=0.
	eye_exam=false
	if iris:
		iris.set_shader_parameter("lamp",Vector2.ZERO)
		iris.set_shader_parameter("diameters",Vector2(3.5,3.5))
		iris.set_shader_parameter("closure",0.)
	if dermis:
		dermis.set_shader_parameter("physiology",visual_state)
		dermis.set_shader_parameter("expression",affect)
		dermis.set_shader_parameter("tension",0.)
func expression(dt,running,stress,voice,pain=0.,neuro=null):
	if dermis: dermis.set_shader_parameter("tension",clampf(stress+pain*.25,0.,1.))
	if running: clock+=dt
	var t=clock if running else 0.
	var attention=1.-smoothstep(.55,.82,stress) if running else 0.
	var blink=attention*(1.-smoothstep(.016,.112,absf(fmod(t,4.37)-3.02)))
	var fatigue=smoothstep(.45,.87,stress) if running else 0.
	var look=attention*(.075*sin(1.4*t)+.095*voice)
	var response=1.-exp(-maxf(dt,0.)*10.)
	var target=Vector3(pain,maxf(stress,pain*.71),voice) if running else Vector3.ZERO
	affect=affect.lerp(target,response) if running else Vector3.ZERO
	var grimace=affect.x*(.83+.17*sin(t*3.))
	var clinical=neuro and neuro.has_method("diam")
	var vascular=Vector3(neuro.low_flow,neuro.hypoxia,maxf(stress,pain)) if clinical else Vector3.ZERO
	visual_state=visual_state.lerp(vascular,1.-exp(-dt*2.6)) if clinical else Vector3.ZERO
	if dermis:
		dermis.set_shader_parameter("physiology",visual_state)
		dermis.set_shader_parameter("expression",affect)
	if neuro and neuro.eye<4:
		var awake=neuro.eye==3 and neuro.seen.has("voice")
		if not awake and (neuro.eye==1 or neuro.stimulus<=0.): blink=1.
	closure=clampf(maxf(blink,.39*grimace+.42*fatigue),0.,1.) if running and not eye_exam else 0.
	if iris:
		iris.set_shader_parameter("diameters",Vector2(neuro.diam(0),neuro.diam(1)) if clinical else Vector2(3.5,3.5))
		var beam=Vector2.ZERO
		if clinical and neuro.light in [0,1]: beam[neuro.light]=neuro.flash
		iris.set_shader_parameter("lamp",beam)
		iris.set_shader_parameter("closure",closure)
	if eye_exam: look=0.
	if skin_face:
		skin_face.set_blend_shape_value(1,clampf(grimace+.21*voice,0.,1.))
		skin_face.set_blend_shape_value(3,clampf(grimace+.27*fatigue,0.,1.))
	set_bone_pose_position(4,frame.basis.inverse()*Vector3(0,.0005*voice-.001*grimace,-.0018*voice+.003*grimace-.001*affect.y))
	pivot(5,Vector3(-.05,1.,-.628),Vector3.BACK,-look*.55+.046*grimace)
	for i in 2: pivot(6+i,eyes[i],Vector3.BACK,-look)
	set_bone_pose_position(8,frame.basis.inverse()*Vector3(0,.0006,.0053)*closure)
	for j in 12:
		var sign_side=-1. if j<6 else 1.
		var angle=[.004,.013,.027,.002,.004,.012][j%6]*sin(t*1.54)*attention
		if j%6<3: angle+=[.012,.032,.056][j%6]*grimace
		var lift=0.
		if neuro and j%6<3:
			lift=neuro.arm_lift*(.21 if neuro.focus and j<6 else 1.)*[.07,.24,.06][j%6]
			if neuro.motor in [3,4,5]: lift+=neuro.stimulus*[.07,.19,.08][j%6]
		pivot(9+j,pivots[j],Vector3.UP if j%6<3 else Vector3.RIGHT,angle*sign_side)
		if lift>0.: pivot(9+j,pivots[j],Vector3.RIGHT,-lift)

# Project the marker onto the garment once; avoid a floating solid over the jeans.
func fit_marker(human,marker):
	var faces=PackedVector3Array()
	for m in human.find_children("*","MeshInstance3D",true,false):
		if not "casualsuit" in m.name: continue
		var all=frame*m.mesh.get_faces()
		for i in range(0,all.size(),3):
			if absf(all[i].z-.42)<.23 and absf(all[i].x-.07)<.19:
				faces.append_array(all.slice(i,i+3))
	if faces.is_empty(): return
	var st=SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for ring in 6:
		for j in 32:
			var t=j*TAU/32.
			var radius=.2*ring*(.89+.071*sin(3*t)+.06*cos(7*t)+.042*sin(13*t))
			var p=Vector3(.07+.054*radius*cos(t),1.21,.42+.069*radius*sin(t))
			var y=0.
			for i in range(0,faces.size(),3):
				var hit=Geometry3D.ray_intersects_triangle(p,Vector3.DOWN,faces[i],faces[i+1],faces[i+2])
				if hit!=null: y=maxf(y,hit.y)
			if y<.84: return
			# Raised irregular lips around a recessed centre on the fitted garment patch.
			var lip=exp(-pow((radius-.41)*7.,2.))
			p.y=y+.002+lip*(.006+.0015*sin(9.*t))
			wound_points.append(p)
			st.set_color(Color("490e20").lerp(Color("a52c31"),ring*.16+lip*.32))
			st.add_vertex(p)
			if ring:
				var k=ring*32+j
				var n=ring*32+(j+1)%32
				for idx in [k-32,k,n]: st.add_index(idx)
				if ring>1:
					for idx in [n,n-32,k-32]: st.add_index(idx)
	st.generate_normals()
	var mat=StandardMaterial3D.new()
	mat.vertex_color_use_as_albedo=true
	mat.vertex_color_is_srgb=true
	mat.roughness=.48
	mat.cull_mode=BaseMaterial3D.CULL_DISABLED
	marker.material_override=mat
	marker.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	marker.transform=Transform3D.IDENTITY
	marker.mesh=st.commit()
