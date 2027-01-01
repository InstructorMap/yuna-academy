extends "res://cabin_trim.gd"
# Batch the trolley, packaged items and regulator by finish; preserve the
# original clickable bodies. The stock items do not imply an intervention.
func rod(center,radius,length,axis,color,finish=0,steps=16):
	var u=Vector3.RIGHT if absf(axis.x)<.8 else Vector3.UP
	var v=axis.cross(u).normalized()
	u=v.cross(axis).normalized()
	var b=batches[finish]
	used[finish]=true
	var tint=Color(color)
	for i in steps:
		var t=TAU*i/steps
		var end=TAU*(i+1)/steps
		var n=u*cos(t)+v*sin(t)
		var m=u*cos(end)+v*sin(end)
		var delta=axis*length*.5
		var pts=[center+n*radius-delta,center+m*radius-delta,center+m*radius+delta,center+n*radius+delta,center-delta,center+delta]
		for j in [0,2,1,0,3,2,4,0,1,5,2,3]:
			b.set_color(tint)
			b.set_normal(n if j in [0,3] else (m if j in [1,2] else (axis if j==5 else -axis)))
			b.add_vertex(pts[j])

func build(a):
	prepare()
	var ink="152737"
	var steel="bdccd2"
	var gauze="f1ecdc"
	var jade="007975"
	# Tray with sealed pads, bandage cores and folded strap.
	part(Vector3(-.865,.722,-.674),Vector3(.484,.035,.614),steel,.016,1)
	for s in [-1,1]:
		part(Vector3(-.865+s*.233,.752,-.674),Vector3(.015,.064,.614),steel,.006,1)
		part(Vector3(-.865,.752,-.674+s*.298),Vector3(.47,.064,.018),steel)
	for i in 3:
		var z=-.886+.119*i
		rod(Vector3(-.738,.801,z),.055,.133,Vector3.RIGHT,gauze)
		rod(Vector3(-.67,.801,z),.022,.004,Vector3.RIGHT,"aa865c")
		rod(Vector3(-.666,.801,z),.014,.004,Vector3.RIGHT,ink)
		for dx in [-.04,.025]: rod(Vector3(-.738+dx,.801,z),.056,.004,Vector3.RIGHT,"c8bfa6")
	for i in 5:
		part(Vector3(-.94,.755+i*.018,-.795),Vector3(.184,.017,.225),gauze if i%2 else "98d1d5")
		part(Vector3(-.938,.764+i*.018,-.731),Vector3(.158,.003,.034),jade)
	for i in 3: part(Vector3(-.851,.769+i*.028,-.499),Vector3(.344,.029,.159),ink,.012)
	for x in [-.968,-.73]: part(Vector3(x,.837,-.499),Vector3(.039,.018,.169),"405462")
	rod(Vector3(-.85,.865,-.499),.014,.261,Vector3.RIGHT,ink)
	rod(Vector3(-.739,.865,-.499),.016,.051,Vector3.RIGHT,"eb5038")
	# Monitor bumper, rotary encoder, sockets, mounting bracket and handle.
	var frame=Basis(Vector3.UP,1.02)
	var base=Vector3(-.666,.974,-1.293)
	for x in [-.208,.208]:
		rod(base+frame*Vector3(x,0,.024),.031,.332,Vector3.UP,ink)
		for j in 3:
			rod(base+frame*Vector3(x,-.082+.08*j,.055),.009,.008,frame.z,steel,1)
	for i in 5: rod(base+frame*Vector3(.158,-.126,.052+i*.004),.027-i*.001,.004,frame.z,jade if i==4 else ink)
	for x in [-.127,.127]: rod(base+frame*Vector3(x,.193,0),.014,.092,Vector3.UP,ink)
	rod(base+Vector3.UP*.238,.018,.281,frame.x,ink)
	rod(base+Vector3.UP*.238,.019,.149,frame.x,"436270")
	# Portable cylinder, retaining bands, two-stage regulator and analog dial.
	var tank=Vector3(.92,0,-1.48)
	for y in [.12,.59]:
		rod(tank+Vector3.UP*y,.102,.062,Vector3.UP,ink)
		part(tank+Vector3(0,y,.107),Vector3(.078,.057,.025),steel)
	rod(tank+Vector3.UP*.69,.096,.116,Vector3.UP,jade)
	rod(tank+Vector3.UP*.788,.061,.079,Vector3.UP,steel,1)
	rod(tank+Vector3.UP*.889,.041,.051,Vector3.UP,jade)
	rod(tank+Vector3.UP*.84,.023,.184,Vector3.RIGHT,steel,1)
	var dial=tank+Vector3(-.082,.855,.044)
	rod(dial,.057,.046,Vector3.BACK,ink)
	rod(dial+Vector3.BACK*.024,.05,.004,Vector3.BACK,gauze)
	for i in 13:
		var t=-2.+i/3.
		part(dial+Vector3(.039*sin(t),.039*cos(t),.028),Vector3(.004,.012,.004),ink,.001,0,t)
	part(dial+Vector3(.009,.012,.03),Vector3(.004,.04,.004),"b33a29",.001,0,.65)
	# Braced cart chassis and shelf beneath the equipment.
	for z in [-1.51,.14]:
		for x in [-1.112,-.76]:
			rod(Vector3(x,.4,z),.023,.547,Vector3.UP,steel,1)
			rod(Vector3(x,.106,z),.081,.055,Vector3.RIGHT,ink)
	part(Vector3(-.94,.221,-.685),Vector3(.461,.049,1.78),steel,.016,1)
	commit(a,a.hd_layer)

