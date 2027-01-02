extends Node3D
var station
var bedside=preload("res://instruments.gd").new()
var caregivers=preload("res://care_team.gd").new()
var patient: Node3D
var chest: MeshInstance3D
var bleeding: MeshInstance3D
var cabin: Node3D
var equipment: Node3D
var camera: Camera3D
var hud: CanvasLayer
var status: Label
var monitor: Label
var frames_local=preload("res://frame_report.gd").new()
var next_hud=0
var fps_label: Label
var breath_rate := 0.0
var phase := 0.0
var active := false
var key_light: DirectionalLight3D
var blue: StandardMaterial3D
var steel: StandardMaterial3D
var white: StandardMaterial3D
var dark: StandardMaterial3D
var skin: StandardMaterial3D
var fabric: StandardMaterial3D

func material(color: Color, roughness := 0.65, metal := 0.0) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = color
	m.roughness = roughness
	m.metallic = metal
	return m

func block(parent: Node3D, pos: Vector3, size: Vector3, mat: Material, collision := false) -> MeshInstance3D:
	var mesh := MeshInstance3D.new()
	var geometry := BoxMesh.new()
	geometry.size = size
	mesh.mesh = geometry
	mesh.material_override = mat
	parent.add_child(mesh)
	mesh.position = pos
	if collision:
		var body := StaticBody3D.new()
		mesh.add_child(body)
		var shape := CollisionShape3D.new()
		var b := BoxShape3D.new()
		b.size = size
		shape.shape = b
		body.add_child(shape)
	return mesh

func oval(parent: Node3D, pos: Vector3, size: Vector3, mat: Material) -> MeshInstance3D:
	var mesh := MeshInstance3D.new()
	var sphere := SphereMesh.new()
	sphere.radial_segments = 12 if size.length()<.15 else 24
	sphere.rings = 6 if size.length()<.15 else 12
	mesh.mesh = sphere
	mesh.material_override = mat
	parent.add_child(mesh)
	mesh.position = pos
	mesh.scale = size
	return mesh

func group(n: String) -> Node3D:
	var obj := Node3D.new()
	obj.name = n
	add_child(obj)
	return obj

var atlas=preload("res://atlas.gd").new()
var lesson=preload("res://lesson.gd").new()
var saved_review=""
func _ready() -> void:
	add_child(atlas)
	atlas.visible=false
	lesson.read()
	load_surfaces()
	finishes=preload("res://scenery.gd").materials(self)
	blue = material(Color("#21445c"), 0.8)
	steel = material(Color("#a5b2bd"), 0.35, 0.72)
	white = material(Color("#c4cace"), 0.42)
	dark = material(Color("#26313b"), 0.84)
	skin = material(Color("#ad795b"), 0.68)
	fabric = material(Color("#415569"), 0.9)
	cabin = group("Cabin")
	patient = group("Patient")
	patient.add_child(bedside)
	equipment = group("Equipment")
	build_cabin()
	build_patient()
	build_equipment()
	var world := WorldEnvironment.new()
	var env := Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color("#b3d5e6")
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color("#d6e5f1")
	env.ambient_light_energy = 0.73
	world.environment = env
	add_child(world)
	key_light = DirectionalLight3D.new()
	add_child(key_light)
	key_light.rotation_degrees = Vector3(-66,-25,0)
	key_light.light_energy = 0.38
	key_light.directional_shadow_max_distance=9.0
	key_light.shadow_enabled = true
	for z in [-1.35, 0.95]:
		var lamp := OmniLight3D.new()
		cabin.add_child(lamp)
		lamp.position = Vector3(0,2.0,z)
		lamp.omni_range = 4.5
		lamp.light_energy = .61
		lamp.light_color=Color("#fff3df")
	camera = Camera3D.new()
	add_child(camera)
	camera.name = "Camera3D"
	camera.fov = 54
	overview()
	build_hud()
	decorate()
	detail()
	build_crew()
	finish_scene()
	preload("res://kit.gd").new().build(self)
	add_child(cable)
	cable.setup(self)
	patient.add_child(access26)
	access26.setup(self)
	clinical.setup(self)
	add_child(lab)
	campus.legajo=true
	add_child(campus)
	add_child(speech)
	speech.finished.connect(next_clip)
	tts=DisplayServer.has_feature(DisplayServer.FEATURE_TEXT_TO_SPEECH)
	reset_case()
	select_graphics(2)

func build_cabin() -> void:
	block(cabin,Vector3(0,2.29,0),Vector3(2.45,.06,4.65),white)
	block(cabin,Vector3(1.22,1.41,0),Vector3(.10,1.73,4.65),white)
	for z in [-1.4,0.0,1.4]:
		block(cabin,Vector3(1.15,1.48,z),Vector3(.035,.76,1.23),blue)
		block(cabin,Vector3(1.12,1.48,z),Vector3(.035,.68,1.15),material(Color("#445e70"),.24,.35))

	block(cabin, Vector3(0,-0.07,0), Vector3(2.45,0.14,4.65), dark, true)
	block(cabin, Vector3(-1.22,1.12,0), Vector3(0.10,2.3,4.65), white, true)
	block(cabin, Vector3(0,1.12,-2.32), Vector3(2.45,2.3,0.10), white, true)
	block(cabin, Vector3(1.22,0.28,0), Vector3(0.10,0.56,4.65), white, true)
	var glow := material(Color("#d8f5ff"), 0.3)
	glow.emission_enabled = true
	glow.emission = Color("#b4dcf7")
	glow.emission_energy_multiplier = 1.7
	for z in [-1.4,0.0,1.4]:
		block(cabin, Vector3(-0.85,2.05,z), Vector3(0.24,0.05,0.75), glow)
		block(cabin, Vector3(-0.97,0.32,z), Vector3(0.43,0.62,0.85), white, true)
		block(cabin, Vector3(-0.73,0.35,z), Vector3(0.045,0.28,0.72), blue)
		block(cabin, Vector3(-0.70,0.49,z), Vector3(0.04,0.03,0.37), steel)
		block(cabin, Vector3(-0.97,0.67,z), Vector3(0.5,0.05,0.9), steel)
	block(cabin, Vector3(0.91,0.42,-0.28), Vector3(0.45,0.16,1.75), blue)
	block(cabin, Vector3(0.94,0.85,-0.28), Vector3(0.2,0.65,1.75), blue)
	for i in range(20):
		block(cabin, Vector3(0,0.003,-2.2+i*0.23), Vector3(2.30,0.008,0.014), steel)

func build_patient() -> void:
	block(patient, Vector3(-0.05,0.31,0.05), Vector3(0.55,0.1,1.9), steel, true)
	for z in [-0.67,0.67]:
		block(patient, Vector3(-0.05,0.49,z), Vector3(0.08,0.38,0.08), steel)
	block(patient, Vector3(-0.05,0.73,0.05), Vector3(0.62,0.15,1.98), blue, true)
	var first_part = patient.get_child_count()
	chest = oval(patient, Vector3(-0.05,0.92,-0.34), Vector3(0.45,0.29,0.63), fabric)
	oval(patient, Vector3(-0.05,0.93,-0.83), Vector3(0.24,0.23,0.30), skin)
	for sign_value in [-1,1]:
		oval(patient, Vector3(-0.05+sign_value*0.24,0.90,-0.20), Vector3(0.13,0.15,0.57), fabric)
		oval(patient, Vector3(-0.05+sign_value*0.24,0.90,0.13), Vector3(0.11,0.11,0.18), skin)
		oval(patient, Vector3(-0.05+sign_value*0.11,0.90,0.46), Vector3(0.20,0.23,0.69), dark)
		block(patient, Vector3(-0.05+sign_value*0.11,0.87,0.86), Vector3(0.16,0.17,0.23), dark)
	for i in range(first_part,patient.get_child_count()): parts.append(patient.get_child(i))
	bleeding = oval(patient,Vector3(0.07,1.015,0.42),Vector3(0.10,0.016,0.15),material(Color("#8d1820")))
	bleeding.visible = false

func build_equipment() -> void:
	block(equipment, Vector3(-0.9,0.9,-1.4), Vector3(0.31,0.37,0.44), dark, true)
	block(equipment, Vector3(-0.72,0.98,-1.4), Vector3(0.03,0.18,0.33), material(Color("#101b23"),0.35))
	block(equipment, Vector3(-0.92,0.82,0.0), Vector3(0.4,0.29,0.53), material(Color("#ac3b32")), true)
	var tank := MeshInstance3D.new()
	var cyl := CylinderMesh.new()
	cyl.top_radius = 0.095
	cyl.bottom_radius = 0.095
	cyl.height = 0.72
	tank.mesh = cyl
	tank.material_override = steel
	equipment.add_child(tank)
	tank.position = Vector3(0.92,0.4,-1.48)
	block(equipment,Vector3(0.92,0.82,-1.48),Vector3(0.09,0.12,0.09),steel)

func toggle_rain():
	if not room or room.location!="street" or lite: return
	room.raining=not room.raining
	room.quality(true)
	weather_btn.text="Seco" if room.raining else "Lluvia"

func view_cycle():
	if not dragging and not remaining and (camera.position.is_equal_approx(Vector3(1.49,1.84,2.56)) or camera.position.is_equal_approx(Vector3(.51,1.81,2.137))):
		camera.position=Vector3(-.065,1.36,-.55)
		camera.look_at(Vector3(-.852,.902,-.83))
		return
	if not camera.position.is_equal_approx(Vector3(.69,1.62,1.84)) or remaining or dragging:
		overview()
		return
	leave_atlas()
	var wide=room.location in ["home","hospital","street"]
	camera.position=Vector3(1.49,1.84,2.56) if wide else Vector3(.51,1.81,2.137)
	camera.look_at(Vector3(-.49,1.22,-.66) if wide else Vector3(-.34,1.26,-.54))

func overview() -> void:
	leave_atlas()
	camera.position = Vector3(.69,1.62,1.84)
	camera.look_at(Vector3(-.12,1.06,-.31))

func team_view():
	leave_atlas()
	var both=Vector3(.13,1.56,-.32)
	var apollo=Vector3(-.243,1.63,-.86)
	var sophia=Vector3(.45,1.54,-.6)
	if camera.position.is_equal_approx(both) and remaining==0:
		camera.position=apollo
		camera.look_at(Vector3(-.36,1.59,-1.39))
	elif camera.position.is_equal_approx(apollo) and remaining==0:
		camera.position=sophia
		camera.look_at(Vector3(.56,1.50,-1.13))
	else:
		camera.position=both
		camera.look_at(Vector3(.12,1.48,-1.3))

func close_view() -> void:
	leave_atlas()
	if camera.position.is_equal_approx(Vector3(.68,1.68,.38)) and remaining==0:
		camera.position=Vector3(.17,1.514,-.484)
		camera.look_at(zone_pos.talk)
		return
	if remaining:
		procedure_view()
		return
	camera.position = Vector3(0.68,1.68,0.38)
	camera.look_at(Vector3(-0.05,0.9,-0.44))

var graphics=2
var graphics_button:Button
var task_light:OmniLight3D
var fine_detail:Node3D
const PROFILES=["Lite","HD","Ultra"]

func set_quality(high: bool) -> void:
	select_graphics(1 if high else 0)

func select_graphics(index:int):
	frames_local.previous=-1
	graphics=clampi(index,0,2)
	var high=graphics>0
	var ultra=graphics==2
	lite=not high
	graphics_button.text=PROFILES[graphics]+" ▾"
	var vp=get_viewport()
	vp.msaa_3d=[Viewport.MSAA_DISABLED,Viewport.MSAA_2X,Viewport.MSAA_4X][graphics]
	vp.mesh_lod_threshold=0. if ultra else 1.
	vp.texture_mipmap_bias=-.32 if ultra else 0.
	fine_detail.visible=ultra
	task_light.shadow_enabled=ultra
	task_light.shadow_bias=.043
	task_light.shadow_normal_bias=.62
	task_light.shadow_blur=1.45
	task_light.light_energy=.30 if ultra else .34
	task_light.light_color=Color("ffede0" if ultra else "fff1e4")
	key_light.directional_shadow_blend_splits=ultra
	hd_layer.visible=high
	if room:
		room.quality(high)
		weather_btn.visible=high and room.location=="street"
	if props: props.visible=high and cabin.visible
	key_light.shadow_enabled = high
	get_viewport().scaling_3d_scale = 1.0 if high else 0.75

