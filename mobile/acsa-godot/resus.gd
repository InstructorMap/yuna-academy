extends RefCounted
# Synthetic adult skills station. Time and quality are measured in the exercise.
# The perfusion and ventilation indices are educational, not measured vitals.
const BANK={
"open":["Apertura manual","Falta de paso de aire","Medir saturación","Frente y mentón, sin trauma en este caso","Flexionar el cuello","Comprobar paso de aire","Dar por resuelto el cuadro"],
"opa":["Cánula orofaríngea","Inconsciente sin reflejo nauseoso","Paciente alerta","Medir, insertar sin forzar","Elegir cualquiera y forzar","Revisar permeabilidad y tolerancia","Omitir la reevaluación"],
"o2":["Oxígeno","Apoyar oxigenación en la emergencia","Sustituir ventilaciones","Conectar fuente y reservorio a la bolsa","Fuente desconectada","Verificar flujo y reservorio","Suponer ventilación eficaz"],
"bag":["Bolsa y máscara","Ventilación ausente o ineficaz","Solo medir el pulso","Sellar, abrir vía y elevar tórax en 1 s","Ventilar rápido y con fuerza","Comprobar elevación y fugas","Mirar solo el reloj"],
"sga":["Supraglótico","Asegurar ventilación por personal entrenado","Medir la PA","Seleccionar tamaño y asentar según dispositivo","Forzar ante resistencia","Verificar expansión, fugas y CO₂","Aceptar una fuga persistente"],
"tube":["Tubo traqueal","Control avanzado por equipo experto","Reemplazar las compresiones","Visualizar paso, asegurar y fijar","Avanzar sin visualización","Capnografía continua con onda y clínica","Solo empañamiento del tubo"],
"iv":["Vía periférica","Acceso para tratamiento indicado","Recuperar pulso al canalizar","Asepsia, vena adecuada y fijación","Omitir asepsia","Comprobar permeabilidad y descartar infiltración","Usar pese a tumefacción"],
"io":["Acceso IO","IV no factible o fallida en paro","Primera opción con IV viable","Sitio apto, asepsia y equipo específico","Usar hueso fracturado","Verificar fijación y ausencia de extravasación","Ignorar edema local"],
"pads":["Parches","Analizar ritmo en colapso","Medir glucemia","Tórax descubierto y seco, parches separados","Sobre ropa o superpuestos","Verificar contacto y señal","Descargar sin análisis"],
"cpr":["RCP","Inconsciente, sin pulso ni respiración normal","Apnea con pulso presente","100–120/min, 5–6 cm y retorno completo","Apoyo continuo sin retorno","Revisar calidad y minimizar pausas","Interrumpir por cada compresión"]}
const ADV=["iv","io","tube","sga"]
const R=["FV","TV sin pulso","AESP","Asistolia","Sinusal con pulso"]
var eye=1
var focus=false
var stimulus=0.
var arm_lift=0.
var motor=1
var seen={}
var rhythm=0
var advanced=false
var exam=false
var clock=0.
var paused=false
var pulse=false
var checked=false
var help=false
var placed={}
var initial=0
var epi=-1000.
var investigated=false
var meds=0

var analyzed=-1.
var clear=false
var shocks=0
var pending=false
var review_at=-1.
var iv_fail=0
var iv_difficult=false
var compressing=false
var manual=false
var rate=110.
var depth=5.5
var recoil=true
var beat=0.
var beats=0
var good=0
var block_count=0
var gap=0.
var breath=0.
var air_clock=0.
var breaths=0
var last_tap=-10.
var first=-1.
var cpr_time=0.
var flow=0.
var ventilation=0.
var oxygen=0.
var log=[]
var attempts=[]
# Relative interruption cost in the skills station, not a clinical prognosis.
var disruption=0.
var incorrect_shocks=0
var incorrect_meds=0
func failed_action(label):
	disruption=1.
	note(label+" · ejecución simulada sin beneficio. Reevaluá.",true)
var errors=0
var tool=""
var stage=0
var turn=0
var answers=[]
var message=""
var outcome=""
var verified=false
var after_shock=0

var manual_count=0
var intervals=[]

