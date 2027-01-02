extends SceneTree
var a
func _initialize(): call_deferred("run")
func start(i):
	if a.mode=="running":
		a.act("end")
		a.act("reset")
	a.choose(i)
	a.act("start")
func photo(label):
	for j in 4: await process_frame
	await RenderingServer.frame_post_draw
	if a.menu=="lights" and (not a.neuro_panel.visible or a.neuro_panel.size.y<230): quit(2); return
	if root.get_texture().get_image().save_png(OS.get_environment("OUT")+"/"+label+".png")!=OK: quit(1)
func face():
	a.act("nx_face")
	for j in 12:
		a.motion.breathe(.55,true,.42,0.,0.)
		a.motion.expression(.04,true,a.neuro.grade/7.,0.,a.neuro.pain,a.neuro)
func run():
	a=load("res://main.tscn").instantiate()
	root.add_child(a)
	await process_frame
	a.voice=false
	a.set_process(false)
	start(47)
	face()
	a.act("nx_pain")
	await photo("01-dolor")
	start(20)
	for id in ["d","nx_voice","nx_move","nx_touch"]: a.act(id)
	await photo("02-lateralidad")
	start(21)
	for id in ["d","nx_voice","nx_move","nx_score","ns_A","ns_4","ns_NE","ns_6"]: a.act(id)
	await photo("03-lenguaje")
	start(22)
	for id in ["d","nx_voice","nx_move","lights","nx_left"]: a.act(id)
	a.neuro.animate(.6)
	await photo("04-inicial")
	for j in 360: a.tick()
	for id in ["d","nx_voice","nx_move","nx_stim","lights","nx_right"]: a.act(id)
	a.neuro.animate(.6)
	await photo("05-pupilas")
	a.act("neuro")
	a.act("nx_score")
	await photo("06-avdi")
	for id in ["ns_D","ns_2","ns_2","ns_5"]: a.act(id)
	await photo("07-glasgow")
	start(10)
	for j in 360: a.tick()
	for id in ["d","nx_voice","nx_move","nx_stim"]: a.act(id)
	await photo("08-disnea")
	quit()
