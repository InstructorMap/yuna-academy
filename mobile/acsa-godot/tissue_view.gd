extends Control
# Enlarged longitudinal teaching section, isolated from the scene and its colliders.
var port
var section
var info
var blood
var artery
var angle=0.

var shell=false
var cache=""
func _ready():
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter=Control.MOUSE_FILTER_IGNORE
	var bg=ColorRect.new()
	bg.color=Color("081e2e")
	add_child(bg)
	bg.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	var frame=SubViewportContainer.new()
	frame.stretch=true
	add_child(frame)
	frame.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	frame.anchor_right=.65
	port=SubViewport.new()
	port.own_world_3d=true
	frame.add_child(port)
	port.render_target_update_mode=SubViewport.UPDATE_WHEN_VISIBLE
	var cam=Camera3D.new()
	port.add_child(cam)
	cam.position=Vector3(0,.22,5.)
	cam.look_at(Vector3.ZERO)
	cam.fov=31.
	cam.environment=Environment.new()
	cam.environment.background_mode=Environment.BG_COLOR
	cam.environment.background_color=Color("0b2637")
	cam.environment.ambient_light_source=Environment.AMBIENT_SOURCE_COLOR
	cam.environment.ambient_light_color=Color("ffede0")
	cam.environment.ambient_light_energy=.49
	var light=DirectionalLight3D.new()
	port.add_child(light)
	light.rotation_degrees=Vector3(-42,-28,0)
	light.light_energy=1.25
	section=Node3D.new()
	port.add_child(section)
	info=Label.new()
	info.add_theme_font_size_override("font_size",21)
	info.add_theme_color_override("font_color",Color("d3f6f4"))
	info.vertical_alignment=VERTICAL_ALIGNMENT_CENTER
	add_child(info)
	info.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	info.anchor_left=.67
func reset():
	angle=0.
	shell=false
	cache=""
	hide()
func update_view(a):
	var t=a.trauma
	var pressing=t.band or (a.remaining and a.tool=="Torniquete" and a.target=="Pierna" and t.contact>.8)
	var code=str([t.title(),shell,roundi(t.load_index*16.),pressing,roundi(t.concealed*80.)])
	if code!=cache:
		cache=code
		construct(a,t,pressing)
	section.rotation=Vector3(angle,-.14,-.075)
	var pulse=sin(a.cardio.beat*TAU)
	artery.scale.y=1.+.055*pulse*(1.-t.restriction)
	var radius=.04+minf(.48,sqrt(t.concealed)*.95)
	blood.scale=Vector3(radius*1.65,radius*.75,radius*.87)
	var status="Activo" if a.loss_active else ("Controlado" if t.external else "Ausente")
	var perf=100.*(1.-t.restriction)*minf(1.,a.cardio.output)
	info.text="TRAUMA   /   MUSLO\n"+t.title()+"\n\nExterno     "+status+"\nInterno      "+("En curso" if t.rate>0 else "Ausente")+"\n\nVolumen relativo    %.1f\nFlujo distal local    %.0f\nCarga local             %.0f\n\nÍndices simulados · base 100"%[a.cardio.volume*100.,perf,t.load_index*100.]
func surface(parent,st):
	st.generate_normals()
	var node=MeshInstance3D.new()
	parent.add_child(node)
	node.mesh=st.commit()
	var m=StandardMaterial3D.new()
	m.vertex_color_use_as_albedo=true
	m.vertex_color_is_srgb=true
	m.cull_mode=BaseMaterial3D.CULL_DISABLED
	m.roughness=.53
	node.material_override=m
	return node
func new_mesh():
	var st=SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	return st
func quad(st,p,q,r,s,c):
	st.set_color(c)
	for v in [p,q,r,r,s,p]: st.add_vertex(v)
