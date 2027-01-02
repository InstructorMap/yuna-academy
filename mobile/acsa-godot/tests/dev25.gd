extends "res://tests/dev22.gd"
func run():
	a=load("res://main.tscn").instantiate()
	root.add_child(a)
	await process_frame
	a.voice=false
	a.set_process(false)
	start(22)
	var m=a.motion
	var n=a.neuro
	if not m.iris or not m.dermis or m.skin_face.get_blend_shape_count()!=4: quit(1); return
	var eye_mesh=a.human.find_children("*high-poly*","MeshInstance3D",true,false)[0]
	var sides=eye_mesh.mesh.surface_get_arrays(0)[Mesh.ARRAY_TEX_UV2]
	var counts=[0,0]
	for v in sides: counts[int(v.x)]+=1
	if counts.min()<50: quit(2); return
	a.act("nx_face")
	a.act("nx_eyes")
	a.act("nx_left")
	for i in 12: a._process(.035)
	if not m.eye_exam or a.neuro_panel.visible or n.flash<.99 or m.iris.get_shader_parameter("lamp")!=Vector2(0,1): quit(3); return
	var normal=m.iris.get_shader_parameter("diameters")
	if normal.x>=3. or normal.y>=3.: quit(4); return
	advance(360)
	var score=n.signature()
	a.act("nx_right")
	for i in 12: a._process(.035)
	var diam=m.iris.get_shader_parameter("diameters")
	print("OD OI ",normal," -> ",diam," meshes ",counts)
	if diam.x<5. or diam.y>2. or m.closure!=0. or n.signature()!=score: quit(5); return
	a.act("nx_face")
	a._process(.03)
	if m.eye_exam or n.light!=-1 or n.flash!=0. or m.closure<.95: quit(6); return
	a.act("nx_profile")
	for t in a.crew.values():
		if t.face_driver.concern<=0.: quit(7); return
		t.motion(.06,true,false,.9)
		if t.face_driver.articulation.x<.5: quit(8); return
	a.act("pause")
	var prev=[m.closure,m.clock,m.affect]
	a._process(.4)
	if prev!=[m.closure,m.clock,m.affect]: quit(9); return
	a.act("end")
	a.act("reset")
	if m.closure!=0. or m.affect!=Vector3.ZERO or m.visual_state!=Vector3.ZERO: quit(10); return
	start(10)
	advance(360)
	for i in 40: a._process(.02)
	if m.visual_state.y<=.1: quit(11); return
	print("DEV25 PASS bilateral pupils, facial response, inspection, pause, reset, low oxygen and tutor expression")
	quit()