var cleared_at=-1.
var last_analysis=-1.
func start(i,adv,hidden):
	rhythm=i
	initial=i
	advanced=adv
	exam=hidden
	pulse=i==4
	iv_difficult=i==1
	flow=1. if pulse else 0.
	message="Adulto inconsciente. Escena segura, sin trauma. Evaluá respiración y pulso."
func note(line,bad=false):
	message=line
	log.append("%05.1f s · "%clock+("Revisar · " if bad else "")+line)
	if bad: errors+=1
func advanced_air():
	return placed.has("tube") or placed.has("sga")
func shockable():
	return rhythm in [0,1] and not pulse
func eligible(k):
	if k in ADV and not advanced: return false
	if k=="io": return not pulse and iv_fail>=2 and not placed.has("iv")
	if k=="iv": return not pulse and not placed.has("io")
	if k=="cpr" or k=="pads": return checked and not pulse
	if k=="o2": return placed.has("bag")
	if k=="bag": return checked
	if k in ["sga","tube"]: return not advanced_air() and placed.has("bag")
	if k in ["open","opa"]: return not advanced_air() and not placed.has("bag")
	return true
func begin(k):
	if k not in BANK or k in ADV and not advanced: return false
	if placed.has(k): note("Ya colocado · "+BANK[k][0]); return false
	clear=false
	analyzed=-1.
	tool=k
	stage=0
	turn=randi()%2
	answers=[]
	verified=false
	outcome=""
	return true
func prompt():
	return BANK[tool][0]+"  ·  "+["¿Para qué?","¿Cómo?","Ubicá el instrumento","¿Cómo lo verificás?"][stage]
func options():
	var col=1+2*mini(2,stage)
	var n=(turn+stage)%2
	return [[BANK[tool][col+n],str(n)],[BANK[tool][col+1-n],str(1-n)]]
func answer(v):
	if tool=="" or stage==2 or not v in [0,1]: return
	answers.append(v==0)
	stage+=1
	if stage==4: resolve()
func locate(valid):
	if stage!=2 or tool=="": return
	answers.append(valid)
	stage=3
func resolve():
	var k=tool
	var indicated=eligible(k)
	var valid=indicated and answers[1] and answers[2]
	var effect=valid
	if k in ["sga","tube","iv","io","pads"] and not answers[3]: effect=false
	outcome="Sin efecto confirmado."
	if k=="iv" and indicated and answers[2] and answers[1] and answers[3]:
		if iv_difficult or not effect:
			iv_fail+=1
			effect=false
			outcome="Vía IV no permeable. Intento %d."%iv_fail
	if not indicated: outcome="Indicación o secuencia incompatible con el caso."
	elif not answers[2]: outcome="Posición incorrecta. Reubicá el material."
	elif not answers[1]: outcome="Técnica ineficaz. Revisá la ejecución."
	elif not answers[3] and not effect: outcome="Sin verificar. Dispositivo no habilitado."
	if not effect and (not indicated or not answers[1] or not answers[2]):
		disruption=minf(1.,disruption+.45)
		outcome="Intento realizado. "+outcome+" Reevaluá al paciente."
	if effect:
		placed[k]=true
		outcome={"open":"Vía abierta. Sigue sin respirar.","opa":"Cánula tolerada. Sin ventilación espontánea.","o2":"Fuente lista. Requiere ventilación efectiva.","bag":"Bolsa conectada. Equipo a cargo de ventilaciones.","sga":"Supraglótico confirmado. Ventilación asistida.","tube":"Tubo confirmado. Capnografía continua.","iv":"Vía IV permeable y fijada.","io":"Acceso IO verificado.","pads":"Monitor conectado. Analizá el ritmo.","cpr":"Compresiones iniciadas."}[k]
		if k=="cpr": start_cpr()
		if k=="bag": air_clock=0.
		if k=="pads": last_analysis=-1.
		if k in ["sga","tube"]: gap=0.; air_clock=0.
		if advanced_air(): placed.erase("opa")
		if not answers[3]: outcome+=" Falta comprobar el resultado."
		if k=="bag" and pulse: vent()
	var marks=[indicated and answers[0],answers[1],answers[2],answers[3]]
	var missed=[]
	for i in 4:
		if not marks[i]: missed.append(["indicación","técnica","posición","verificación"][i])
	verified=effect
	var result="%s · %d/4 · "%[BANK[k][0],marks.count(true)]+outcome
	if missed.size(): result+=" Revisá "+", ".join(missed)+"."
	attempts.append(result)
	note(result,missed.size()>0 or not effect)
	if exam: message=outcome
	tool=""
	stage=0
