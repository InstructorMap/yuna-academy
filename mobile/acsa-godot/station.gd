extends Control
var a
var m
var kit
var page="setup"
var level=false
var panel
var keys
var info
var report
var layer
var care=preload("res://care_team.gd").new()
var prior_camera

var first_pad=false
var chest=preload("res://elastic.gd").new()


var case_id=0

func setup(host,canvas):
	a=host
	layer=canvas
	prior_camera=a.camera.transform
	kit=preload("res://instruments.gd").new()
	a.patient.add_child(kit)
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	panel=PanelContainer.new()
	add_child(panel)
	a.panel(panel)
	var box=VBoxContainer.new()
	panel.add_child(box)
	info=Label.new()
	info.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
	info.add_theme_font_size_override("font_size",22)
	box.add_child(info)
	keys=HFlowContainer.new()
	box.add_child(keys)
	report=RichTextLabel.new()
	report.add_theme_font_size_override("normal_font_size",21)
	add_child(report)
	report.hide()
	render()
func place_ui():
	if not panel: return
	panel.size=Vector2(size.x-40,0)
	panel.position=Vector2(20,maxf(0.,size.y-panel.size.y-16))
	report.position=Vector2(48,96)
	report.size=Vector2(size.x-96,maxf(80.,panel.position.y-112))
func options():
	if page=="setup":
		return [["Nivel · "+("SVA" if level else "SVB"),"level"],["Caso 1","go0"],["Caso 2","go1"],["Caso 3","go2"],["Caso 4","go3"],["Caso 5","go4"],["Salir","exit"]]
	if page=="report": return [["Repetir","retry"],["Salir","exit"]]
	if m.paused: return [["Continuar","resume"],["Informe","finish"]]
	if m.tool!="":
		if m.stage==2: return [["Girar 90°","rotate"],["Confirmar","place"],["Cancelar","cancel"]]
		return m.options()+[["Cancelar","cancel"]]
	match page:
		"air":
			var opts=[["Apertura","open"],["Cánula","opa"],["Bolsa","bag"],["Oxígeno","o2"]]
			if level: opts+=[["Supraglótico","sga"],["Intubación","tube"]]
			return opts+[["Volver","home"]]
		"access": return [["Vía IV","iv"],["Acceso IO","io"],["Adrenalina","epi"],["Causas","cause"],["Volver","home"]]
		"rhythm": return [["Parches","pads"],["Separar","clear"],["Analizar","analyze"],["Descargar","shock"],["No descargar","noshock"],["RCP","restart" if m.placed.has("cpr") else "cpr"],["Volver","home"]]
		"compress": return [["Comprimir","tap"],["Equipo","restart"],["Detener","halt"],["Prof. %.1f cm"%m.depth,"depth"],["Retorno "+("sí" if m.recoil else "no"),"recoil"],["Volver","home"]]
	var opts=[["Valorar","check"],["Pedir ayuda","call"],["RCP","compress" if m.placed.has("cpr") else "cpr"],["Vía aérea","air"],["Monitor" if level else "DEA","rhythm"]]
	if level: opts.append(["Accesos","access"])
	return opts+[["Pausa","pause"],["Informe","finish"]]
func render():
	for b in keys.get_children():
		keys.remove_child(b)
		b.queue_free()
	var opts=options()
	for opt in opts:
		var b=a.btn(keys,opt[0],act.bind(opt[1]),opt[1] in ["tap","place","resume","check"])
		b.add_theme_font_size_override("font_size",19)
		b.custom_minimum_size.y=51
	if page=="setup": info.text="Adulto inconsciente · elegí nivel y despacho. SVB o SVA según formación. Parches y accesos sobre ventanas didácticas."
	elif page=="report": info.text="Revisión de la práctica · registro local"
	elif m.paused: info.text="Práctica en pausa"
	elif m.tool!="":
		info.text=m.prompt()
		if m.stage==2:
			info.text+=" · Tocá o arrastrá sobre Daniel. "+("Segundo parche." if first_pad else "Confirmá el punto de contacto.")
			if not m.exam and m.tool=="pads": info.text+=(" Lateral izquierdo, bajo la axila." if first_pad else " Infraclavicular derecho.")
	else: info.text=m.message
	place_ui()
	call_deferred("place_ui")
	queue_redraw()
func view():
	if m and m.placed.has("cpr"):
		a.camera.position=Vector3(.79,1.74,.27)
		a.camera.look_at(Vector3(-.09,1.286,-.445))
		return
	a.camera.position=Vector3(.30,1.975,.19)
	a.camera.look_at(Vector3(-.11,1.08,-.29))
func start(i):
	case_id=i
	chest=preload("res://elastic.gd").new()
	m=preload("res://resus.gd").new()
	m.start(i,level,a.lesson.mode==1)
	first_pad=false
	report.hide()
	page="home"
	view()
	render()