var parts := []
var human: Node3D
var motion=preload("res://patient_motion.gd").new()
var study_review=preload("res://review_session.gd").new()
var practice=preload("res://reasoning.gd").new()
var applied=preload("res://applied.gd").new()
var display: Label3D
var mode := "ready"
var menu := ""
var elapsed := 0
var loss := 0.0
var comp := 0.0
var debt := 0.0
var hr := 108.0
var sbp := 104.0
var dbp := 70.0
var rr := 24.0
var sat := 97.0
var loss_active := true
var monitoring := false
var remaining := 0
var tool := ""
var target := ""
var logbook := []
var timer := 0.0
var actions: HFlowContainer
var voice := true
var review: RichTextLabel
var command: LineEdit
var beat: AudioStreamPlayer3D
var neuro=preload("res://neuro.gd").new()
var neuro_panel=preload("res://neuro_view.gd").new()
var trauma=preload("res://trauma.gd").new()
var tissue=preload("res://tissue_view.gd").new()
var cardio=preload("res://cardio.gd").new()
var flow_panel=preload("res://flow_view.gd").new()
var clinical=preload("res://clinical.gd").new()
const Dialogue=preload("res://dialogue.gd")
var case_delay=0
var handed := false

func decorate():
	var trim = material(Color("#068f91"),0.45)
	for z in [-1.4,0.0,1.4]:
		block(cabin,Vector3(-1.06,1.72,z),Vector3(.24,.41,1.34),blue)
		for d in [-.33,.33]:
			block(cabin,Vector3(-.925,1.72,z+d),Vector3(.035,.35,.625),white)
			block(cabin,Vector3(-.90,1.62,z+d),Vector3(.02,.022,.21),steel)
		block(cabin,Vector3(-1.15,1.27,z),Vector3(.025,.095,1.4),trim)
	for x in [-.55,.55]:
		block(cabin,Vector3(x,1.38,-2.24),Vector3(.96,.73,.06),blue)
		block(cabin,Vector3(x,1.38,-2.19),Vector3(.84,.61,.03),material(Color("#31495b"),.22,.24))
		block(cabin,Vector3(x,.76,-2.23),Vector3(1.09,.11,.05),trim)
	for x in [-.39,.29]:
		block(patient,Vector3(x,.93,-.28),Vector3(.024,.024,.77),steel)
		for z in [-.65,.09]:
			block(patient,Vector3(x,.82,z),Vector3(.024,.24,.024),steel)
	block(patient,Vector3(-.05,.82,-.77),Vector3(.49,.06,.36),white)
	for z in [-.15,.15]:
		block(equipment,Vector3(-.71,.83,z),Vector3(.04,.25,.05),white)
	block(equipment,Vector3(-.70,.83,0),Vector3(.03,.28,.035),white)
	block(equipment,Vector3(-.70,.83,0),Vector3(.03,.035,.21),white)
	display=Label3D.new()
	equipment.add_child(display)
	display.position=Vector3(-.695,.98,-1.4)
	display.rotation.y=PI/2
	display.pixel_size=.00125
	display.font_size=26
	display.modulate=Color("#62ffbc")
	patient.add_child(applied)
	if ResourceLoader.exists("res://daniel.glb"):
		human=load("res://daniel.glb").instantiate()
		patient.add_child(human)
		var bounds=AABB()
		for m in human.find_children("*","MeshInstance3D",true,false):
			var box = patient.global_transform.affine_inverse()*m.global_transform*m.get_aabb()
			bounds=box if not bounds.has_volume() else bounds.merge(box)
		if bounds.size.z > max(bounds.size.x,bounds.size.y) and bounds.size.z>.01:
			var k=1.82/bounds.size.z
			human.scale*=k
			human.position=Vector3(-.05,.81,.01)-Vector3(bounds.get_center().x,bounds.position.y,bounds.get_center().z)*k
			for p in parts: p.visible=false
			motion.setup(patient,human)
			motion.fit_marker(human,bleeding)
			access26.fabric=motion.fabric
		else:
			human.visible=false
	beat=AudioStreamPlayer3D.new()
	equipment.add_child(beat)
	beat.position=display.position
	var audio=AudioStreamWAV.new()
	audio.format=AudioStreamWAV.FORMAT_16_BITS
	audio.mix_rate=22050
	var bytes=PackedByteArray()
	bytes.resize(3200)
	for i in 1600: bytes.encode_s16(i*2,int(6000*sin(TAU*810*i/22050.0)*sin(PI*i/1600.0)))
	audio.data=bytes
	beat.stream=audio

func panel(node: Control):
	var box=StyleBoxFlat.new()
	box.bg_color=Color("#0a2335ed")
	box.set_corner_radius_all(14)
	box.set_content_margin_all(12)
	node.add_theme_stylebox_override("panel",box)

func btn(parent,caption,cb,accent=false):
	var b=Button.new()
	b.text=caption
	b.custom_minimum_size=Vector2(0,58)
	b.add_theme_font_size_override("font_size",21)
	for state in ["normal","hover","pressed","focus"]:
		var box=StyleBoxFlat.new()
		box.bg_color=Color("#097971" if accent else "#163955") if state=="normal" else Color("#186c83")
		box.set_corner_radius_all(11)
		box.content_margin_left=17
		box.content_margin_right=17
		b.add_theme_stylebox_override(state,box)
	b.pressed.connect(cb)
	parent.add_child(b)
	return b

func build_hud():
	hud=CanvasLayer.new()
	hud.name="HUD"
	add_child(hud)
	var margin=MarginContainer.new()
	hud.add_child(margin)
	margin.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	for side in ["left","right","top","bottom"]: margin.add_theme_constant_override("margin_"+side,24)
	var col=VBoxContainer.new()
	margin.add_child(col)
	col.add_theme_constant_override("separation",9)
	var top=HBoxContainer.new()
	col.add_child(top)
	fps_label=Label.new()
	fps_label.size_flags_horizontal=Control.SIZE_EXPAND_FILL
	fps_label.add_theme_font_size_override("font_size",22)
	fps_label.add_theme_constant_override("outline_size",7)
	top.add_child(fps_label)
	team_btn=btn(top,"Apollo",change_actor,true)
	btn(top,"Cabina",view_cycle)
	weather_btn=btn(top,"Lluvia",toggle_rain)
	weather_btn.visible=false
	btn(top,"Tutores",team_view)
	btn(top,"Paciente",close_view)
	graphics_button=btn(top,"Ultra ▾",func(): select_graphics((graphics+2)%3))
	graphics_button.custom_minimum_size.x=125
	graphics_button.tooltip_text="Ultra → HD → Lite → Ultra"
	var sound=btn(top,"Voz activa",func(): pass)
	sound.pressed.connect(func():
		voice=not voice
		sound.text="Voz activa" if voice else "Sin voz"
		if not voice: speech.stop(); clips.clear()
		if not voice and DisplayServer.has_feature(DisplayServer.FEATURE_TEXT_TO_SPEECH): DisplayServer.tts_stop())
	monitor=Label.new()
	monitor.add_theme_font_size_override("font_size",25)
	monitor.add_theme_constant_override("outline_size",8)
	monitor.modulate=Color("#9bffda")
	col.add_child(monitor)
	review=RichTextLabel.new()
	review.size_flags_vertical=Control.SIZE_EXPAND_FILL
	review.add_theme_font_size_override("normal_font_size",23)
	col.add_child(review)
	review.gui_input.connect(tap)
	review.add_child(neuro_panel)
	neuro_panel.n=neuro
	neuro_panel.hide()
	review.add_child(tissue)
	tissue.hide()
	review.add_child(flow_panel)
	flow_panel.model=cardio
	flow_panel.vital=self
	flow_panel.hide()
	var bottom=PanelContainer.new()
	col.add_child(bottom)
	panel(bottom)
	var inner=VBoxContainer.new()
	bottom.add_child(inner)
	status=Label.new()
	status.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
	status.add_theme_font_size_override("font_size",23)
	inner.add_child(status)
	actions=HFlowContainer.new()
	inner.add_child(actions)
	command=LineEdit.new()
	command.placeholder_text="Escribí o dictá una orden con el teclado y pulsá Intro"
	command.custom_minimum_size.y=56
	command.add_theme_font_size_override("font_size",22)
	command.text_submitted.connect(order)
	inner.add_child(command)

func say(line):
	status.text=line
	for who in crew:
		if line.begins_with(who):
			animate(speaking,"Idle")
			speaking=who
			speak_left=2.3
			animate(who,"Guide")
	suspend_mic()
	speech.stop()
	clips.clear()
	speak_left=0
	if tts and OS.get_environment("SHOT")=="": DisplayServer.tts_stop()
	if not voice or OS.get_environment("SHOT")!="": return
	clips=phrase(line)
	if clips.size() and clips.all(func(k): return ResourceLoader.exists("res://voice/"+k+".wav")):
		next_clip()
		return
	clips.clear()
	if tts:
		var ids=DisplayServer.tts_get_voices_for_language("es")
		if ids.size(): DisplayServer.tts_speak(line,ids[0],80,1.0,1.0,0,true)

