extends Node3D
# BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International
# Selected, decimated and animated by ACSA. See ANATOMIA.md.
const LABELS={"bone":"Esqueleto y cartílagos","muscle":"Grupos musculares","organ":"Vísceras y árbol bronquial","vessel":"Arterias rojas · Venas azules","tissue":"Piel parcial del muslo izquierdo y fascia"}
const REGIONS=["Cuerpo","Cabeza","Tórax","Abdomen","Muslos","Piernas"]
const VIEWS=[[0.,1.13],[-.752,.36],[-.43,.53],[-.15,.54],[.182,.58],[.63,.59]]
var layers={}
var parts=[]
var lungs=[]
var heart
var diaphragm
var pulse=0.
var caption=""
var active_layer=""
var region=0
var angle=0.
var selection=null
var solo=false
var credit:Label
var source_count=0
var triangles=0
var bounds={}
var pickers={}
var window_open=false

func build():
	var f=FileAccess.open("res://anatomy.bin",FileAccess.READ)
	if not f or f.get_buffer(4).get_string_from_ascii()!="AC19": return false
	position=Vector3(0,10,0)
	for key in LABELS:
		var root=Node3D.new()
		add_child(root)
		layers[key]=root
	for j in f.get_32():
		var size=f.get_32()
		var nv=f.get_32()
		var nf=f.get_32()
		var center=Vector3(f.get_float(),f.get_float(),f.get_float())
		var info=f.get_buffer(size).get_string_from_utf8().split("|")
		var data=[]
		data.resize(Mesh.ARRAY_MAX)
		data[Mesh.ARRAY_VERTEX]=f.get_buffer(12*nv).to_vector3_array()
		data[Mesh.ARRAY_NORMAL]=f.get_buffer(12*nv).to_vector3_array()
		data[Mesh.ARRAY_INDEX]=f.get_buffer(12*nf).to_int32_array()
		var mesh=ArrayMesh.new()
		mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,data)
		var mat=ShaderMaterial.new()
		mat.shader=preload("res://anatomy.gdshader")
		var rgb=Color(info[2])
		mat.set_shader_parameter("dye",Vector3(rgb.r,rgb.g,rgb.b))
		var n=MeshInstance3D.new()
		n.mesh=mesh
		n.material_override=mat
		n.position=center
		n.set_meta("label",info[1])
		n.set_meta("layer",info[0])
		n.set_meta("role",info[3])
		source_count+=int(info[4])
		triangles+=nf
		layers[info[0]].add_child(n)
		parts.append(n)
		bounds[n]=mesh.get_aabb()
		match info[3]:
			"heart": heart=n
			"right","left": lungs.append(n)
		if info[1]=="Diafragma": diaphragm=n
	var board=MeshInstance3D.new()
	board.mesh=BoxMesh.new()
	board.mesh.size=Vector3(6,.01,6)
	var bg=StandardMaterial3D.new()
	bg.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
	bg.albedo_color=Color("091f31")
	board.material_override=bg
	board.position.y=-.45
	add_child(board)
	board.name="Backdrop"
	return true

func open(a,id):
	if id not in LABELS: return
	if layers.is_empty() and not build():
		a.menu="anatomy"
		a.status.text="Faltan los datos anatómicos de esta instalación."
		return
	if not credit:
		credit=Label.new()
		a.review.add_child(credit)
		credit.mouse_filter=Control.MOUSE_FILTER_IGNORE
		credit.add_theme_font_size_override("font_size",14)
		credit.add_theme_constant_override("outline_size",3)
		credit.modulate=Color("c7dae4")
		credit.text="BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International\nAdaptación ACSA · creativecommons.org/licenses/by/4.0/ · Modelo de referencia"
		credit.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_LEFT)
		visibility_changed.connect(func(): credit.visible=visible)
	if not visible:
		angle=0.
		region=0
		pulse=0.
	if id=="tissue": region=4
	elif active_layer=="tissue": region=0
	visible=true
	credit.visible=true
	active_layer=id
	window_open=false
	select(null)
	refresh(a)
	update(a,0.)

func select(n):
	if selection:
		selection.material_override.set_shader_parameter("picked",false)
	selection=n
	solo=false
	if n:
		n.material_override.set_shader_parameter("picked",true)

