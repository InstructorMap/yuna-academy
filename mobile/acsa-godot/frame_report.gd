extends RefCounted

var buckets={}
var previous=-1
var last_profile=""

func reset():
	buckets.clear()
	previous=-1

func sample(profile:String,now:int):
	if previous>=0 and last_profile==profile and now>previous:
		if not buckets.has(profile):
			var bins=PackedInt32Array()
			bins.resize(501)
			buckets[profile]={"bins":bins,"frames":0,"us":0}
		var b=buckets[profile]
		var dt=now-previous
		b.frames+=1
		b.us+=dt
		b.bins[mini(500,ceili(dt/1000.0))]+=1
	last_profile=profile
	previous=now

func report():
	var result=""
	for name in buckets:
		var b=buckets[name]
		if b.us<1000000: continue
		var target=ceili(b.frames*0.95)
		for ms in b.bins.size():
			target-=b.bins[ms]
			if target<=0:
				result+="%s · %.1f s · %.1f FPS promedio · p95 %s ms\n"%[name,b.us/1e6,b.frames*1e6/b.us,"≥500" if ms==500 else str(ms)]
				break
	return result