func buttons():
	neuro_panel.visible=mode=="running" and menu in ["neuro","lights","score"]
	neuro_panel.exam=lesson.mode==1
	if menu!="score" and neuro.snapshot.size(): neuro.clear_exam()
	motion.eye_exam=mode=="running" and menu=="eyes3d"
	if not neuro_panel.visible and not motion.eye_exam:
		neuro.light=-1
		neuro.flash=0.
	elif neuro_panel.visible: neuro_panel.queue_redraw()
	tissue.visible=mode=="running" and menu=="trauma" and lesson.mode!=1
	if tissue.visible: tissue.update_view(self)
	flow_panel.visible=mode=="running" and menu=="flow" and lesson.mode!=1
	if mode!="running" or menu!="site": hand_tool.visible=false; dragging=false
	for b in actions.get_children():
		actions.remove_child(b)
		b.queue_free()
	command.visible=mode=="running" and menu in ["order","explain","confirm26"]
	command.placeholder_text="Justificá tu decisión y pulsá Intro · solo local" if menu=="explain" else "Escribí o dictá una orden y pulsá Intro"
	var choices=[["Iniciar caso","start"],["Biblioteca · 50","library"],["Al azar","random"]]
	if mode=="ready":
		choices.append(["Procedimientos","station"])
		choices.append(["Modo · "+lesson.MODES[lesson.mode],"switch_mode"])
		if lesson.records.size(): choices.append(["Historial","history_local"])
	if mode=="ready" and FileAccess.file_exists("user://ultimo.txt"): choices.append(["Último informe","last"])
	if mode=="running":
		choices=[["Explorar","exam"],["Equipo","kit"],["Reevaluar","reeval"],["Valoración","evaluate"],["Orden","order"],["Pausa","pause"],["Entrega","finish"]]
		if lesson.mode!=1: choices.append(["Fisiología","flow"])
		if lesson.mode==2: choices.append(["Instructor","director"])
		match menu:
			"neuro": choices=[["Observar","nx_look"],["Voz","nx_voice"],["Órdenes","nx_move"],["Tacto","nx_touch"],["Estímulo","nx_stim"],["Pupilas","lights"],["Rostro","nx_face"],["Puntuar","nx_score"],["Volver","primary"]]
			"nface": choices=[["Voz","nx_voice"],["Dolor","nx_pain"],["Ojos 3D","nx_eyes"],["Perfil","nx_profile"],["Volver","nx_return"]]
			"eyes3d": choices=[["Luz OD","nx_right"],["Luz OI","nx_left"],["Apagar","nx_off"],["Rostro","nx_face"],["Volver","nx_return"]]
			"lights": choices=[["Luz OD","nx_right"],["Luz OI","nx_left"],["Apagar","nx_off"],["Ojos 3D","nx_eyes"],["Volver","neuro"]]
			"score": choices=neuro.options()
			"trauma": choices=[["Superficie" if not tissue.shell else "Corte 3D","skin"],["Girar","rotate_section"],["Pulso distal","distal"],["Equipo","kit"],["Fisiología","flow"],["Volver","back"]]
			"director": choices=[["Carga moderada","load_mid"],["Carga alta","load_high"],["Retirar carga","load_off"],["Volver","back"]]
			"layers": choices=atlas.options()
			"explain": choices=[["Volver","back"]]
			"exam": choices=[["Escena","scene"],["Hablar","talk"],["Tórax","chest"],["Piernas","leg"],["Distal","distal"],["SAMPLE","hist"],["Volver","back"]]
			"flow","breath":
				choices=[["Quitar O₂" if cardio.oxygen else "Oxígeno","o2_off" if cardio.oxygen else "o2"],["Retirar bolsa" if cardio.bag else "Bolsa y máscara","bag_off" if cardio.bag else "bag"],["Reevaluar","reeval"],["Volver","back"],["Pausa","pause"]]
				if cardio.bag or cardio.oxygen: choices.insert(2,["Contacto 3D","bedside"])
				if menu=="flow": choices.insert(2,["Atlas","layer_organ"]); choices.insert(0,["Trauma","trauma"])
			"access26": choices=[["Cerrar bolso" if access26.opening else "Abrir bolso","lid26"],["Cerrar cajón" if access26.sliding else "Abrir cajón","drawer26"],["Apartar prenda" if access26.cut else "Cortar prenda","cut26"],["Volver","kit"]]
			"kit": choices=[["Material","access26"],["Respiración","breath"],["Monitor","monitor"],["Manguito","cuff"],["Compresión","Compresión"],["Vendaje","Vendaje"],["Torniquete","Torniquete"],["Volver","back"]]
			"evaluate": choices=[["XABCDE","primary"],["SAMPLE","hist"],["OPQRST","pain"],["Secundaria","secondary"],["Pase","handover"],["Tendencia","trend"],["Justificar","explain"],["Volver","back"]]
			"primary","hist","pain":
				var keys={"primary":PRIMARY,"hist":HISTORY,"pain":PAIN}[menu]
				choices=[]
				for k in keys: choices.append([("✓ " if k in evidence else "")+(k.to_upper()+" " if menu=="primary" else "")+keys[k],k])
				choices.append(["Volver","evaluate"])
			"site": choices=[["Pierna","Pierna"],["Brazo","Brazo"],["Cancelar","back"]]
			"reason": choices=practice.options()
			"anatomy": choices=[["Capas 3D","layer_organ"],["Cabeza","bio_head"],["Tórax","bio_chest"],["Circulación","bio_flow"],["Miembros","bio_leg"],["Volver","back"]]
			"finish": choices=[["Confirmar entrega","end"],["Volver","back"]]
			"confirm26": choices=[["Sí","yes26"],["Cancelar","back"]]
			"order": choices=[["Volver","back"]]
		if menu=="pain": choices.insert(0,["Dolor","nx_pain"])
		if menu=="exam" and lesson.mode!=1: choices.insert(0,["Anatomía","anatomy"])
	elif mode=="paused": choices=[["Continuar","resume"],["Finalizar","end"]]
	elif mode=="done":
		choices=[["Volver al inicio","reset"]]
		if not prior and lab.turns.size(): choices.append(["Neural Lab","lab"])
		if not prior and campus.turns.size(): choices.append(["Guardar en legajo XR","campus"])
		if not prior and lesson.events.size(): choices.append(["Cronología","timeline"])
		if not prior: choices.append(["Repaso clínico","quiz"])
		if menu=="study": choices=study_review.choices()
		if menu=="timeline": choices=[["Anterior","prev_event"],["Siguiente","next_event"],["Informe","report"]]
	for c in choices: btn(actions,c[0],act.bind(c[1]),c==choices[0] and menu not in ["reason","study"])
	if mode=="running" and menu=="reason": btn(actions,"Pausa",act.bind("pause"))
	if mode=="running": mic_button=btn(actions,mic_caption(),toggle_mic,listening)
	if command.visible: command.grab_focus()

var access26=preload("res://access26.gd").new()
var loop26=preload("res://closed_loop.gd").new()
func reset_case():
	access26.reset()
	loop26.clear()
	loop26.delegated.clear()
	if lab.busy or campus.busy: return
	leave_atlas()
	frames_local.reset()
	bedside.reset_devices()
	caregivers.errors.clear()
	caregivers.targets.clear()
	study_review.reset()
	next_hud=0
	command.clear()
	lesson.reset()
	lab.reset_upload()
	lab.turns.clear()
	lab.complete=false
	lab.outcome=""
	observed.clear()
	checked=false
	resolved_at=-1
	actor="Apollo"
	team_btn.text=actor
	team_btn.icon=portraits.get(actor)
	review.mouse_filter=Control.MOUSE_FILTER_STOP
	review.scroll_to_line(0)
	mode="ready"
	phase=0.
	for m in crew.values():
		if m.has_method("station"): m.travel=0.; m.position=m.base_pos; m.rotation.y=m.base_yaw
	menu=""
	elapsed=0
	timer=0
	loss=0
	comp=0
	debt=0
	hr=108
	sbp=104
	dbp=70
	rr=24
	sat=97
	remaining=0
	monitoring=false
	loss_active=true
	case_delay=0
	logbook.clear()
	review.text=""
	review.remove_theme_stylebox_override("normal")
	practice.reset()
	applied.clear()
	applied.depth=0.
	mouth_level=0.
	rounding=0.
	if motion.attached:
		motion.clock=0.
		motion.reset_portrait()
		motion.reset_bone_poses()
	load_case()
	trauma.reset(self)
	tissue.reset()
	cardio.reset(self)
	neuro.reset(self)
	lab.scenario=study.get("id","daniel-trauma-v1")
	clinical.reset(self)
	overview()
	refresh()
	buttons()
	if selected>=0:
		status.text="Despacho %02d · %s · %s"%[selected+1,PLACES[study.environment],study.patient_history.mechanism]
		return
	say("Guardia móvil  •  Adulto trasladado tras un incidente vial. Evaluá la situación. Simulación educativa.")

var suggested_site=""
func order(raw):
	if mode=="running" and menu=="explain":
		if raw.to_lower().strip_edges()=="cancelar": act("back")
		else: lesson.explain(self,raw)
		return
	var t=Dialogue.normalize(raw)
	command.clear()
	if mode!="running" or t.is_empty(): return
	if atlas.visible and ("cancel" in t or "volver" in t): overview(); return
	if t in ["pausa","pausar","pausar caso"]: act("pause"); return
	if t in ["repetir","repeti","otra vez","repeti la pregunta"]:
		if menu=="reason": ask_step()
		else: say(status.text)
		return
	if menu=="score" and t=="no evaluable": act("ns_NE"); return
	if t.begins_with("no mejor ") and menu=="confirm26":
		loop26.resolve(self,false)
		t=t.trim_prefix("no mejor ")
	if " no " in (" "+t+" ") or t in ["para","detener","detenete"] or "cancel" in t or t.begins_with("detene la orden") or "evita" in t:
		loop26.clear()
		practice.clear()
		menu=""
		buttons()
		say("Orden cancelada.")
		return
	if loop26.handle(self,t): return
	if menu not in ["reason","site","score"]:
		var access_words={"abrir bolso":"lid26","abri el bolso":"lid26","abrir cajon":"drawer26","abri el cajon":"drawer26","cortar prenda":"cut26","corta la ropa":"cut26","apartar prenda":"cut26"}
		if t in access_words:
			var action=access_words[t]
			if action=="lid26" and access26.opening or action=="drawer26" and access26.sliding: return
			if t=="apartar prenda" and not access26.cut: say("La prenda sigue cerrada."); return
			act(action)
			return
	if menu=="reason":
		var slot=Dialogue.answer(self,t)
		if slot>=0: act("pick"+str(slot))
		elif t in ["atras","volver","anterior"]: act("previous")
		else: ask_step()
		return
	if menu=="score":
		var token={"alerta":"A","voz":"V","dolor":"D","inconsciente":"I","no evaluable":"NE","uno":"1","dos":"2","tres":"3","cuatro":"4","cinco":"5","seis":"6"}.get(t,t.to_upper())
		if t=="volver": act("neuro")
		else: act("ns_"+token)
		return
	if "sophia" in t or "sofia" in t: actor="Sophia"
	elif "apollo" in t or "apolo" in t: actor="Apollo"
	team_btn.text=actor
	team_btn.icon=portraits.get(actor)
	if menu!="site":
		var commands={"rostro":"nx_face","ojos en tres dimensiones":"nx_eyes","observar ojos":"nx_look","respuesta a la voz":"nx_voice","estimulo simulado":"nx_stim","puntuar glasgow":"nx_score","glasgow":"neuro","avdi":"neuro","neurologia":"neuro","pupilas":"lights","luz derecha":"nx_right","luz izquierda":"nx_left","apagar luz":"nx_off","evaluar fuerza":"nx_move","evaluar sensibilidad":"nx_touch","evaluar dolor":"nx_pain","trauma":"trauma","ver trauma":"trauma","pulso distal":"distal","fisiologia":"flow","mostrar fisiologia":"flow","mostrar circulacion":"flow","oxigeno":"o2","colocar oxigeno":"o2","quitar oxigeno":"o2_off","bolsa y mascara":"bag","ventilar con bolsa":"bag","retirar bolsa":"bag_off"}
		if t in commands: act(commands[t]); return
	if menu=="site" and t in loop26.YES and suggested_site!="":
		act(suggested_site)
		return
	if t in ["donde le duele","donde te duele","donde duele"] and menu!="site":
		act("location")
		return
	if menu!="site" and not ("torniquete" in t or "vendaje" in t or "compresion" in t):
		var intent=Dialogue.intent(t)
		if intent!="":
			act(intent)
			return
	if menu=="site" and "brazo" in t and "pierna" in t:
		suggested_site=""
		say(actor+" · ¿Brazo o pierna?")
		return
	if menu=="site" and (("pierna" in t) != ("brazo" in t)) and not ("torniquete" in t or "vendaje" in t or "compresion" in t):
		act("Pierna" if "pierna" in t else "Brazo")
		return
	if menu!="site" and mode=="running":
		var questions={"que siente":"symptoms","que le pasa":"symptoms","desde cuando":"onset","cuanto le duele":"severity","como es el dolor":"quality","que lo empeora":"provoking","toma algo":"medication","cuando comio":"meal","justificar":"explain","mostrar tejidos":"layer_tissue","mostrar organos":"layer_organ","mostrar vasos":"layer_vessel","mostrar huesos":"layer_bone","mostrar musculos":"layer_muscle"}
		for key in questions:
			if key in t:
				act(questions[key])
				return
	if t.strip_edges() in ["apollo","apolo","sophia","sofia","sofía"]: say("¿Qué necesitás?"); return
	var ordered=[]
	for term in ["torniquete","compresion","vendaje"]:
		if term in t: ordered.append(term)
	if ordered.size()>1 or (ordered.size() and "pierna" in t and "brazo" in t):
		say("Necesito una sola maniobra y una zona. Repetí la orden.")
		return
	if ordered.size():
		act({"torniquete":"Torniquete","compresion":"Compresión","vendaje":"Vendaje"}[ordered[0]])
		if menu=="site":
			suggested_site="Pierna" if "pierna" in t else ("Brazo" if "brazo" in t else "")
			if suggested_site!="": say(actor+" · "+tool+" en "+suggested_site.to_lower()+". ¿Confirmás la zona?")
		return
	for keyword in {"via aerea":"a","circulacion":"c","exposicion":"e","neurolog":"d","valorar hemorragia":"x","valorar respiracion":"b","secundaria":"secondary","pase de guardia":"handover","alerg":"allergies","medicacion":"medication","antecedente":"history","ingesta":"meal","sintoma":"symptoms","que paso":"mechanism","intensidad":"severity","irradi":"radiation","cuando empezo":"onset"}:
		if keyword in t:
			act({"via aerea":"a","circulacion":"c","exposicion":"e","neurolog":"d","valorar hemorragia":"x","valorar respiracion":"b","secundaria":"secondary","pase de guardia":"handover","alerg":"allergies","medicacion":"medication","antecedente":"history","ingesta":"meal","sintoma":"symptoms","que paso":"mechanism","intensidad":"severity","irradi":"radiation","cuando empezo":"onset"}[keyword])
			return
	if "como te" in t or "te llam" in t or "me escucha" in t: act("talk"); return
	if "alerg" in t or "antecedente" in t: act("sample"); return
	if "respira" in t: act("chest"); return
	if "sangr" in t and not ("compres" in t or "vendaje" in t or "torniquete" in t): act("leg"); return
	if "manguito" in t or "tensiometro" in t: act("cuff"); return
	if "pulso" in t or ("presion" in t and not "compresion" in t) or "frecuencia cardiaca" in t:
		act("pressure" if "presion" in t else "pulse")
		return
	for k in ["torniquete","vendaje","compresion","monitor","reeval","pierna","torax","hablar","escena","historia"]:
		if k in t:
			act({"torniquete":"Torniquete","vendaje":"Vendaje","compresion":"Compresión","pierna":"leg","torax":"chest","hablar":"talk","escena":"scene","historia":"sample"}.get(k,k))
			return
	say("No identifiqué la acción. Usá Explorar o Equipo.")

