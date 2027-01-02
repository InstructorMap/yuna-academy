extends RefCounted
# Training rubric for synthetic cases. Each row stores its reference answer first.
const BANK={
"Torniquete":[
 ["¿Por qué lo elegís?","Sangrado grave de un miembro","Dolor aislado","Cualquier herida"],
 ["¿Dónde ubicás la cinta?","5–7,5 cm proximal, fuera de articulación","Sobre la herida","Distal a la herida"],
 ["¿Cómo lo ajustás?","Tensar, girar hasta cese y fijar","Cerrar sin tensar","Aflojar por intervalos"],
 ["¿Qué resultado esperás?","Cese del sangrado externo","Recuperar volumen de inmediato","Subir la saturación"],
 ["¿Cómo lo verificás?","Revisar sangrado y registrar hora","Solo medir temperatura","Cubrir sin revisar"]],
"Compresión":[
 ["¿Por qué la elegís?","Sangrado externo accesible","Fiebre aislada","Dolor sin sangrado"],
 ["¿Dónde apoyás la gasa?","Sobre el foco visible","Lejos de la lesión","Sobre la articulación vecina"],
 ["¿Cómo la realizás?","Presión firme y sostenida","Levantar para mirar a intervalos","Apoyar sin presión"],
 ["¿Qué resultado esperás?","Detener el sangrado visible","Restituir volumen perdido","Normalizar toda la presión arterial"],
 ["¿Cómo lo verificás?","Controlar sangrado y perfusión","Solo escuchar el monitor","Solo preguntar por dolor"]],
"Vendaje":[
 ["¿Por qué lo elegís en este ejercicio?","Mantener el control ya logrado","Reemplazar toda reevaluación","Tratar una desaturación"],
 ["¿Dónde centrás el apósito?","Sobre la lesión","Lejos de la lesión","Solo en el pie"],
 ["¿Cómo lo aplicás?","Fijar con presión y revisar distal","Dejarlo suelto","Ocluir hasta perder el pulso"],
 ["¿Qué resultado esperás?","Sin resangrado y con perfusión","Desaparición del dolor","Aumento inmediato del volumen"],
 ["¿Cómo lo verificás?","Revisar apósito y circulación distal","Solo leer la frecuencia","Omitir controles"]],
"Monitor":[
 ["¿Por qué lo conectás?","Seguir tendencias de signos vitales","Confirmar un diagnóstico único","Sustituir la valoración"],
 ["¿Qué zona elegís para el oxímetro?","Dedo con perfusión adecuada","Sobre la ropa","Extremidad sin perfusión"],
 ["¿Cómo validás la señal?","Contrastar pulso y señal estable","Aceptar cualquier número","Ignorar el movimiento"],
 ["¿Qué resultado esperás?","Obtener valores y tendencias","Corregir la hipoxia","Detener el sangrado"],
 ["¿Cómo lo verificás?","Comparar con clínica y repetir","Solo mirar una cifra","Omitir la reevaluación"]],
"Manguito":[
 ["¿Por qué lo usás?","Medir la presión arterial","Medir la saturación","Corregir la presión"],
 ["¿Dónde lo colocás en esta práctica?","Brazo descubierto y apoyado","Sobre la manga","Encima del codo"],
 ["¿Cómo preparás la medición?","Tamaño adecuado y brazo a nivel cardíaco","El más chico disponible","Brazo en movimiento"],
 ["¿Qué resultado esperás?","Una lectura de presión arterial","Un diagnóstico definitivo","Que se detenga el sangrado"],
 ["¿Cómo lo verificás?","Revisar técnica y repetir si hay dudas","Ignorar diferencias","Usar solo la primera cifra"]],
"Oxígeno":[
 ["¿Por qué lo elegís?","Hipoxemia según el contexto","Dolor aislado","Toda lesión cutánea"],
 ["¿Dónde va la máscara?","Sobre nariz y boca","Solo sobre la boca","Sobre el cuello"],
 ["¿Cómo la usás?","Verificar fuente, ajustar y titular","Dejar desconectada","Ignorar la ventilación"],
 ["¿Qué resultado esperás?","Mejorar oxigenación si responde","Controlar el sangrado","Sustituir la ventilación"],
 ["¿Cómo lo comprobás?","Clínica y oximetría fiable","Solo mirar la fuente","No reevaluar"]],
"Bolsa y máscara":[
 ["¿Por qué la elegís?","Ventilación ineficaz","Solo dolor","Presión alta aislada"],
 ["¿Dónde se apoya la máscara?","Sellando nariz y boca","Sobre el abdomen","Solo en la nariz"],
 ["¿Cómo asistís?","Abrir vía, sellar y elevar el tórax","Dejar fuga evidente","Ventilar sin pausa"],
 ["¿Qué resultado esperás?","Expansión torácica visible","Recuperar volumen perdido","Frenar hemorragia"],
 ["¿Cómo lo comprobás?","Revisar expansión y respuesta","Solo mirar el reloj","Ignorar la fuga"]]}
const LABELS=["Indicación","Anatomía","Técnica","Objetivo","Verificación"]
const VOICES=["why","where","how","goal","verify"]
var rows=[]
var answers=[]
var history=[]
var sequence=[]
var current=""
var site=""
var shift=0
var severity=false
var baseline=false
var maintained=false
var held=false
var speaker=""
func reset():
	history.clear()
	sequence.clear()
	held=false
	maintained=false
	clear()
func clear():
	current=""
	rows=[]
	answers=[]
