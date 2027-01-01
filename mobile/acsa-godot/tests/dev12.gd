extends SceneTree
func _initialize(): call_deferred("run")
func run():
	var a=load("res://main.tscn").instantiate()
	root.add_child(a)
	await process_frame
	a.voice=false
	a.act("switch_mode")
	a.act("start")
	a.act("layer_organ")
	a.act("load_high")
	if a.atlas.visible or a.lesson.demand!=0: quit(1); return
	a.act("end")
	a.act("reset")
	a.act("switch_mode")
	a.act("start")
	for layer in ["organ","vessel","bone","muscle"]:
		a.act("layer_"+layer)
		if not a.atlas.visible or not a.atlas.layers[layer].visible: quit(2); return
		a.atlas.update(a,.05)
	a.act("back")
	if a.atlas.visible or not a.evidence.is_empty(): quit(3); return
	a.act("load_high")
	for i in 22: a.tick()
	if a.sat>93 or a.sbp>=90 or not a.hr>120: quit(4); return
	a.act("load_off")
	for i in 22: a.tick()
	if a.sat<96 or a.hr>120: quit(5); return
	a.act("explain")
	a.order("Justificación de ejemplo")
	a.order("desde cuándo")
	if not a.evidence.has("onset") or a.lesson.notes.size()!=1: quit(6); return
	a.act("end")
	a.act("timeline")
	a.act("next_event")
	if a.lesson.cursor!=1 or not "Evolución simulada" in a.review.text: quit(7); return
	a.act("report")
	if not "Justificación de ejemplo" in a.review.text: quit(8); return
	a.act("reset")
	a.act("history_local")
	if not "Instructor" in a.review.text: quit(9); return
	print("DEV12 PASS atlas + instructor recovery + local justification + timeline + exam")
	quit()
