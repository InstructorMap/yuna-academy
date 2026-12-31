extends Node3D
var patient: Node3D
var chest: MeshInstance3D
var bleeding: MeshInstance3D
var cabin: Node3D
var equipment: Node3D
var camera: Camera3D
var hud: CanvasLayer
var status: Label
var monitor: Label
var fps_label: Label
var request: HTTPRequest
var poll: Timer
var command_buttons: Array[Button] = []
var connected := false
var breath_rate := 0.0
var phase := 0.0
var active := false
var pending_action := false
var base_url := "http://127.0.0.1:8765"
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
	sphere.radial_segments = 24
	sphere.rings = 12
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

func _ready() -> void:
	blue = material(Color("#21445c"), 0.8)
	steel = material(Color("#a5b2bd"), 0.35, 0.72)
	white = material(Color("#dae1e3"), 0.42)
	dark = material(Color("#26313b"), 0.84)
	skin = material(Color("#ad795b"), 0.68)
	fabric = material(Color("#415569"), 0.9)
	cabin = group("Cabin")
	patient = group("Patient")
	equipment = group("Equipment")
	build_cabin()
	build_patient()
	build_equipment()
	var world := WorldEnvironment.new()
	var env := Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color("#14232d")
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color("#d6e5f1")
	env.ambient_light_energy = 0.55
	world.environment = env
	add_child(world)
	key_light = DirectionalLight3D.new()
	add_child(key_light)
	key_light.rotation_degrees = Vector3(-66,-25,0)
	key_light.light_energy = 1.15
	key_light.shadow_enabled = true
	for z in [-1.35, 0.95]:
		var lamp := OmniLight3D.new()
		cabin.add_child(lamp)
		lamp.position = Vector3(0,2.0,z)
		lamp.omni_range = 4.5
		lamp.light_energy = 1.3
	camera = Camera3D.new()
	add_child(camera)
	camera.name = "Camera3D"
	camera.fov = 68
	overview()
	build_hud()
	request = HTTPRequest.new()
	add_child(request)
	request.timeout = 3.0
	request.request_completed.connect(on_reply)
	poll = Timer.new()
	add_child(poll)
	poll.wait_time = 1.0
	poll.timeout.connect(fetch_state)
	poll.start()
	fetch_state()

func build_cabin() -> void:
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
	chest = oval(patient, Vector3(-0.05,0.92,-0.34), Vector3(0.45,0.29,0.63), fabric)
	oval(patient, Vector3(-0.05,0.93,-0.83), Vector3(0.24,0.23,0.30), skin)
	for sign_value in [-1,1]:
		oval(patient, Vector3(-0.05+sign_value*0.24,0.90,-0.20), Vector3(0.13,0.15,0.57), fabric)
		oval(patient, Vector3(-0.05+sign_value*0.24,0.90,0.13), Vector3(0.11,0.11,0.18), skin)
		oval(patient, Vector3(-0.05+sign_value*0.11,0.90,0.46), Vector3(0.20,0.23,0.69), dark)
		block(patient, Vector3(-0.05+sign_value*0.11,0.87,0.86), Vector3(0.16,0.17,0.23), dark)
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

func overview() -> void:
	camera.position = Vector3(1.4,1.95,2.6)
	camera.look_at(Vector3(-0.24,0.72,-0.25))

func close_view() -> void:
	camera.position = Vector3(0.85,1.62,0.9)
	camera.look_at(Vector3(-0.05,0.9,-0.44))

func set_quality(high: bool) -> void:
	key_light.shadow_enabled = high
	get_viewport().scaling_3d_scale = 1.0 if high else 0.75

func button(parent: Container, caption: String, cb: Callable) -> Button:
	var b := Button.new()
	b.text = caption
	b.custom_minimum_size = Vector2(0,48)
	b.pressed.connect(cb)
	parent.add_child(b)
	return b

