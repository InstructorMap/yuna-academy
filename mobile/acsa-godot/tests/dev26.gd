extends "res://tests/dev23.gd"
const R=preload("res://tests/respond.gd")
func run():
	a=load("res://main.tscn").instantiate()
	root.add_child(a)
	await process_frame
	a.voice=false
	a.set_process(false)
	a.act("start")
	a.order("Apolo, el monitor por favor")
	if a.monitoring or a.menu!="confirm26" or a.phrase(a.status.text)!=["apolloconfirm26monitor"]: quit(1); return
	a.order("no, cancelá")
	a.order("sí")
	if a.monitoring: quit(2); return
	a.order("Sofía monitor")
	a.order("Apollo monitor")
	a.order("Dale")
	if not a.bedside.placed.has("sensor") or not a.monitoring or not a.cable.visible or a.actor!="Apollo" or a.practice.history.size(): quit(3); return
	var count=a.count_actions
	a.order("sí")
	if count!=a.count_actions: quit(4); return
	a.order("Sophia, oxígeno")
	a.order("pausa")
	a.act("resume")
	a.order("dale")
	if a.menu=="reason" or a.loop26.pending!="": quit(5); return
	a.order("Apollo, presión")
	for i in 26: a.tick()
	if a.menu=="confirm26" or a.loop26.pending!="": quit(6); return
	a.order("abrí el bolso")
	a.order("abrí el cajón")
	a.order("cortar prenda")
	a.order("apartar prenda")
	var x=a.access26
	for j in 60: x.step(a,1./60.)
	print("material ",x.fabric.size()," fluid ",x.drops.size())
	if x.fabric.is_empty() or x.drops.size()!=8 or not x.drops[0][0].visible or x.width<.06 or x.drawer.position.x<-.7 or x.lid.rotation.z<1.: quit(7); return
	a.act("kit")
	var before=a.sbp
	a.order("Sophia torniquete en el brazo")
	a.order("dale")
	R.complete(a)
	if a.remaining!=12: quit(8); return
	for i in 12:
		a.tick()
		a.applied.advance(a,.1)
	if not is_instance_valid(a.applied.device) or not a.applied.device.visible: quit(16); return
	if a.practice.history.back().effective or not a.loss_active or a.sbp>=before: quit(9); return
	print("Wrong zone executed ",a.practice.history.back().result," ",before," -> ",a.sbp)
	a.order("reevaluar")
	if a.loop26.delegated.back().review=="pendiente" or a.practice.history.back().check=="": quit(10); return
	a.act("end")
	a.act("reset")
	if x.width!=0. or x.opening or x.sliding: quit(11); return
	await start(0)
	s.act("check")
	perform("cpr")
	s.step(.25)
	if s.chest.depth<.03: quit(12); return
	s.act("halt")
	s.step(.5)
	if s.chest.depth>.001: quit(13); return
	s.act("iv")
	s.act("0")
	s.act("0")
	s.step(.02)
	drag(false)
	s.act("0")
	if not is_instance_valid(s.kit.attempt) or s.m.placed.has("iv") or s.m.disruption<=0.: quit(14); return
	perform("iv")
	if is_instance_valid(s.kit.attempt) or not s.m.placed.has("iv"): quit(15); return
	await start(2)
	s.act("check")
	perform("pads")
	s.act("clear")
	s.act("analyze")
	s.act("shock")
	if s.m.incorrect_shocks!=1 or s.m.pending or s.m.disruption<=0.: quit(17); return
	perform("iv")
	s.act("epi")
	s.act("epi")
	if s.m.incorrect_meds!=1 or s.m.meds!=1: quit(18); return
	print("DEV26 PASS closed loop, material, failed contact, correction, recoil and reassessment")
	quit()
