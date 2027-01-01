extends RefCounted
static func complete(a,indices=[0,0,0,0,0]):
	for idx in indices:
		for i in 3:
			if a.practice.index_for(i)==idx:
				a.act("pick"+str(i))
				break
