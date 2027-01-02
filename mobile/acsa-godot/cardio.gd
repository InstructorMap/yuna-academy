extends RefCounted
# Reduced educational model. All volumes and flows are dimensionless.
# Systemic veins -> right pump -> pulmonary arteries -> lung exchange ->
# pulmonary veins -> left pump -> systemic arteries -> tissue extraction.
const REST=[.61,.10,.09,.20]
const RATE=1./60.
var pool=[]
var gas=[]
var flow=[]
var external_loss=0.
var lost=0.
var volume=1.
var oxygen=false
var bag=false
var enrichment=0.
var support=0.
var ventilation=1.
var spontaneous=1.
var patency=1.
var output=1.
var delivery=1.
var stroke=1.
var initial_hr=0.
var base_sat=0.
var base_rr=0.
var baseline_pressure=0.

var minimum=1.
var trace=[]
var events=[]
var elapsed=0
var beat=0.
var transit=0.
var profile=""
var sat_response=0.
var original=[]
func reset(a):
	pool=REST.duplicate()
	flow=[1.,1.,1.,1.]
	lost=0.
	external_loss=0.
	volume=1.
	oxygen=false
	bag=false
	enrichment=0.
	support=0.
	output=1.
	stroke=1.
	initial_hr=maxf(1.,a.hr)
	base_sat=a.sat
	base_rr=a.rr
	baseline_pressure=maxf(1.,a.sbp-a.dbp)
	profile=a.study.get("clinical_profile","hemorrhage")
	var arterial=base_sat*.01
	gas=[arterial-.23,arterial-.23,arterial,arterial]
	delivery=arterial
	minimum=delivery
	beat=0.
	transit=0.
	trace=[]
	events=[]
	original=[]
	elapsed=0
	sat_response=0.
	respiratory_state(a)
	sample(a)

func respiratory_state(a):
	# Scenario-specific training cues, never a clinical classification.
	var deficit=a.burden
	patency=1.
	spontaneous=1.
	if profile=="airway":
		patency=clampf(.86-.80*deficit,.06,1.)
	elif profile=="respiratory":
		spontaneous=.83-.56*deficit
	elif profile=="toxic":
		spontaneous=.74-.62*deficit
	ventilation=patency*lerpf(spontaneous,1.,support)
func cue():
	if patency<.62: return "Paso de aire limitado"
	if spontaneous<.63: return "Respiración superficial e ineficaz" if not bag else "Ventilación asistida · verificar expansión"
	return "Expansión espontánea presente"
# Review flags for these exercises only. Not clinical indication cutoffs.
func relevant(kind):
	if kind=="Oxígeno": return base_sat<94.
	return spontaneous<.63 and patency>.6
func change(a,kind,enabled):
	if kind=="Oxígeno": oxygen=enabled
	else: bag=enabled
	events.append("%d s · %s %s"%[a.elapsed,kind,"activo" if enabled else "sin aporte"])
func restore(a):
	if original.size():
		a.sat=original[0]
		a.rr=original[1]
		original=[]
func step(a):
	elapsed=a.elapsed
	base_sat=a.sat
	base_rr=a.rr
	original=[a.sat,a.rr]
	support=lerpf(support,float(bag),.12)
	enrichment=lerpf(enrichment,float(oxygen),.10)
	respiratory_state(a)
	# Guard and catalog already generate bleeding severity. Do not integrate it twice.
	var burden=a.loss if a.selected<0 else (a.burden if a.study.get("bleeding",false) else 0.)
	var visible_loss=maxf(0.,.38*burden-external_loss) if a.loss_active else 0.
	var hidden_loss=maxf(0.,a.trauma.concealed-(lost-external_loss))
	var drain=visible_loss+hidden_loss
	drain=minf(pool[3]*.15,drain)
	external_loss+=minf(visible_loss,drain)
	pool[3]-=drain
	lost+=drain
	volume=1.-lost
	var pressure=clampf((a.sbp-a.dbp)/baseline_pressure,.25,1.3)
	var pump=clampf(a.hr/initial_hr,0.,1.8)*sqrt(pressure)*volume
	var supply=ventilation*enrichment
	var gain=(minf(6.,maxf(0.,98.-base_sat))*supply+10.*(ventilation-patency*spontaneous))
	var target=clampf((base_sat+gain)*.01,.0,1.)
	var alveolar=lerpf(base_sat*.01,target,clampf(ventilation*1.4,0.,1.))
	# Advect O2 content with volume. No same-step recirculation.
	for sub in 4:
		var moved=[]
		var mass=[]
		for j in 4:
			var rate=pump if j in [0,2] else 1.
			var filling=pool[j]/REST[j]
			flow[j]=rate*filling
			moved.append(minf(pool[j]*.25,RATE*.25*flow[j]))
			mass.append(pool[j]*gas[j])
		for j in 4:
			var k=(j+1)%4
			var outgoing=gas[j]
			if j==1: outgoing=alveolar
			if j==3: outgoing=maxf(.0,gas[j]-.23/maxf(.35,flow[j]))
			mass[j]-=moved[j]*gas[j]
			mass[k]+=moved[j]*outgoing
			pool[j]-=moved[j]
			pool[k]+=moved[j]
		for j in 4: gas[j]=clampf(mass[j]/pool[j],0.,1.)
	output=flow[2]
	stroke=output*initial_hr/maxf(a.hr,1.)
	delivery=flow[3]*gas[3]
	minimum=minf(delivery,minimum)
	# Only add the response to support, preserving the existing no-treatment course.
	sat_response=lerpf(sat_response,alveolar-base_sat*.01,.14)
	a.sat=clampf(base_sat+sat_response*100.,0.,100.)
	a.rr=base_rr-3.*support*(1.-spontaneous)
	sample(a)
func sample(a):
	var line=[elapsed,a.sat,delivery*100.,ventilation*100.,volume*100.,output*100.]
	trace.append(line)
	if trace.size()>61: trace.pop_front()
func animate(dt,hr):
	var next=beat+dt*maxf(hr,0.)/60.
	beat=fposmod(next,1.)
	transit=fposmod(transit+dt*maxf(.0,output)*.18,1.)
	return next>=1.
func report():
	var s="\nCirculación y respiración · modelo didáctico\n"
	s+="Volumen relativo %.0f %% · gasto relativo %.0f %% · aporte de O₂ %.0f %% (mínimo %.0f %%)\n"%[100.*volume,100.*output,100.*delivery,100.*minimum]
	s+="Ventilación relativa %.0f %% · SpO₂ simulada %.0f %%\n"%[100.*ventilation,trace.back()[1]]
	if events.size(): s+="\n".join(events)+"\n"
	return s+"Índices relativos a una referencia sintética. Sin valor diagnóstico.\n"
