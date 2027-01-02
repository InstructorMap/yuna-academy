extends SceneTree
const R=preload("res://tests/respond.gd")
func _initialize(): call_deferred("run")
func start(a,n):
	if a.mode=="running": a.act("end")
	if a.mode=="done": a.act("reset")
	a.choose(n)
	a.act("start")
func advance(a,n):
	for j in n: a.tick()
func run():
	var a=load("res://main.tscn").instantiate()
	root.add_child(a)
	await process_frame
	a.voice=false
	a.set_process(false)
	var m=a.cardio
	for i in 50:
		start(a,i)
		advance(a,60)
		if absf(a.sat-a.study.timeline[12][3])>.001 or absf(a.rr-a.study.timeline[12][4])>.001: quit(1); return
		if not is_equal_approx(m.pool.reduce(func(x,y):return x+y)+m.lost,1.): quit(2); return
		if m.gas.min()<0 or m.gas.max()>1 or m.trace.size()!=61: quit(3); return
	start(a,0)
	advance(a,360)
	var late=m.delivery
	print("Dev20 untreated second 360 ",m.trace.back())
	start(a,0)
	advance(a,48)
	a.act("Compresión")
	a.act("Pierna")
	R.complete(a)
	advance(a,12)
	var lost=m.lost
	advance(a,300)
	print("Dev20 controlled second 360 ",m.trace.back())
	if lost<=0. or m.lost!=lost or m.delivery<=late: quit(4); return
	a.act("Vendaje")
	a.act("Pierna")
	R.complete(a,[0,0,1,0,0])
	advance(a,25)
	if m.lost<=lost or not a.loss_active: quit(5); return
	start(a,10)
	advance(a,360)
	var sat0=a.sat
	var vent=m.ventilation
	print("Dev20 without support ",m.trace.back())
	start(a,10)
	advance(a,300)
	a.act("kit")
	a.act("breath")
	a.order("oxígeno")
	R.complete(a,[0,0,1,0,0])
	if m.oxygen: quit(6); return
	a.act("o2")
	R.complete(a)
	advance(a,60)
	print("Dev20 oxygen only ",m.trace.back())
	if a.sat<=sat0 or m.ventilation!=vent or not m.oxygen: quit(7); return
	var oxygen_sat=a.sat
	start(a,10)
	advance(a,300)
	a.act("o2")
	R.complete(a)
	a.order("ventilar con bolsa")
	R.complete(a)
	advance(a,60)
	print("Dev20 oxygen and ventilation ",m.trace.back())
	if a.sat<=oxygen_sat or m.ventilation<=vent or not m.bag: quit(8); return
	a.order("fisiología")
	if not a.flow_panel.visible or a.evidence.size(): quit(9); return
	a.act("pause")
	var snapshot=m.trace.duplicate(true)
	a.tick()
	if m.trace!=snapshot or a.flow_panel.visible: quit(10); return
	a.act("resume")
	a.act("bag_off")
	a.act("o2_off")
	advance(a,100)
	if m.support>.001 or m.enrichment>.001 or absf(a.sat-m.base_sat)>.02: quit(11); return
	a.act("end")
	if not "Volumen relativo" in a.review.text or "Volumen relativo" in str(a.campus.turns): quit(12); return
	a.act("reset")
	a.act("switch_mode")
	a.act("start")
	a.act("flow")
	if a.flow_panel.visible or m.lost or m.oxygen or m.bag or m.trace.size()!=1: quit(13); return
	print("DEV20 PASS 50 baseline trajectories, mass, bleeding, support, pause, exam, reset")
	quit()
