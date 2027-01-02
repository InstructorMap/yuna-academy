extends SceneTree
class FakeMic:
	var msg=""
	var calls=[]
	func listen(_act,lang,net): calls.append([lang,net])
	func stop(): pass
	func pollState(): return "ready"
	func poll(): return msg
func _initialize(): call_deferred("run")
func run():
	var a=load("res://main.tscn").instantiate()
	root.add_child(a)
	await process_frame
	a.voice=false
	a.act("start")
	a.bridge=FakeMic.new()
	a.listening=true
	a.listen_tick(1)
	if a.bridge.calls!=[["es-AR",false]]: quit(1); return
	a.bridge.msg="#error12"
	a.listen_tick(.1)
	a.listen_tick(1)
	if a.bridge.calls[-1]!=["es-ES",false]: quit(2); return
	a.bridge.msg="Apollo monitor"
	a.listen_tick(.1)
	if a.monitoring or a.menu!="confirm26" or not "Daniel" in a.status.text: quit(7); return
	a.listen_tick(1)
	a.bridge.msg="Dale"
	a.listen_tick(.1)
	if not a.monitoring or a.mic_lang!=1: quit(3); return
	a.listen_tick(1)
	for i in range(1,a.MIC_LANGUAGES.size()):
		a.bridge.msg="#error13"
		a.listen_tick(.1)
		if a.listening: a.listen_tick(1)
	if a.listening or not a.network_offer or a.network_voice: quit(4); return
	if a.bridge.calls.any(func(c): return c[1]): quit(5); return
	a.act("pause")
	if a.network_offer or a.listening: quit(6); return
	print("MIC FALLBACK PASS")
	quit()
