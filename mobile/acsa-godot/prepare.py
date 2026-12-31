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
 for key,line in {'monitor':'Monitor conectado.','yes':'Te escucho.','done':'Sangrado contenido en esta simulación. Reevaluá.','still':'Persiste el sangrado.','busy':'Hay una maniobra en curso.','zone':'Confirmá la zona tocando al paciente.'}.items():
  lines[who+key]=[who,line]
folder=P(os.environ['RUNNER_TEMP'])
(folder/'lines.json').write_text(json.dumps(lines))
subprocess.run(['python','../acsa-android/scripts/case-voices.py',str(folder),'voice'],check=True)
