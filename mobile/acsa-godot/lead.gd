extends Node3D
# Verlet cable with endpoints on monitor and chest. Contact plane is the stretcher.
var points=[]
var last=[]
var pieces=[]
var end_point=Vector3(-.13,1.114,-.36)
var start=Vector3(-.607,.85,-1.26)
var sim
var was_live=false
func reset_line():
	for i in points.size():
		points[i]=start.lerp(end_point,i/16.)
		last[i]=points[i]
	was_live=false

func setup(a):
	sim=a
	var mat=a.material(Color("#36c7bd"),.52)
	for i in 17:
		var v=start.lerp(end_point,i/16.0)
		points.append(v)
		last.append(v)
		if i>0:
			var piece=MeshInstance3D.new()
			piece.mesh=CylinderMesh.new()
			piece.mesh.radial_segments=8
			piece.mesh.top_radius=.0048
			piece.mesh.bottom_radius=.0048
			piece.mesh.height=.09
			piece.material_override=mat
			piece.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			add_child(piece)
			pieces.append(piece)
	a.oval(self,end_point,Vector3(.044,.012,.044),a.white).name="Contact"
func _physics_process(dt):
	if not visible or sim.mode=="paused": return
	if not was_live:
		reset_line()
		was_live=true
	$Contact.position=end_point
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
		# Project against mattress, head and torso after every constraint pass.
		for i in range(1,16):
			var p=points[i]
			var floor_y=.825 if p.x>-.39 else .35
			if p.x<-.622: floor_y=.878
			if p.x>.255 and p.x<.39 and p.z>-.665: floor_y=maxf(floor_y,.969)
			for ellipsoid in [Vector4(-.059,-.724,.16,.18),Vector4(-.052,-.34,.242,.325)]:
				var d=Vector2((p.x-ellipsoid.x)/ellipsoid.z,(p.z-ellipsoid.y)/ellipsoid.w)
				if d.length_squared()<1.:
					var top=.949+.186*sqrt(1.-d.length_squared())
					floor_y=maxf(floor_y,top)
			points[i].y=maxf(p.y,floor_y)
	for i in 16:
		var part=pieces[i]
		part.position=(points[i]+points[i+1])*.5
		var d=points[i+1]-points[i]
		if d.length()>.0001:
			part.basis=Basis(Quaternion(Vector3.UP,d.normalized()))*Basis.from_scale(Vector3(1.,(d.length()+.003)/.09,1.))
