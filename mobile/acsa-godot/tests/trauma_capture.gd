extends SceneTree
const R=preload("res://tests/respond.gd")
var a
func _initialize(): call_deferred("run")
func photo(label):
	for i in 4: await process_frame
	await RenderingServer.frame_post_draw
	if a.menu=="trauma" and (not a.tissue.visible or a.tissue.port.size.x<300): quit(2); return
	if root.get_texture().get_image().save_png(OS.get_environment("OUT")+"/"+label+".png")!=OK: quit(1)
func start(i):
	if a.mode=="running": a.act("end"); a.act("reset")
	a.choose(i)
	a.act("start")
func advance(n):
	for j in n: a.tick()
func apply_tool(tool):
	a.act(tool)
	a.act("Pierna")
	R.complete(a)
	for i in 11:
		for k in 12:
			a.applied.advance(a,1./12.)
			a.update_team(1./12.)
		a.tick()
func run():
	a=load("res://main.tscn").instantiate()
	root.add_child(a)
	await process_frame
	a.set_process(false)
	a.voice=false
	start(2)
	a.act("trauma")
	a.act("skin")
	await photo("01-herida")
	a.act("back")
	apply_tool("Torniquete")
	await photo("02-colocacion")
	a.tick()
	a.act("trauma")
	if a.tissue.shell: a.act("skin")
	a.act("distal")
	await photo("03-torniquete")
	start(1)
	advance(48)
	apply_tool("Compresión")
	a.tick()
	a.act("trauma")
	await photo("04-compresion")
	advance(300)
	await photo("05-mixta")
	start(46)
	a.act("trauma")
	await photo("06-musculo")
	start(47)
	advance(360)
	a.act("trauma")
	await photo("07-fractura")
	a.act("flow")
	await photo("08-circulacion")
	quit()
