extends SceneTree
# Deterministic in-engine capture. Step the same rig from recorded PCM at 24 fps.
func _initialize(): call_deferred("run")
func run():
	var a=load("res://main.tscn").instantiate()
	root.add_child(a)
	await process_frame
	a.voice=false
	a.act("start")
	a.set_process(false)
	a.hud.visible=false
	var out=OS.get_environment("REEL")
	var bank=JSON.parse_string(FileAccess.get_file_as_string("res://voice/mouth.bin"))
	var frame=0
	var dt=1./24.
	for who in ["Apollo","Sophia","Daniel"]:
		var key={"Apollo":"apollomonitor","Sophia":"sophiaask","Daniel":"hello"}[who]
		var wav=load("res://voice/"+key+".wav")
		if not wav: quit(1); return
		if DirAccess.copy_absolute(ProjectSettings.globalize_path("res://voice/"+key+".wav"),out+"/"+who+".wav")!=OK: quit(2); return
		a.overview()
		if who=="Daniel":
			a.camera.position=Vector3(.24,1.51,-.30)
			a.camera.look_at(Vector3(-.05,1.116,-.689))
		else:
			for k in (2 if who=="Apollo" else 3): a.team_view()
			a.crew[who].face_driver.next_blink=a.crew[who].clock+.84
		var frames=maxi(48,ceili(24.*(wav.get_length()+.25)))
		print("REEL ",who," ",frames)
		var level=0.
		for k in frames:
			var sample=a.sample_track(bank[key],k*dt)
			var v=sample.x
			level=lerpf(level,v,1.-exp(-dt*(36. if v>level else 22.)))
			a.rounding=lerpf(a.rounding,sample.y,1.-exp(-dt*18.))
			for name in a.crew: a.crew[name].motion(dt,who==name,false,level if who==name else 0.)
			var patient=level if who=="Daniel" else 0.
			a.phase+=dt*a.breath_rate*TAU/60.
			a.motion.breathe(a.phase,a.breath_rate>0.,a.lesson.effort,patient,a.rounding)
			a.motion.expression(dt,true,a.stress(),patient,a.lesson.discomfort)
			await RenderingServer.frame_post_draw
			if root.get_texture().get_image().save_png(out+"/%04d.png"%frame)!=OK: quit(3); return
			frame+=1
	quit()
