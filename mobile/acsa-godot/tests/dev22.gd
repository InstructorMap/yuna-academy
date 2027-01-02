extends SceneTree
const R=preload("res://tests/respond.gd")
var a
func _initialize(): call_deferred("run")
func start(i):
	if a.mode=="running": a.act("end")
	if a.mode=="done": a.act("reset")
	a.choose(i)
	a.act("start")
func advance(seconds):
	for j in seconds: a.tick()
func assess():
	for id in ["d","nx_voice","nx_move","nx_touch"]: a.act(id)
	if a.neuro.motor<6: a.act("nx_stim")
	a.act("nx_score")
func run():
	a=load("res://main.tscn").instantiate()
	root.add_child(a)
	await process_frame
	a.voice=false
	a.set_process(false)
	var n=a.neuro
	start(20)
	a.act("d")
	a.act("nx_score")
	if a.menu=="score": quit(1); return
	assess()
	if a.menu!="score" or not n.focus or not "izquierdo" in str(n.notes): quit(2); return
	for token in ["alerta","cuatro","cinco","seis"]: a.order(token)
	if not "4/4" in a.status.text: quit(3); return
	start(21)
	assess()
	for id in ["A","4","no evaluable","6"]: a.order(id)
	if not "sin total" in a.status.text or not "4/4" in a.status.text: quit(4); return
	start(22)
	a.act("talk")
	if a.phrase(a.status.text)!=["nconf"]: quit(5); return
	a.order("pupilas")
	a.act("nx_left")
	n.animate(.5)
	if n.diam(0)>=3. or n.diam(1)>=3.: quit(6); return
	advance(360)
	print("DEV22 TBI 360 ",n.signature()," ",n.findings())
	a.act("nx_right")
	n.animate(.5)
	if n.diam(0)<5. or n.diam(1)>2.: quit(7); return
	a.act("pause")
	var score=n.signature()
	a.tick()
	if a.neuro_panel.visible or n.signature()!=score: quit(8); return
	a.act("resume")
	assess()
	if n.snapshot.size()!=4 or not n.stimulus: quit(9); return
	advance(200)
	for id in ["D","2","2","4"]: a.act("ns_"+id)
	if not score in n.records[0]: quit(10); return
	a.act("location")
	if "Daniel ·" in a.status.text or a.phrase(a.status.text)==["loc22"]: quit(11); return
	a.act("end")
	if not "Luz OD" in a.review.text or not "craneoencefálico" in a.review.text: quit(12); return
	start(10)
	advance(360)
	var before=n.grade
	print("DEV22 disnea ",n.signature())
	a.act("o2")
	R.complete(a)
	a.act("bag")
	R.complete(a)
	advance(105)
	print("DEV22 soporte ",n.signature())
	if before<=n.grade: quit(13); return
	start(1)
	advance(360)
	before=n.grade
	print("DEV22 mixta ",n.signature())
	start(1)
	advance(48)
	a.act("Compresión")
	a.act("Pierna")
	R.complete(a)
	advance(312)
	print("DEV22 compresión ",n.signature())
	if before<=n.grade: quit(14); return
	a.act("end")
	a.act("reset")
	a.act("switch_mode")
	start(22)
	assess()
	for id in ["A","4","5","6"]: a.act("ns_"+id)
	if a.status.text!="Valoración registrada." or "4/4" in n.records[0]: quit(15); return
	if ResourceLoader.exists("res://voice/hello.wav"):
		for k in n.LINES:
			if not ResourceLoader.exists("res://voice/"+k+".wav"): quit(16); return
	print("DEV22 PASS serial GCS, NT, AVDI, hypoxia, perfusion, reflexes, voice, exam")
	quit()
