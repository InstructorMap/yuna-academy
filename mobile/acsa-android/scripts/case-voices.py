"""Package only authored lines, never microphone input or user-provided text."""
import json
import pathlib
import subprocess
import sys
import tempfile
import wave

def run(*args):
    subprocess.run(list(map(str,args)),check=True)

def bake(folder,dest):
    import numpy as np
    from kokoro_onnx import Kokoro
    base="https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/"
    weights=[]
    for name in ["kokoro-v1.0.int8.onnx","voices-v1.0.bin"]:
        path=folder/name
        run("curl","-fsSL","--retry","3","--max-time","160","-o",path,base+name)
        weights.append(str(path))
    k=Kokoro(*weights)
    voices={"apollo":k.get_voice_style("em_alex"),"sophia":k.get_voice_style("ef_dora"),
            "patient":(k.get_voice_style("bm_george")*.70+k.get_voice_style("em_santa")*.30).astype(np.float32)}
    lines=json.loads((folder/"lines.json").read_text())
    dest.mkdir(parents=True,exist_ok=True)
    for key,(actor,text) in lines.items():
        if actor not in voices or not key.isalnum():
            raise ValueError("Unexpected script entry")
        phones=k.tokenizer.phonemize(text,lang="es-419")
        if actor=="patient":
            for sound in ("ɟʝ","ʝ","ʎ","jj"):
                phones=phones.replace(sound,"ʃ")
        samples,rate=k.create(phones,voices[actor],lang="es-419",speed=.96 if actor=="patient" else 1.0,is_phonemes=True,trim=True)
        if rate!=24000 or len(samples)<rate*.25 or not np.isfinite(samples).all() or np.max(abs(samples))<.01:
            raise ValueError("Invalid speech output "+key)
        with wave.open(str(dest/(key+".wav")),"wb") as out:
            out.setparams((1,2,rate,0,"NONE","not compressed"))
            out.writeframes((samples.clip(-1,1)*32767).astype("<i2").tobytes())
    print("ACSA Kokoro | baked and checked",len(lines),"local dialogue clips")

if __name__=="__main__":
    if len(sys.argv)>1:
        bake(pathlib.Path(sys.argv[1]),pathlib.Path(sys.argv[2]))
    else:
        with tempfile.TemporaryDirectory() as temp:
            folder=pathlib.Path(temp)
            (folder/"lines.json").write_bytes(subprocess.check_output([
                "node","--input-type=module","-e",
                "import {LINES} from './www/assets/case-lines.mjs';console.log(JSON.stringify(LINES))"]))
            run(sys.executable,"-m","venv",folder/"env")
            python=folder/"env/bin/python"
            run(python,"-m","pip","install","--quiet","--disable-pip-version-check","kokoro-onnx==0.4.9")
            run(python,__file__,folder,"www/assets/case-voice")
