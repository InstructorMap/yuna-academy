extends SceneTree
func _initialize(): call_deferred("run")
func run():
	var a=load("res://main.tscn").instantiate()
	root.add_child(a)
	await process_frame
	if not a.has_method("listen_tick") or a.crew.size()!=2: quit(1); return
	a.act("start")
	a.act("talk")
	a.act("monitor")
	preload("res://tests/respond.gd").complete(a)
	await physics_frame
	if not a.cable.visible or a.lab.turns.is_empty(): quit(2); return
	a.order("Apollo, vendaje")
	a.order("no, cancelar")
	if a.remaining or a.menu=="site": quit(3); return
	a.order("Sophia, compresión")
	a.order("pierna")
	preload("res://tests/respond.gd").complete(a)
	if a.remaining!=12 or a.working!="Sophia": quit(4); return
	a.act("pause")
	if a.listening: quit(5); return
	a.act("end")
	a.lab.open_report()
	await process_frame
	if not a.lab.visible: quit(6); return
	print("DEV4 PASS")
	quit()
