extends SceneTree
class CampusDouble extends "res://lab.gd":
	var requests=[]
	var account="A"
	func call_lab(token,data):
		if token=="": return {"access_token":"test","user":{"id":account}}
		requests.append(data.duplicate(true))
		return {"id":data.p_session if requests.size()>1 else "wrong"}
func _initialize(): call_deferred("run")
func run():
	var a=load("res://main.tscn").instantiate()
	root.add_child(a)
	await process_frame
	a.set_process(false)
	a.voice=false
	if a.graphics!=2: quit(1); return
	var c=CampusDouble.new()
	c.legajo=true
	root.add_child(c)
	for i in 50:
		a.choose(i)
		a.act("start")
		for j in 51: a.frames_local.sample("Ultra",j*20000)
		a.frames_local.previous=-1
		for j in 26: a.frames_local.sample("HD",9000000+j*40000)
		a.command.text="PRIVADO"
		a.act("end")
		if not "50.0 FPS" in a.review.text or not "25.0 FPS" in a.review.text: quit(2); return
		c.turns=a.campus.turns.duplicate(true)
		if c.turns.size()!=1 or c.turns[0].p_case!=a.study.id or "PRIVADO" in str(c.turns) or "FPS" in str(c.turns): quit(3); return
		a.act("reset")
		if a.command.text!="" or a.frames_local.report()!="" or a.campus.turns.size(): quit(4); return
	for i in 4:
		c.email.text="example@example.org"
		c.password.text="test"
		c.consent.button_pressed=i>0
		c.account="B" if i==2 else "A"
		await c.sync()
		if c.complete!=(i==3) or c.requests.size()!=[0,1,1,2][i]: quit(5); return
	if c.requests[0]!=c.requests[1] or c.password.text!="": quit(6); return
	print("DEV17 PASS 50 case reports, local FPS, consent, retry identity and receipt")
	quit()
