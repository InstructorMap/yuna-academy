import os,pathlib,json,subprocess,shutil,zipfile
P=pathlib.Path
base=P.home()/'.local/share/godot/export_templates/4.8.stable'
build=P('android/build')
build.mkdir(parents=True,exist_ok=True)
zipfile.ZipFile(base/'android_source.zip').extractall(build)
(build/'gradlew').chmod(0o755)
P('android/.build_version').write_text('4.8.stable')
P('android/.gdignore').touch()
print(list(build.rglob("AndroidManifest.xml")),list(build.rglob("GodotApp.*")),flush=True)
m=next(build.glob('src/main/AndroidManifest.xml'))
print('template',list(build.iterdir()),flush=True)
m.write_text(m.read_text().replace('</manifest>','<queries><intent><action android:name="android.speech.RecognitionService"/></intent></queries></manifest>'))
shutil.copy('AcsaSpeech.java',next(build.rglob('GodotApp.*')).parent/'AcsaSpeech.java')
lines={'intro':['sophia','Paciente en camilla. Te escucho.'],'warn':['sophia','Cambió la respuesta de Daniel.'],'hello':['patient','Me llamo Daniel. Me siento débil.'],'sample':['patient','No recuerdo alergias. Venía en moto.']}
for who in ['apollo','sophia']:
 for k,q in {"why":"¿Por qué elegís esta herramienta?","where":"¿Qué sitio anatómico elegís?","how":"¿Cómo la vas a utilizar?","goal":"¿Qué resultado esperás?","verify":"¿Cómo lo vas a verificar?"}.items(): lines[who+k]=[who,q]
 for key,line in {'monitor':'Monitor conectado.','yes':'Te escucho.','done':'Sangrado contenido en esta simulación. Reevaluá.','still':'Persiste el sangrado.','busy':'Hay una maniobra en curso.','zone':'Confirmá la zona tocando al paciente.'}.items():
  lines[who+key]=[who,line]
 for key,line in {"ask":"¿Qué necesitás?","kit":"Elegí el material.","exam":"Elegí qué observar.","order":"Podés pedirme una medición o una maniobra.","cancel":"Orden cancelada.","repeat":"¿Podés repetir la orden?","scene":"Cabina detenida. Se ve material suelto junto a la camilla.","bleed":"Se observa sangrado en la pierna.","clear":"Sin sangrado visible en este momento.","pulse":"Frecuencia cardíaca.","rr":"Frecuencia respiratoria.","pa":"Presión arterial.","over":"Sobre","minute":"por minuto.","and":"y","same":"Sin cambios visibles.","pause":"Caso en pausa.","resume":"Caso reanudado.","back":"Seguís a cargo del caso.","finish":"¿Cerrar el caso y revisar la intervención?","end":"Caso cerrado. Revisá la secuencia con tu instructor.","quiet":"Sin respuesta verbal.","confused":"Daniel responde con confusión.","history":"No se obtiene una historia fiable."}.items():
  lines[who+key]=[who,line]
 for name,label in [('band','Vendaje'),('press','Compresión'),('tour','Torniquete')]:
  for site in ['pierna','brazo']:
   lines[who+name+site]=[who,label+' en '+site+' en curso.']
 for n,word in enumerate("cero uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciséis diecisiete dieciocho diecinueve veinte veintiuno veintidós veintitrés veinticuatro veinticinco veintiséis veintisiete veintiocho veintinueve".split()):
  lines[who+'n'+str(n)]=[who,word]
 for n,word in zip(range(30,120,10),"treinta cuarenta cincuenta sesenta setenta ochenta noventa cien ciento".split()):
  lines[who+'n'+str(n)]=[who,word]
lines.update({"apollopulse23":["apollo","No responde. No respira, tiene pulso."],"apollopcr23":["apollo","No responde, no respira y no detecto pulso."],"sophiaresume23":["sophia","Descarga simulada. Reanudá las compresiones."],"sophiayes23":["sophia","Descarga indicada."],"sophiano23":["sophia","Descarga no indicada."]})
prompts=json.loads(P("closed_loop.gd").read_text().split("const PROMPTS=",1)[1].split("const TERMS",1)[0])
for who in ["apollo","sophia"]:
 for n,kind in enumerate(["torniquete","compresión","vendaje"]): lines[who+"site26"+str(n)]=[who,"¿Querés que use "+kind+" en el brazo o en la pierna?"]
 for key,line in prompts.items(): lines[who+"confirm26"+key]=[who,line]
neuro=json.loads(P("neuro.gd").read_text().split("const LINES=",1)[1].splitlines()[0])
for key,phrase in neuro.items(): lines[key]=["patient",phrase]
histories=json.loads(P("history.json").read_text())
for i,h in enumerate(histories): lines["case"+str(i)]=["patient",h["symptoms"]]
for key in ["allergies","medication","history","meal","onset","provoking","radiation","severity","timing"]: lines["hist"+key]=["patient",histories[0][key]]
# Reuse the exact option bank, preserving the randomized order at playback.
bank=json.loads(P("reasoning.gd").read_text().split("const BANK=",1)[1].split("const LABELS",1)[0])
for who in ["apollo","sophia"]:
 lines[who+"confleg"]=[who,"En la pierna. ¿Confirmás la zona?"]
 lines[who+"confarm"]=[who,"En el brazo. ¿Confirmás la zona?"]
 for kind,rows in enumerate(bank.values()):
  for q,row in enumerate(rows):
   for i,answer in enumerate(row[1:]):
    lines[f"{who}opt{kind}{q}{i}"]=[who,answer.replace("5–7,5 cm","cinco a siete coma cinco centímetros")]
for i,h in enumerate(histories): lines["loc"+str(i)]=["patient",h["location"]]
folder=P(os.environ['RUNNER_TEMP'])
(folder/'lines.json').write_text(json.dumps(lines))
script=P("../acsa-android/scripts/case-voices.py")
# Pad short standalone number connectors before the existing validation.
source=script.read_text().replace("        if rate!=24000","        if len(samples)<rate*.25 and len(samples)>0: samples=np.pad(samples,(0,int(rate*.26)-len(samples)))\n        if rate!=24000")
(folder/"bake.py").write_text(source)
subprocess.run(["python",str(folder/"bake.py"),str(folder),'voice'],check=True)
