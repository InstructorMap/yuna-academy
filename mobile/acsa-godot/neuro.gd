extends RefCounted
# Adult scripted exercises only. Dimensionless model parameters, not clinical cutoffs.
# Observations and scoring are separate. AVDI is never calculated from a GCS sum.
const E=["NE","No abre","Abre a presión simulada","Abre a la voz","Apertura espontánea"]
const V=["Lenguaje no evaluable","Sin emisión","Sonidos sin palabras","Palabras aisladas","Conversación confusa","Orientado"]
const M=["NE","Sin movimiento","Extensión","Flexión anormal","Flexión normal","Localiza","Cumple dos órdenes"]
const A=["A","V","D","I"]
const LINES={"norient":"Soy Daniel. Estoy en una camilla. Sé dónde estoy.","nconf":"Soy Daniel… ¿dónde estoy? No me acuerdo.","nwords":"Casa… dolor…","nlang":"Yo… quiero… no me sale.","nmild":"Ahora no me duele mucho.","npain":"Me duele. Por favor, pará."}
var key=""
var grade=0
var eye=4
var verbal=5
var motor=6
var avdi=0
var hypoxia=0.
var low_flow=0.
var injury=0.
var pain=0.
var stimulus=0.
var arm_lift=0.
var focus=false
var tbi=false
var aphasia=false
var pupil=[3.5,3.5]
var reactive=[1.,1.]
var light=-1
var flash=0.
var seen={}
var snapshot=[]
var picks=[]
var records=[]
var checks=[]
var flashed=false
var last_look=0
var history=[]
var previous=""
var started=0
var notes=[]
func reset(a):
	key=a.study.get("id","")
	tbi=key=="neuro-3"
	aphasia=key=="neuro-2"
	hypoxia=0.
	low_flow=0.
	stimulus=0.
	arm_lift=0.
	light=-1
	flash=0.
	records=[]
	checks=[]
	flashed=false
	history=[]
	previous=""
	clear_exam()
	step(a,false)
func clear_exam():
	seen={}
	notes=[]
	snapshot=[]
	picks=[]
	started=0
func step(a,advance=true):
	# Integrate both burdens separately, with slower recovery than onset.
	var oxygen=clampf((94.-a.sat)/15.,0.,1.)
	var flow=maxf(clampf((.92-a.cardio.delivery)/.54,0.,1.),clampf((98.-a.sbp)/46.,0.,1.))
	if advance:
		hypoxia=lerpf(hypoxia,oxygen,.043 if oxygen>hypoxia else .022)
		low_flow=lerpf(low_flow,flow,.035 if flow>low_flow else .016)
		stimulus=maxf(0.,stimulus-.33)
		arm_lift=maxf(0.,arm_lift-.27)
	injury=0.
	if tbi: injury=.28+.75*a.burden
	elif key in ["neuro-4","neuro-5"]: injury=.29+.55*a.burden
	elif a.study.get("clinical_profile","") in ["toxic","metabolic"]: injury=.79*a.burden
	var stress=maxf(injury,maxf(hypoxia,low_flow)+.22*minf(hypoxia,low_flow))
	stress=maxf(stress,a.lesson.strain*.82)
	grade=0
	for boundary in [.25,.44,.59,.71,.82,.91,.985]:
		if stress>=boundary: grade+=1
	eye=[4,4,3,3,2,2,1,1][grade]
	verbal=[5,4,4,3,2,2,1,1][grade]
	motor=[6,6,6,5,5,4,3,1][grade]
	if grade==6 and stress>.95: motor=2
	avdi=[0,0,1,1,2,2,2,3][grade]
	if aphasia and verbal>=3: verbal=0
	focus=key=="neuro-1" or (tbi and injury>.47)
	var shift=smoothstep(.38,.81,injury) if tbi else 0.
	pupil=[3.5+2.75*shift,3.5]
	reactive=[1.-shift,1.]
	pain=clampf((.57 if a.trauma.tear or tbi or key=="neuro-4" else .08)+a.lesson.discomfort*.48+stimulus*.55,0.,1.)*[1.,1.,.92,.8,.72,.51,.18,0.][grade]
	var mark=signature()
	if mark!=previous:
		if snapshot.is_empty(): clear_exam()
		history.append("%d s · %s"%[a.elapsed,mark])
		previous=mark
func state():
	return 2 if avdi>=2 else (1 if grade>0 else 0)
func summary():
	return ["Atento","Desorientado","Somnoliento","Contacto breve","Reacciona al estímulo simulado","Retira al estímulo simulado","Postura anormal","Sin respuesta"][grade]+(" · habla limitada" if aphasia and verbal==0 else "")
func signature():
	return describe([avdi,eye,verbal,motor])
func describe(v):
	return "AVDI %s · E%d V%s M%d · %s"%[A[v[0]],v[1],str(v[2]) if v[2] else "NE",v[3],"Glasgow "+str(v[1]+v[2]+v[3]) if v[2] else "sin total"]
