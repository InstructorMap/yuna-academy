extends Control
var n
var exam=false
func _ready():
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter=MOUSE_FILTER_IGNORE
func word(x,y,s,c="e5f6ff",sz=20):
	draw_string(ThemeDB.fallback_font,Vector2(x,y),s,HORIZONTAL_ALIGNMENT_LEFT,-1,sz,Color(c))
func _draw():
	if not n: return
	var f=minf(size.x/1170.,size.y/365.)
	draw_rect(Rect2(Vector2.ZERO,size),Color("081d2cfb"))
	draw_set_transform((size-Vector2(1170,365)*f)*.5,0,Vector2.ONE*f)
	word(24,37,"D   /   EXPLORACIÓN NEUROLÓGICA","68ded3",20)
	word(24,80,"Reflejo fotomotor","ffffff",26)
	for i in 2:
		var p=Vector2(146+i*264,184)
		var lit=n.light==i
		draw_circle(p,82,Color("ebbb65") if lit else Color("29536b"))
		draw_circle(p,77,Color("f3f1df") if lit else Color("adbec6"))
		draw_circle(p,62,Color("192f3c"))
		draw_circle(p,58,Color("967348") if lit else Color("584835"))
		for j in 144:
			var d=Vector2.RIGHT.rotated(j*TAU/144.)
			draw_line(p+d*19,p+d*(54+3*sin(j*13.)),Color("d6b77e").darkened(.34+.22*sin(j*4.)),1.55,true)
		draw_circle(p,9.*n.diam(i),Color("06121b"))
		draw_circle(p+Vector2(-19,-20),7.,Color("ffffffc8"))
		word(p.x-68,304,("OD" if i==0 else "OI")+"   %.1f mm"%n.diam(i),"ffffff",22)
	word(24,345,"Esquema ampliado · lados de Daniel","99bfce",18)
	draw_line(Vector2(546,20),Vector2(546,345),Color("285065"),2.)
	word(577,37,"HALLAZGOS   /   "+("EXAMEN" if exam else "PRÁCTICA"),"68ded3")
	var y=81
	for note in n.notes:
		var font=ThemeDB.fallback_font
		var sz=clampi(int(552.*20./maxf(1.,font.get_string_size(note,HORIZONTAL_ALIGNMENT_LEFT,-1,20).x)),14,20)
		word(577,y,note,"edf6fa",sz)
		y+=43
	if not n.notes.size(): word(577,89,"Observá a Daniel y compará ambos lados.","c4d5e0")
	word(577,311,"Luz   "+["OD","OI","apagada"][n.light],"ffd290")
	word(577,344,"NE = no evaluable  ·  Registro por componentes","99bfce",18)
