extends RefCounted
const MODES=["Práctica","Examen","Instructor"]
const FILE="user://practicas12.json"
var mode=0
var events=[]
var notes=[]
var records=[]
var cursor=0
var load_level=0.
var demand=0.
var strain=0.
var effort=0.
var discomfort=0.
var before=[]
func reset():
	events=[]
	notes=[]
	load_level=0.
	demand=0.
	strain=0.
	effort=0.
	discomfort=0.
	before=[]
func snapshot(a,msg):
	events.append({"t":a.elapsed,"action":msg,"v":a.practice.vitals(a),"loss":a.loss_active})
func adjust(a,value):
	if mode!=2: return
	demand=value
	a.record("Instructor · "+("Retirar estímulo" if value==0. else ("Carga alta" if value>.5 else "Carga moderada"))+" · escenario sintético")
# Dimensionless signals for visual response. Never exported as measured vitals.
func step(a):
	load_level=move_toward(load_level,demand,.05)
	if load_level>0.:
		before=[a.hr,a.sbp,a.dbp,a.rr,a.sat]
		a.hr+=24.*load_level
		a.sbp=maxf(36,a.sbp-21.*load_level)
		a.dbp=minf(a.sbp-1.,maxf(16,a.dbp-11.*load_level))
		a.rr+=6.*load_level
		a.sat=maxf(60,a.sat-6.*load_level)
	var circulation=clampf((104.-a.sbp)/55.,0.,1.)
	var respiration=clampf((97.-a.sat)/25.,0.,1.)
	strain=lerpf(strain,maxf(circulation,respiration),.18)
	effort=clampf((a.rr-14.)/30.+.4*respiration,0.,1.)
	discomfort=lerpf(discomfort,(.45 if a.loss_active else .0)+(.5 if a.remaining else .0),.32)
	if a.elapsed%15==0: snapshot(a,"Seguimiento")
func restore(a):
	if before.size():
		a.hr=before[0]; a.sbp=before[1]; a.dbp=before[2]; a.rr=before[3]; a.sat=before[4]
		before=[]
func explain(a,raw):
	var msg=raw.strip_edges().left(440)
	if msg.is_empty(): return
	notes.append({"time":a.elapsed,"text":msg})
	a.menu=""
	a.command.clear()
	a.record("Justificación registrada en el dispositivo para revisión docente.")
	a.buttons()
func summary(a):
	var report="Modo "+MODES[mode]+" · Competencias observadas\n"
	var completed=0
	var reviewed=0
	var correct=[0,0,0,0,0]
	for h in a.practice.history:
		if h.end<0: continue
		completed+=1
		if h.check!="": reviewed+=1
		for i in 5:
			if h.answers[i]==a.practice.BANK[h.kind][i][1]: correct[i]+=1
	if completed:
		var parts=[]
		for i in 5: parts.append("%s %d/%d"%[a.practice.LABELS[i],correct[i],completed])
		report+="Respuestas de referencia · "+"  |  ".join(parts)+"\n"
		report+="Comprobaciones registradas: %d/%d. Revisá también la pertinencia según el caso.\n"%[reviewed,completed]
		if reviewed<completed: report+="Para practicar: volver a evaluar después de cada intervención.\n"
	else: report+="Sin herramientas completadas.\n"
	for n in notes: report+="%d s · Fundamentación sin calificar: %s\n"%[n.time,n.text]
	return report
func save(a):
	var data={"case":a.study.get("id","guardia"),"mode":MODES[mode],"seconds":a.elapsed,"steps":a.practice.history.size(),"reviewed":a.checked,"date":Time.get_datetime_string_from_system(false,true)}
	records.push_front(data)
	records.resize(mini(12,records.size()))
	var f=FileAccess.open(FILE,FileAccess.WRITE)
	if f: f.store_string(JSON.stringify(records))
func read():
	if not FileAccess.file_exists(FILE): return
	var result=JSON.parse_string(FileAccess.get_file_as_string(FILE))
	if result is Array:
		for d in result:
			if d is Dictionary and d.has_all(["case","mode","seconds","steps","date"]): records.append(d)
func history():
	var lines=["Actividad en este dispositivo · Últimas 12 sesiones\n"]
	for d in records:
		lines.append("%s · %s · %s · %d s · %d decisiones"%[d.date,d.mode,d.case,d.seconds,d.steps])
	return "\n".join(lines)
func timeline(offset):
	cursor=clampi(cursor+offset,0,events.size()-1)
	var lines=["Evolución simulada   ·   %d / %d\n"%[cursor+1,events.size()]]
	for j in range(maxi(0,cursor-2),mini(events.size(),cursor+2)):
		var e=events[j]
		lines.append(("▶   " if cursor==j else "     ")+"%03d s    %s\n        %s   ·   %s\n"%[e.t,e.action,e.v,"Sangrado" if e.loss else "Sin flujo visible"])
	return "\n".join(lines)
