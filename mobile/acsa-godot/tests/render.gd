extends SceneTree
func _initialize(): call_deferred("run")
func run():
	var a=load("res://main.tscn").instantiate()
	root.add_child(a)
	await process_frame
	a.choose(0)
	a.act("start")
	a.act("monitor")
	for i in 5: await process_frame
	await RenderingServer.frame_post_draw
	var err=root.get_texture().get_image().save_png(OS.get_environment("SHOT"))
	a.act("evaluate")
	a.act("primary")
	await process_frame
	await RenderingServer.frame_post_draw
	root.get_texture().get_image().save_png(OS.get_environment("SHOT").replace("crew.png","team.png"))
	quit(err)