func record(line):
	lesson.snapshot(self,line)
	logbook.append("%03d s   %s" % [elapsed,line])
	say(line)

func act(id):
	if station!=null: return
	if mode=="ready" and id=="station" and not lab.busy and not campus.busy:
		mode="station"
		hud.hide()
		mic_off()
		speech.stop()
		clips.clear()
		var overlay=CanvasLayer.new()
		add_child(overlay)
		station=preload("res://station.gd").new()
		overlay.add_child(station)
		station.setup(self,overlay)
		return
	if mode=="ready" and id=="switch_mode":
		lesson.mode=(lesson.mode+1)%3
		buttons()
		status.text=["Práctica · anatomía y razonamiento","Examen · sin atlas ni ayudas de anatomía","Instructor local · podés modificar la carga del escenario"][lesson.mode]
		return
	if mode=="ready" and id=="history_local":
		prior=true
		mode="done"
		show_text(lesson.history())
		status.text="Historial local de este dispositivo"
		buttons()
		return
	if mode=="done" and not prior and (id=="quiz" or (menu=="study" and id.begins_with("quiz"))):
		study_review.screen(self,id)
		return
	if mode=="done" and menu=="study" and id=="report":
		menu=""
		status.text="Informe de la práctica"
		show_text(saved_review)
		buttons()
		return
	if mode=="done" and id in ["timeline","prev_event","next_event","report"] and lesson.events.size() and not prior:
		if id=="timeline": lesson.cursor=0
		menu="" if id=="report" else "timeline"
		show_text(saved_review if id=="report" else lesson.timeline({"next_event":1,"prev_event":-1}.get(id,0)))
		buttons()
		return
	if mode=="ready" and id=="library": library(); return
	if mode=="ready" and id=="random": choose(randi_range(0,49)); return
	if mode=="done" and id=="campus": campus.open_report(); return
	if mode=="running":
		if menu=="confirm26" and id in ["access26","lid26","drawer26","cut26"]: loop26.clear()
		if id=="access26":
			menu=id
			buttons()
			return
		if id in ["lid26","drawer26","cut26"]:
			access26.operate(self,id)
			return
		if menu=="access26" and id=="kit": overview()
		if menu=="confirm26":
			if id in ["yes26","back"]:
				loop26.resolve(self,id=="yes26")
				return
			loop26.clear()
			menu=""
		if menu=="reason" and id not in ["pause","end"]:
			answer_step(id)
			return
		if atlas.visible and id.begins_with("atlas_"):
			atlas.navigate(self,id)
			return
		if atlas.visible and not id.begins_with("layer_"):
			overview()
			if id=="back": anatomy("anatomy"); return
		if id in ["neuro","lights"] or id.begins_with("nx_") or id.begins_with("ns_"):
			neuro_action(id)
			return
		if id=="distal":
			evidence["distal"]=elapsed
			count_actions+=1
			record(trauma.distal(self))
			return
		if id in ["trauma","skin","rotate_section"]:
			if lesson.mode==1 or (id!="trauma" and menu!="trauma"): return
			menu="trauma"
			if id=="skin": tissue.shell=not tissue.shell
			if id=="rotate_section": tissue.angle=fposmod(tissue.angle+PI/6.,TAU)
			status.text="Sección didáctica ampliada · muslo · proximal a la izquierda."
			buttons()
			return
		if id=="bedside" and (cardio.bag or cardio.oxygen):
			camera.position=Vector3(.57,1.61,-.39)
			camera.look_at(Vector3(-.06,1.16,-.733))
			return
		if id in ["flow","breath","o2","bag","o2_off","bag_off"]:
			if id=="flow" and lesson.mode==1: status.text="Fisiología oculta durante el examen."; return
			if remaining and id!="flow": status.text="Hay una maniobra en curso."; return
			if id in ["flow","breath"]:
				menu=id
				status.text="Modelo educativo · índices relativos, sin valor diagnóstico." if id=="flow" else "Elegí el soporte según los hallazgos."
				buttons()
				return
			var is_o2=id.begins_with("o2")
			var kind="Oxígeno" if is_o2 else "Bolsa y máscara"
			var in_use=cardio.oxygen if is_o2 else cardio.bag
			if id.ends_with("_off"):
				if in_use:
					cardio.change(self,kind,false)
					bedside.sync_case(self)
					count_actions+=1
					record(actor+" · "+kind+" retirado. Reevaluá.")
					buttons()
				return
			if in_use: status.text=kind+" ya en uso."; return
			practice.begin(self,kind,"Cara")
			ask_step()
			return
		if id=="director" or id.begins_with("load_"):
			if lesson.mode!=2: return
			menu="director"
			if id=="director": status.text="Estímulo reversible de simulación · modifica FC, PA, FR y SpO₂."
			else: lesson.adjust(self,{"load_high":1.,"load_mid":.5,"load_off":0.}.get(id,0.))
			buttons()
			return
		if id=="explain":
			command.clear()
			menu="explain"
			status.text="¿Qué hallazgo motiva tu decisión y qué cambio esperás? Dictá o escribí. Evitá datos personales."
			buttons()
			return
		if id=="anatomy" or id.begins_with("bio_") or id.begins_with("layer_"):
			if lesson.mode==1: status.text="Atlas desactivado en examen."; return
			if remaining: status.text="Esperá a que termine la maniobra."; return
			if id.begins_with("layer_"):
				menu="layers"
				atlas.open(self,id.trim_prefix("layer_"))
				buttons()
				return
			anatomy(id)
			return
		if menu=="anatomy" and id=="back": overview()
		if id in ["primary","hist","pain","evaluate"]:
			menu=id
			status.text="Elegí qué evaluar."
			buttons()
			return
		if id=="trend":
			record(actor+" · "+clinical.trend(self))
			return
		if id in ["monitor","cuff"]:
			if remaining: say("Hay una maniobra en curso."); return
			practice.begin(self,"Manguito" if id=="cuff" else "Monitor","Brazo" if id=="cuff" else "Sensor")
			ask_step()
			return
		if id=="reeval" and remaining:
			say("Maniobra en curso. La comprobación final queda pendiente.")
			return
		practice.trace(id)
		if id=="reeval" and not remaining:
			practice.review(self)
			loop26.review(elapsed)
		if collect(id): return
		if id in ["scene","reeval","monitor","pulse","pressure","leg","chest","talk","sample","Pierna","Brazo"]:
			count_actions+=1
			evidence[id]=elapsed
		if selected>=0 and id in ["talk","sample"]: collect("symptoms"); return
		if selected>=0 and id=="scene":
			observed[id]=elapsed
			record(study.patient_history.mechanism)
			return
	if mode=="done" and id=="lab": lab.open_report(); return
	if id in ["pause","end"]:
		clinical.alert.stop()
		mic_off()
	if mode=="ready" and id=="last": last_report(); return
	if mode=="running" and id in ["scene","talk","chest","leg","sample","monitor"]: observed[id]=elapsed
	if mode=="running" and id=="reeval" and resolved_at>=0 and remaining==0: checked=true
	if id=="reset" and mode=="done": reset_case(); return
	if id=="start" and mode=="ready":
		mode="running"
		record("Sophia · Paciente en camilla. Te escucho.")
	elif id=="resume" and mode=="paused":
		mode="running"
		if practice.current!="": ask_step(); return
		say("Caso reanudado.")
	elif id=="end" and mode in ["running","paused"]:
		mode="done"
		if remaining:
			logbook.append("Maniobra interrumpida.")
			applied.resolve(false)
		if practice.current!="": logbook.append("Evaluación incompleta · "+practice.current)
		remaining=0
		var bg=StyleBoxFlat.new()
		bg.bg_color=Color("#092237f5")
		bg.set_content_margin_all(18)
		review.add_theme_stylebox_override("normal",bg)
		review.text="Registro de la práctica   •   %d s\n%s\n\n%s" % [elapsed,"Sangrado externo activo" if loss_active else "Sin sangrado externo activo","\n".join(logbook)]
		review.text=lesson.summary(self)+loop26.report()+clinical.report(self)+cardio.report()+trauma.report()+neuro.report()+debrief()+(summary() if selected<0 else "")+review.text
		saved_review=review.text
		lesson.save(self)
		review.scroll_to_line(0)
		var f=FileAccess.open("user://ultimo.txt",FileAccess.WRITE)
		if f: f.store_string(review.text)
		say("Caso cerrado. Revisá la secuencia con tu instructor.")
	elif mode!="running": return
	else:
		match id:
			"pause": mode="paused"; menu=""; say("Caso en pausa.")
			"exam","kit","finish","order":
				menu=id
				say({"exam":"Elegí qué observar.","kit":"Elegí el material.","finish":"¿Cerrar el caso y revisar la intervención?","order":"Podés pedir monitor, exploración de tórax o una maniobra."}[id])
			"back": menu=""; say("Seguís a cargo del caso.")
			"pulse","pressure":
				menu=""
				record(actor+(" · Frecuencia cardíaca de %d por minuto." % roundi(hr) if id=="pulse" else " · Presión de %d sobre %d." % [roundi(sbp),roundi(dbp)]))
			"scene": record("Cabina detenida. Se ve material suelto junto a la camilla.")
			"talk": record(neuro.reply("Daniel · Me llamo Daniel. Me siento débil."))
			"sample": record(neuro.reply("Daniel · No recuerdo alergias. Venía en moto."))
			"leg": record(practice.finding(self)+" "+trauma.inspect())
			"chest": close_view(); record(actor+" · Frecuencia respiratoria de %d por minuto." % roundi(rr))
			"reeval":
				menu=""
				if practice.history.size() and practice.history.back().kind in ["Oxígeno","Bolsa y máscara"]:
					record(cardio.cue()+" · FR %d"%roundi(rr)+(" · SpO₂ %d%%"%roundi(sat) if monitoring else " · Sin monitor validado"))
				else: record(("Persiste el sangrado." if loss_active else "Sin nuevo sangrado visible.")+" Frecuencia respiratoria de %d." % roundi(rr))
				if practice.history.size():
					var h=practice.history.back()
					status.text+="  •  Objetivo elegido: "+h.answers[3]+"  •  Resultado: "+h.result
			"Torniquete","Compresión","Vendaje":
				if remaining: say(working+" · Hay una maniobra en curso."); return
				suggested_site=""
				tool=id
				technique=""
				menu="site"
				overview()
				say(actor+" · ¿Querés que use "+tool.to_lower()+" en el brazo o en la pierna?")
				pick_material()
			"Pierna","Brazo":
				if menu!="site" or remaining: return
				practice.begin(self,tool,id)
				ask_step()
				return
	var prompts={"talk":"¿Cómo te sentís?","sample":"¿Qué pasó? ¿Recordás alergias?","pulse":"Medí el pulso.","pressure":"Medí la presión arterial.","chest":"Observá el tórax.","monitor":"Conectá el monitor."}
	if mode=="running" and id in prompts:
		lab.turns.append({"agent":"daniel" if id in ["talk","sample"] else actor.to_lower(),"question":prompts[id],"answer":status.text,"second":elapsed,"topic":"general"})
	refresh()
	buttons()

