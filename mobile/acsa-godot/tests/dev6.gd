extends SceneTree
func _initialize(): call_deferred("run")
func run():
	var a=load("res://main.tscn").instantiate()
	root.add_child(a)
	await process_frame
	for c in a.crew.values():
		if c.rig.get_bone_count()<12 or not c.texture: quit(1); return
	a.act("start")
	a.order("Sofía tomá la presión")
	if a.actor!="Sophia" or a.phrase(a.status.text)[0]!="sophiapa": quit(2); return
	a.order("Apollo vendaje")
	if not a.hand_tool.visible: quit(3); return
	await process_frame
	var e=InputEventScreenTouch.new()
	e.pressed=true
	e.position=a.camera.unproject_position(a.hand_tool.position)
	a._input(e)
	e.pressed=false
	e.position=a.camera.unproject_position(a.zone_pos.leg)
	a._input(e)
	preload("res://tests/respond.gd").complete(a)
	if a.remaining!=12 or a.hand_tool.visible: quit(4); return
	a.set_quality(false)
	if a.props.visible: quit(5); return
	print("DEV6 PASS")
	quit()
