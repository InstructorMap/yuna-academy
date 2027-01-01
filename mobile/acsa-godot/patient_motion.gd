extends Skeleton3D
# Imported meshes share one basis. Work in metres in the Patient coordinate frame.
var frame:Transform3D
var jaw_origin:Vector3
var attached:=0
func setup(patient,human):
	var meshes=human.find_children("*","MeshInstance3D",true,false)
	if meshes.is_empty(): return
	human.add_child(self)
	global_transform=meshes[0].global_transform
	frame=patient.global_transform.affine_inverse()*global_transform
	jaw_origin=frame.affine_inverse()*Vector3(-.06,1.06,-.736)
	for label in ["Rest","Thorax","Abdomen","Mandible","Brow"]:
		add_bone(label)
		if get_bone_count()>1: set_bone_parent(get_bone_count()-1,0)
	var binding=create_skin_from_rest_transforms()
	for m in meshes:
		if not m.global_transform.is_equal_approx(global_transform) or m.skin!=null: continue
		var kind=str(m.name)
		if not (kind=="lie_man_body" or "casualsuit" in kind or "teeth" in kind or "eyebrow" in kind): continue
		var result=ArrayMesh.new()
		for i in m.mesh.get_surface_count():
			var a=m.mesh.surface_get_arrays(i)
			var ids=PackedInt32Array()
			var weights=PackedFloat32Array()
			for v in a[Mesh.ARRAY_VERTEX]:
				var p=frame*v
				var w=smoothstep(.85,1.067,p.y)*(1.-smoothstep(.157,.245,absf(p.x+.05)))
				var upper=w*smoothstep(-.642,-.46,p.z)*(1.-smoothstep(-.245,-.04,p.z))
				var lower=w*smoothstep(-.31,-.105,p.z)*(1.-smoothstep(.015,.17,p.z))
				lower=minf(lower,1.-upper)
				var brow="eyebrow" in kind or p.z<-.743
				var face=1. if "eyebrow" in kind else smoothstep(1.092,1.14,p.y)*(1.-smoothstep(-.757,-.747,p.z))*smoothstep(-.802,-.773,p.z)
				if not brow:
					face=smoothstep(-.678,-.665,p.z)*(1.-smoothstep(-.653,-.612,p.z))*smoothstep(1.025,1.125,p.y)*(1.-smoothstep(.03,.072,absf(p.x+.06)))
					if "teeth" in kind: face=smoothstep(-.689,-.678,p.z)
				ids.append_array(PackedInt32Array([0,1,2,4 if brow else 3]))
				weights.append_array(PackedFloat32Array([1.-upper-lower-face,upper,lower,face]))
			a[Mesh.ARRAY_BONES]=ids
			a[Mesh.ARRAY_WEIGHTS]=weights
			result.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,a)
			result.surface_set_material(i,m.mesh.surface_get_material(i))
		m.mesh=result
		m.skin=binding
		m.skeleton=m.get_path_to(self)
		m.extra_cull_margin=.025
		attached+=1
func pose(inhale:float,level:float):
	var inv=frame.basis.inverse()
	set_bone_pose_position(1,inv*Vector3(0,.013,-.002)*inhale)
	set_bone_pose_position(2,inv*Vector3.UP*.007*inhale)
	var q=Quaternion(Vector3.RIGHT,.078*level)
	set_bone_pose_rotation(3,q)
	set_bone_pose_position(3,jaw_origin-q*jaw_origin)
	set_bone_pose_position(4,inv*Vector3(0,.0005,-.0018)*level)
