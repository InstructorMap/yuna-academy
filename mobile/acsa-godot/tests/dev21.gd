extends SceneTree
const R=preload("res://tests/respond.gd")
var a
func _initialize(): call_deferred("run")
func start(i):
	if a.mode=="running": a.act("end")
	if a.mode=="done": a.act("reset")
	a.choose(i)
	a.act("start")
func advance(n):
	for i in n: a.tick()
func use_tool(tool,site=0,force=0):
	a.act(tool)
	a.act("Pierna")
	R.complete(a,[0,site,force,0,0])
	advance(12)
func run():
	a=load("res://main.tscn").instantiate()
	root.add_child(a)
	await process_frame
	a.set_process(false)
	a.voice=false
	var t=a.trauma
	start(47)
	a.act("secondary")
	if not t.fracture or a.loss_active or not "deformado" in a.status.text: quit(1); return
	a.order("trauma")
	await process_frame
	if not a.tissue.visible or a.tissue.section.get_child_count()<5: quit(2); return
	a.act("skin")
	a.act("rotate_section")
	a.act("back")
	advance(120)
	var v=a.cardio.volume
	var bp=a.sbp
	a.act("pause")
	a.tick()
	if v!=a.cardio.volume: quit(3); return
	a.act("resume")
	use_tool("Torniquete")
	if a.practice.history.back().effective or a.cardio.volume>=v or t.restriction==0: quit(4); return
	advance(228)
	print("DEV21 closed 360 ",[a.cardio.volume,a.sbp,a.hr,a.cardio.delivery])
	if a.sbp>=bp or absf(a.cardio.lost-t.concealed)>.0001 or t.restriction>0.: quit(5); return
	start(1)
	advance(48)
	use_tool("Compresión")
	var ext=a.cardio.external_loss
	if a.loss_active or ext<=0. or t.load_index<.8: quit(6); return
	print("DEV21 mixed 60 ",[a.cardio.volume,a.sbp,a.hr,a.cardio.delivery])
	advance(300)
	print("DEV21 mixed 360 ",[a.cardio.volume,a.sbp,a.hr,a.cardio.delivery])
	if ext!=a.cardio.external_loss or absf(a.cardio.lost-t.concealed-ext)>.0001: quit(7); return
	use_tool("Vendaje",0,2)
	a.order("pulso distal")
	if not "debilitado" in a.status.text: quit(8); return
	use_tool("Vendaje")
	if t.restriction!=0.: quit(9); return
	start(2)
	use_tool("Torniquete",2)
	if not a.loss_active: quit(10); return
	use_tool("Torniquete",0,1)
	if not a.loss_active: quit(11); return
	use_tool("Torniquete")
	if a.loss_active or not t.band or t.seconds<2: quit(12); return
	a.act("distal")
	a.act("end")
	if not "posterior registrado" in a.review.text: quit(13); return
	start(46)
	if not t.tear or t.fracture or t.concealed!=0 or t.restriction>0.: quit(14); return
	a.act("end")
	a.act("reset")
	a.act("switch_mode")
	start(47)
	a.act("trauma")
	if a.tissue.visible: quit(15); return
	print("DEV21 PASS fracture, independent losses, pressure, distal, exam")
	quit()
