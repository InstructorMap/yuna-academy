extends RefCounted
const BANK=preload("res://review_bank.gd").CARDS
var index=0
var picks={}
var offsets=[]
func reset():
	picks.clear()
	offsets.clear()
	for card in BANK: offsets.append(randi_range(0,2))
	index=0

func choices():
	var rows=[]
	if not picks.has(index):
		for j in 3: rows.append([str(j+1),"quiz"+str(j)])
	rows.append_array([["Anterior","quiz_prev"],["Siguiente","quiz_next"],["Informe","report"]])
	return rows

func screen(a,id):
	if id=="quiz_next": index=(index+1)%BANK.size()
	if id=="quiz_prev": index=posmod(index-1,BANK.size())
	if id in ["quiz0","quiz1","quiz2"] and a.menu=="study" and not picks.has(index):
		picks[index]=int(id.right(1))
	a.menu="study"
	var row=BANK[index]
	var score=0
	for j in picks:
		if picks[j]==offsets[j]: score+=1
	var body="Repaso adulto · %d de %d · %s\n\n%s\n"%[index+1,BANK.size(),row[0],row[2]]
	for j in 3: body+="\n%d    %s"%[j+1,row[3+posmod(j-offsets[index],3)]]
	if picks.has(index):
		body+="\n\nElegiste %d · Referencia %d · %s\n"%[picks[index]+1,offsets[index]+1,row[1]]
		body+="\nQué reconocer · "+row[6]+"\n\nTécnica · "+row[7]+"\n\nVerificación · "+row[8]+"\n\n"+row[9]
	a.status.text="Autoevaluación independiente · %d aciertos de %d respuestas · Sin nota oficial"%[score,picks.size()]
	a.show_text(body)
	a.buttons()
