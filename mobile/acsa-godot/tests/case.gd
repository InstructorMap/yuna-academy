extends SceneTree
func _initialize():
	call_deferred("run")
func run():
	var a = load("res://main.tscn").instantiate()
	root.add_child(a)
	await process_frame
	if not a.has_method("act"):
		quit(1)
		return
	a.act("start")
	a.act("monitor")
	preload("res://tests/respond.gd").complete(a)
	for i in 60: a.tick()
	if a.sbp >= 104 or not a.monitor.text.contains("FC"): quit(2); return
	a.act("Torniquete")
	a.act("Brazo")
	preload("res://tests/respond.gd").complete(a)
	for i in 12: a.tick()
	if not a.loss_active: quit(3); return
	a.act("Compresión")
	a.act("Pierna")
	preload("res://tests/respond.gd").complete(a)
	for i in 12: a.tick()
	if a.loss_active: quit(4); return
	var prev = a.loss
	a.act("reeval")
	a.act("pause")
	a.tick()
	if a.elapsed != 84: quit(5); return
	a.act("resume")
	a.tick()
	if a.loss != prev: quit(6); return
	a.act("finish")
	a.act("end")
	if a.mode != "done": quit(7); return
	a.act("reset")
	if a.elapsed or a.mode != "ready": quit(8); return
	print("CASE PASS")
	quit()