func begin(a,kind,zone):
	clear()
	current=kind
	site=zone
	speaker=a.actor
	rows=BANK[kind]
	shift=randi_range(0,2)
	severity=severe(a)
	baseline=a.loss_active
func severe(a):
	return a.loss_active and (a.selected<0 or a.study.get("id","")=="hemorrhage-3")
func finding(a):
	if not a.loss_active: return "Sin sangrado externo visible."
	return "Pierna · flujo abundante y continuo. Escenario de hemorragia grave." if severe(a) else "Pierna · sangrado externo accesible."
func index_for(slot):
	return (int(slot)+shift+answers.size())%3
func options():
	var opts=[]
	for i in 3: opts.append([str(i+1)+" · "+rows[answers.size()][1+index_for(i)],"pick"+str(i)])
	opts.append(["Atrás","previous"])
	opts.append(["Cancelar","back"])
	return opts
func prompt():
	var j=answers.size()
	return "%s · %s · %d/5   %s"%( [speaker,current,j+1,rows[j][0]] )
func vitals(a):
	return "FC %d · PA %d/%d · FR %d · SpO₂ %d%%"%[roundi(a.hr),roundi(a.sbp),roundi(a.dbp),roundi(a.rr),roundi(a.sat)]
func finish(a):
	var indicated=current in ["Monitor","Manguito"] or (site=="Pierna" and ((current=="Torniquete" and severity) or (current=="Compresión" and baseline) or (current=="Vendaje" and held and not baseline)))
	var breathing=current in ["Oxígeno","Bolsa y máscara"]
	if breathing: indicated=a.cardio.relevant(current)
	var explanations=[]
	var chosen=[]
	for i in 5:
		chosen.append(rows[i][answers[i]+1])
		if answers[i]!=0: explanations.append(LABELS[i]+" → "+rows[i][1])
	if not indicated: explanations.append("Revisar indicación y zona según los hallazgos del caso.")
	var effective=(indicated or breathing) and answers[1]==0 and answers[2]==0
	history.append({"kind":current,"site":site,"start":a.elapsed,"before":vitals(a),"answers":chosen,"indices":answers.duplicate(),"indicated":indicated,"notes":explanations,"effective":effective,"result":"Interrumpida","after":"","check":"","end":-1,"actor":speaker})
	return effective
func complete(a,result):
	var h=history.back()
	h.end=a.elapsed
	h.result=result
	h.after=vitals(a)
	var detail=[]
	for i in 5: detail.append(LABELS[i]+" · "+h.answers[i])
	a.lab.turns.append({"agent":h.actor.to_lower(),"question":"Simulación · "+h.kind+" · "+h.site+" · opciones elegidas","answer":" / ".join(detail)+" / Resultado observado · "+result,"second":a.elapsed,"topic":"procedimiento"})
func review(a):
	if history.is_empty(): return
	var h=history.back()
	if h.end>=0 and h.check=="":
		h.check="%d s · %s · %s"%[a.elapsed,a.cardio.cue() if h.kind in ["Bolsa y máscara","Oxígeno"] else finding(a),vitals(a)]
func trace(id):
	var key={"reeval":"reevaluar","handover":"handover","scene":"scene","control":"control"}.get(id,"assess_"+id if id in ["x","a","b","c","d","e"] else "")
	if key!="": sequence.append(key)
func report(a):
	var expected=a.study.get("expected_actions",["assess_x","control","assess_a","assess_b","assess_c","assess_d","assess_e","reevaluar","handover"])
	var last=-1
	var out="\nProtocolo del caso · referencia docente, sin nota automática\n"
	var faults=[]
	if sequence.is_empty() or sequence[0]!="scene": faults.append("seguridad de escena sin registro inicial")
	for k in expected:
		var label={"control":"Control de sangrado","reevaluar":"Reevaluación","handover":"Pase"}.get(k,k.replace("assess_","").to_upper())
		if k=="reevaluar":
			# An early local check is valid. It does not replace the general review.
			var check=sequence.find(k,last+1)
			if check<0: faults.append("Reevaluación general posterior pendiente")
			else: last=check
			continue
		var idx=sequence.find(k,last+1)
		if idx<0: idx=sequence.find(k)
		if idx<0: faults.append(label+" pendiente")
		elif idx<last: faults.append(label+" fuera de secuencia inicial")
		last=maxi(last,idx)
	out+=("Secuencia registrada" if faults.is_empty() else " · ".join(faults))+"\n"
	for h in history:
		out+="\n%d s · %s · %s · %s\n"%[h.start,h.actor,h.kind,h.site]
		for i in 5: out+=LABELS[i]+": "+h.answers[i]+"\n"
		out+="Resultado: "+h.result+"\nAntes: "+h.before+"\n"
		if h.end>=0:
			if h.kind in ["Oxígeno","Bolsa y máscara"]:
				out+="Revisión docente · contrastar la indicación con ventilación, oxigenación y protocolo local.\n"
			else: out+="Pertinencia en el caso · "+("acorde" if h.indicated else "revisar herramienta o zona")+"\n"
			out+="Ejecución simulada · "+("técnica seleccionada válida" if h.effective else "sin efecto buscado")+"\n"
			if h.indices[3]!=0: out+="Contrastar el resultado elegido con el observado.\n"
		if h.end>=0: out+="Al finalizar (%d s): %s\n"%[h.end,h.after]
		out+="Comprobación posterior: "+(h.check if h.check!="" else "pendiente")+"\n"
		out+="Revisión: "+("respuestas acordes con la pauta" if h.notes.is_empty() else " · ".join(h.notes))+"\n"
	return out+"Ejercicio sintético. La destreza manual requiere observación docente.\n"
