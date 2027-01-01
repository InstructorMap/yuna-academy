extends Node3D
# Verlet cable with endpoints on monitor and chest. Contact plane is the stretcher.
var points=[]
var last=[]
var pieces=[]
var end_point=Vector3(-.13,1.114,-.36)
var start=Vector3(-.607,.85,-1.26)
var held=false
func setup(a):
	var mat=a.material(Color("#36c7bd"),.52)
	for i in 17:
		var v=start.lerp(end_point,i/16.0)
		points.append(v)
		last.append(v)
		if i>0: pieces.append(a.block(self,v,Vector3(.009,.009,.09),mat))
func _physics_process(dt):
	if not visible: return
	for i in range(1,16):
		var v=points[i]
		points[i]+=(v-last[i])*.96+Vector3.DOWN*9.81*minf(dt,.033)**2
		last[i]=v
	for iter in 8:
		points[0]=start
		points[16]=end_point
		for i in 16:
			var d=points[i+1]-points[i]
			var offset=d.normalized()*(d.length()-.092)*.5
			if i>0: points[i]+=offset
			if i<15: points[i+1]-=offset
			points[i].y=maxf(points[i].y,.825 if points[i].x>-.39 else .35)
	for i in 16:
		var part=pieces[i]
		part.position=(points[i]+points[i+1])*.5
		var d=points[i+1]-points[i]
		if d.length()>.0001:
			part.look_at(points[i+1],Vector3.RIGHT if absf(d.normalized().y)>.99 else Vector3.UP)
			part.scale.z=d.length()/.09
