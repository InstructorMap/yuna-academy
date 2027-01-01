extends SceneTree
func _initialize(): call_deferred("check")
func check():
	var a=load("res://main.tscn").instantiate()
	root.add_child(a)
	await process_frame
	a.voice=false
	if a.graphics!=2 or not a.key_light.directional_shadow_blend_splits or root.msaa_3d!=Viewport.MSAA_4X: quit(1); return
	if not is_zero_approx(root.mesh_lod_threshold) or a.fine_detail.get_child_count()!=2: quit(2); return
	for place in a.PLACES:
		a.choose(a.CASES.find_custom(func(c):return c.environment==place))
		a.act("start")
		if a.graphics!=2 or root.scaling_3d_scale!=1. or not a.fine_detail.is_visible_in_tree(): quit(3); return
		for i in [1,0,2]:
			a.graphics_button.pressed.emit()
			a.team_view()
			if a.graphics!=i or a.key_light.directional_shadow_blend_splits!=(i==2): quit(4); return
			if not a.crew.Apollo.visible or not a.crew.Sophia.visible or not a.human.visible: quit(5); return
		a.act("end")
		a.act("reset")
	print("ULTRA PASS 5 environments, manual profiles, tutor visibility")
	quit()
