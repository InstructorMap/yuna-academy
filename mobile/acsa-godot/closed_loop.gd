extends RefCounted
# Only resolve an affirmative against a live, explicitly addressed order.
const PROMPTS={
	"monitor":"¿Querés que le conecte el monitor a Daniel?",
	"cuff":"¿Querés que use el tensiómetro con Daniel?",
	"o2":"¿Querés que le coloque oxígeno a Daniel?",
	"bag":"¿Querés que use la bolsa y máscara con Daniel?",
	"pulse":"¿Querés que le tome el pulso a Daniel?",
	"pressure":"¿Querés que le tome la presión a Daniel?"
}
const TERMS={"monitor":"monitor","monitoreo":"monitor","monitorizalo":"monitor","monitoriza":"monitor","monitorea":"monitor","monitorealo":"monitor","electrodos":"monitor","tensiometro":"cuff","manguito":"cuff","oxigeno":"o2","o2":"o2","ambu":"bag","bvm":"bag","bolsa":"bag","pulso":"pulse","presion":"pressure","torniquete":"Torniquete","vendaje":"Vendaje","compresion":"Compresión"}
const YES=["si","dale","afirmativo","confirmado","confirmo","correcto","ok","si dale","si por favor","hacelo","si hacelo","adelante","conectalo","si conectalo","usalo","si usalo","de una","procede","ponele","colocalo","mandale"]
var delegated=[]
func report():
	var out=""
	for h in delegated:
		out+="%d s · %s · Monitor conectado por orden confirmada. Técnica manual del alumno sin observar. Reevaluación %s.\n"%[h.time,h.actor,h.review]
	return out
func review(seconds):
	if not delegated.is_empty() and delegated.back().review=="pendiente":
		delegated.back().review="a los %d s"%seconds
var pending=""
var owner=""
var expiry=0
func clear():
	pending=""
	owner=""
func select(a,who):
	a.actor=who
	a.team_btn.text=who
	a.team_btn.icon=a.portraits.get(who)
func ask(a):
	a.menu="confirm26"
	a.buttons()
	a.say(owner+" · "+PROMPTS[pending])
func resolve(a,yes):
	var id=pending
	var who=owner
	clear()
	a.menu=""
	a.buttons()
	if not yes or id=="" or a.elapsed>=expiry:
		a.say("Orden cancelada." if not yes else "Repetí la orden.")
		return
	select(a,who)
	if id=="monitor":
		# Delegation is observed separately. Never award manual technique points.
		delegated.append({"time":a.elapsed,"actor":who,"review":"pendiente"})
		a.monitoring=true
		a.bedside.sync_case(a)
		a.clinical.capture(a)
		a.observed.monitor=a.elapsed
		a.evidence.monitor=a.elapsed
		a.count_actions+=1
		a.refresh()
		a.record(who+" · Monitor conectado.")
		a.lab.turns.append({"agent":who.to_lower(),"question":"Monitor delegado y confirmado","answer":"Conectado · técnica del alumno sin observar","second":a.elapsed,"topic":"procedimiento"})
	else: a.act(id)
func handle(a,t):
	if a.menu in ["reason","score","explain"]: return false
	var who=""
	var ids=[]
	var rest=[]
	var explicit=false
	for w in t.split(" ",false):
		if w in ["apollo","apolo","sofia","sophia"]:
			var name_="Apollo" if w in ["apollo","apolo"] else "Sophia"
			if who!="" and name_!=who:
				clear()
				a.menu=""
				a.buttons()
				a.say("¿A cuál de los dos se lo pedís?")
				return true
			who=name_
			continue
		if w in TERMS and TERMS[w] not in ids: ids.append(TERMS[w])
		if w in ["usa","usalo","toma","medi","coloca","ventila"]: explicit=true
		rest.append(w)
	var reply=" ".join(rest)
	if a.menu=="confirm26" and pending!="":
		if reply in YES or reply.trim_suffix(" por favor").trim_suffix(" ahora") in YES:
			if who!="" and who!=owner: a.say(owner+" · "+PROMPTS[pending])
			else: resolve(a,true)
			return true
		if reply in ["espera","negativo","dejalo","atras","volver","mejor no","olvidalo"]:
			resolve(a,false)
			return true
		if ids.is_empty():
			if "brazo" in rest or "pierna" in rest or "ayuda" in rest or "reevaluar" in rest or reply.begins_with("daniel "):
				clear()
				a.menu=""
				a.buttons()
				return false
			ask(a)
			return true
		clear()
		a.menu=""
		a.buttons()
	if a.menu=="site" and ids.is_empty(): return false
	if ids.size()>1:
		a.say("¿Qué querés que haga primero?")
		return true
	if ids.is_empty() or ids[0] not in PROMPTS: return false
	if who=="" and reply not in ["monitor","el monitor","monitoreo","ambu","bvm","electrodos"] and ids[0]!="monitor": return false
	if reply in ["quitar oxigeno","retirar oxigeno","saca el oxigeno","retirar bolsa","saca la bolsa"]:
		a.act("o2_off" if ids[0]=="o2" else "bag_off")
		return true
	for word in rest:
		if word.begins_with("desconect") or word in ["quita","retira","saca","desconecta","apaga","sin","detene","suspende","pares","desconectes","saques"]:
			a.say("No voy a conectarlo. Indicame la acción de retiro.")
			return true
	if explicit and ids[0]!="monitor":
		select(a,who if who!="" else a.actor)
		a.act(ids[0])
		return true
	owner=who if who!="" else a.actor
	select(a,owner)
	pending=ids[0]
	expiry=a.elapsed+25
	ask(a)
	return true
