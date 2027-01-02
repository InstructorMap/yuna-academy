extends RefCounted
# Displacement in scene metres. Synthetic, bounded soft contact, not force calibration.
var depth=0.
var speed=0.
func solve(target,dt,limit,stiffness):
	var left=clampf(dt,0.,.2)
	while left>0.:
		var h=minf(left,1./240.)
		var k=stiffness*(1.+.45*depth/limit)
		speed+=h*(k*(clampf(target,0.,limit)-depth)-1.8*sqrt(k)*speed)
		depth=clampf(depth+h*speed,0.,limit)
		if depth==0. or depth==limit: speed=0.
		left-=h
	return depth
