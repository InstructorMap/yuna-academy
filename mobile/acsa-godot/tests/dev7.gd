extends SceneTree
func _initialize(): call_deferred("run")
func run():
	var a=load("res://main.tscn").instantiate()
	root.add_child(a)
	await process_frame
	a.voice=false
	for i in 50:
		a.choose(i)
		if a.selected!=i or a.status.text.contains(a.study.title): quit(1); return
		a.act("start")
		a.act("scene")
		a.act("talk")
		for k in a.PRIMARY: a.act(k)
		for k in a.HISTORY: a.act(k)
		for k in a.PAIN: a.act(k)
		for t in 60: a.tick()
		if absf(a.hr-a.study.timeline[12][0])>.001: quit(2); return
		a.act("reeval")
		a.act("handover")
		a.act("end")
		var data=a.campus.turns[0]
		if data.p_case!=a.study.id or data.p_evidence.primary_count!=6 or data.p_evidence.sample_count!=6 or data.p_evidence.opqrst_count!=6 or data.p_session.length()!=36: quit(3); return
		a.act("reset")
		if a.evidence.size() or a.campus.turns.size(): quit(4); return
	a.choose(0)
	a.act("start")
	for option in [1,0]:
		a.act("Compresión")
		a.act("Pierna")
		preload("res://tests/respond.gd").complete(a,[0,0,option,0,0])
		for t in 12: a.tick()
		if a.loss_active!=(option==1): quit(5); return
	print("DEV7 PASS 50 cases")
	quit()