func voice(k):
	if a.voice and OS.get_environment("SHOT")=="" and ResourceLoader.exists("res://voice/"+k+".wav"):
		a.speech.stop()
		a.clips.clear()
		a.clips.append(k)
		a.next_clip()
func discard():
	kit.cancel()
	if first_pad: kit.remove_item("pads")
	first_pad=false
	m.tool=""
	view()
func act(id):
	if id=="exit":
		set_process_input(false)
		a.speech.stop()
		a.camera.transform=prior_camera
		if a.motion.attached: a.motion.reset_bone_poses()
		kit.free()
		a.station=null
		a.hud.show()
		a.mode="ready"
		a.reset_case()
		layer.queue_free()
		return
	if page=="setup":
		if id=="level": level=not level; render()
		elif id in ["go0","go1","go2","go3","go4"]: start(int(id.right(1)))
		return
	if page=="report":
		if id=="retry":
			kit.free()
			kit=preload("res://instruments.gd").new()
			a.patient.add_child(kit)
			start(case_id)
		return
	if id=="finish":
		a.speech.stop()
		m.paused=true
		page="report"
		report.text=m.report()
		report.show()
		report.scroll_to_line(0)
		var f=FileAccess.open("user://procedimientos23.txt",FileAccess.WRITE)
		if f: f.store_string(report.text)
		render()
		return
	if id=="pause" or id=="resume":
		a.speech.stop()
		m.paused=id=="pause"
		render()
		return
	if m.paused: return
	if m.tool!="":
		if id=="cancel":
			discard()
			m.message="Procedimiento cancelado."
		elif m.stage==2:
			if id=="rotate": kit.rotate_item()
			elif id=="place":
				if not kit.touched: info.text="Elegí primero el punto de contacto sobre Daniel."; return
				var ok=kit.aligned()
				if ok and m.tool=="pads" and not first_pad:
					kit.accept()
					first_pad=true
					kit.prepare(a,"other")
				else:
					m.locate(ok)
					if not ok: kit.keep_attempt()
		elif id in ["0","1"]:
			var original=m.tool
			m.answer(int(id))
			if m.stage==2:
				kit.prepare(a,m.tool)
			elif m.tool=="":
				if m.verified:
					kit.accept()
					if m.advanced_air(): kit.remove_item("opa")
					if original in ["opa","bag","tube","sga"]: kit.remove_item("open")
					if original=="cpr": page="compress"
				else:
					kit.keep_attempt()
					if first_pad: kit.remove_item("pads")
				first_pad=false
				view()
		render()
		return
	if id in m.BANK:
		m.begin(id)
	elif id in ["air","access","home","rhythm","compress"]:
		if id=="access" and not level: return
		page=id
		m.message={"home":"Elegí la próxima intervención.","air":"Vía aérea y ventilación · equipo entrenado.","access":"Acceso vascular · verificá indicación y permeabilidad.","rhythm":"Desfibrilación · seguridad del equipo y ritmo.","compress":"Pulsá Comprimir para marcar el ritmo o delegá en Equipo."}[id]
	elif id=="depth":
		m.depth=4. if m.depth==5.5 else (7. if m.depth==4. else 5.5)
		m.note("Profundidad seleccionada · %.1f cm"%m.depth,m.depth!=5.5)
	elif id=="recoil":
		m.recoil=not m.recoil
		m.note("Retorno "+("completo" if m.recoil else "incompleto"),not m.recoil)
	else:
		var previous=m.shocks
		m.action(id)
		if m.shocks>previous: voice("sophiaresume23")
		elif id=="check": voice("apollopulse23" if m.pulse else "apollopcr23")
		elif id=="analyze" and not m.advanced and m.analyzed==m.clock: voice("sophiayes23" if m.shockable() else "sophiano23")
		if id=="tap":
			info.text="Marcá cada compresión · "+("pausa para dos ventilaciones" if m.gap>0 else "ritmo táctil, profundidad seleccionada")
			queue_redraw()
			return
	render()
func _gui_input(e):
	if not m or m.paused or m.tool=="" or m.stage!=2: return
	if e is InputEventMouseButton and e.button_index==MOUSE_BUTTON_LEFT: kit.held=e.pressed
	elif e is InputEventScreenTouch: kit.held=e.pressed
	elif not (e is InputEventScreenDrag or e is InputEventMouseMotion): return
	if kit.held and e.position.y<panel.position.y:
		kit.move_to(a,e.position)
		accept_event()
func step(dt):
	if not m or m.paused: return
	var rest=dt
	while rest>0.:
		var h=minf(rest,1./60.)
		m.advance(h)
		var drive=.01*m.depth*(sin(PI*clampf(m.beat,0.,1.))+(0. if m.recoil else .17)) if m.compressing and m.gap<=0. else 0.
		chest.solve(drive,h,.083,3200.)
		rest-=1./60.
	var depth=chest.depth
	var expansion=sin(PI*m.breath)
	kit.animate(m,depth,expansion)
	care.apply(a,kit,dt,depth,expansion,m.compressing,m.clear)
	if kit.ghost and m.stage==2: care.grip(a,kit,m.compressing)
	if a.motion.attached:
		a.motion.breathe(0.,false,0.,0.,0.)
		a.motion.set_bone_pose_position(1,a.motion.frame.basis.inverse()*Vector3.UP*(.014*expansion-depth))
		a.motion.expression(dt,true,1.,0.,0.,m)
	queue_redraw()