func start_cpr():
	if pulse or not checked or not placed.has("cpr"): note("Revisá pulso, indicación y posición.",true); return
	clear=false
	analyzed=-1.
	compressing=true
	manual=false
	gap=0.
	beat=0.
	block_count=0
func stop_cpr():
	compressing=false
	manual=false
	gap=0.
func compression():
	if first<0: first=clock
	beats+=1
	block_count+=1
	if rate>=100 and rate<=120 and depth>=5. and depth<=6. and recoil: good+=1
	if block_count>=30 and not advanced_air() and placed.has("bag"):
		gap=3.
		block_count=0
		vent()
func tap():
	if pulse or not placed.has("cpr") or gap>0.: return
	if not manual: last_tap=-10.
	var interval=clock-last_tap
	if interval<.23: return
	manual=true
	manual_count+=1
	if interval<=1.5: intervals.append(interval)
	compressing=true
	analyzed=-1.
	clear=false
	rate=60./interval if interval<=2. else 0.
	last_tap=clock
	beat=0.
	compression()
func vent():
	breath=1.
	breaths+=1
func action(id):
	match id:
		"check":
			clear=false
			analyzed=-1.
			checked=true
			note("No responde · apnea · "+("pulso presente." if pulse else "sin pulso detectable."))
		"call":
			help=true
			note("Equipo activado. Desfibrilador disponible.")
		"restart":
			rate=110.
			start_cpr()
			if compressing: note("RCP del equipo reanudada.")
		"halt":
			stop_cpr()
			note("Compresiones interrumpidas.")
		"clear":
			if not placed.has("pads"): note("Faltan los parches.",true); return
			stop_cpr()
			clear=true
			cleared_at=clock
			note("Equipo separado y oxígeno libre alejado del tórax.")
		"analyze":
			if not clear or not placed.has("pads") or compressing: note("Análisis bloqueado. Verificá contacto y parches.",true); return
			if review_at>=0. and clock>=review_at and not pending and rhythm==2 and investigated and meds>0 and placed.has("bag") and good>=100:
				pulse=true
				rhythm=4
				clear=false
				checked=false
				review_at=-1.
				analyzed=-1.
				note("Ritmo organizado. Comprobá el pulso y la respiración.")
				return
			if pending and clock>=review_at:
				pending=false
				# Scripted response for the drill, never a clinical success rule.
				if good-after_shock<100 or not placed.has("bag") or (initial==1 and shocks<2):
					review_at=-1.
					analyzed=clock
					note("Persiste el ritmo inicial. Reevaluá la estrategia." if advanced else "DEA · descarga indicada.")
					return
				pulse=true
				rhythm=4
				clear=false
				checked=false
				review_at=-1.
				note("Ritmo organizado. Comprobá el pulso y la respiración.")
				return
			if review_at>clock:
				note("Análisis prematuro. Retomá la RCP.",true)
				return
			analyzed=clock
			last_analysis=clock
			note(("Interpretá el trazado." if advanced else ("DEA · descarga indicada." if shockable() else "DEA · descarga no indicada.")))
			if not shockable() and not pulse: review_at=clock+120.
		"shock":
			if advanced and placed.has("pads") and (not clear or compressing or analyzed<0 or clock-analyzed>10. or not shockable()):
				incorrect_shocks+=1
				stop_cpr()
				clear=false
				analyzed=-1.
				failed_action("Descarga manual incorrecta")
				return
			if not clear or compressing or analyzed<0 or clock-analyzed>10. or not shockable():
				note("Descarga bloqueada. Revisá ritmo, análisis y seguridad.",true); return
			shocks+=1
			clear=false
			analyzed=-1.
			review_at=clock+120.
			pending=true
			after_shock=good
			note("Descarga simulada. Reanudá RCP sin demora.")
		"noshock":
			if analyzed<0 or clock-analyzed>10.: note("Falta un análisis reciente.",true); return
			note("Decisión de no descargar registrada.",shockable())
			analyzed=-1.
		"cause":
			if not advanced or pulse: return
			investigated=true
			note("Revisión de causas reversibles · "+("indicios de hipoxia previa." if initial==2 else "sin causa confirmada."))
		"epi":
			if not advanced: return
			clear=false
			analyzed=-1.
			if pulse or not placed.has("pads") or not (placed.has("iv") or placed.has("io")) or (shockable() and shocks<2) or clock-epi<180.:
				if placed.has("iv") or placed.has("io"):
					incorrect_meds+=1
					epi=clock
					failed_action("Administración fuera de secuencia")
				else: note("Intento sin acceso funcional. No se administró.",true)
				return
			meds+=1
			epi=clock
			note("Adrenalina simulada registrada. Continuá el ciclo.")
		"tap": tap()
