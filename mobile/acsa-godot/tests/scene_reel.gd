extends SceneTree
func _initialize(): call_deferred("run")
func run():
	var a=load("res://main.tscn").instantiate()
	root.add_child(a)
	await process_frame
	a.voice=false
	a.hud.visible=false
	a.set_process(false)
	var out=OS.get_environment("REEL")
	var frame=0
	var dt=1./20.
	for place in ["ambulance","home","hospital","helicopter","street","equipment"]:
		var index=a.CASES.find_custom(func(item): return item.environment==place)
		a.choose(index)
		a.act("start")
		a.act("monitor")
		preload("res://tests/respond.gd").complete(a)
		a.room.set_process(false)
		a.cable.set_physics_process(false)
		a.drape.set_physics_process(false)
		a.overview()
		a.view_cycle()
		if place=="equipment": a.view_cycle()
		if place=="street": a.toggle_rain()
		var origin=a.camera.transform
		var forward=-origin.basis.z
		var goal=origin.origin+forward*(.61 if place=="equipment" else 3.)
		for j in 40:
			var t=smoothstep(0.,39.,float(j))
			a.camera.position=origin.origin+origin.basis.x*(t-.5)*(.15 if place=="equipment" else .48)+forward*t*(.07 if place=="equipment" else .36)
			a.camera.look_at(goal)
			a.room._process(dt)
			a._process(dt)
			for k in 3:
				a.cable._physics_process(dt/3.)
				a.drape._physics_process(dt/3.)
			await RenderingServer.frame_post_draw
			if root.get_texture().get_image().save_png(out+"/%04d.png"%frame)!=OK: quit(3); return
			frame+=1
		a.act("end")
		a.act("reset")
	print("SCENES ",frame)
	quit()