func build_hud() -> void:
	hud = CanvasLayer.new()
	add_child(hud)
	hud.name = "HUD"
	var margin := MarginContainer.new()
	hud.add_child(margin)
	margin.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	for side in ["left","right","top","bottom"]:
		margin.add_theme_constant_override("margin_"+side,16)
	margin.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var layout := VBoxContainer.new()
	margin.add_child(layout)
	layout.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var top := HBoxContainer.new()
	layout.add_child(top)
	var title := Label.new()
	title.text = "ACSA · HyperReal XR | Prueba técnica"
	title.add_theme_font_size_override("font_size",24)
	title.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	top.add_child(title)
	fps_label = Label.new()
	top.add_child(fps_label)
	status = Label.new()
	status.text = "Motor clínico no conectado · modo visual"
	layout.add_child(status)
	monitor = Label.new()
	monitor.text = "Monitor desconectado"
	layout.add_child(monitor)
	var spacer := Control.new()
	spacer.size_flags_vertical = Control.SIZE_EXPAND_FILL
	spacer.mouse_filter = Control.MOUSE_FILTER_IGNORE
	layout.add_child(spacer)
	var view := HBoxContainer.new()
	layout.add_child(view)
	button(view,"Vista general",overview)
	button(view,"Paciente",close_view)
	button(view,"Lite",set_quality.bind(false))
	button(view,"HD",set_quality.bind(true))
	button(view,"Reconectar",fetch_state)
	var actions := HBoxContainer.new()
	layout.add_child(actions)
	for item in [["Iniciar","start"],["Cabeza","cabeza"],["Tórax","torax"],["Extremidad","extremidad"],["Monitor","monitor_on"],["Reevaluar","reevaluar"],["Finalizar","finish"]]:
		var b := button(actions,item[0],send_action.bind(item[1]))
		b.disabled = true
		command_buttons.append(b)

func fetch_state() -> void:
	if request == null or request.get_http_client_status() != HTTPClient.STATUS_DISCONNECTED:
		return
	pending_action = false
	if request.request(base_url+"/state") != OK:
		disconnected()

func send_action(action: String) -> void:
	if not connected or request.get_http_client_status() != HTTPClient.STATUS_DISCONNECTED:
		return
	pending_action = true
	if request.request(base_url+"/action",["Content-Type: application/json"],HTTPClient.METHOD_POST,JSON.stringify({"action":action})) != OK:
		disconnected()

func disconnected() -> void:
	connected = false
	active = false
	breath_rate = 0.0
	bleeding.visible = false
	status.text = "Motor clínico no conectado · solo vista 3D"
	monitor.text = "Monitor desconectado"
	for b in command_buttons:
		b.disabled = true

func on_reply(result: int, code: int, _headers: PackedStringArray, body: PackedByteArray) -> void:
	if result != HTTPRequest.RESULT_SUCCESS or code != 200:
		disconnected()
		return
	var data = JSON.parse_string(body.get_string_from_utf8())
	if not data is Dictionary or not data.get("state") is Dictionary:
		disconnected()
		return
	connected = true
	apply_state(data.state)
	status.text = str(data.get("detail","Motor clínico 0.6.2 conectado · práctica local"))
	for b in command_buttons:
		b.disabled = false

func apply_state(state: Dictionary) -> void:
	active = state.get("phase") == "running"
	breath_rate = clampf(float(state.get("rr",0)),0,80) if active else 0.0
	bleeding.visible = active and bool(state.get("bleeding",false))
	if state.get("equipment",{}).get("monitor",false) and active:
		monitor.text = "FC %d   SpO₂ %d%%   FR %d" % [state.get("hr",0),state.get("spo2",0),state.get("rr",0)]
	else:
		monitor.text = "Monitor desconectado"

func _process(delta: float) -> void:
	if chest != null:
		phase += delta*breath_rate*TAU/60.0
		chest.scale.y = 0.29*(1.0+0.04*sin(phase)) if active and breath_rate > 0 else 0.29
	if fps_label != null:
		fps_label.text = "%d FPS" % Engine.get_frames_per_second()
