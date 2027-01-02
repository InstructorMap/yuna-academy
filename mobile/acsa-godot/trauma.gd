extends RefCounted
# Synthetic adult thigh exercises. Rates and loads are dimensionless design
# parameters. They do not represent patient measurements or treatment thresholds.
var external=false
var fracture=false
var tear=false
var concealed=0.
var rate=0.
var load_index=0.
var velocity=0.
var maintained=0.
var contact=0.
var seconds=0
var restriction=0.
var band=false
var events=[]
var baseline=[]
var distal_time=-1
var last_action=-1
var transient=false
func reset(a):
	external=a.loss_active
	var key=a.study.get("id","")
	fracture=key=="trauma-3"
	tear=external or fracture or key=="trauma-2"
	rate=.00063 if fracture else (.00032 if key=="hemorrhage-2" else 0.)
	concealed=0.
	load_index=0.
	velocity=0.
	maintained=0.
	contact=0.
	seconds=0
	restriction=0.
	band=false
	events=[]
	baseline=[]
	distal_time=-1
	last_action=-1
	transient=false
func restore(a):
	if baseline.size():
		a.hr=baseline[0]
		a.sbp=baseline[1]
		a.dbp=baseline[2]
		baseline=[]
func advance(a):
	if rate<=0.: return
	# Independent source, even when the visible wound has been controlled.
	concealed=minf(.34,concealed+rate*(1.-concealed))
	baseline=[a.hr,a.sbp,a.dbp]
	# Preserve the catalog's first minute. Blend additional vital changes
	# over the next minute. Volume and delivery change from the first tick.
	var impact=concealed*smoothstep(60.,120.,a.elapsed)
	a.hr+=88.*impact
	a.sbp=maxf(35.,a.sbp-126.*impact)
	a.dbp=clampf(a.dbp-82.*impact,20.,a.sbp-1.)
func begin():
	seconds=0
	contact=0.
func step(a):
	if transient and a.elapsed-last_action>=10:
		restriction=0.
		transient=false
	var force=maintained
	if a.remaining:
		var h=a.practice.history.back()
		var strap=h.kind=="Torniquete"
		var offset=a.applied.aim.z-a.zone_pos.leg.z
		var center=absf(offset+(.071 if strap else 0.))
		contact=clampf(1.-center/.045,0.,1.) if h.site=="Pierna" else 0.
		var effort=smoothstep(2.,9.,13.-a.remaining) if strap else smoothstep(2.,4.,13.-a.remaining)
		if h.indices[2]==1: effort*=float(a.remaining%2) if h.kind=="Compresión" else .16
		if h.indices[2]==2: effort*=1. if h.kind=="Vendaje" else (float(a.remaining%2) if strap else .06)
		force=maxf(maintained,effort*contact)
	# Damped deformation at the focus, solved independently of rendering FPS.
	for i in 24:
		velocity+=(24.*(force-load_index)-9.*velocity)/24.
		load_index=clampf(load_index+velocity/24.,0.,1.)
	if a.remaining:
		if contact>.85 and load_index>.78: seconds+=1
		else: seconds=0
func finish(a,h):
	var strap=h.kind=="Torniquete"
	var stable=seconds>=(2 if strap else 5)
	if not stable and h.effective:
		h.effective=false
		h.notes.append("Contacto o tensión inestable en el foco.")
	if h.site!="Pierna": return ""
	last_action=a.elapsed
	transient=false
	var msg=""
	if h.effective:
		maintained=1. if strap else .82
		band=strap
		restriction=1. if strap else 0.
	elif h.kind=="Vendaje" and a.practice.held and h.indices[2]==1:
		maintained=0.
		restriction=0.
	elif h.kind=="Vendaje" and a.practice.held and h.indices[2]==2 and contact>.85:
		restriction=.78
		msg="Perfusión distal reducida por vendaje excesivo. Revisá la técnica."
	elif strap and h.indices[2]==0 and not band:
		transient=true
		restriction=1.
		msg="Flujo distal comprometido. Reevaluá el foco y la indicación."
	elif strap and not band:
		transient=true
		restriction=.28
		msg="Ajuste inestable. Reevaluá el sangrado."
	events.append("%d s · %s · contacto estable %d s · %s"%[a.elapsed,h.kind,seconds,msg if msg!="" else ("control local" if h.effective else "sin control nuevo")])
	return msg
func distal(a):
	distal_time=a.elapsed
	if restriction>=.95: return "Pulso distal no palpable en la simulación."
	if restriction>.1: return "Pulso distal debilitado en la simulación."
	return "Pulso distal presente." if a.sbp>85 else "Pulso periférico débil."
func inspect():
	if fracture: return "Muslo deformado, dolor intenso y aumento de volumen. Piel íntegra."
	if rate>0.: return "Muslo doloroso con aumento de volumen junto a la lesión."
	if tear and not external: return "Equimosis y dolor muscular al movimiento. Piel íntegra."
	return ""
func title():
	if fracture: return "Fractura de fémur"
	if external: return "Laceración de muslo"
	if tear: return "Lesión muscular"
	return "Muslo de referencia"
func report():
	if not tear and events.is_empty(): return ""
	var rows=["\nTrauma · "+title()]
	if rate>0.: rows.append("Pérdida interna simulada · %.1f puntos de volumen. El control externo no la detuvo."%(concealed*100.))
	rows.append_array(events)
	if last_action>=0: rows.append("Control distal posterior registrado." if distal_time>=last_action else "Faltó revisar el pulso distal tras la maniobra.")
	return "\n".join(rows)+"\n"