func reply(normal):
	if verbal==5: return normal
	if verbal in [0,3,4]: return "Daniel · "+LINES[{0:"nlang",3:"nwords",4:"nconf"}[verbal]]
	return "Sin respuesta verbal a la voz."
func diam(i):
	return pupil[i]-1.65*reactive[i]*flash
func animate(dt):
	flash=move_toward(flash,1. if light>=0 else 0.,dt*3.)
	if not flashed and flash>=1. and light>=0:
		flashed=true
		checks.append("%d s · Luz %s · %s → %s"%[last_look,["OD","OI"][light],findings(),pupils_text()])
func pupils_text():
	return "OD %.1f mm · OI %.1f mm"%[diam(0),diam(1)]
func observe(a,id):
	var line=""
	match id:
		"look": line="Ojos abiertos en reposo." if eye==4 else "Ojos cerrados en reposo."
		"voice":
			line=reply("Daniel · "+LINES.norient)
			if eye==3: line="Abre los ojos. "+line
			if eye==2 or eye==1: line="No abre ni habla ante la voz."
		"move":
			if motor==6: arm_lift=1.
			line="Cumple ambas órdenes. "+("Brazo izquierdo débil, derecho conservado." if focus else "Fuerza similar en ambos brazos.") if motor==6 else "No cumple las órdenes."
		"touch":
			line=("Refiere menor sensibilidad en el brazo izquierdo." if focus else "Refiere sentir el contacto en ambos brazos.") if motor==6 and verbal>=4 else "Sensibilidad subjetiva no evaluable."
		"stim":
			if not seen.has("look") or not seen.has("voice") or not seen.has("move"): return "Primero observá la respuesta a la voz y a las órdenes."
			if motor==6: return "Cumple órdenes. Este ejercicio no requiere estímulo adicional."
			stimulus=1.
			line="%s · %s · %s"%[E[eye],V[verbal],M[motor]]
		"right","left","off":
			last_look=a.elapsed
			flashed=false
			light={"right":0,"left":1,"off":-1}[id]
			flash=0.
			line="Luz apagada." if light<0 else "Luz en "+["OD","OI"][light]+" · observá ambas pupilas."
	seen[id]=a.elapsed
	if id in ["move","touch","stim"]: checks.append("%d s · %s"%[a.elapsed,line])
	if id in ["look","voice","move","touch","stim"]:
		notes.append(line)
		if notes.size()>5: notes.pop_front()
	return line
func ready_to_score():
	return seen.has("look") and seen.has("voice") and seen.has("move") and (motor==6 or seen.has("stim"))
func begin(a):
	if not ready_to_score(): return false
	snapshot=[avdi,eye,verbal,motor]
	started=a.elapsed
	picks=[]
	return true
func prompt():
	return ["AVDI · respuesta inicial","Glasgow · apertura ocular","Glasgow · mejor respuesta verbal","Glasgow · mejor respuesta motora"][picks.size()]
func options():
	var values=[["A","V","D","I"],["1","2","3","4"],["NE","1","2","3","4","5"],["1","2","3","4","5","6"]][picks.size()]
	var result=[]
	for val in values: result.append([val,"ns_"+val])
	result.append(["Cancelar","neuro"])
	return result
func answer(a,id):
	if snapshot.size()!=4 or picks.size()>=4 or not id in options().map(func(o):return o[1]): return ""
	var val=id.trim_prefix("ns_")
	picks.append(A.find(val) if picks.is_empty() else (0 if val=="NE" else int(val)))
	if picks.size()<4: return prompt()
	var missed=[]
	for i in 4:
		if picks[i]!=snapshot[i]: missed.append(["AVDI","ocular","verbal","motora"][i])
	var result="4/4" if missed.is_empty() else "Revisá "+", ".join(missed)
	var target=describe(snapshot)
	records.append("%d s · Alumno %s\nReferencia %s · %s"%[started,describe(picks),target,result])
	clear_exam()
	return "Valoración registrada." if a.lesson.mode==1 else result+" · "+target
func report():
	var rows=["\nEvolución neurológica simulada"]
	if tbi: rows.append("Caso de traumatismo craneoencefálico · progresión programada.")
	rows.append_array(history)
	rows.append("Pupilas basales finales · OD %.1f / OI %.1f mm"%pupil)
	if records.is_empty(): rows.append("Sin valoración AVDI y Glasgow completada.")
	rows.append_array(checks)
	rows.append_array(records)
	return "\n".join(rows)+"\n"
func findings():
	var values=[]
	for i in 2:
		var label="OD" if i==0 else "OI"
		var response="reactiva" if reactive[i]>.8 else ("lenta" if reactive[i]>.1 else "sin reacción apreciable")
		values.append("%s %.1f mm %s"%[label,pupil[i],response])
	return " · ".join(values)