func refresh(a):
	for n in parts:
		var k=n.get_meta("layer")
		var show_part=k==active_layer
		if active_layer in ["muscle","tissue"] and k=="bone": show_part=true
		if active_layer=="tissue":
			if k=="muscle": show_part=true
			if n.get_meta("role")=="patch": show_part=not window_open
		if active_layer=="vessel" and n==heart: show_part=true
		n.visible=n==selection if solo else show_part
	var center=Vector3(0,0,VIEWS[region][0])
	var distance=VIEWS[region][1]
	if active_layer=="organ" and region==0:
		center.z=-.4
		distance=.69
	if solo:
		var box=selection.transform*bounds[selection]
		center=box.get_center()
		distance=maxf(.23,maxf(box.size.z*.74,maxf(box.size.x,box.size.y)*1.87))
	# Preserve horizontal framing on 16:9 and wider mobile screens.
	var viewport=a.get_viewport().get_visible_rect().size
	var aspect=viewport.x/maxf(1.,viewport.y)
	if not solo and region==0: distance*=maxf(1.,1.8/aspect)
	var orbit=Basis(Vector3.BACK,angle)
	var up=orbit*Vector3.RIGHT
	var eye=orbit*Vector3.UP
	var target=global_position+center-up*distance*.035
	a.camera.position=target+distance*eye
	a.camera.look_at(target,up)
	var board=get_node("Backdrop")
	board.basis=orbit
	board.position=-eye*.54
	var title=LABELS[active_layer]
	if active_layer=="tissue" and window_open: title="Sin recorte cutáneo · fascia y músculos"
	caption=REGIONS[region]+" · "+title+" · Tocá una estructura"
	if selection: caption=("Aislado · " if solo else "Selección · ")+str(selection.get_meta("label"))
	a.status.text=caption

func options():
	var rows=[["Huesos","layer_bone"],["Músculos","layer_muscle"],["Órganos","layer_organ"],["Vasos","layer_vessel"],["Tejidos","layer_tissue"]]
	if active_layer=="tissue": rows.append(["Cubrir" if window_open else "Retirar piel","atlas_window"])
	rows.append(["Región ▸","atlas_region"])
	rows.append(["Girar","atlas_turn"])
	if selection: rows.append(["Conjunto" if solo else "Aislar","atlas_solo"])
	rows.append(["Volver","back"])
	return rows

func navigate(a,id):
	if not visible: return
	match id:
		"atlas_region":
			region=(region+1)%REGIONS.size()
			select(null)
		"atlas_turn": angle=fposmod(angle+PI/4.,TAU)
		"atlas_solo":
			if selection: solo=not solo
		"atlas_window":
			if active_layer=="tissue":
				window_open=not window_open
				select(null)
	refresh(a)
	a.buttons()

func pick(a,point):
	if not visible: return
	var origin=a.camera.project_ray_origin(point)
	var direction=a.camera.project_ray_normal(point)
	var best=null
	var depth=INF
	for n in parts:
		if not n.visible: continue
		var inv=n.global_transform.affine_inverse()
		var local=inv*origin
		var axis=(inv.basis*direction).normalized()
		if bounds[n].intersects_ray(local,axis)==null: continue
		if not pickers.has(n): pickers[n]=n.mesh.generate_triangle_mesh()
		var hit=pickers[n].intersect_ray(local,axis)
		if hit.is_empty(): continue
		var dist=origin.distance_squared_to(n.global_transform*hit.position)
		if dist<depth:
			depth=dist
			best=n
	if best==selection and solo: return
	select(best)
	refresh(a)
	a.buttons()

func update(a,dt,clock_override=-1.):
	if not visible or not a.active: return
	pulse=clock_override if clock_override>=0. else fposmod(pulse+dt*a.hr/60.,1.)
	heart.scale=Vector3.ONE*(1.-.064*clampf(a.cardio.stroke,.25,1.4)*pow(maxf(0.,sin(TAU*pulse)),3.)) if a.hr>0 else Vector3.ONE
	var wave=a.motion.breath_wave(a.phase)*a.cardio.ventilation if a.breath_rate>0 else 0.
	for lung in lungs: lung.scale=Vector3(1.+.014*wave,1.+.028*wave,1.+.035*wave)
	diaphragm.position.z=bounds_diaphragm()+.012*wave

func bounds_diaphragm():
	if not diaphragm.has_meta("rest"): diaphragm.set_meta("rest",diaphragm.position.z)
	return diaphragm.get_meta("rest")
