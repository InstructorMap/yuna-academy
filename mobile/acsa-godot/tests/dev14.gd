extends SceneTree
func _initialize(): call_deferred("run")
func run():
	var a=load("res://main.tscn").instantiate()
	root.add_child(a)
	await process_frame
	a.voice=false
	a.act("start")
	var rig=a.motion
	var hits=[0,0,0,0]
	for m in a.human.find_children("*","MeshInstance3D",true,false):
		for i in m.mesh.get_surface_count():
			var data=m.mesh.surface_get_arrays(i)
			var bones=data[Mesh.ARRAY_BONES]
			var weights=data[Mesh.ARRAY_WEIGHTS]
			for j in bones.size():
				if bones[j]>=22 and weights[j]>.01: hits[bones[j]-22]+=1
	print("Weighted controls ",hits)
	if hits.min()<=0: quit(1); return
	rig.breathe(.39*TAU,true,1.,0.,0.)
	if (rig.frame.basis*rig.get_bone_pose_position(22)).x>=0. or (rig.frame.basis*rig.get_bone_pose_position(23)).x<=0.: quit(2); return
	if rig.get_bone_pose_position(24).length()<.003: quit(3); return
	rig.breathe(PI,false,1.,0.,0.)
	for i in [1,2,22,23,24,25]:
		if not rig.get_bone_pose_position(i).is_zero_approx(): quit(4); return
	for who in a.crew:
		var m=a.crew[who]
		var f=m.face_driver
		if not f.material or not f.material.get_shader_parameter("portrait"): quit(5); return
		f.update(.1,f.next_blink+.074,Vector3.LEFT,false,0.,0.)
		if f.blink<.99 or f.gaze.x>=0.: quit(6); return
		f.update(.2,f.next_blink+.27,Vector3.RIGHT,true,.7,.4)
		if f.blink>.01 or f.gaze.x<=0. or f.focus<.5 or f.material.get_shader_parameter("speech_pose").x<.6: quit(7); return
	var curve=[[0,0],[255,102],[0,0]]
	if not a.sample_track(curve,.01).is_equal_approx(Vector2(.5,.2)): quit(8); return
	if not a.sample_track(curve,.06).is_zero_approx(): quit(9); return
	if ResourceLoader.exists("res://voice/apollomonitor.wav"):
		a.voice=true
		a.clips=["apollomonitor"]
		a.next_clip()
		if a.track_bank.size()<223 or a.current_track.is_empty(): quit(10); return
		for name in a.track_bank:
			var wav=load("res://voice/"+name+".wav")
			if not wav or absf((a.track_bank[name].size()-1)*.02-wav.get_length())>.03: quit(11); return
		var peak=0.
		for k in a.current_track: peak=maxf(peak,k[0]/255.)
		print("Recorded speech peak ",peak," curves ",a.track_bank.size())
		if peak<.25: quit(11); return
		a.speech.stop()
		a.voice=false
	a._process(.04)
	a.act("pause")
	var frozen=[a.phase,rig.clock,rig.get_bone_pose(1),a.crew.Apollo.clock,a.cable.end_point.y]
	a._process(.45)
	if frozen!=[a.phase,rig.clock,rig.get_bone_pose(1),a.crew.Apollo.clock,a.cable.end_point.y]: quit(12); return
	a.act("resume")
	a._process(.04)
	if rig.clock<=frozen[1]: quit(13); return
	a.act("end")
	a.act("reset")
	if rig.clock!=0. or a.phase!=0. or not rig.get_bone_pose(24).is_equal_approx(Transform3D.IDENTITY): quit(14); return
	print("DEV14 PASS gaze blink speech breathing pause reset")
	quit()
