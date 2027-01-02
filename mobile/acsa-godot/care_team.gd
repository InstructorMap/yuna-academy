extends RefCounted
# Stations own the two poses. In a running case the ordinary team controller
# still owns the operator performing limb care.
var errors={}
var targets={}
func contact(t,i,p,curl):
	var side=-1. if i==0 else 1.
	var palm=Basis(Vector3.UP*side,Vector3.FORWARD,Vector3.LEFT*side)
	t.reach(i,p,1.,palm)
	for d in t.digit_bones:
		if d[2]!=side: continue
		var angle=curl*(.62 if d[3]==4 else 1.+.045*d[3])
		t.rig.set_bone_pose_rotation(d[0],Quaternion(Vector3.BACK,-side*angle))
		t.rig.set_bone_pose_rotation(d[1],Quaternion(Vector3.BACK,-side*angle*.74))
	var key=("Sophia" if t.female else "Apollo")+str(i)
	targets[key]=p
	errors[key]=t.hand_error
func place(t,pos,yaw,lean):
	t.position=pos
	t.rotation.y=yaw
	if t.shadow: t.shadow.position=pos+Vector3.UP*.023
	t.pose(t.torso,lean)
	t.pose(t.head,.38-.38*lean)
func apply(a,kit,dt,depth,expansion,compress,clear,live=false):
	errors.clear()
	targets.clear()
	var c=a.crew.Apollo
	var v=a.crew.Sophia
	if not live:
		for t in [c,v]: t.motion(dt,false,false)
	if clear: return
	if compress:
		place(c,Vector3(-.465,.004,-.343),PI*.5,.66+depth*2.2)
		var center=kit.CONTACT.cpr+Vector3.UP*(.029-depth+.014*expansion)
		contact(c,0,center,.02)
		contact(c,1,center+Vector3(.004,.052,0),.14)
	if live and (v.travel>.001 or (a.remaining>0 and a.working=="Sophia")): return
	if kit.placed.has("bag"):
		var seal=kit.placed.bag.position
		place(v,Vector3(-.037,.004,-1.187),0.,.36)
		contact(v,0,seal+Vector3(-.036,.061,.025),.55)
		contact(v,1,seal+Vector3(.052-.026*expansion,.157,-.186),.72+.18*expansion)
	elif kit.placed.has("open") and not kit.placed.has("tube") and not kit.placed.has("sga"):
		place(v,Vector3(-.06,.004,-1.18),0.,.38)
		contact(v,0,kit.CONTACT.open+Vector3(-.017,.044,0),.38)
		contact(v,1,kit.CONTACT.open+Vector3(.017,.103,-.146),.1)
