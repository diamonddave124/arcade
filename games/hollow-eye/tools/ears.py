# numbers and pictures for every rendered sound: ears.py WAVDIR
import sys,glob,os,numpy as np
from scipy.io import wavfile
from scipy.signal import stft
D=sys.argv[1]; R={}
for f in sorted(glob.glob(D+'/*_0.wav')):
    sr,x=wavfile.read(f); x=x/32768; n=os.path.basename(f)[:-6]
    F,T,Z=stft(x,sr,nperseg=1024,noverlap=768); P=abs(Z)**2; p=P.sum(1)
    env=np.sqrt(np.convolve(x*x,np.ones(160)/160,'same')); pk=env.max(); t0=np.argmax(env>pk*.5)/sr*1000
    phone=p[F>300].sum()/p.sum(); cen=(F*p).sum()/p.sum(); clip=np.mean(abs(x)>.6)*100; harsh=p[(F>2500)&(F<5500)].sum()/p[F>300].sum(); flat=np.exp(np.mean(np.log(P[8:400].mean(1)+1e-14)))/(P[8:400].mean()+1e-14)
    dur=(np.where(env>pk*.03)[0][-1])/sr
    bands=np.geomspace(120,14000,25); tt=np.array([0,.03,.08,.16,.3,.6,1.2,9]); sig=[]
    for a,b in zip(tt[:-1],tt[1:]):
        m=(T>=a)&(T<b)
        for lo,hi in zip(bands[:-1],bands[1:]): sig.append(P[(F>=lo)&(F<hi)][:,m].sum() if m.any() else 0)
    s=np.log10(np.array(sig)+1e-7); R[n]=dict(t=t0,phone=phone,cen=cen,clip=clip,harsh=harsh,dur=dur,s=(s-s.mean()),x=x,flat=flat)
hits=[n for n in R if not n.endswith('In')]
print('late start >12ms:',[(n,round(R[n]['t'])) for n in hits if R[n]['t']>12])
print('phone share <25%:',[(n,round(R[n]['phone'],2)) for n in R if R[n]['phone']<.25])
print('soft-clipped >4%:',[(n,round(R[n]['clip'],1)) for n in R if R[n]['clip']>4])
print('harsh >45%:',[(n,round(R[n]['harsh'],2)) for n in R if R[n]['harsh']>.45])
print('In sounds: when half-loud, ms / length:',[(n,round(R[n]['t']),round(R[n]['dur']*1000)) for n in R if n.endswith('In')])
N=list(R); C=np.array([[np.corrcoef(R[a]['s'],R[b]['s'])[0,1] for b in N] for a in N]); L=[(C[i,j],N[i],N[j]) for i in range(len(N)) for j in range(i)]
print('closest pairs:',[(round(c,3),a,b) for c,a,b in sorted(L,reverse=True)[:16]])
if len(sys.argv)>2:
    import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
    names=sys.argv[2].split(','); k=len(names); w=6; fig,ax=plt.subplots(-(-k//w),w,figsize=(20,3*(-(-k//w)))); 
    for a,n in zip(ax.flat,names):
        a.specgram(R[n]['x'],NFFT=512,noverlap=400,Fs=32000,cmap='magma',vmin=-130,vmax=-40); a.set_yscale('symlog',linthresh=400); a.set_ylim(60,15000); a.set_title(n,fontsize=9); a.tick_params(labelsize=6)
    plt.tight_layout(); plt.savefig('/tmp/ears.png',dpi=70)
