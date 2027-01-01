extends SceneTree
func _initialize(): call_deferred("run")
func run():
	var a=load("res://main.tscn").instantiate()
	root.add_child(a)
	await process_frame
	a.voice=false
	a.choose(0)
	a.act("start")
	for spec in [["01-esqueleto","bone",0,0],["02-craneo","bone",1,1],["03-torax","bone",2,0],["04-musculos","muscle",0,0],["05-espalda","muscle",2,4],["06-organos","organ",0,0],["07-abdomen","organ",3,0],["08-bronquios","organ",2,0],["09-corazon","organ",2,0],["10-vasos","vessel",0,0],["11-arterias-venas","vessel",2,0],["12-tejidos","tissue",4,0],["13-fascia","tissue",4,1]]:
		a.overview()
		a.act("layer_"+spec[1])
		if not a.atlas.visible: quit(1); return
		for j in 6:
			if a.atlas.region==spec[2]: break
			a.act("atlas_region")
		for j in spec[3]: a.act("atlas_turn")
		if spec[0]=="09-corazon":
			a.atlas.pick(a,a.camera.unproject_position(a.atlas.heart.global_position))
			a.act("atlas_solo")
		if spec[0]=="13-fascia": a.act("atlas_window")
		for j in 3: await process_frame
		await RenderingServer.frame_post_draw
		var image=root.get_texture().get_image()
		if spec[0]=="03-torax":
			var exposed=0
			var detail=0
			for y in range(125,500,5):
				for x in range(180,1356,5):
					var color=image.get_pixel(x,y)
					if color.r>.96 and color.g>.96 and color.b>.96: exposed+=1
					if color.r>.28 and color.r>color.b: detail+=1
			print("Atlas QA · white ",exposed," · bone ",detail)
			if detail<500 or exposed>detail*.1: quit(9); return
		var err=image.save_png(OS.get_environment("OUT")+"/"+spec[0]+".png")
		if err: quit(err); return
	quit()
