import json,sys,numpy as np
from scipy.io import wavfile
from scipy.signal import butter,sosfilt
W={'chime':.3,'chimeLow':.25,'drum':.3,'flip':.3,'bossSwing':.35,'handGo':.25,'slam':.4,'bolt':.3,'erupt':.3,'ring':.3}
def load(f):
    sr,x=wavfile.read(f); return sr,x.astype(float)/32768
sos=butter(2,250,'hp',fs=44100,output='sos'); band=lambda x,lo,hi:sosfilt(butter(2,[lo,hi],'bp',fs=44100,output='sos'),x)
db=lambda x:20*np.log10(np.sqrt(np.mean(x**2))+1e-6)
for ph in sys.argv[1:]:
    f=ph; raw=load(f)[1]; S=np.frombuffer(open(f+'.stems','rb').read(),np.int16).reshape(3,-1).astype(float)/16384; A={'full':sosfilt(sos,raw.mean(1)),'warn':sosfilt(sos,S[0]),'mus':sosfilt(sos,S[1]),'act':sosfilt(sos,S[2])}
    n=min(map(len,A.values())); st=int(8*44100)
    print('sky',ph,'whole mix',round(db(A['full'][st:n]),1),'action',round(db(A['act'][st:n]),1),'music',round(db(A['mus'][st:n]),1),'warnings',round(db(A['warn'][st:n]),1),'| samples at the ceiling %',round(float(np.mean(abs(raw)>.985))*100,3),'peak',round(float(abs(raw).max()),2))
    ev=json.load(open(f+'.json')); R={}
    for t,nm in ev:
        k=nm.lstrip('>'); 
        if k not in W or t<8 or t>n/44100-2: continue
        a,b=int(t*44100),int((t+W[k])*44100); best=-99
        for lo,hi in ((300,700),(700,1500),(1500,3200),(3200,7000)):
            wv,o=band(A['warn'][a-2000:b],lo,hi)[2000:],band((A['mus']+A['act'])[a-2000:b],lo,hi)[2000:]; best=max(best,db(wv)-db(o))
        R.setdefault(k,[]).append(best)
    print('  warnings over everything else, best band dB:',{k:(len(v),round(float(np.median(v)),1),'worst',round(min(v),1)) for k,v in R.items()})
    d=[db(raw[i:i+4410].mean(1)) for i in range(st,n-4410,4410)]; print('  loudness spread: quiet tenth',round(np.percentile(d,10),1),'middle',round(np.median(d),1),'loud tenth',round(np.percentile(d,90),1))