func stress():
	var base=burden+trauma.concealed*1.5 if selected>=0 else clampf(loss*.75+debt*.35+comp*.15,0,1)
	return clampf(maxf(base,lesson.strain)+lesson.load_level*.39,0.,1.)

# ACSA trauma surrogate/1, local single-case port of acsa/assets/physiology.mjs
func tick():
	if mode!="running": return
	if menu=="confirm26" and elapsed+1>=loop26.expiry: loop26.resolve(self,false)
	lesson.restore(self)
	cardio.restore(self)
	trauma.restore(self)
	trauma.step(self)
	elapsed+=1
	var result_at_end=""
	if remaining>0:
		remaining-=1
		if remaining==0:
			if camera.position.x<0: overview()
			resolved_at=elapsed
			checked=false
			var h=practice.history.back()
			var local_effect=trauma.finish(self,h)
			var result="Persiste el sangrado." if loss_active else "Sin cambios visibles."
			if h.effective and loss_active:
				stopped_at=elapsed
				loss_active=false
				practice.held=tool=="Compresión"
				result="Sangrado contenido en esta simulación. Reevaluá."
				practice.trace("control")
			elif h.effective and tool=="Vendaje":
				practice.held=false
				practice.maintained=true
				result="Vendaje aplicado sobre el foco controlado. Reevaluá."
			var consequence=clinical.outcome(self,h)
			if consequence!="": result=consequence
			if local_effect!="": result+=" "+local_effect
			result_at_end=result
			applied.resolve(h.effective,true)
			record(working+" · "+result)
	if selected>=0: advance_case()
	else:
		if loss_active: loss=minf(1,loss+.003)
		comp=lerpf(comp,minf(loss*1.65,1),.055)
		debt=clampf(debt+maxf(0,loss-.35)*.0025-(0.0 if loss_active else maxf(0,.35-loss)*.001),0,1)
		hr=lerpf(hr,108+34*comp+14*loss-30*clampf((loss-.72)/.28,0,1),.075)
		sbp=lerpf(sbp,104-46*loss-12*debt+5*comp,.075)
		dbp=lerpf(dbp,70-32*loss-7*debt+3*comp,.075)
		sat=lerpf(sat,97-4*loss-3*debt,.075)
		rr=lerpf(rr,24+9*loss+5*debt,.075)
	trauma.advance(self)
	cardio.step(self)
	if tissue.visible: tissue.update_view(self)
	lesson.step(self)
	var old_verbal=neuro.verbal
	neuro.step(self)
	if old_verbal!=neuro.verbal and speaking=="Daniel" and speech.playing:
		speech.stop()
		clips.clear()
		mouth_level=0.
	if result_at_end!="": practice.complete(self,result_at_end)
	clinical.step(self)
	if elapsed>=600: act("end")
	refresh()

func refresh():
	apply_state({"phase":mode,"rr":rr,"hr":hr,"spo2":sat,"bleeding":loss_active,"equipment":{"monitor":monitoring}})
	cable.visible=monitoring and active
	if traces.size()==2:
		traces[0].text="FR  %d"%roundi(rr) if cable.visible else ""
		traces[1].text="%d/%d"%[roundi(sbp),roundi(dbp)] if cable.visible else ""
	display.text="FC %d\nSpO₂ %d" % [roundi(hr),roundi(sat)] if monitoring and active else ""
	if monitoring and active: monitor.text+="    PA %d/%d" % [roundi(sbp),roundi(dbp)]

func apply_state(state: Dictionary) -> void:
	active = state.get("phase") == "running"
	breath_rate = clampf(float(state.get("rr",0)),0,80) if active else 0.0
	bleeding.visible = active and bool(state.get("bleeding",false))
	if state.get("equipment",{}).get("monitor",false) and active:
		monitor.text = "FC %d   SpO₂ %d%%   FR %d" % [state.get("hr",0),state.get("spo2",0),state.get("rr",0)]
	else:
		monitor.text = ""

func _process(delta: float) -> void:
	if station!=null:
		station.step(delta)
		return
	listen_tick(delta)
	update_team(delta)
	if active:
		applied.advance(self,delta)
		access26.step(self,delta)
		var crossed=cardio.animate(delta,hr)
		if crossed and monitoring: beat.play()
		if flow_panel.visible: flow_panel.queue_redraw()
		if neuro_panel.visible or motion.eye_exam:
			neuro.animate(delta)
			if neuro_panel.visible: neuro_panel.queue_redraw()
		if tissue.visible: tissue.update_view(self)
	if mode!="paused":
		if active: phase=fposmod(phase+delta*breath_rate*TAU/60.,TAU)
		if active: atlas.update(self,delta,cardio.beat)
		var excursion=motion.breath_wave(phase)*cardio.ventilation if active and breath_rate>0 else 0.
		if active and cardio.bag and bedside.placed.has("bag"):
			var squeeze=clampf(excursion,0.,1.)
			bedside.bulb.scale.x=.134*(1.-.45*squeeze)
			caregivers.apply(self,bedside,delta,0.,squeeze,false,false,true)
		if chest: chest.scale.y=.29*(1.+.04*excursion)
		cable.end_point.y=1.108+.013*excursion*(1.+.23*lesson.effort)
	if mode=="running": frames_local.sample(PROFILES[graphics],Time.get_ticks_usec())
	else: frames_local.previous=-1
	if fps_label != null and Time.get_ticks_msec()>=next_hud:
		next_hud=Time.get_ticks_msec()+250
		fps_label.text = "ACSA    %02d:%02d    %d FPS   %s" % [elapsed/60,elapsed%60,Engine.get_frames_per_second(),str(remaining)+" s" if remaining else ""]
	if active:
		timer+=delta
		while timer>=1.0 and mode=="running":
			timer-=1.0
			tick()
	if motion.attached and mode!="paused":
		var level=mouth_level if speaking=="Daniel" and active and neuro.avdi<2 else 0.
		motion.breathe(phase,active and breath_rate>0,lesson.effort,level,rounding if level>0. else 0.,cardio.ventilation)
		motion.expression(delta,active,neuro.grade/7.,level,neuro.pain if active else 0.,neuro if active else null)

func _notification(what):
	if what==NOTIFICATION_APPLICATION_PAUSED and station!=null and station.m: station.act("pause")
	if what==NOTIFICATION_APPLICATION_PAUSED and mode=="running":
		frames_local.previous=-1
		act("pause")

var crew={}
var players={}
var actor="Apollo"
var working="Apollo"
var observed={}
var checked=false
var resolved_at=-1
var zones={}
var leads={}
var portraits={}
var lite=false
var speaking=""
var speak_left=0.0
var team_btn: Button
var zone_pos={"talk":Vector3(-.05,1.16,-.74),"chest":Vector3(-.06,1.115,-.35),"leg":Vector3(.065,1.03,.44),"arm":Vector3(.29,.98,-.05),"monitor":Vector3(-.69,1.03,-1.4)}
func build_crew():
	for who in ["Apollo","Sophia"]:
		var portrait="res://"+who.to_lower()+".png"
		if ResourceLoader.exists(portrait): portraits[who]=load(portrait)
	team_btn.add_theme_constant_override("icon_max_width",48)
	team_btn.expand_icon=true
	team_btn.custom_minimum_size.x=165
	team_btn.icon=portraits.get(actor)

	for who in ["Apollo","Sophia"]:
		var medic=preload("res://crew.gd").new()
		add_child(medic)
		medic.build(self,who)
		medic.position=Vector3(-.363 if who=="Apollo" else .56,.004,-1.43 if who=="Apollo" else -1.17)
		medic.rotation.y=.204 if who=="Apollo" else -.186
		crew[who]=medic
		medic.station()
	for id in zone_pos:
		var lead=Line2D.new()
		lead.width=2.5
		lead.default_color=Color("#7af4dc")
		lead.visible=false
		hud.add_child(lead)
		leads[id]=lead
		var b=btn(hud,{"talk":"Hablar","chest":"Tórax","leg":"Pierna","arm":"Brazo","monitor":"Monitor"}[id],touch_zone.bind(id),true)
		b.visible=false
		b.add_theme_font_size_override("font_size",17)
		b.custom_minimum_size.y=44
		b.reset_size()
		zones[id]=b

func animate(who,clip):
	if not players.has(who): return
	var p=players[who]
	for key in p.get_animation_list():
		if str(key).to_lower().ends_with(clip.to_lower()):
			if clip=="Idle": p.get_animation(key).loop_mode=Animation.LOOP_LINEAR
			p.play(key,.2)
			return

func update_team(delta):
	if mode!="paused":
		var amplitude=volume_at_playhead()
		mouth_level=lerpf(mouth_level,amplitude,1.-exp(-delta*(36. if amplitude>mouth_level else 22.)))
		rounding=lerpf(rounding,rounded_target,1.-exp(-delta*18.))
	for who in crew:
		var medic=crew[who]
		if medic.has_method("motion") and (medic.visible or medic.travel>0.):
			medic.motion(delta,speaking==who and speak_left>0,active and working==who and remaining>0,mouth_level if speaking==who else 0.)
	if speak_left>0:
		speak_left-=delta
		if speak_left<=0: animate(speaking,"Idle")
	for id in zones:
		var pos=zone_pos[id]
		var b=zones[id]
		b.visible=active and ((menu=="exam" and id!="arm") or (menu=="site" and id in ["arm","leg"])) and not camera.is_position_behind(pos)
		var lead=leads[id]
		lead.visible=false
		if b.visible:
			var anchor=camera.unproject_position(pos)
			var viewport=get_viewport().get_visible_rect().size
			if anchor.y<85 or anchor.y>status.global_position.y-12 or anchor.x<10 or anchor.x>viewport.x-10:
				b.visible=false
				continue
			var left=id in ["monitor","chest","leg"]
			var row=0 if id in ["monitor","talk"] else (1 if id in ["chest","arm"] else 2)
			var x=viewport.x*(.32 if left else .68)
			var y=lerpf(134,status.global_position.y-65,row*.5)
			b.position=Vector2(x,y)-b.size*.5
			lead.points=PackedVector2Array([anchor,Vector2(x,y)])
			lead.visible=true

func touch_zone(id):
	if not active: return
	if menu=="site":
		if id in ["leg","arm"]: act("Pierna" if id=="leg" else "Brazo")
	elif menu in ["","exam","kit"] and id in ["talk","chest","leg","monitor"]: act(id)

func tap(event):
	if active and atlas.visible and menu=="layers":
		if event is InputEventMouseButton and event.button_index==MOUSE_BUTTON_LEFT and event.pressed:
			atlas.pick(self,review.get_global_transform()*event.position)
		return
	if not active or menu not in ["","exam","kit","site"]: return
	if not (event is InputEventMouseButton and event.button_index==MOUSE_BUTTON_LEFT and event.pressed): return
	var closest=""
	var dist=65.0
	for id in zone_pos:
		if menu=="site" and id not in ["leg","arm"]: continue
		if menu!="site" and id=="arm": continue
		var d=camera.unproject_position(zone_pos[id]).distance_to(event.position)
		if d<dist:
			dist=d
			closest=id
	if closest!="": touch_zone(closest)

func change_actor():
	if menu=="confirm26": loop26.resolve(self,false)
	actor="Sophia" if actor=="Apollo" else "Apollo"
	team_btn.text=actor
	team_btn.icon=portraits.get(actor)
	if mode=="running" and menu=="reason": practice.speaker=actor; ask_step()
	elif mode=="running": say(actor+" · Te escucho.")

func summary():
	return "Registro descriptivo · requiere revisión docente.\n\n"

