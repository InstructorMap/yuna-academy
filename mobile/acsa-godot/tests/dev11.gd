extends SceneTree
const R=preload("res://tests/respond.gd")
func _initialize(): call_deferred("run")
func run():
	var a=load("res://main.tscn").instantiate()
	root.add_child(a)
	await process_frame
	a.voice=false
	a.act("start")
	a.act("scene")
	a.act("x")
	a.order("Apollo torniquete")
	a.order("pierna")
	if a.remaining or a.menu!="reason": quit(1); return
	a.order("dos")
	a.act("pause")
	a.act("resume")
	if a.menu!="reason" or a.practice.answers.size()!=1: quit(2); return
	a.act("previous")
	R.complete(a,[0,1,0,0,0])
	if a.remaining!=12: quit(3); return
	for i in 12: a.tick()
	if not a.loss_active or a.practice.history[0].notes.is_empty(): quit(4); return
	a.act("Torniquete")
	a.act("Pierna")
	R.complete(a,[0,0,0,1,0])
	for i in 12: a.tick()
	if a.loss_active or not a.applied.lever or a.practice.history.back().notes.is_empty(): quit(5); return
	a.act("reeval")
	if "fuera de secuencia" in a.practice.report(a): quit(12); return
	for k in ["a","b","c","d","e","reeval","handover"]: a.act(k)
	a.act("end")
	if not "Objetivo →" in a.review.text or not "Secuencia registrada" in a.review.text: quit(6); return
	a.act("reset")
	a.choose(0)
	a.act("start")
	a.act("Vendaje")
	a.act("Pierna")
	R.complete(a)
	for i in 12: a.tick()
	if not a.loss_active: quit(7); return
	for tool in ["Compresión","Vendaje"]:
		a.act(tool)
		a.act("Pierna")
		R.complete(a)
		for i in 12: a.tick()
	if a.loss_active or not a.practice.maintained or a.applied.wraps.size()!=5: quit(8); return
	a.act("monitor")
	R.complete(a,[0,1,0,0,0])
	if a.monitoring: quit(9); return
	a.act("end")
	a.act("reset")
	a.choose(6)
	a.act("start")
	a.act("anatomy")
	a.act("bio_head")
	a.act("back")
	a.act("Torniquete")
	a.act("Pierna")
	R.complete(a)
	for i in 12: a.tick()
	if a.stopped_at>=0 or a.practice.history[0].effective: quit(10); return
	a.act("end")
	if not "pendiente" in a.review.text: quit(11); return
	print("DEV11 PASS choices, indication, anatomy, protocol, feedback, persistence")
	quit()
