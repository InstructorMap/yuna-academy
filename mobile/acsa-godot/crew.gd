extends Node3D
var arms=[]
var head:Node3D
var torso:Node3D
var clock=0.0
var gesture=0.0
var female=false
var owner_scene
func joint(p,v):
	var n=Node3D.new()
	p.add_child(n)
	n.position=v
	return n
func shape(p,v,s,m):
	return owner_scene.oval(p,v,s,m)
func slab(p,v,s,m):
	return owner_scene.block(p,v,s,m)
func build(a,who):
	owner_scene=a
	female=who=="Sophia"
	var navy=a.material(Color("#142f48"))
	var teal=a.material(Color("#156171" if female else "#185481"))
	var lime=a.material(Color("#bdd74c"))
	var skin=a.material(Color("#c58c6c" if female else "#b67958"))
	var black=a.material(Color("#201c1d"))
	var hair=a.material(Color("#482e27" if female else "#30221f"))
	var glove=a.material(Color("#2b9bb2"))
	var width=.175 if female else .20
	for side in [-1,1]:
		var leg=joint(self,Vector3(side*.106,.90,0))
		shape(leg,Vector3(0,-.205,0),Vector3(.215,.54,.225),navy)
		shape(leg,Vector3(0,-.61,0),Vector3(.182,.55,.185),navy)
		shape(leg,Vector3(0,-.69,0),Vector3(.19,.074,.192),lime)
		shape(leg,Vector3(0,-.836,.042),Vector3(.18,.132,.31),black)
	torso=joint(self,Vector3(0,.87,0))
	shape(torso,Vector3(0,.08,0),Vector3(.423,.286,.284),navy)
	shape(torso,Vector3(0,.335,0),Vector3(width*2.41,.618,.298),teal)
	shape(torso,Vector3(0,.152,0),Vector3(.412,.098,.29),black)
	slab(torso,Vector3(0,.17,.147),Vector3(.072,.045,.012),a.steel)
	slab(torso,Vector3(0,.36,.147),Vector3(.012,.33,.009),navy)
	for side in [-1,1]:
		slab(torso,Vector3(side*.113,.42,.125),Vector3(.046,.235,.018),lime)
		slab(torso,Vector3(side*.105,.31,.142),Vector3(.132,.104,.028),navy)
		var pivot=joint(torso,Vector3(side*width,.505,0))
		arms.append(pivot)
		pivot.rotation.z=side*.17
		shape(pivot,Vector3(0,-.123,0),Vector3(.158,.364,.169),teal)
		shape(pivot,Vector3(0,-.19,0),Vector3(.16,.055,.17),lime)
		var elbow=joint(pivot,Vector3(0,-.26,0))
		elbow.rotation.x=-.37
		shape(elbow,Vector3(0,-.122,0),Vector3(.128,.335,.133),navy)
		shape(elbow,Vector3(0,-.31,0),Vector3(.09,.17,.112),glove)
		shape(elbow,Vector3(-side*.034,-.294,.052),Vector3(.045,.085,.048),glove)
	shape(torso,Vector3(0,.598,0),Vector3(.133,.2,.145),skin)
	head=joint(torso,Vector3(0,.758,0))
	shape(head,Vector3.ZERO,Vector3(.226,.285,.239),skin)
	shape(head,Vector3(0,.065,-.028),Vector3(.242,.197,.243),hair)
	shape(head,Vector3(0,-.002,.113),Vector3(.036,.061,.039),skin)
	shape(head,Vector3(0,-.064,.105),Vector3(.063,.011,.012),hair)
	if female: shape(head,Vector3(0,.035,-.136),Vector3(.15,.16,.14),hair)
	else: shape(head,Vector3(0,-.096,.042),Vector3(.17,.092,.128),hair)
	for side in [-1,1]:
		shape(head,Vector3(side*.108,0,0),Vector3(.042,.072,.041),skin)
		shape(head,Vector3(side*.046,.026,.109),Vector3(.023,.015,.012),black)
		shape(head,Vector3(side*.046,.048,.105),Vector3(.052,.011,.012),hair)
	var badge=Label3D.new()
	torso.add_child(badge)
	badge.position=Vector3(0,.413,.162)
	badge.text="ACSA"
	badge.font_size=42
	badge.pixel_size=.0014
	scale=Vector3.ONE*(.96 if female else 1.02)
func motion(dt,speaking,working):
	clock+=dt
	gesture=move_toward(gesture,1.0 if speaking or working else 0.0,dt*2.4)
	head.rotation.x=.16+.045*sin(clock*2)+gesture*.08*sin(clock*6)
	head.rotation.y=.17*sin(clock*.9)
	torso.rotation.x=.025*sin(clock*2)+(.15 if working else 0.0)
	arms[0].rotation.x=-.12-gesture*(.83+.13*sin(clock*4))
	arms[1].rotation.x=-.11-gesture*(.58 if working else .1)