func advance(dt):
	if paused: return
	clock+=dt
	breath=maxf(0.,breath-dt)
	if manual and gap<=0. and clock-last_tap>1.5: stop_cpr()
	if gap>0.:
		var old=gap
		gap=maxf(0.,gap-dt)
		if old>1.5 and gap<=1.5: vent()
		if gap<=0. and manual: last_tap=clock
	elif compressing:
		cpr_time+=dt
		beat+=dt*rate/60.
		if not manual and beat>=1.:
			beat-=1.
			compression()
		elif manual: beat=minf(1.,(clock-last_tap)*1.85)
	if placed.has("bag") and (advanced_air() or pulse) and (pulse or not clear or advanced_air()):
		air_clock+=dt
		if air_clock>=6.:
			air_clock-=6.
			vent()
	var quality=1. if rate>=100 and rate<=120 and depth>=5. and depth<=6. and recoil else .35
	var output=1. if pulse else (.32*quality if compressing and gap<=0. else 0.)
	disruption=maxf(0.,disruption-dt*.055)
	if not pulse: output*=1.-.45*disruption
	flow=lerpf(flow,output,1.-exp(-dt*.65))
	ventilation=lerpf(ventilation,1.-.45*disruption if breath>.0 else 0.,1.-exp(-dt*(1.4 if breath>0. else .13)))
	oxygen=flow*ventilation*(1. if placed.has("o2") else .62)
func report():
	var rows=["Práctica de procedimientos · adulto · "+("SVA" if advanced else "SVB"),"Tiempo %.0f s · pulso evaluado %s · ayuda %s"%[clock,"sí" if checked else "pendiente","sí" if help else "pendiente"],"Compresiones %d · en rango simulado %d · ventilaciones %d · descargas %d"%[beats,good,breaths,shocks],"Tiempo con compresiones %.1f s · primera compresión %s"%[cpr_time,"%.1f s"%first if first>=0 else "sin registrar"],"Incidencias %d · sin valor de certificación"%errors]
	rows.append("Ritmo inicial · "+R[initial]+" · final · "+R[rhythm])
	if not checked: rows.append("Faltó valorar o volver a comprobar el pulso.")
	if initial!=4 and not placed.has("cpr"): rows.append("Faltó iniciar RCP.")
	if initial!=4 and not placed.has("pads"): rows.append("Faltó monitorizar el ritmo.")
	if not placed.has("bag"): rows.append("Faltó ventilación asistida.")
	if not help: rows.append("Faltó activar ayuda.")
	if initial in [0,1] and not shocks: rows.append("No se registró descarga en ritmo desfibrilable.")
	if advanced and initial in [2,3] and not meds: rows.append("Faltó valorar adrenalina en ritmo no desfibrilable.")
	if manual_count: rows.append("Pulsaciones táctiles %d · intervalos registrados %d"%[manual_count,intervals.size()])
	if tool!="": rows.append("Procedimiento incompleto · "+BANK[tool][0])
	rows.append_array(log)
	return "\n".join(rows)
