extends SceneTree
func _initialize(): call_deferred("run")
func run():
	var a=load("res://main.tscn").instantiate()
	root.add_child(a)
	await process_frame
	for place in ["ambulance","street","home","helicopter","hospital","team","patient","contact","face"]:
		var index=a.CASES.find_custom(func(item): return item.environment==place)
		a.choose(index)
		a.act("start")
		a.act("monitor")
		if place=="team": a.team_view()
		if place=="patient": a.close_view()
		if place=="contact":
			a.act("Compresión")
			a.act("Pierna")
			for k in 80: a.update_team(.033)
		if place=="face":
			a.camera.position=Vector3(.17,1.514,-.484)
			a.camera.look_at(a.zone_pos.talk)
		for i in 3: await process_frame
		await RenderingServer.frame_post_draw
		var err=root.get_texture().get_image().save_png(OS.get_environment("SHOT").replace("crew.png",place+".png"))
		if err: quit(err); return
		a.act("end")
		a.act("reset")
	quit()
