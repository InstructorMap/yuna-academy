extends SceneTree
func _initialize(): call_deferred("run")
func run():
	var a=load("res://main.tscn").instantiate()
	root.add_child(a)
	await process_frame
	a.voice=false
	var worst=0.
	for who in ["Apollo","Sophia"]:
		for site in ["Pierna","Brazo"]:
			for material in ["Compresión","Torniquete","Vendaje"]:
				a.act("start")
				a.actor=who
				a.act(material)
				a.act(site)
				preload("res://tests/respond.gd").complete(a)
				var m=a.crew[who]
				for k in 82: a.update_team(.033)
				if a.remaining!=12 or m.travel<1.: quit(1); return
				for i in 2:
					var h=m.hands[i]
					var center=m.to_global(m.rig.get_bone_global_pose(h.get_bone_idx())*Vector3(0,-.055,0))
					var aim=a.applied.aim
					var expected=aim+Vector3(.023,.046,(1 if i else -1)*(.048 if material=="Compresión" else .071))
					if material!="Compresión":
						expected.x+=.021*sin(m.clock*3.+PI*i)
						expected.y+=.02*(1.+cos(m.clock*3.+PI*i))
					worst=maxf(worst,center.distance_to(expected))
				a.act("pause")
				a.update_team(.33)
				if m.travel!=1.: quit(2); return
				a.act("resume")
				for i in 12: a.tick()
				if a.remaining!=0: quit(3); return
				a.act("end")
				a.act("reset")
				a.update_team(.033)
				if m.position.distance_to(m.base_pos)>.001: quit(4); return
	print("DEV10 24 hand targets max residual m ",worst)
	if worst>.006: quit(5); return
	print("DEV10 PASS")
	quit()
