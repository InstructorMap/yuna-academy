extends Control
var model
var vital
const CYAN=Color("58d6e0")
const RED=Color("ff8274")
const GOLD=Color("edc270")
const FAINT=Color("9ab9cb")
const WHITE=Color("f1f8fa")
func _ready():
	mouse_filter=Control.MOUSE_FILTER_IGNORE
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
func word(x,y,s,col=WHITE,sz=20):
	draw_string(ThemeDB.fallback_font,Vector2(x,y),s,HORIZONTAL_ALIGNMENT_LEFT,-1,sz,col)
func link(a,b,col,q):
	draw_line(a,b,col.darkened(.38),6,true)
	var dir=(b-a).normalized()
	for i in 4:
		var p=a.lerp(b,fposmod(model.transit+i*.25,1.))
		draw_circle(p,clampf(4.*q,1.8,6.),col)
	var tip=a.lerp(b,.7)
	for side in [-1,1]: draw_line(tip,tip-12*dir+dir.orthogonal()*side*7,col,3,true)
func _draw():
	if model==null or size.y<1: return
	var scale_factor=minf(size.x/1120.,size.y/380.)
	draw_rect(Rect2(Vector2.ZERO,size),Color("071d2af8"))
	draw_set_transform((size-Vector2(1120,380)*scale_factor)*.5,0,Vector2.ONE*scale_factor)
	var m=model
	word(16,28,"CIRCULACIÓN  /  MODELO ADULTO",FAINT,18)
	var pulse=pow(maxf(0.,sin(m.beat*TAU)),3.)
	var breath=vital.motion.breath_wave(vital.phase)*m.ventilation if vital.rr>0 else 0.
	var left=Vector2(116,190)
	var right=Vector2(418,190)
	for sign_side in [-1,1]:
		var y=190+sign_side*115
		link(left,Vector2(234,y),CYAN,m.flow[0]) if sign_side<0 else link(Vector2(234,y),left,CYAN,m.flow[3])
		link(Vector2(300,y),right,RED,m.flow[1]) if sign_side<0 else link(right,Vector2(300,y),RED,m.flow[2])
		for side in [-1,1]:
			draw_circle(Vector2(267+side*17,y),18+breath*5 if sign_side<0 else 17,Color("bc8b89") if sign_side<0 else GOLD)
	for p in [left,right]:
		var col=CYAN if p==left else RED
		draw_circle(p,45.-6.*pulse*m.stroke,col.darkened(.55))
		draw_arc(p,45.-6.*pulse*m.stroke,0,TAU,64,col,3,true)
		word(p.x-16,p.y+8,"VD" if p==left else "VI",WHITE,22)
	word(207,121,"PULMONES",WHITE,18)
	word(225,270,"TEJIDOS",WHITE,18)
	word(18,81,"A. pulmonar",CYAN,17)
	word(377,81,"V. pulmonares",RED,17)
	word(23,308,"Venas cavas",CYAN,17)
	word(403,308,"Aorta",RED,17)
	word(20,362,"Menor O₂",CYAN,18)
	word(152,362,"Mayor O₂",RED,18)
	word(289,362,"Esquema de flujo",FAINT,18)
	draw_line(Vector2(530,8),Vector2(530,368),Color("345363"),2)
	word(558,28,"ÍNDICES SIMULADOS   /   REFERENCIA 100",FAINT,18)
	var metrics=[["Volumen",m.volume,GOLD],["Gasto",m.output,WHITE],["Ventilación",m.ventilation,CYAN],["Aporte O₂",m.delivery,RED]]
	for i in 4:
		var x=558+140*i
		var row=metrics[i]
		word(x,68,row[0],row[2],18)
		word(x,108,"%.0f"%[100.*row[1]],row[2],32)
	word(558,154,"SpO₂ %.0f %%    FC %.0f    FR %.0f"%[vital.sat,vital.hr,vital.rr],WHITE,23)
	for j in 4:
		draw_line(Vector2(558,186+j*39),Vector2(1090,186+j*39),Color("254557"),1)
	for col in [2,3,4]:
		var line=PackedVector2Array()
		for r in m.trace:
			line.append(Vector2(1090-(m.elapsed-r[0])*8.86,303-clampf(r[col],0.,120.)*.975))
		if line.size()>1: draw_polyline(line,[RED,CYAN,GOLD][col-2],2.5,true)
	word(558,331,"Últimos 60 s   ·   volumen / ventilación / aporte de O₂",FAINT,17)
	word(558,363,"Oxígeno %s     Bolsa y máscara %s"%["activo" if m.oxygen else "inactivo","activa" if m.bag else "inactiva"],WHITE,19)
