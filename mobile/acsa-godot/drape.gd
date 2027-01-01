extends MeshInstance3D
# Sheet pinned under the mattress. Fixed steps and alternating constraint passes.
const W=18
const H=8
const DX=.052
const DY=.036
var points=PackedVector3Array()
var old=PackedVector3Array()
var links=[]
var timer=0.
var sim
var hit=0.
func setup(a):
	sim=a
	var cloth=a.material(Color("#86b9ca"),.94)
	cloth.cull_mode=BaseMaterial3D.CULL_DISABLED
	material_override=cloth
	for y in H:
		for x in W:
			var i=y*W+x
			points.append(Vector3(.282+.009*sin(x*2.3),.801-y*DY,-.13+x*DX))
			if x>0: links.append([i-1,i,DX])
			if y>0:
				links.append([i-W,i,DY])
				if x>0: links.append([i-W-1,i,.06325])
				if x<W-1: links.append([i-W+1,i,.06325])
	old=points.duplicate()
	paint()
func _physics_process(dt):
	if not is_visible_in_tree() or not sim.active: return
	timer+=dt
	if timer<.032: return
	timer=0
	hit=lerpf(hit,1. if sim.remaining>0 else 0.,.12)
	for i in range(W,points.size()):
		var v=points[i]
		var accel=Vector3(.22*sin(sim.phase+v.z*7)+hit*1.65*sin(sim.elapsed*2+v.z*5),-9.81,0)
		points[i]+=(v-old[i])*.967+accel*.00111
		old[i]=v
	for iteration in 4:
		for l in links:
			var d=points[l[1]]-points[l[0]]
			var err=d.normalized()*(d.length()-l[2])
			if l[0]>=W:
				err*=.5
				points[l[0]]+=err
			if l[1]>=W: points[l[1]]-=err
		for i in range(W,points.size()):
			var v=points[i]
			v.x=maxf(v.x,.27+.009*cos(v.z*38))
			points[i]=v
	paint()
func paint():
	var st=SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for i in points.size():
		st.set_uv(Vector2(float(i%W)/(W-1),float(i/W)/(H-1)))
		st.add_vertex(points[i])
		if i>=W and i%W:
			for j in [i-W-1,i-W,i,i-W-1,i,i-1]: st.add_index(j)
	st.generate_normals()
	mesh=st.commit()