func construct(a,t,strap):
	for n in section.get_children(): n.free()
	var st=new_mesh()
	# Nested cut surfaces. Contact is circumferential for the band and focal for the pad.
	var steps=152 if shell else 80
	var arcs=112 if shell else 48
	for layer in ([2] if shell else [0,1,2]):
		var prev=[]
		for i in steps+1:
			var x=i*4./steps-2.
			var row=[]
			for j in arcs+1:
				var u=float(j)/arcs
				var theta=TAU*u if shell else 2.55+u*(TAU+PI-5.10)
				var z=sin(theta)
				var y=cos(theta)
				var edge=1.+.04*cos(9.*x)+.05*sin(x*23.)
				var gash=x-.21*y+.018*sin(21.*y)+.007*cos(44.*y)
				var wound=exp(-pow(gash*10.,2.)-pow(y*2.5,2.))*maxf(z,0.) if t.external else 0.
				var pressure=exp(-pow((x+(.83 if strap else 0.))*(5. if strap else 2.6),2.))*(1. if strap else maxf(0.,z))
				var rad=[.65,.738,.77][layer]*(1.-x*.046)
				rad+=.17*sqrt(t.concealed)*exp(-x*x*2.)
				rad-=pressure*t.load_index*.16
				rad-=wound*.21*edge
				rad+=.028*exp(-pow((wound-.19)*10.,2.)) if wound>.03 else 0.
				if layer==0: rad+=.014*sin(23.*theta+x*.73)
				row.append(Vector3(x,y*rad,z*rad))
				if i and j:
					var c=[Color("a33c3c").lerp(Color("ef9a78"),.25+.19*cos(2.8*j+x*.7)),Color("f5c274"),Color("ca8d69")][layer]
					if t.tear and not t.external and z>0: c=c.lerp(Color("512240"),.83*exp(-x*x*3.-y*y*5.))
					if wound>.001:
						c=c.lerp(Color("a32b30"),smoothstep(.0,.24,wound))
						c=c.lerp(Color("430d1b"),smoothstep(.2,.73,wound))
					quad(st,prev[j-1],row[j-1],row[j],prev[j],c)
			if i and not shell:
				for k in [0,48]:
					var inset=[.0,.65/.738,.738/.77][layer]
					var p=prev[k]*Vector3(1,inset,inset)
					var q=row[k]*Vector3(1,inset,inset)
					quad(st,prev[k],row[k],q,p,[Color("aa3b3d"),Color("fdcb7c"),Color("d69673")][layer])
			prev=row
	surface(section,st)
	# Longitudinal bundles with parted fibres at a tear.
	var fibres=new_mesh()
	for i in 38:
		var y=(i-18.5)*.032
		var z=.10+.115*cos(y*3.)
		for side in [-1,1]:
			var p
			var q
			for j in 27:
				var x=side*j/13.
				var gap=.29*exp(-pow(y-.29,2.)*27.)*(1.+.26*sin(i*12.)) if t.tear else 0.
				x+=side*gap*(1.-j/26.)
				var bend=.05*sin(x*1.6+i*.11)
				var v=Vector3(x,y+bend,z-.10*t.load_index*exp(-x*x*5.))
				var w=v+Vector3(0,.034,.016)
				if j: quad(fibres,p,q,w,v,Color("982d38").lerp(Color("ffad8e"),.25+.21*cos(i*5.+x)))
				p=v
				q=w
	surface(section,fibres)
	# Split cortical shaft, oblique fracture line.
	var bone=new_mesh()
	# Healthy cortex is a single strip with consistent winding across x=0.
	for side in ([-1,1] if t.fracture else [1]):
		var prev=[]
		for i in (19 if t.fracture else 37):
			var row=[]
			for j in 33:
				var theta=j*TAU/32.
				var axis=side*i/9. if t.fracture else i/9.-2.
				var r=.129+.025*pow(absf(axis)*.5,3.)
				var d=(.05*side+.14*cos(theta)+.024*sin(5.*theta))*(1.-i/18.) if t.fracture else 0.
				row.append(Vector3(axis+d,.07+r*cos(theta)+(.069*side if t.fracture else 0.),.37+r*sin(theta)))
				if j and i: quad(bone,prev[j-1],prev[j],row[j],row[j-1],Color("f1dab6"))
				if j and not i and t.fracture: quad(bone,row[j-1],row[j],Vector3(0,.07,.37),Vector3(0,.07,.37),Color("bc8e69"))
			prev=row
	surface(section,bone)
	artery=Node3D.new()
	section.add_child(artery)
	artery.position=Vector3(0,-.26,.39)
	var vessels=new_mesh()
	for k in 2:
		var prev=[]
		for i in 65:
			var row=[]
			var x=i/16.-2.
			var r=(.046 if k else .038)*(1.-.92*t.load_index*exp(-pow((x+(.83 if strap else 0.))*4.,2.)))
			for j in 17:
				var v=TAU*j/16.
				row.append(Vector3(x,-.108*k+.042*sin(x*2.)+r*cos(v),r*sin(v)))
				if i and j: quad(vessels,prev[j-1],prev[j],row[j],row[j-1],Color("427cb2") if k else Color("f4443c"))
			prev=row
	surface(artery,vessels)
	blood=a.oval(section,Vector3(.12,-.27,.48),Vector3.ONE,a.material(Color("781831"),.27))
	blood.visible=t.rate>0.
	if strap or t.load_index>.05:
		var pad=a.block(section,Vector3(-.83 if strap else 0.,0,.855-t.load_index*.16),Vector3(.32 if strap else .62,1.22 if strap else .55,.11),a.material(Color("223c50") if strap else Color("c9c2b5")))
		if not strap:
			for j in 11:
				a.block(pad,Vector3(0,.048*(j-5),.054),Vector3(.59,.032,.006),a.material(Color("e6dfd2")))
		if strap: a.block(pad,Vector3(0,0,.09),Vector3(.15,.95,.09),a.material(Color("ec6230")))
