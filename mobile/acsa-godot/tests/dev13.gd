extends SceneTree
func _initialize(): call_deferred("run")
func run():
	var a=load("res://main.tscn").instantiate()
	root.add_child(a)
	await process_frame
	for who in ["Apollo","Sophia"]:
		var m=a.crew[who]
		if m.digit_bones.size()!=10 or m.rig.get_bone_count()!=(36 if who=="Apollo" else 37): quit(1); return
		var meshes=m.find_children("*","MeshInstance3D",true,false)
		if meshes.is_empty(): quit(2); return
		var mesh=meshes[0]
		if mesh.get_node(mesh.skeleton)!=m.rig or not mesh.skin: quit(3); return
		var textured=false
		for i in mesh.mesh.get_surface_count():
			var mat=mesh.mesh.surface_get_material(i)
			if mat and mat.albedo_texture: textured=true
		if not textured: quit(4); return
		m.motion(.03,true,false,.9)
		for key in ["Head","Jaw","FingerL1","TipR2"]:
			if m.rig.get_bone_pose_rotation(m.rig.find_bone(key)).get_angle()<.01: quit(5); return
		print(who," bones ",m.rig.get_bone_count()," surfaces ",mesh.mesh.get_surface_count())
	print("DEV13 PASS")
	quit()
