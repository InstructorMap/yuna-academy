extends SceneTree
func _initialize() -> void:
	call_deferred("check_scene")
func check_scene() -> void:
	var scene = load("res://main.tscn")
	if scene == null:
		quit(1)
		return
	var root_node = scene.instantiate()
	root.add_child(root_node)
	await process_frame
	for n in ["Cabin", "Patient", "Equipment", "Camera3D", "HUD"]:
		if root_node.get_node_or_null(n) == null:
			push_error("Missing " + n)
			quit(1)
			return
	if not root_node.has_method("apply_state") or not root_node.has_method("set_quality"):
		quit(1)
		return
	root_node.apply_state({"phase":"running","rr":30,"hr":120,"spo2":95,"bleeding":true,"equipment":{"monitor":true}})
	if root_node.breath_rate != 30.0 or not root_node.bleeding.visible:
		quit(1)
		return
	root_node.apply_state({"phase":"running","rr":0,"bleeding":false,"equipment":{}})
	if root_node.breath_rate != 0.0 or root_node.bleeding.visible:
		quit(1)
		return
	root_node.set_quality(false)
	print("ACSA GODOT SMOKE PASS")
	quit(0)