func last_report():
	prior=true
	var f=FileAccess.open("user://ultimo.txt",FileAccess.READ)
	if f==null: return
	mode="done"
	var bg=StyleBoxFlat.new()
	bg.bg_color=Color("#092237f5")
	bg.set_content_margin_all(18)
	review.add_theme_stylebox_override("normal",bg)
	review.text=f.get_as_text()
	review.mouse_filter=Control.MOUSE_FILTER_STOP
	status.text="Última práctica guardada en este dispositivo"
	buttons()

var cable=preload("res://lead.gd").new()
var lab=preload("res://lab.gd").new()
var speech=AudioStreamPlayer.new()
var bridge
var activity
var listening=false
var waiting=false
var delay=0.0
var errors=0
var watchdog=0.0
var tts=false
var mic_button: Button
var network_offer=false
var network_voice=false
var mic_lang=0
var mic_state=""
const MIC_LANGUAGES=["es-AR","es-ES","es-MX","es-US","es-419","es"]


func clip_key(line):
	var fixed={"Sophia · Paciente en camilla. Te escucho.":"intro","Sophia · Cambió la respuesta de Daniel.":"warn","Daniel · Me llamo Daniel. Me siento débil.":"hello","Daniel · No recuerdo alergias. Venía en moto.":"sample"}
	if line in fixed: return fixed[line]
	var suffixes={"Monitor conectado.":"monitor","Te escucho.":"yes","Sangrado contenido en esta simulación. Reevaluá.":"done","Persiste el sangrado.":"still","Hay una maniobra en curso.":"busy","Confirmá la zona tocando al paciente.":"zone"}
	for who in crew:
		if line.begins_with(who):
			for phrase in suffixes:
				if line.ends_with(phrase): return who.to_lower()+suffixes[phrase]
	return ""

func suspend_mic():
	if waiting and bridge: bridge.stop()
	waiting=false
	delay=.55

func mic_caption():
	if listening:
		if mic_state=="ready" or mic_state=="speaking": return "Mic ON"
		if mic_state=="processing": return "Mic ···"
		return "Mic …"
	return "Mic red" if network_offer else "Mic"

func mic_state_update(value):
	mic_state=value
	if is_instance_valid(mic_button): mic_button.text=mic_caption()

func mic_off():
	suspend_mic()
	listening=false
	network_voice=false
	network_offer=false
	mic_state=""

func start_mic(use_network):
	if mode!="running": return
	activity=Engine.get_singleton("AndroidRuntime").getActivity()
	bridge=Engine.get_singleton("JavaClassWrapper").wrap("org.godotengine.godot.AcsaSpeech")
	listening=bridge!=null and activity!=null
	network_voice=use_network
	network_offer=false
	mic_lang=0
	errors=0
	mic_state=""
	status.text="Iniciando micrófono en español…" if listening else "No se inició el micrófono. Usá Orden."
	buttons()

func offer_network():
	var dialog=ConfirmationDialog.new()
	dialog.title="Reconocimiento por red"
	dialog.dialog_text="El servicio local no acepta español. Si continuás, el proveedor de reconocimiento de Android podría procesar tu voz por Internet. Usá solo datos ficticios. ¿Continuar?"
	dialog.get_ok_button().text="Aceptar y escuchar"
	dialog.get_cancel_button().text="Cancelar"
	add_child(dialog)
	dialog.confirmed.connect(func(): start_mic(true); dialog.queue_free())
	dialog.canceled.connect(dialog.queue_free)
	dialog.popup_centered(Vector2i(650,260))

func toggle_mic():
	if listening:
		mic_off()
		status.text="Micrófono apagado."
	elif not Engine.has_singleton("AndroidRuntime") or not Engine.has_singleton("JavaClassWrapper"):
		status.text="Dictado local no disponible. Usá Orden."
	elif not "android.permission.RECORD_AUDIO" in OS.get_granted_permissions():
		OS.request_permission("android.permission.RECORD_AUDIO")
		status.text="Autorizá el micrófono y volvé a tocar Mic."
	elif network_offer:
		offer_network()
		return
	else:
		start_mic(false)
	buttons()

func mic_unavailable():
	var was_network=network_voice
	mic_off()
	network_offer=not was_network
	status.text="Español local no disponible. Tocá Mic red para autorizar el servicio alternativo." if network_offer else "El servicio de voz de Android no admite español. Usá Orden."
	buttons()

func listen_tick(dt):
	if not listening: return
	if mode!="running": mic_off(); return
	if speech.playing or (tts and DisplayServer.tts_is_speaking()):
		delay=.55
		return
	delay-=dt
	if delay>0: return
	if not waiting:
		bridge.listen(activity,MIC_LANGUAGES[mic_lang],network_voice)
		mic_state_update("")
		watchdog=24
		waiting=true
		return
	watchdog-=dt
	var state=bridge.pollState()
	if state!="": mic_state_update(state)
	var msg=bridge.poll()
	if msg=="" and watchdog>0: return
	suspend_mic()
	mic_state_update("")
	if msg=="#retry":
		errors=0
		return
	if msg in ["#error12","#error13"]:
		mic_lang+=1
		if mic_lang>=MIC_LANGUAGES.size(): mic_unavailable()
		else:
			status.text="Probando español ("+MIC_LANGUAGES[mic_lang]+")…"
			delay=.8
		return
	if msg in ["#local","#service"]:
		mic_unavailable()
		return
	if msg=="" or msg.begins_with("#"):
		errors+=1
		delay=1.5 if msg!="#error10" else 4.0
		if errors>=3 or msg=="#error9":
			mic_off()
			status.text="Mic detenido. Revisá permiso de micrófono." if msg=="#error9" else "Mic detenido. Revisá el servicio de voz y volvé a intentar."
			buttons()
		return
	errors=0
	order(msg)

func _exit_tree():
	mic_off()
	if tts and OS.get_environment("SHOT")=="": DisplayServer.tts_stop()

var clips=[]
var track_bank={}
var current_track=[]
var mouth_level=0.
var rounding=0.
var rounded_target=0.
func number_keys(n):
	if n>199: return ["unavailable"]
	if n<=29 or n==100: return ["n"+str(n)]
	var keys=[]
	if n>100:
		keys.append("n110")
		n-=100
		if n<30: return keys+["n"+str(n)]
	keys.append("n"+str(n-n%10))
	if n%10: keys+=["and","n"+str(n%10)]
	return keys
func phrase(line):
	for kind in ["Torniquete","Compresión","Vendaje"]:
		if line==actor+" · ¿Querés que use "+kind.to_lower()+" en el brazo o en la pierna?": return [actor.to_lower()+"site26"+str(["Torniquete","Compresión","Vendaje"].find(kind))]
	for key in loop26.PROMPTS:
		for who in ["Apollo","Sophia"]:
			if line==who+" · "+loop26.PROMPTS[key]: return [who.to_lower()+"confirm26"+key]
	for k in neuro.LINES:
		if line.ends_with("Daniel · "+neuro.LINES[k]): return [k]
	if line.ends_with("Sin respuesta verbal a la voz."): return [actor.to_lower()+"quiet"]
	if menu=="reason" and practice.current!="" and line==practice.prompt():
		var prefix=practice.speaker.to_lower()
		var q=practice.answers.size()
		var voice_keys=[prefix+practice.VOICES[q]]
		if listening:
			for slot in 3:
				voice_keys.append(prefix+"n"+str(slot+1))
				voice_keys.append(prefix+"opt"+str(practice.BANK.keys().find(practice.current))+str(q)+str(practice.index_for(slot)))
		return voice_keys
	if selected>=0:
		if line.begins_with("Localización · Daniel · "): return ["loc"+str(selected)]
		for field in study.patient_history:
			if line.ends_with("Daniel · "+study.patient_history[field]):
				return ["case"+str(selected)] if field in ["symptoms","quality"] else (["hist"+field] if field!="mechanism" else [])
	if line.ends_with("¿Confirmás la zona?"): return [actor.to_lower()+("confleg" if suggested_site=="Pierna" else "confarm")]
	var key=clip_key(line)
	if key!="": return [key]
	var who=actor.to_lower()
	for w in crew:
		if line.begins_with(w): who=w.to_lower()
	var simple={"Elegí el material.":"kit","Elegí qué observar.":"exam","Podés pedir":"order","Orden cancelada":"cancel","No identifiqué":"repeat","Cabina detenida":"scene","Se observa":"bleed","Sin sangrado":"clear","Caso en pausa":"pause","Caso reanudado":"resume","Seguís a cargo":"back","¿Cerrar":"finish","Caso cerrado":"end","Sin respuesta":"quiet","Daniel responde":"confused","No se obtiene":"history","¿Qué necesitás?":"ask"}
	for start in simple:
		if line.begins_with(start): return [who+simple[start]]
	if line.ends_with("en curso."):
		return [who+{"Vendaje":"band","Torniquete":"tour","Compresión":"press"}.get(tool,"band")+target.to_lower()]
	if line.ends_with("Sin cambios visibles."): return [who+"same"]
	var seq=[]
	if line.begins_with("Pase simulado"): return []
	if "Frecuencia cardíaca" in line: seq=["pulse"]+number_keys(roundi(hr))+["minute"]
	elif "Presión de" in line: seq=["pa"]+number_keys(roundi(sbp))+["over"]+number_keys(roundi(dbp))
	elif "Frecuencia respiratoria" in line:
		if not " · " in line: seq.append("still" if loss_active else "clear")
		seq+=["rr"]+number_keys(roundi(rr))+["minute"]
	return seq.map(func(x): return who+x)
func next_clip():
	if clips.is_empty() or not voice: return
	var key=clips.pop_front()
	mouth_level=0.
	rounding=0.
	speech.stream=load("res://voice/"+key+".wav")
	if track_bank.is_empty() and FileAccess.file_exists("res://voice/mouth.bin"):
		track_bank=JSON.parse_string(FileAccess.get_file_as_string("res://voice/mouth.bin"))
	current_track=track_bank.get(key,[])
	speech.play()
	speak_left=speech.stream.get_length()
	speaking="Sophia" if key in ["intro","warn"] or key.begins_with("sophia") else ("Apollo" if key.begins_with("apollo") else "Daniel")
# Curves are baked from the uncompressed recordings, before QOA import.
func sample_track(track,seconds):
	var k=maxf(0.,seconds*50.)
	var i=floori(k)
	if i+1>=track.size(): return Vector2.ZERO
	var a=Vector2(track[i][0],track[i][1])
	var b=Vector2(track[i+1][0],track[i+1][1])
	return a.lerp(b,k-i)/255.

func volume_at_playhead():
	rounded_target=0.
	if not speech.playing: return 0.
	var play_time=speech.get_playback_position()+AudioServer.get_time_since_last_mix()-AudioServer.get_output_latency()
	var sample=sample_track(current_track,play_time)
	rounded_target=sample.y
	return sample.x

