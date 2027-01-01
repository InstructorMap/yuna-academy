extends SceneTree
func _initialize(): call_deferred("run")
func run():
	var a=load("res://main.tscn").instantiate()
	root.add_child(a)
	await process_frame
	a.voice=false
	a.choose(0)
	a.act("start")
	var t=a.atlas
	a.act("layer_organ")
	await process_frame
	if t.parts.size()!=66 or t.source_count!=1882 or t.lungs.size()!=2 or t.triangles<800000: quit(1); return
	print("Atlas ",t.source_count," elements ",t.triangles," triangles")
	var before=t.heart.scale
	t.update(a,.12)
	if before==t.heart.scale: quit(2); return
	for j in 2: a.act("atlas_region")
	t.pick(a,a.camera.unproject_position(t.heart.global_position))
	if t.selection==null: quit(3); return
	print("Selected ",a.status.text)
	a.act("atlas_solo")
	if not t.solo or t.parts.filter(func(n):return n.visible).size()!=1: quit(4); return
	var start=a.camera.position
	a.act("atlas_turn")
	if a.camera.position.is_equal_approx(start): quit(5); return
	a.act("atlas_solo")
	for id in ["bone","muscle","vessel","tissue"]:
		a.act("layer_"+id)
		if t.selection or not t.visible or t.active_layer!=id: quit(6); return
	var patch=t.parts.filter(func(n):return n.get_meta("role")=="patch")[0]
	if not patch.visible: quit(7); return
	a.act("atlas_window")
	if patch.visible: quit(8); return
	a.act("back")
	if t.visible or t.credit.visible or a.evidence.size() or a.menu!="anatomy": quit(9); return
	a.act("layer_vessel")
	a.act("pause")
	if t.visible or a.mode!="paused": quit(10); return
	a.act("resume")
	a.act("layer_organ")
	a.act("end")
	if t.visible or a.campus.turns[0].p_evidence.primary_count: quit(11); return
	a.act("reset")
	a.act("switch_mode")
	a.act("start")
	a.act("layer_tissue")
	if t.visible: quit(12); return
	print("DEV19 PASS picking, isolation, tissue, rotation, pause, exam, clinical separation")
	quit()
