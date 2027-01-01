extends SceneTree
func _initialize(): call_deferred("run")
func run():
	var a=load("res://main.tscn").instantiate()
	root.add_child(a)
	await process_frame
	a.voice=false
	a.choose(0)
	a.act("start")
	var m=a.motion
	if not m.skin_face or m.skin_face.get_blend_shape_count()!=4 or m.ranges.slice(0,4).min()<.001: quit(1); return
	m.breathe(.39*TAU,true,.8,.8,.9)
	m.expression(.05,true,.1,.6,.8)
	for i in 4:
		if m.skin_face.get_blend_shape_value(i)<.01: quit(2); return
	for tutor in a.crew.values():
		var mesh=tutor.find_children("*","MeshInstance3D",true,false)[0].mesh
		print(tutor.name," portrait vertices ",mesh.surface_get_array_len(0))
		if mesh.surface_get_array_len(0)<40000: quit(3); return
	a.act("quiz")
	if a.menu=="study": quit(4); return
	a.act("end")
	var original=a.saved_review
	var receipt=a.campus.turns.duplicate(true)
	a.act("quiz")
	for i in 26:
		var j=a.study_review.offsets[i]
		a.act("quiz"+str(j))
		a.act("quiz"+str((j+1)%3))
		if a.study_review.picks[i]!=j or not "Verificación" in a.review.text: quit(5); return
		a.act("quiz_next")
	if not "26 aciertos" in a.status.text or a.study_review.index!=0: quit(6); return
	a.act("report")
	if a.review.text!=original or receipt!=a.campus.turns: quit(7); return
	a.act("reset")
	if a.study_review.picks.size(): quit(8); return
	print("DEV18 PASS tutor topology, facial correctives, 26 questions and report isolation")
	quit()