var hand_tool:Node3D
var dragging=false
var drag_id=-1
var props:Node3D
func detail():
	props=group("Interior")
	var trim=material(Color("#c7d5dd"),.25,.55)
	var rubber=material(Color("#152333"),.84)
	var amber=material(Color("#e6c045"),.42)
	var cyan=material(Color("#1bb898"),.34)
	cyan.emission_enabled=true
	cyan.emission=Color("#1a947e")
	for z in [-1.4,0.,1.4]:
		block(props,Vector3(-1.0,1.485,z),Vector3(.115,.024,1.26),trim)
		block(props,Vector3(-1.0,1.47,z),Vector3(.067,.008,1.15),cyan)
		for d in [-.33,.33]:
			for side in [-1,1]:
				block(props,Vector3(-.902,1.62,z+d+side*.097),Vector3(.054,.034,.024),rubber)
		block(props,Vector3(-.956,2.12,z),Vector3(.046,.27,.048),trim)
	for i in 3:
		var z=-.84+i*.55
		block(props,Vector3(.812,.867,z),Vector3(.068,.578,.508),material(Color("#274763"),.74))
		block(props,Vector3(.774,.873,z),Vector3(.012,.55,.048),rubber)
		block(props,Vector3(.755,.661,z),Vector3(.027,.071,.07),trim)
	for z in [-.196,.196]:
		block(props,Vector3(-.708,.824,z),Vector3(.037,.264,.031),rubber)
		block(props,Vector3(-.916,.976,z),Vector3(.43,.026,.031),rubber)
	block(props,Vector3(-.897,.994,0),Vector3(.049,.048,.412),rubber)
	block(props,Vector3(-.698,.73,0),Vector3(.035,.037,.48),amber)
	for z in [-1.56,-1.24]:
		block(props,Vector3(-.87,1.129,z),Vector3(.045,.102,.033),rubber)
	block(props,Vector3(-.87,1.181,-1.4),Vector3(.045,.038,.35),rubber)
	for i in 6:
		block(props,Vector3(-.733,.822,-1.56+i*.058),Vector3(.034,.042,.04),[cyan,amber,trim,trim,trim,rubber][i])
	for z in [-.76,-.56,-.36]:
		block(props,Vector3(-1.127,1.12,z),Vector3(.057,.112,.137),trim)
		oval(props,Vector3(-1.09,1.12,z),Vector3(.068,.083,.083),rubber)
		oval(props,Vector3(-1.062,1.12,z),Vector3(.041,.051,.051),cyan)
	for x in [-.54,.54]:
		block(props,Vector3(x,.56,-2.175),Vector3(.26,.044,.05),trim)
		for ang in [0.,PI/3,-PI/3]:
			block(props,Vector3(x,1.41,-2.157),Vector3(.076,.28,.008),white).rotation.z=ang
	hand_tool=group("Material")
	hand_tool.visible=false
	for kind in ["Compresión","Vendaje","Torniquete"]:
		var n=Node3D.new()
		hand_tool.add_child(n)
		n.name=kind
		if kind=="Vendaje":
			var roll=MeshInstance3D.new()
			roll.mesh=CylinderMesh.new()
			roll.scale=Vector3(.114,.083,.114)
			roll.rotation.z=PI/2
			roll.material_override=white
			n.add_child(roll)
			block(n,Vector3(0,-.04,.08),Vector3(.16,.009,.175),white)
		elif kind=="Compresión":
			for i in 4: block(n,Vector3(0,.009*i,0),Vector3(.15,.008,.134),white).rotation.y=.073*i
		else:
			block(n,Vector3.ZERO,Vector3(.24,.023,.065),rubber)
			block(n,Vector3(0,.021,0),Vector3(.062,.028,.071),trim)
			block(n,Vector3(0,.047,0),Vector3(.144,.021,.022),rubber)
			block(n,Vector3(.097,.017,0),Vector3(.044,.012,.062),amber)

func pick_material():
	overview()
	dragging=false
	hand_tool.visible=true
	for n in hand_tool.get_children(): n.visible=str(n.name)==tool
	hand_tool.position=Vector3(-.58,1.115,.145)
	status.text=tool+" · Arrastrá el material a la zona o confirmala por voz o botón."

func _input(event):
	if not active or menu!="site" or not hand_tool or not hand_tool.visible: return
	if not (event is InputEventScreenTouch or event is InputEventScreenDrag): return
	if event is InputEventScreenTouch and event.pressed:
		if dragging or camera.unproject_position(hand_tool.position).distance_to(event.position)>72: return
		drag_id=event.index
		dragging=true
		get_viewport().set_input_as_handled()
		return
	if not dragging or event.index!=drag_id: return
	get_viewport().set_input_as_handled()
	if event is InputEventScreenDrag:
		hand_tool.position=camera.project_position(event.position,1.12)
	else:
		dragging=false
		if not event.canceled:
			for id in ["leg","arm"]:
				if event.position.distance_to(camera.unproject_position(zone_pos[id]))<78:
					touch_zone(id)
					return
		pick_material()

const CASES=preload("res://catalog.gd").ITEMS
const PLACES={"ambulance":"Ambulancia","street":"Vía pública","home":"Domicilio","hospital":"Hospital","helicopter":"Helicóptero"}
const PRIMARY={"x":"Hemorragia","a":"Vía aérea","b":"Respiración","c":"Circulación","d":"Respuesta","e":"Exposición"}
const HISTORY={"symptoms":"Síntomas","allergies":"Alergias","medication":"Medicación","history":"Antecedentes","meal":"Ingesta","mechanism":"Evento"}
const PAIN={"onset":"Inicio","provoking":"Factores","quality":"Carácter","radiation":"Irradiación","severity":"Intensidad","timing":"Tiempo"}
var selected=-1
var study={}
var room
var campus=preload("res://lab.gd").new()
var evidence={}
var count_actions=0
var stopped_at=-1
var temp_case=36.5
var burden=0.
var techniques=[]
var technique=""
var prior=false
func choose(n):
	if mode!="ready" or lab.busy or campus.busy: return
	selected=n
	study=CASES[n] if n>=0 else {}
	reset_case()
func library():
	var pop=AcceptDialog.new()
	pop.title="Casos ACSA · Elegí un despacho"
	add_child(pop)
	pop.get_ok_button().text="Volver"
	var scroll=ScrollContainer.new()
	pop.add_child(scroll)
	var grid=GridContainer.new()
	grid.columns=3
	scroll.add_child(grid)
	for n in range(-1,50):
		var title="Guardia original" if n<0 else "%02d · %s"%[n+1,PLACES[CASES[n].environment]]
		btn(grid,title,select_from.bind(n,pop),selected==n).custom_minimum_size=Vector2(247,62)
	pop.visibility_changed.connect(func():
		if not pop.visible: pop.queue_free())
	pop.popup_centered(Vector2i(820,545))
func select_from(n,pop):
	pop.hide()
	choose(n)
func load_case():
	evidence.clear()
	techniques.clear()
	count_actions=0
	stopped_at=-1
	burden=0.
	prior=false
	temp_case=36.5
	campus.turns.clear()
	campus.reset_upload()
	var place=study.get("environment","ambulance")
	cabin.visible=place=="ambulance"
	props.visible=cabin.visible and not lite
	if room: room.free()
	if cable.is_inside_tree(): cable.reset_line()
	room=preload("res://room.gd").new()
	add_child(room)
	room.setup(self,place)
	weather_btn.visible=place=="street" and not lite
	weather_btn.text="Lluvia"
	if selected>=0:
		loss_active=study.bleeding
		advance_case()
func advance_case():
	# Preserve the catalog's synthetic hemorrhage drift and relaxation after control.
	if stopped_at>=0 and elapsed>stopped_at and study.clinical_profile=="hemorrhage":
		hr=lerpf(hr,study.hr+34.*burden,.09)
		sbp=lerpf(sbp,study.sbp-42.*burden,.09)
		dbp=minf(sbp-1.,lerpf(dbp,study.dbp-26.*burden,.09))
		sat=lerpf(sat,study.spo2-5.*burden,.09)
		rr=lerpf(rr,study.rr+9.*burden,.09)
		temp_case=lerpf(temp_case,study.temp-.5*burden,.09)
		return
	var second=clampi((elapsed if stopped_at<0 else stopped_at)-case_delay,0,600)
	var i=int(second/5)
	var first=study.timeline[i]
	var next=study.timeline[mini(i+1,120)]
	var v=[]
	for k in 7: v.append(lerpf(first[k],next[k],float(second%5)/5.))
	hr=v[0]; sbp=v[1]; dbp=v[2]; sat=v[3]; rr=v[4]; temp_case=v[5]; burden=v[6]
func collect(id):
	var history=study.get("patient_history",CASES[3].patient_history)
	var line=""
	var question=""
	var who=actor.to_lower()
	var state=neuro.summary()
	if id in PRIMARY:
		question=PRIMARY[id]
		line={"x":practice.finding(self),"a":"Sin respuesta verbal a la voz." if neuro.avdi>=2 else ("Dificultad para hablar." if neuro.verbal==0 or study.get("clinical_profile")=="airway" else "Hay respuesta verbal."),"b":"FR %d · SpO₂ %d%% · "%[roundi(rr),roundi(sat)]+cardio.cue(),"c":"FC %d · PA %d/%d"%[roundi(hr),roundi(sbp),roundi(dbp)],"d":state,"e":"%.1f °C · %s"%[temp_case,"Lesión visible" if loss_active else "Sin sangrado visible"]}[id]
		if id=="d":
			menu="neuro"
			neuro.clear_exam()
			line=neuro.observe(self,"look")
		if id=="e" and trauma.inspect()!="": line+=" · "+trauma.inspect()
	elif id in HISTORY or id in PAIN or id=="location":
		question="Localización" if id=="location" else HISTORY.get(id,PAIN.get(id))
		who="daniel"
		line=neuro.reply("Daniel · "+history[id])
	elif id=="secondary":
		question="Valoración secundaria"
		line="Registro secundario · "+state+" · %.1f °C · FR %d"%[temp_case,roundi(rr)]
		if trauma.inspect()!="": line+=" · "+trauma.inspect()
	elif id=="handover":
		question="Pase de guardia"
		line=clinical.handover(self)
	else: return false
	evidence[id]=elapsed
	count_actions+=1
	record(question+" · "+line)
	lab.turns.append({"agent":who,"question":question,"answer":line,"second":elapsed,"topic":"general"})
	buttons()
	return true
func total(keys):
	var n=0
	for k in keys:
		if k in evidence: n+=1
	return n
func stats():
	return {"duration_s":elapsed,"primary_count":total(PRIMARY),"sample_count":total(HISTORY),"opqrst_count":total(PAIN),"secondary":"secondary" in evidence,"reevaluated":"reeval" in evidence,"handover":"handover" in evidence,"scene_checked":"scene" in evidence,"action_count":count_actions,"reasoned_count":practice.history.size()}
func debrief():
	var s=stats()
	var pending=[]
	for k in PRIMARY:
		if not k in evidence and (k!="x" or study.get("bleeding",true)): pending.append(k.to_upper())
	for k in ["scene","reeval","handover"]:
		if not k in evidence: pending.append({"scene":"Escena","reeval":"Reevaluación","handover":"Pase"}[k])
	var title=study.get("title","Guardia móvil")
	var report=title+" · Simulación formativa\nXABCDE %d/6   ·   SAMPLE %d/6   ·   OPQRST %d/6 (si corresponde)\n"%[s.primary_count,s.sample_count,s.opqrst_count]
	if pending.size(): report+="Sin registrar · "+", ".join(pending)+"\n"
	for spec in [["SAMPLE",HISTORY],["OPQRST",PAIN]]:
		var absent=[]
		for code in spec[1]:
			if not evidence.has(code): absent.append(spec[1][code])
		if absent.size(): report+=spec[0]+" · Sin explorar (valorar pertinencia): "+", ".join(absent)+"\n"
	report+=practice.report(self)+frames_local.report()
	if selected>=0:
		report+=study.mentor_guidance+"\n"
		var bytes=Crypto.new().generate_random_bytes(16)
		bytes[6]=(bytes[6]&15)|64
		bytes[8]=(bytes[8]&63)|128
		var h=bytes.hex_encode()
		var uid="-".join([h.left(8),h.substr(8,4),h.substr(12,4),h.substr(16,4),h.right(12)])
		campus.turns=[{"p_session":uid,"p_case":study.id,"p_evidence":s}]
	return report+"\n"

var finishes=[]
var weather_btn
var surfaces=[]
var drape=preload("res://drape.gd").new()
var hd_layer:Node3D
func load_surfaces():
	var atlas=Image.new()
	var err=atlas.load_jpg_from_buffer(FileAccess.get_file_as_bytes("res://interior.bin"))
	assert(err==OK)
	var xs=[0,.333,.667,1]
	var ys=[0,.333,.667,1]
	for i in 9:
		var x=i%3
		var y=int(i/3)
		var rect=Rect2i(int(xs[x]*atlas.get_width())+6,int(ys[y]*atlas.get_height())+6,int((xs[x+1]-xs[x])*atlas.get_width())-12,int((ys[y+1]-ys[y])*atlas.get_height())-12)
		var part=atlas.get_region(rect)
		part.generate_mipmaps()
		var m=material(Color.WHITE,.85 if i in [1,2,8] else .5)
		m.albedo_texture=ImageTexture.create_from_image(part)
		m.texture_filter=BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
		if i in [1,8]:
			part.clear_mipmaps()
			part.convert(Image.FORMAT_L8)
			part.bump_map_to_normal_map(1.8 if i==8 else .65)
			part.generate_mipmaps()
			m.normal_enabled=true
			m.normal_texture=ImageTexture.create_from_image(part)
			m.normal_scale=.55
		if i in [3,4,5,6,7]:
			m.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
			m.albedo_color=Color("#c2c8d1") if i!=4 else Color("#eeeeee")
		surfaces.append(m)
