extends SceneTree
func _initialize(): call_deferred("run")
func run():
	var a=load("res://main.tscn").instantiate()
	root.add_child(a)
	await process_frame
	a.voice=false
	if a.finishes.size()!=9 or not a.finishes[1].normal_texture: quit(1); return
	var anchor=a.zone_pos.duplicate()
	for place in ["ambulance","home","helicopter","hospital","street"]:
		a.choose(a.CASES.find_custom(func(item):return item.environment==place))
		var room=a.room
		if room.location!=place or a.zone_pos!=anchor: quit(2); return
		var meshes=room.extra.find_children("*","MeshInstance3D",true,false)
		var tris=0
		for item in meshes:
			if item.mesh is ArrayMesh: tris+=int(item.mesh.get_faces().size()/3)
		print("DEV15 ",place," new HD meshes ",meshes.size()," batched triangles ",tris)
		if meshes.size()<2 or tris<100: quit(3); return
		a.act("start")
		var first=a.camera.transform
		a.view_cycle()
		if first.is_equal_approx(a.camera.transform): quit(4); return
		a.view_cycle()
		if a.camera.is_position_behind(a.zone_pos.monitor): quit(5); return
		a.view_cycle()
		if not first.is_equal_approx(a.camera.transform): quit(6); return
		if place=="street":
			a.toggle_rain()
			room._process(.4)
			if room.roadway.material_override!=room.wet or not room.drops.visible or not room.haze.visible: quit(7); return
			var t=room.clock
			a.act("pause")
			room._process(.5)
			if room.clock!=t: quit(8); return
			a.act("resume")
		a.set_quality(false)
		if room.extra.visible or a.weather_btn.visible or (place=="street" and room.roadway.material_override!=room.dry): quit(9); return
		a.set_quality(true)
		a.act("monitor")
		preload("res://tests/respond.gd").complete(a)
		if not a.cable.visible: quit(10); return
		for i in 90: a.cable._physics_process(.01667)
		var pts=a.cable.points
		if pts[0]!=a.cable.start or pts[16]!=a.cable.end_point: quit(11); return
		for i in 16:
			if not pts[i].is_finite() or pts[i].distance_to(pts[i+1])>.113: quit(12); return
		var frozen=pts.duplicate()
		a.act("pause")
		a.cable._physics_process(.033)
		if frozen!=pts: quit(13); return
		a.act("end")
		a.act("reset")
	print("DEV15 PASS rooms camera cable weather pause lite")
	quit()
