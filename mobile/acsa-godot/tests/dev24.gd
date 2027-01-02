extends "res://tests/dev23.gd"
func run():
	a=load("res://main.tscn").instantiate()
	root.add_child(a)
	await process_frame
	a.voice=false
	a.set_process(false)
	if not a.motion.dermis: quit(1); return
	await start(0)
	s.act("check")
	s.act("call")
	perform("cpr")
	perform("bag")
	var peak=0.
	for i in 150:
		s.step(.04)
		if s.care.errors.size()!=4: quit(2); return
		var operator=a.crew.Apollo
		for arm in 2:
			var joint=operator.elbows[arm].get_bone_idx()
			var elbow=operator.to_global(operator.rig.get_bone_global_pose(joint).origin)
			if elbow.y<s.care.targets["Apollo"+str(arm)].y+.12: quit(9); return
		for e in s.care.errors.values(): peak=maxf(peak,e)
	print("peak ",peak)
	perform("tube")
	s.step(.1)
	if s.care.errors.size()!=4 or s.care.errors.values().max()>.006 or peak>.006: quit(3); return
	perform("pads")
	s.act("clear")
	s.step(.1)
	if not s.care.errors.is_empty(): quit(4); return
	s.act("exit")
	var r=preload("res://tests/respond.gd")
	a.choose(10)
	a.act("start")
	for i in 300: a.tick()
	for id in ["o2","bag","monitor","cuff"]:
		a.act(id)
		r.complete(a)
	a._process(.02)
	if a.bedside.placed.size()!=4 or a.caregivers.errors.size()!=2 or a.elapsed!=300: quit(5); return
	a.act("bedside")
	a.act("pause")
	var old=a.bedside.bulb.scale
	a._process(.4)
	if a.bedside.bulb.scale!=old: quit(6); return
	a.act("resume")
	a.act("bag_off")
	a.act("o2_off")
	if a.bedside.placed.size()!=2: quit(7); return
	a.act("end")
	a.act("reset")
	if a.bedside.placed.size(): quit(8); return
	print("DEV24 PASS IK, clearance, case equipment, pause, removal and reset")
	quit()
