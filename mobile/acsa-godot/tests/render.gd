extends SceneTree
func _initialize(): call_deferred("run")
func run():
	var a=load("res://main.tscn").instantiate()
	root.add_child(a)
	await process_frame
	for place in ["ambulance","street","rain","kit","home","helicopter","hospital","team","apollo","sophia","patient","contact","face","decision","device","review","organ","muscle","bone","vessel","timeline","study"]:
		var index=a.CASES.find_custom(func(item): return item.environment==("street" if place=="rain" else place))
		a.choose(index)
		a.act("start")
		a.act("monitor")
		preload("res://tests/respond.gd").complete(a)
		if place in ["organ","muscle","vessel","bone"]: a.act("layer_"+place)
		if place in ["rain","kit","home","hospital","helicopter","street","ambulance"]: a.view_cycle()
		if place=="rain": a.toggle_rain()
		if place=="kit": a.view_cycle()
		if place=="timeline":
			a.act("scene")
			a.act("x")
			a.act("end")
			a.act("timeline")
		if place in ["team","apollo","sophia"]:
			a.overview()
			for step in ["team","apollo","sophia"].find(place)+1: a.team_view()
		if place=="patient": a.close_view()
		if place in ["contact","decision","device","review"]:
			a.act("Torniquete")
			a.act("Pierna")
			if place=="decision":
				a.act("pick1")
			else:
				preload("res://tests/respond.gd").complete(a)
				for k in 80: a.update_team(.033)
				a.applied.advance(a,4.)
				if place in ["device","review"]:
					for k in 12: a.tick()
					for k in 80: a.update_team(.033)
					a.anatomy("bio_leg")
					if place=="review":
						a.act("reeval")
						a.act("end")
		if place=="study":
			a.act("end")
			a.act("quiz")
			a.act("quiz1")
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
