extends SceneTree
func _initialize(): call_deferred("run")
func run():
	var a=load("res://main.tscn").instantiate()
	root.add_child(a)
	await process_frame
	var rig=a.motion
	if not a.bleeding.mesh is ArrayMesh: quit(7); return
	print("Attached ",rig.attached)
	if rig.attached!=7 or rig.get_bone_count()!=26 or rig.find_bone("LocalPressure")!=21: quit(1); return
	var count=0
	for m in a.human.find_children("*","MeshInstance3D",true,false):
		if m.skin==null: continue
		if m.get_node(m.skeleton)!=rig: quit(2); return
		for i in m.mesh.get_surface_count():
			var data=m.mesh.surface_get_arrays(i)
			var w=data[Mesh.ARRAY_WEIGHTS]
			for j in range(0,w.size(),4):
				if w[j]<0 or absf(w[j]+w[j+1]+w[j+2]+w[j+3]-1.)>.001: print(m.name,w.slice(j,j+4))
				if absf(w[j]+w[j+1]+w[j+2]+w[j+3]-1.)>.001 or w[j]<0: quit(3); return
				count+=1
	rig.pose(1.,1.)
	if rig.get_bone_pose_position(1).length()<.011 or rig.get_bone_pose_rotation(3).get_angle()<.07: quit(4); return
	rig.pose(0.,0.)
	if not rig.get_bone_pose(3).is_equal_approx(Transform3D.IDENTITY): quit(5); return
	for i in [1,2,3]:
		if a.props.get_child(-i).mesh.get_surface_count()!=1: quit(6); return
	print("DEV9 PASS ",count," vertices")
	quit()
