extends SceneTree
func _initialize(): call_deferred("run")
func run():
	var a=load("res://main.tscn").instantiate()
	root.add_child(a)
	await process_frame
	if not a.has_method("touch_zone"): quit(1); return
	a.act("start")
	a.touch_zone("talk")
	a.touch_zone("monitor")
	preload("res://tests/respond.gd").complete(a)
	if not a.monitoring or not a.observed.has("talk"): quit(2); return
	a.order("Sophia, no coloques el vendaje")
	if a.remaining or a.menu=="site": quit(3); return
	a.order("Sophia, compresión en la pierna")
	if a.menu!="site" or a.remaining or a.actor!="Sophia": quit(4); return
	a.touch_zone("leg")
	preload("res://tests/respond.gd").complete(a)
	if a.remaining!=12: quit(5); return
	for i in 12: a.tick()
	if a.loss_active or a.checked: quit(6); return
	a.act("reeval")
	a.act("end")
	if not a.checked or not a.review.text.contains("Sophia") or not FileAccess.file_exists("user://ultimo.txt"): quit(7); return
	a.act("reset")
	if a.checked or a.observed.size(): quit(8); return
	if OS.get_environment("CHECK_CREW")=="1" and (a.crew.size()!=2 or a.crew.values().any(func(c): return c.digit_bones.size()!=10)): quit(9); return
	print("TEAM PASS ",a.crew.keys(),a.players.keys())
	quit()
