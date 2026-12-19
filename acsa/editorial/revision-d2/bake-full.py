import os
os.environ['OMP_NUM_THREADS']='2'
import sys,json,pathlib,re,subprocess,tempfile,wave
import numpy as np
import imageio_ffmpeg
from kokoro_onnx import Kokoro
root=pathlib.Path(__file__).parent
model=pathlib.Path(sys.argv[1]);out=pathlib.Path(sys.argv[2]);out.mkdir(exist_ok=True,parents=True)
k=Kokoro(str(model/'kokoro-v1.0.int8.onnx'),str(model/'voices-v1.0.bin'))
profiles={'Apollo':k.get_voice_style('em_alex'),'Sophia':k.get_voice_style('ef_dora'),'Daniel':(k.get_voice_style('bm_george')*.70+k.get_voice_style('em_santa')*.30).astype(np.float32)}
def pieces(t):
 words=t.split()
 while words:
  n=min(32,len(words)); b=[i for i in range(max(1,n-11),n) if re.search(r'[.;?!]$',words[i-1])]
  if b and n<len(words):n=b[-1]
  yield ' '.join(words[:n]);words=words[n:]
manifest=[]
for ch in json.loads((root/('audio-'+sys.argv[3]+'.json')).read_text()):
 samples=[]; turns=[];offset=0
 for actor,t in ch['turns']:
  start=offset
  for part in pieces(t):
   phones=k.tokenizer.phonemize(part,lang='es-419')
   if actor=='Daniel':
    for sound in ('ɟʝ','ʝ','ʎ','jj'):phones=phones.replace(sound,'ʃ')
   a,rate=k.create(phones,profiles[actor],lang='es-419',speed=.96 if actor=='Daniel' else 1.0,is_phonemes=True,trim=True)
   if rate!=24000 or len(a)<rate*.25 or not np.isfinite(a).all() or np.max(np.abs(a))<.01:raise ValueError('Invalid speech')
   samples.extend([a,np.zeros(4800,dtype=np.float32)]);offset+=(len(a)+4800)/rate
  samples.append(np.zeros(15000,dtype=np.float32));offset+=15000/24000
  turns.append({'actor':actor,'seconds_from':round(start,2),'seconds_to':round(offset,2)})
 with tempfile.TemporaryDirectory() as tmp:
  q=pathlib.Path(tmp)/'raw.wav';data=np.concatenate(samples)
  with wave.open(str(q),'wb') as w:
   w.setparams((1,2,24000,0,'NONE','not compressed'));w.writeframes((data.clip(-1,1)*32767).astype('<i2').tobytes())
  dst=out/('ACSA_Clase_'+ch['id']+'.mp3')
  subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(),'-v','error','-y','-i',str(q),'-c:a','libmp3lame','-b:a','80k',str(dst)],check=True)
 manifest.append({'id':ch['id'],'title':ch['title'],'file':dst.name,'seconds':round(len(data)/24000,2),'turns':turns,'review_status':'pending'})
 print('Completed',ch['id'],manifest[-1]['seconds'],flush=True)
 (out/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2))
