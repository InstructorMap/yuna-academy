extends RefCounted
static func normalize(raw):
	var t=raw.to_lower()
	for pair in ["áa","ée","íi","óo","úu","üu"]: t=t.replace(pair[0],pair[1])
	for symbol in [",",".","¡","!","¿","?",";",":","-","\n"]: t=t.replace(symbol," ")
	return " ".join(t.split(" ",false))

const QUESTIONS={
	"location":["donde te duele","donde le duele","donde sentis el dolor","en que parte"],
	"radiation":["se te corre","se corre","se irradia","se extiende"],
	"symptoms":["que te pasa","que sentis","que te ocurre","como te sentis"],
	"meal":["cuando comiste","ultima vez que comiste","comiste algo"],
	"medication":["que tomas","tomas algo","tomas medicamentos"],
	"history":["tenes alguna enfermedad","que enfermedades","enfermedades previas"],
	"severity":["cuanto te duele","del uno al diez","del cero al diez"],
	"onset":["cuando te empezo","cuando comenzo","cuando arranco"],
	"provoking":["que lo alivia","que te alivia","que lo agrava"],
	"quality":["como te duele","como describirias"],
	"mechanism":["que te paso","que ocurrio"],
	"trend":["como evoluciono","tendencias","tendencia","comparar signos"],
	"handover":["hacer el pase","pase de paciente","entregar al paciente"],
	"reeval":["volver a evaluar","revalora","reevaluar","reevalua","revisar de nuevo"],
	"scene":["seguridad de escena","escena segura","evaluar escena"]
}
static func intent(t):
	var padded=" "+t+" "
	for key in QUESTIONS:
		for phrase in QUESTIONS[key]:
			if (" "+phrase+" ") in padded: return key
	return ""

static func answer(a,t):
	var q=t
	for prefix in ["elijo la opcion ","la opcion ","opcion ","elijo ","respuesta "]:
		if q.begins_with(prefix):
			q=q.trim_prefix(prefix)
			break
	q=q.trim_suffix(" por favor").trim_suffix(" dale")
	for start in ["vamos con la ","me quedo con la ","creo que la ","seria la ","la numero ","numero "]:
		if q.begins_with(start):
			q=q.trim_prefix(start)
			break
	var choices=a.practice.options()
	for slot in 3:
		if q in [["1","uno","una","primera","la primera"],["2","dos","segunda","la segunda"],["3","tres","tercera","la tercera"]][slot]: return slot
		if q==normalize(choices[slot][0].substr(4)): return slot
	var words=q.split(" ",false)
	if words.size()<2 or "no" in words: return -1
	var candidate=-1
	for slot in 3:
		var reference=normalize(choices[slot][0].substr(4))
		if (" "+q+" ") in (" "+reference+" "):
			if candidate>=0: return -1
			candidate=slot
	return candidate