# Rounded hardware over the existing mounts. No changes to clinical anchors.
func precision(a):
	prepare()
	var steel="c1cbd1"
	var ink="182736"
	var brass="b8965e"
	for side in [-1.,1.]:
		var x=-.05+side*.321
		for z in [-.69,.14]:
			var pivot=Vector3(x,.884,z)
			rod(pivot,.043,.06,Vector3.RIGHT,ink,0,32)
			rod(pivot,.031,.066,Vector3.RIGHT,steel,1,28)
			rod(pivot,.014,.07,Vector3.RIGHT,ink,0,24)
			for k in 6:
				var t=TAU*k/6.
				rod(pivot+Vector3(0,.023*sin(t),.023*cos(t)),.003,.069,Vector3.RIGHT,ink,0,8)
		rod(Vector3(x,.913,-.275),.032,.44,Vector3.BACK,ink,0,32)
		for j in 20:
			rod(Vector3(x,.913,-.476+j*.021),.033,.005,Vector3.BACK,"405563",0,24)
		for z in [-.74,.71]:
			var hub=Vector3(-.05+side*.224,.108,z)
			rod(hub,.073,.099,Vector3.RIGHT,ink,0,32)
			rod(hub,.051,.11,Vector3.RIGHT,steel,1,24)
			rod(hub,.022,.116,Vector3.RIGHT,ink,0,16)
	var tank=Vector3(.92,0,-1.48)
	for j in 14:
		var t=TAU*j/14
		rod(tank+Vector3(.04*cos(t),.892,.04*sin(t)),.006,.047,Vector3.UP,"0c5654",0,10)
	for i in 7:
		rod(tank+Vector3(.048+i*.008,.84,0),.026,.005,Vector3.RIGHT,brass,1,24)
	# Layered rubber keypad surrounds and concentric bezel on the monitor.
	var b=Basis(Vector3.UP,1.02)
	var origin=Vector3(-.666,.974,-1.293)
	for j in 5:
		var key=origin+b*Vector3(-.163+j*.063,-.127,.039)
		rod(key,.023,.006,b.z,ink,0,28)
		rod(key+b.z*.006,.017,.008,b.z,"178781" if j==0 else "9fadb3",1,28)
		rod(key+b.z*.012,.005,.004,b.z,ink,0,16)
	for j in 18:
		var t=TAU*j/18
		rod(origin+b*Vector3(.158+.026*cos(t),-.126+.026*sin(t),.059),.002,.014,b.z,steel,1,8)
	commit(a,a.fine_detail)
