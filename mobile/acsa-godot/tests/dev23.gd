extends SceneTree
var a
var s
func _initialize(): call_deferred("run")
func start(i,adv=true):
	if a.station: a.station.act("exit")
	a.act("station")
	s=a.station
	if adv: s.act("level")
	s.act("go"+str(i))
	await process_frame
func drag(valid=true):
	var e=InputEventScreenTouch.new()
	e.pressed=true
	e.position=a.camera.unproject_position(s.kit.target+Vector3.UP*.027+(Vector3.RIGHT*.14 if not valid else Vector3.ZERO))
	s._gui_input(e)
	e.pressed=false
	s._gui_input(e)
	s.act("place")
func perform(k,valid=true,why=0,how=0,verify=0):
	s.act(k)
	s.act(str(why))
	s.act(str(how))
	drag(valid)
	if k=="pads" and valid: drag()
	s.act(str(verify))
func run():
	a=load("res://main.tscn").instantiate()
	root.add_child(a)
	await process_frame
	a.voice=false
	a.set_process(false)
	await start(0,false)
	await process_frame
	s.act("check")
	s.act("call")
	s.act("tube")
	if s.m.tool!="": quit(1); return
	perform("cpr",false)
	if s.m.compressing: quit(2); return
	perform("cpr")
	if not s.m.compressing: quit(3); return
	perform("bag")
	perform("o2")
	s.step(20.)
	print("SVB ",s.m.beats," comp ",s.m.breaths," vent")
	if s.m.breaths!=2 or not s.m.placed.has("o2"): quit(4); return
	perform("pads")
	if not s.kit.placed.has("other"): quit(5); return
	var upper=s.kit.placed.pads
	var lateral=s.kit.placed.other
	var superior=Vector3.FORWARD
	var right=Vector3.UP.cross(superior)
	var center=s.kit.CONTACT.cpr
	if (upper.position-center).dot(right)<=0. or (lateral.position-center).dot(right)>=0. or (upper.position-lateral.position).dot(superior)<=0. or lateral.basis.y.dot(-right)<.8: quit(24); return
	s.act("shock")
	if s.m.shocks: quit(6); return
	for k in ["clear","analyze","shock","restart"]: s.act(k)
	if s.m.shocks!=1 or s.m.pulse: quit(7); return
	s.act("pause")
	var now=s.m.clock
	s.step(3.)
	if s.m.clock!=now: quit(8); return
	s.act("resume")
	s.step(121.)
	s.act("clear")
	s.act("analyze")
	if not s.m.pulse or s.m.checked: quit(9); return
	s.act("check")
	s.act("finish")
	if not "Descarga bloqueada" in s.report.text: quit(10); return
	await start(1)
	s.act("check")
	perform("cpr")
	perform("iv")
	perform("io")
	if s.m.placed.has("io") or s.m.iv_fail!=1: quit(11); return
	perform("iv")
	perform("io")
	if not s.m.placed.has("io"): quit(12); return
	perform("bag")
	perform("tube",true,0,0,1)
	if s.m.advanced_air(): quit(13); return
	perform("tube")
	s.step(61.)
	print("SVA ",s.m.beats," comp ",s.m.breaths," vent")
	if s.m.breaths!=10 or not s.m.advanced_air(): quit(14); return
	s.act("tap")
	for i in 12:
		s.step(.55)
		s.act("tap")
	if absf(s.m.rate-109.09)>.1 or s.m.manual_count!=13: quit(15); return
	for i in [2,3]:
		await start(i)
		s.act("check")
		perform("cpr")
		perform("bag")
		perform("sga")
		perform("pads")
		for k in ["clear","analyze","shock","noshock","restart"]: s.act(k)
		if s.m.shocks!=0 or not s.m.compressing or not s.m.placed.has("sga"): quit(16); return
		perform("iv")
		s.act("epi")
		s.act("epi")
		s.act("cause")
		if s.m.meds!=1: quit(17); return
	await start(4,false)
	s.act("check")
	perform("cpr")
	if s.m.compressing: quit(18); return
	perform("open")
	perform("opa")
	perform("bag")
	s.step(12.25)
	if s.m.breaths!=3: quit(19); return
	s.act("exit")
	if a.mode!="ready" or a.station or not a.hud.visible or a.campus.turns.size(): quit(20); return
	a.act("switch_mode")
	await start(2)
	s.act("check")
	perform("cpr",true,1)
	if not s.m.exam or "/4" in s.info.text or not s.m.compressing: quit(21); return
	s.act("finish")
	if not "3/4" in s.report.text: quit(22); return
	s.act("exit")
	a.act("start")
	a.tick()
	if a.elapsed!=1: quit(23); return
	print("DEV23 PASS 5 cases, SVB/SVA, hands, pads, shocks, pulse, vascular, ventilation, exam and isolation")
	quit()
