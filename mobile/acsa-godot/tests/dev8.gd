extends SceneTree
func _initialize(): call_deferred("run")
func run():
	var a=load("res://main.tscn").instantiate()
	root.add_child(a)
	await process_frame
	if a.surfaces.size()!=9 or not a.surfaces[1].normal_texture: quit(1); return
	a.act("start")
	a.act("monitor")
	preload("res://tests/respond.gd").complete(a)
	a.act("Vendaje")
	a.act("Pierna")
	preload("res://tests/respond.gd").complete(a)
	for i in 90: a.drape._physics_process(.033)
	for p in a.drape.points:
		if not p.is_finite() or p.x<.26 or p.y<.37: quit(2); return
	a.set_quality(false)
	if a.hd_layer.visible or not a.display.is_visible_in_tree(): quit(3); return
	a.set_quality(true)
	if not a.drape.is_visible_in_tree(): quit(4); return
	print("HD CLOTH PASS")
	quit()