func text_at(x,y,line,color="ebf6fa",sz=19):
	draw_string(ThemeDB.fallback_font,Vector2(x,y),line,HORIZONTAL_ALIGNMENT_LEFT,-1,sz,Color(color))
func trace(_p,t):
	var phase=fposmod(t,1.)
	if m.rhythm==0: return .48*sin(26.*t)+.28*sin(39.*t)+.23*sin(51.4*t)
	if m.rhythm==1: return .8*sin(t*19.)+.23*sin(t*38.)
	if m.rhythm==3: return .017*sin(t*8.)
	phase=fposmod(t*(.68 if m.rhythm==2 else 1.26),1.)
	return exp(-pow((phase-.27)*41.,2.))-.34*exp(-pow((phase-.31)*33.,2.))+.22*exp(-pow((phase-.57)*11.,2.))+.12*exp(-pow((phase-.12)*21.,2.))
func _draw():
	var width=size.x
	draw_rect(Rect2(20,16,width-40,54),Color("081e31f5"))
	text_at(38,51,"ACSA   /   PROCEDIMIENTOS   ·   "+("SVA" if level else "SVB"),"6be6d3",21)
	if page=="setup": return
	if page=="report":
		draw_rect(Rect2(20,77,width-40,maxf(80.,panel.position.y-85)),Color("081e31fc"))
		return
	text_at(width-365,51,"Caso %d    ·    %02d:%02d    ·    %s"%[case_id+1,int(m.clock/60.),int(m.clock)%60,"Pausa" if m.paused else "Simulación"],"ffffff",20)
	if m.tool!="" and m.stage==2 and kit.ghost:
		var pt=a.camera.unproject_position(kit.target+Vector3.UP*.027)
		if not m.exam:
			draw_arc(pt,35,0,TAU,48,Color("62efce"),3,true)
			text_at(pt.x-76,pt.y+63,"Contacto guiado","ecfffb",17)
		var tip=a.camera.unproject_position(kit.ghost.position)
		draw_arc(tip,12,0,TAU,28,Color("ffd16b"),3,true)
		return
	draw_rect(Rect2(20,80,326,199),Color("082332f5"))
	text_at(36,110,"RCP   /   "+("Equipo" if m.compressing and not m.manual else ("Manual" if m.manual else "En espera")),"69e2ce")
	text_at(36,147,"%d comp.    %d vent."%[m.beats,m.breaths],"ffffff",24)
	text_at(36,177,"%.0f/min   ·   %.1f cm   ·   %s"%[m.rate if m.compressing else 0.,m.depth,"Continuas" if m.advanced_air() else "30:2"])
	text_at(36,211,"Parches "+("✓" if m.placed.has("pads") else "–")+"    O₂ "+("✓" if m.placed.has("o2") else "–")+"    IV "+("✓" if m.placed.has("iv") else "–")+"    IO "+("✓" if m.placed.has("io") else "–"))
	text_at(36,248,"Descargas %d    ·   "%m.shocks+("Ciclo %d s"%ceili(m.review_at-m.clock) if m.review_at>m.clock else "Sin ciclo"),"ffd189")
	if not m.exam:
		draw_rect(Rect2(20,286,326,46),Color("082332f5"))
		text_at(36,316,"Flujo relativo %d   ·   Aporte O₂ %d"%[roundi(100.*m.flow),roundi(100.*m.oxygen)],"acd5e5",17)
	if m.placed.has("pads"):
		var x=width-385
		draw_rect(Rect2(x,80,365,200),Color("051923f5"))
		text_at(x+13,109,"ECG   /   "+("Artefacto de RCP" if m.compressing else "Trazado simulado"),"70ebae")
		for j in 17: draw_line(Vector2(x+15+j*21,121),Vector2(x+15+j*21,216),Color("12313d"))
		for j in 5: draw_line(Vector2(x+15,125+j*21),Vector2(x+350,125+j*21),Color("12313d"))
		var pts=PackedVector2Array()
		for j in 335:
			var t=m.clock+j*.012
			pts.append(Vector2(x+15+j,170.-32.*trace(j,t)-(8.*sin(t*12.) if m.compressing else 0.)))
		draw_polyline(pts,Color("60eba6"),2.,true)
		text_at(x+14,246,"CO₂   "+("Onda simulada" if m.advanced_air() else "Sin señal"),"ffd189")
		if m.advanced_air():
			for j in 139:
				var u=fposmod(j*.065+m.clock,6.)
				draw_line(Vector2(x+207+j,255),Vector2(x+207+j,254-(24. if u>1. and u<4. else 0.)),Color("fcbe58"))
