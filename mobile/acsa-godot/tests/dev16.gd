extends SceneTree
const R=preload("res://tests/respond.gd")
class LabDouble extends "res://lab.gd":
	var stored=[]
	var opens=[]
	var fail_at=1
	var close_ok=false
	func call_lab(_token,data):
		match data.action:
			"start":
				opens.append(data.scenario)
				stored=[]
				return {"id":"session"}
			"turn":
				stored.append({"case_second":data.second,"answer":data.answer,"agent":data.agent,"question":data.question,"topic":data.topic})
				if stored.size()==fail_at:
					fail_at=-1
					return {}
				return {"id":"saved"}
			"history_turns": return {"turns":stored}
			"close": return {"ok":close_ok}
		return {}
func _initialize(): call_deferred("run")
func maneuver(a,kind,answers):
	a.act(kind)
	a.act("Pierna")
	R.complete(a,answers)
	for i in 12: a.tick()
func run():
	var a=load("res://main.tscn").instantiate()
	root.add_child(a)
	await process_frame
	a.voice=false
	a.choose(0)
	a.act("start")
	a.order("Daniel, ¿dónde te duele?")
	if not a.evidence.has("location") or a.evidence.has("radiation"): quit(1); return
	a.order("¿Se irradia?")
	if not a.evidence.has("radiation"): quit(2); return
	a.order("Sophia, compresión en pierna y brazo")
	if a.menu=="site": quit(3); return
	a.order("Sophia, hacé compresión en la pierna")
	a.order("Sí")
	if a.menu!="reason" or a.practice.site!="Pierna" or a.practice.speaker!="Sophia": quit(4); return
	a.listening=true
	var keys=a.phrase(a.practice.prompt())
	a.listening=false
	if keys.size()!=7 or keys[0]!="sophiawhy": quit(5); return
	a.order("Repetí la pregunta")
	if a.practice.answers.size(): quit(6); return
	for j in 5:
		a.order(a.practice.rows[j][1])
	if a.remaining!=12: quit(7); return
	for i in 12: a.tick()
	if a.loss_active or not a.practice.held: quit(8); return
	maneuver(a,"Vendaje",[0,0,1,0,0])
	if not a.loss_active or a.practice.held or a.stopped_at!=-1 or not a.clinical.compression_released: quit(9); return
	if a.case_delay!=12 or not a.bleeding.visible: quit(10); return
	a.act("monitor")
	R.complete(a)
	for i in 30: a.tick()
	a.order("comparar signos")
	if not "Δ 30 s" in a.status.text: quit(11); return
	a.order("Apollo, usá el tensiómetro")
	if a.practice.current!="Manguito": quit(21); return
	R.complete(a,[0,1,0,0,0])
	if "pressure" in a.evidence or "no validada" not in a.status.text: quit(22); return
	a.act("cuff")
	R.complete(a)
	if not a.evidence.has("pressure") or not a.monitoring: quit(23); return
	a.act("explain")
	a.order("NOTA_PRIVADA")
	a.act("handover")
	a.act("end")
	if "NOTA_PRIVADA" in str(a.lab.turns) or not "Resangrado" in a.review.text: quit(12); return
	print("DEV16 before and after ",a.practice.history[0].result," / ",a.practice.history[1].result)
	var mock=LabDouble.new()
	root.add_child(mock)
	mock.scenario=a.lab.scenario
	mock.turns=a.lab.turns.duplicate(true)
	await mock.upload("fake")
	if mock.complete or mock.stored.size()!=1: quit(13); return
	await mock.upload("fake")
	if mock.complete or mock.stored.size()!=mock.turns.size(): quit(14); return
	mock.close_ok=true
	await mock.upload("fake")
	if not mock.complete or mock.opens!=["hemorrhage-1"]: quit(15); return
	mock.reset_upload()
	mock.turns.clear()
	for i in 104: mock.turns.append(a.lab.turns[0].duplicate())
	await mock.upload("fake")
	if not mock.complete or mock.opens.size()!=3 or mock.offset!=104: quit(16); return
	a.act("reset")
	for j in 50:
		a.choose(j)
		if a.lab.scenario!=a.study.id or a.clinical.samples.size() or not a.lab.turns.is_empty(): quit(17); return
	a.choose(-1)
	if a.lab.scenario!="daniel-trauma-v1": quit(18); return
	a.act("start")
	a.lesson.strain=.61
	a.clinical.step(a)
	a.lesson.strain=.9
	a.clinical.step(a)
	if a.clinical.transitions.size()!=2: quit(19); return
	if ResourceLoader.exists("res://voice/apollomonitor.wav"):
		for key in keys:
			if not ResourceLoader.exists("res://voice/"+key+".wav"): quit(20); return
	print("DEV16 PASS clinical consequences, speech, trends, 50 scenarios and simulated Neural Lab retries")
	quit()
