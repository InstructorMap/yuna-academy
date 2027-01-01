extends SceneTree
const R=preload("res://tests/respond.gd")
func _initialize(): call_deferred("run")
func capture(label):
	for i in 2: await process_frame
	await RenderingServer.frame_post_draw
	if root.get_texture().get_image().save_png(OS.get_environment("REEL")+"/"+label+".png")!=OK: quit(1)
func run():
	var a=load("res://main.tscn").instantiate()
	root.add_child(a)
	await process_frame
	a.set_process(false)
	a.voice=false
	a.choose(0)
	a.act("start")
	a.act("scene")
	a.act("x")
	a.order("Sophia compresión en la pierna")
	a.order("sí")
	a.practice.shift=1
	a.ask_step()
	a.listening=true
	var seq=a.phrase(a.practice.prompt())
	a.listening=false
	for j in seq.size():
		var file=ProjectSettings.globalize_path("res://voice/"+seq[j]+".wav")
		if DirAccess.copy_absolute(file,OS.get_environment("REEL")+"/voz"+str(j)+".wav")!=OK: quit(2); return
	await capture("01-indicacion")
	R.complete(a)
	for t in 12: a.tick()
	await capture("02-control")
	a.act("Vendaje")
	a.act("Pierna")
	R.complete(a,[0,0,1,0,0])
	for t in 12: a.tick()
	await capture("03-resangrado")
	a.act("monitor")
	R.complete(a)
	for t in 30: a.tick()
	a.act("trend")
	await capture("04-tendencia")
	a.act("cuff")
	R.complete(a,[0,1,0,0,0])
	await capture("05-medicion")
	a.act("reeval")
	a.act("handover")
	a.act("end")
	await capture("06-informe")
	a.review.scroll_to_line(0)
	await capture("07-inicio-informe")
	a.review.scroll_to_line(a.review.get_line_count()-1)
	await capture("08-fin-informe")
	var report=FileAccess.open(OS.get_environment("REEL")+"/informe.txt",FileAccess.WRITE)
	report.store_string(a.review.text)
	report.close()
	quit()