func panel3(p,pos,w,h,yaw,index):
	var mesh=MeshInstance3D.new()
	mesh.mesh=QuadMesh.new()
	mesh.mesh.size=Vector2(w,h)
	mesh.material_override=surfaces[index]
	mesh.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	mesh.rotation.y=yaw
	mesh.position=pos
	p.add_child(mesh)
	return mesh
func shade(p,pos,w,h):
	var n=MeshInstance3D.new()
	n.mesh=PlaneMesh.new()
	n.mesh.size=Vector2(w,h)
	var m=material(Color(0.015,.026,.045,.54))
	m.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
	m.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA
	var t=GradientTexture2D.new()
	t.width=64
	t.height=64
	t.fill=GradientTexture2D.FILL_RADIAL
	t.fill_from=Vector2(.5,.5)
	t.fill_to=Vector2(1,.5)
	t.gradient=Gradient.new()
	t.gradient.colors=PackedColorArray([Color.WHITE,Color(1,1,1,0)])
	m.albedo_texture=t
	n.material_override=m
	n.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	n.position=pos
	p.add_child(n)
func finish_scene():
	hd_layer=group("Detail")
	hd_layer.add_child(drape)
	drape.setup(self)
	shade(hd_layer,Vector3(-.05,.023,0),1.6,3.1)
	for who in crew:
		shade(hd_layer,crew[who].position+Vector3(0,.023,0),.89,.69)
		if crew[who].has_method("station"): crew[who].shadow=hd_layer.get_child(-1)
	shade(hd_layer,Vector3(-.05,.81,-.13),.72,2.02)
	fine_detail=Node3D.new()
	fine_detail.name="Ultra"
	hd_layer.add_child(fine_detail)
	preload("res://kit.gd").new().precision(self)
	var fill=OmniLight3D.new()
	task_light=fill


	hd_layer.add_child(fill)
	fill.position=Vector3(.32,1.91,-.33)
	fill.omni_range=2.45
	fill.light_energy=.34
	fill.light_color=Color("#fff1e4")
	var frame=material(Color("#bfc8cd"),.26,.48)
	var ink=material(Color("#132334"),.5)
	for side in [-1,1]:
		for z in [-.74,.71]:
			var x=-.05+side*.224
			oval(hd_layer,Vector3(x,.108,z),Vector3(.09,.204,.204),ink)
			oval(hd_layer,Vector3(x,.108,z),Vector3(.103,.096,.096),frame)
			block(hd_layer,Vector3(x,.244,z),Vector3(.044,.148,.044),frame)
		block(hd_layer,Vector3(-.05+side*.317,.745,.012),Vector3(.024,.052,1.92),frame)
		for z in [-.69,.14]:
			block(hd_layer,Vector3(-.05+side*.321,.82,z),Vector3(.05,.188,.047),ink)
		block(hd_layer,Vector3(-.05+side*.321,.91,-.275),Vector3(.044,.048,.889),frame)
	for z in [-1.4,0.,1.4]:
		for d in [-.33,.33]:
			if d>0: continue
			panel3(props,Vector3(-.883,1.72,z+d),.613,.342,PI/2,0)
	preload("res://cabin_trim.gd").new().build(self)
	panel3(hd_layer,Vector3(-.669,.835,0),.54,.30,PI/2,2)
	block(hd_layer,Vector3(-.92,.836,.273),Vector3(.41,.293,.021),material(Color("#932521")))
	block(hd_layer,Vector3(-.92,.753,.29),Vector3(.394,.036,.018),material(Color("#d4ce36")))
	for x in [-1.04,-.80]: block(hd_layer,Vector3(x,.831,.306),Vector3(.037,.29,.02),ink)
	for z in [-.84,-.29,.26]:
		var cushion=oval(props,Vector3(.773,.86,z),Vector3(.157,.595,.489),surfaces[1])
		cushion.rotation.z=-.09
		block(props,Vector3(.725,.873,z),Vector3(.029,.541,.047),ink)
		block(props,Vector3(.711,.707,z),Vector3(.035,.059,.069),frame)
	var screen=Node3D.new()
	equipment.add_child(screen)
	screen.position=Vector3(-.666,.974,-1.293)
	screen.rotation.y=1.02
	block(screen,Vector3.ZERO,Vector3(.45,.324,.069),frame)
	block(screen,Vector3(0,.016,.038),Vector3(.414,.246,.022),ink)
	for i in 6:
		oval(screen,Vector3(-.163+i*.063,-.127,.04),Vector3(.039,.031,.024),[blue,steel,steel,steel,blue,skin][i])
	display.reparent(screen,false)
	display.position=Vector3(.10,.018,.054)
	display.rotation=Vector3.ZERO
	display.pixel_size=.00101
	display.font_size=27
	for i in 2:
		var trace=Label3D.new()
		screen.add_child(trace)
		trace.position=Vector3(-.093,.053-i*.079,.055)
		trace.modulate=Color("#60fdb7" if i==0 else "#63d3ff")
		trace.font_size=26
		trace.pixel_size=.00118
		traces.append(trace)
var traces=[]

func procedure_view():
	var p=zone_pos["leg" if target=="Pierna" else "arm"]
	camera.position=Vector3(-.265,1.83,p.z+.91)
	camera.look_at(p+Vector3(.135,.145,0))

func ask_step():
	menu="reason"
	say(practice.prompt())
	buttons()
func answer_step(id):
	if id=="back" or (id=="previous" and practice.answers.is_empty()):
		loop26.clear()
		practice.clear()
		menu=""
		say("Orden cancelada.")
		buttons()
		return
	if id=="previous":
		practice.answers.pop_back()
		ask_step()
		return
	if id not in ["pick0","pick1","pick2"]: return
	practice.answers.append(practice.index_for(int(id.right(1))))
	if practice.answers.size()<5:
		ask_step()
		return
	menu=""
	var effective=practice.finish(self)
	actor=practice.speaker
	count_actions+=1
	if practice.current in ["Oxígeno","Bolsa y máscara"]:
		var kind=practice.current
		cardio.change(self,kind,effective)
		var outcome=kind+" · Revisá posición y técnica. Sin aporte efectivo."
		if effective:
			outcome=kind+" en uso. Reevaluá ventilación y oxigenación."
			if kind=="Bolsa y máscara" and cardio.patency<.62: outcome="Expansión limitada. Revisá la vía aérea y pedí apoyo."
		practice.complete(self,outcome)
		record(actor+" · "+outcome)
	elif practice.current=="Manguito":
		var reading="Presión de %d sobre %d."%[roundi(sbp),roundi(dbp)] if effective else "Medición no validada. Revisá la colocación y la técnica."
		if effective: evidence["pressure"]=elapsed
		practice.complete(self,reading)
		record(actor+" · "+reading)
	elif practice.current=="Monitor":
		monitoring=effective
		if monitoring: clinical.capture(self)
		else: clinical.samples.clear()
		var msg="Monitor conectado." if monitoring else "Señal no validada. Revisá el sensor y repetí."
		if monitoring:
			evidence["monitor"]=elapsed
			observed["monitor"]=elapsed
		practice.complete(self,msg)
		record(actor+" · "+msg)
	else:
		working=actor
		target=practice.site
		technique=practice.history.back().answers[2]
		techniques.append(technique)
		remaining=12
		trauma.begin()
		applied.start(self,practice.answers)
		if not lite: procedure_view()
		record(working+" · "+tool+" en "+target.to_lower()+" en curso.")
	practice.clear()
	bedside.sync_case(self)
	refresh()
	buttons()

func anatomy(id):
	menu="anatomy"
	var state=neuro.summary()
	match id:
		"bio_head":
			camera.position=Vector3(.17,1.514,-.484)
			camera.look_at(zone_pos.talk)
			status.text="Cabeza · Respuesta neurológica simulada: "+state+". Correlacioná con D."
		"bio_chest":
			camera.position=Vector3(.51,1.61,.02)
			camera.look_at(zone_pos.chest)
			status.text="Tórax · FR %d/min. Observá la expansión. Ventilación y oxigenación se evalúan por separado."%roundi(rr)
		"bio_flow":
			overview()
			status.text="Circulación · "+(practice.vitals(self) if monitoring else "Contrastá pulso, presión y respuesta en la valoración.")+" La pérdida de volumen puede comprometer la perfusión."
		"bio_leg":
			camera.position=Vector3(.025,1.68,.91)
			camera.look_at(zone_pos.leg)
			status.text="Miembro inferior · "+practice.finding(self)+" Proximal se orienta hacia el tronco. Distal, hacia el pie."
		_:
			status.text="Explorá anatomía funcional. Esta consulta no acredita la valoración del protocolo."
	buttons()

func leave_atlas():
	if menu in ["flow","trauma","neuro","lights","score","nface"]:
		menu=""
		buttons()
	if not atlas.visible: return
	atlas.visible=false
	if menu=="layers":
		menu=""
		status.text="Vista del caso"
		buttons()
func show_text(value):
	var bg=StyleBoxFlat.new()
	bg.bg_color=Color("#092237f5")
	bg.set_content_margin_all(18)
	review.add_theme_stylebox_override("normal",bg)
	review.mouse_filter=Control.MOUSE_FILTER_STOP
	review.text=value
	review.scroll_to_line(0)

func neuro_action(id):
	if id=="nx_eyes":
		if remaining: return
		menu="eyes3d"
		camera.position=Vector3(-.0605,1.294,-.725)
		camera.look_at(Vector3(-.0605,1.156,-.739),Vector3.FORWARD)
		status.text="Párpados sostenidos para inspección · lados de Daniel"
	elif id=="nx_profile":
		if remaining: return
		menu="nface"
		camera.position=Vector3(.159,1.306,-.656)
		camera.look_at(Vector3(-.06,1.132,-.718))
		status.text="Daniel · perfil"
	elif id=="nx_face":
		if remaining: return
		menu="nface"
		camera.position=Vector3(-.017,1.423,-.634)
		camera.look_at(Vector3(-.06,1.124,-.717))
		status.text="Daniel · respuesta facial"
	elif id=="nx_return":
		overview()
		menu="neuro"
		status.text="Respuesta neurológica"
	elif id.begins_with("ns_"):
		if menu!="score": return
		var msg=neuro.answer(self,id)
		if msg=="": return
		if neuro.snapshot.is_empty():
			menu="neuro"
			evidence["d"]=elapsed
			count_actions+=1
			record(msg)
		else: status.text=msg
	elif id=="nx_score":
		if not neuro.begin(self):
			status.text="Completá observación, voz y órdenes. Si no obedece, usá el estímulo simulado."
			return
		menu="score"
		status.text=neuro.prompt()
	elif id=="lights":
		menu="lights"
		status.text="Lados del paciente · observá la respuesta directa y consensual."
	elif id=="neuro":
		if menu!="lights": neuro.clear_exam()
		menu="neuro"
		neuro.light=-1
		neuro.flash=0.
		status.text="Observá la mejor respuesta y compará ambos lados."
	elif id=="nx_pain":
		if menu!="nface": menu=""
		record(neuro.reply("Daniel · "+neuro.LINES.npain if neuro.pain>.4 else "Daniel · "+neuro.LINES.nmild))
	else:
		var key=id.trim_prefix("nx_")
		if not key in ["look","voice","move","touch","stim","right","left","off"]: return
		if key in ["right","left","off"]:
			if menu!="eyes3d": menu="lights"
		elif menu!="nface" or key!="voice": menu="neuro"
		record(neuro.observe(self,key))
		count_actions+=1
	buttons()
