extends AcceptDialog
const URL="https://mlqnagmbbtmcounefmvz.supabase.co"
const KEY="sb_publishable_1PZCiOgKGRJfOPAxBRrWWA_5gWzRhWq"
var email=LineEdit.new()
var password=LineEdit.new()
var note=Label.new()
var consent=CheckBox.new()
var send=Button.new()
var legajo=false
var busy=false
var scenario="daniel-trauma-v1"
var session=""
var offset=0
var owner_id=""
var turns=[]
func reset_upload():
	session=""
	offset=0
	owner_id=""
	complete=false
	outcome=""

var complete=false
var outcome=""
func _ready():
	title="ACSA Neural Lab"
	exclusive=true
	get_ok_button().text="Cerrar"
	var v=VBoxContainer.new()
	add_child(v)
	v.custom_minimum_size.x=610
	v.add_theme_constant_override("separation",10)
	email.placeholder_text="Correo del campus"
	password.placeholder_text="Contraseña"
	password.secret=true
	consent.text="Autorizo el envío de los intercambios simulados"
	send.text="Ingresar y enviar a Neural Lab"
	if legajo:
		title="Campus ACSA · Legajo XR"
		consent.text="Autorizo guardar indicadores en mi legajo"
		send.text="Ingresar y guardar práctica"
	send.pressed.connect(sync)
	note.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
	for x in [note,email,password,consent,send]:
		x.custom_minimum_size.y=55
		x.add_theme_font_size_override("font_size",20)
		v.add_child(x)
	visibility_changed.connect(func():
		if not visible: password.clear(); email.clear(); consent.button_pressed=false)
func open_report():
	note.text="Diálogos y decisiones predefinidas del caso actual. No se envían audio ni dictados. Requiere acceso habilitado."
	if legajo: note.text="Se envían el caso, el tiempo y los indicadores. Sin diálogos ni audio."
	if outcome!="": note.text=outcome
	elif turns.is_empty(): note.text="Sin intercambios de esta práctica para enviar."
	send.disabled=busy or complete or turns.is_empty()
	popup_centered(Vector2i(680,450))
func call_lab(token,data):
	var http=HTTPRequest.new()
	add_child(http)
	http.timeout=16
	http.max_redirects=0
	var headers=PackedStringArray(["Content-Type: application/json","apikey: "+KEY])
	var path="/auth/v1/token?grant_type=password"
	if token!="":
		path="/rest/v1/rpc/acsa_xr_save_practice" if legajo else "/functions/v1/acsa-neural-training"
		headers.append("Authorization: Bearer "+token)
	if http.request(URL+path,headers,HTTPClient.METHOD_POST,JSON.stringify(data))!=OK:
		http.queue_free()
		return {}
	var reply=await http.request_completed
	http.queue_free()
	if reply[0]!=HTTPRequest.RESULT_SUCCESS or reply[1]<200 or reply[1]>=300: return {}
	var body=JSON.parse_string(reply[3].get_string_from_utf8())
	if legajo and body is String: return {"id":body}
	return body if body is Dictionary else {}
func finish_sync(message):
	note.text=message
	busy=false
	send.disabled=complete
	get_ok_button().disabled=false
func sync():
	if busy or complete or turns.is_empty(): return
	if not consent.button_pressed or email.text.strip_edges()=="" or password.text=="":
		note.text="Completá tus datos y autorizá el envío."
		return
	busy=true
	send.disabled=true
	get_ok_button().disabled=true
	note.text="Verificando acceso…"
	var credentials={"email":email.text.strip_edges(),"password":password.text}
	password.clear()
	var result=await call_lab("",credentials)
	credentials.clear()
	var token=result.get("access_token","")
	var result_owner=result.get("user",{}).get("id","")
	result.clear()
	if token=="": finish_sync("No se pudo iniciar sesión. Revisá la red y tus datos."); return
	if legajo:
		if result_owner=="" or (owner_id!="" and owner_id!=result_owner):
			finish_sync("Reintentá con la misma cuenta del legajo.")
			return
		owner_id=result_owner
		var receipt=await call_lab(token,turns[0])
		complete=receipt.get("id","")==turns[0].p_session
		outcome="Práctica confirmada en tu legajo XR." if complete else "Campus sin confirmación. Revisá permisos y conexión."
		finish_sync(outcome)
		return
	var account=result_owner
	if account=="" or (owner_id!="" and owner_id!=account):
		finish_sync("Usá la cuenta que inició esta práctica.")
		return
	var access=await call_lab(token,{"action":"access"})
	if not access.get("allowed",false): finish_sync("Acceso no confirmado. Revisá los permisos del laboratorio."); return
	owner_id=account
	await upload(token)
	finish_sync(outcome)

func verified_count(reply):
	var rows=reply.get("turns",null)
	if not rows is Array or rows.size()>mini(100,turns.size()-offset): return -1
	for j in rows.size():
		var item=turns[offset+j]
		var row=rows[j]
		if not row is Dictionary or row.get("case_second",-1)!=item.second: return -1
		for key in ["agent","question","answer","topic"]:
			if row.get(key)!=item[key]: return -1
	return rows.size()

func upload(token):
	# The server exposes at most 100 turns per history request.
	while offset<turns.size():
		var count=mini(100,turns.size()-offset)
		var sent=0
		if session=="":
			var started=await call_lab(token,{"action":"start","scenario":scenario,"consent":true})
			session=started.get("id","")
			if not session:
				outcome="Sin inicio confirmado. Revisá la conexión."
				return
		else:
			sent=verified_count(await call_lab(token,{"action":"history_turns","session":session}))
			if sent<0:
				outcome="No se pudo conciliar el historial. No se reenviaron datos."
				return
		while sent<count:
			var data=turns[offset+sent].duplicate()
			data.merge({"action":"turn","session":session,"engine":"local"})
			var reply=await call_lab(token,data)
			if not reply.get("id"): break
			sent+=1
			note.text="Procesados %d de %d"%[offset+sent,turns.size()]
		var n=verified_count(await call_lab(token,{"action":"history_turns","session":session}))
		if n!=count:
			outcome="Envío pendiente. Reintentá con la misma cuenta antes de salir. Se verificará el historial."
			return
		var closed=await call_lab(token,{"action":"close","session":session})
		if closed.get("ok")!=true:
			outcome="Cierre pendiente. Reintentá antes de salir."
			return
		offset+=count
		session=""
	complete=true
	outcome="Neural Lab · %d de %d intercambios verificados. Sesión cerrada."%[offset,turns.size()]
