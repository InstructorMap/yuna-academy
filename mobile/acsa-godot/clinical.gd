extends RefCounted
# Synthetic training state. No diagnostic score or therapeutic recommendation.
var samples=[]
var prior_state=0
var delayed_warning=false
var transitions=[]
var compression_released=false
var last_control=""
var ever_bleeding=false
var alert=AudioStreamPlayer.new()

func setup(a):
	a.add_child(alert)
	var stream=AudioStreamWAV.new()
	stream.format=AudioStreamWAV.FORMAT_16_BITS
	stream.mix_rate=22050
	var pcm=PackedByteArray()
	pcm.resize(15436)
	for i in 7718:
		var t=i/22050.
		var f=fmod(t,.175)
		pcm.encode_s16(2*i,int(4900.*sin(960.*TAU*t)*sin(PI*minf(1.,f/.115))))
	stream.data=pcm
	alert.stream=stream

func reset(a):
	alert.stop()
	samples.clear()
	transitions.clear()
	prior_state=state(a)
	delayed_warning=false
	compression_released=false
	last_control=""
	ever_bleeding=a.loss_active

func state(a):
	return 2 if a.stress()>=.82 else (1 if a.stress()>=.55 else 0)

func capture(a):
	var row=[a.elapsed,roundi(a.hr),roundi(a.sbp),roundi(a.rr),roundi(a.sat)]
	if samples.size() and samples.back()[0]==a.elapsed: samples.pop_back()
	samples.append(row)
	if samples.size()>121: samples.pop_front()

func trend(a):
	if not a.monitoring: return "Sin señal validada."
	capture(a)
	var v=samples.back()
	var u=samples.front()
	for point in samples:
		if point[0]>=v[0]-30:
			u=point
			break
	if v[0]==u[0]: return "Primera lectura. Falta comparar."
	return "Δ %d s · FC %+d · PAS %+d · FR %+d · SpO₂ %+d pp"%[v[0]-u[0],v[1]-u[1],v[2]-u[2],v[3]-u[3],v[4]-u[4]]

func step(a):
	if a.monitoring and a.elapsed%5==0: capture(a)
	var now=state(a)
	if now!=prior_state:
		var msg=["Alerta","Respuesta confusa","Sin respuesta verbal"][now]
		transitions.append("%d s · %s"%[a.elapsed,msg])
		a.lesson.snapshot(a,msg)
		if now>prior_state:
			alert.play()
			delayed_warning=true
		prior_state=now
	if delayed_warning and a.menu!="reason" and not a.speech.playing:
		delayed_warning=false
		a.record("Sophia · Cambió la respuesta de Daniel.")

func outcome(a,h):
	if h.effective:
		last_control=h.kind
		compression_released=false
		return ""
	# In this exercise, a loose dressing replaces manual pressure. Resume
	# the original trajectory from the point of control, never fast-forward.
	if h.kind=="Vendaje" and h.site=="Pierna" and a.practice.held and h.indices[2]==1:
		a.practice.held=false
		a.loss_active=true
		compression_released=true
		if a.selected>=0 and a.stopped_at>=0: a.case_delay+=a.elapsed-a.stopped_at
		a.stopped_at=-1
		last_control=""
		a.applied.clear()
		return "Resangrado simulado al soltar la presión. El vendaje quedó flojo."
	return ""

func handover(a):
	var history=a.practice.history
	var action="Sin intervención completada"
	if history.size():
		var h=history.back()
		action="%s · %s · %s"%[h.kind,h.site,h.result if h.end>=0 else "En curso"]
	var signs=a.practice.vitals(a) if a.monitoring else "Sin monitor validado"
	var loss=a.practice.finding(a) if "x" in a.evidence or "leg" in a.evidence or last_control!="" else "Sangrado sin valorar"
	return "Pase simulado · %s · %s · %s · %s"%[["Alerta","Respuesta confusa","Sin respuesta verbal"][state(a)],loss,signs,action]

func report(a):
	var lines=["\nEvolución clínica simulada"]
	if transitions.size(): lines.append_array(transitions)
	if samples.size()>1:
		lines.append("Monitor · primera y última lectura")
		for r in [samples.front(),samples.back()]:
			lines.append("%d s · FC %d · PAS %d · FR %d · SpO₂ %d%%"%r)
	if ever_bleeding and a.loss_active: lines.append("Sangrado activo al cierre.")
	if last_control!="": lines.append("Último control registrado · "+last_control)
	return "\n".join(lines)+"\n"
