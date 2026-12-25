# Musique de la publicité « La recherche » (docs/MODULES/videos.md) : 75 s, entièrement
# calculée ici, aucun extrait extérieur. Même moteur que la vidéo SGE PME (modèle du
# porteur), autre tonalité, autres accords et autre mélodie. 120 à la noire, coupes sur les temps.
from pathlib import Path
import numpy as np, wave
SR=44100; D=75.0; N=int(SR*D); rng=np.random.default_rng(21)
mix=np.zeros((N+SR*4,2)); env=np.zeros((N+SR*4,2))
def pose(s,t,g=1,pan=0,rev=0.0):
    i=int(t*SR); 
    if i<0 or i>=N: return
    s=np.asarray(s)[:len(mix)-i]; st=np.stack([s*np.cos((pan+1)*np.pi/4),s*np.sin((pan+1)*np.pi/4)],1)*g*1.41
    mix[i:i+len(s)]+=st; env[i:i+len(s)]+=st*rev
f=lambda m:440*2**((m-69)/12)
T=lambda d:np.arange(int(d*SR))/SR
def filtre(x,fc,haut=False):
    X=np.fft.rfft(x); q=np.fft.rfftfreq(len(x),1/SR); g=1/np.sqrt(1+(q/fc)**6)
    return np.fft.irfft(X*((1-g) if haut else g),len(x))
def kalimba(m,d=1.3):
    t=T(d);a=f(m); s=np.sin(2*np.pi*a*t)*np.exp(-3.4*t)+.32*np.sin(2*np.pi*a*2.0*t)*np.exp(-6*t)+.16*np.sin(2*np.pi*a*5.4*t)*np.exp(-22*t)
    return s*np.minimum(1,t/.003)*np.minimum(1,(d-t)/.05)
def nappe(ms,d):
    t=T(d+1.2);s=0
    for m in ms:
        for de in (-.06,.05): 
            a=f(m+de);s=s+sum(np.sin(2*np.pi*a*k*t+rng.random()*6)/k**1.7 for k in (1,2,3,4,5))
    return s/len(ms)/2*np.minimum(1,t/.5)*np.clip((d+1.2-t)/1.2,0,1)*(1+.12*np.sin(2*np.pi*.35*t))
def basse(m,d):
    t=T(d);a=f(m);return np.tanh(1.5*(np.sin(2*np.pi*a*t)+.25*np.sin(4*np.pi*a*t)))*np.minimum(1,t/.008)*np.exp(-1.6*t)*np.minimum(1,(d-t)/.04)
def caisse():
    t=T(.32);return np.sin(2*np.pi*(48*t+11*(1-np.exp(-t*28))))*np.exp(-11*t)*np.minimum(1,t/.002)
def bois(h):
    t=T(.12);return (np.sin(2*np.pi*h*t)+.5*np.sin(2*np.pi*h*1.52*t))*np.exp(-48*t)
br=filtre(rng.standard_normal(SR),5500,True)
def shaker(d=.07): 
    t=T(d);return br[:len(t)]*np.sin(np.pi*np.minimum(1,t/d))**2
def claque():
    t=T(.22);b=filtre(br[:len(t)]+filtre(rng.standard_normal(len(t)),1200,True)*.6,7000);return b*(np.exp(-26*t)+.6*np.exp(-60*np.abs(t-.012)))
def souffle(d=.75):
    t=T(d);x=rng.standard_normal(len(t));y=np.zeros_like(x);n=1024
    for i in range(0,len(x)-n,n//2):
        c=300+5200*np.sin(np.pi*i/len(x))**2;y[i:i+n]+=filtre(x[i:i+n]*np.hanning(n),c)
    return y*np.sin(np.pi*t/d)**2
def impact():
    t=T(2.4);return np.sin(2*np.pi*(38*t+9*(1-np.exp(-t*12))))*np.exp(-2.2*t)+.12*filtre(rng.standard_normal(len(t)),900)*np.exp(-4*t)
# Accords, un toutes les 2 s : Ré, Si mineur, Sol, La
AC=[([54,57,62,66],38),([54,59,62,66],47-12),([55,59,62,66],43),([52,57,61,64],45)]
# 0 à 7 s : attente
for t0,ms in ((0,[47,54,59]),(3.5,[45,52,57])): pose(nappe(ms,3.6),t0,.13,0,.5)
for i in range(13): pose(bois(900 if i%2 else 1250),i*.5+.25,.10+.008*i,(-1)**i*.35,.4)
for i in range(7): pose(kalimba([71,74,73,78,74,73,69][i]),.15+i*.5,.10,.5*(-1)**i,.6)
pose(souffle(1.5)[::1],5.7,.55,0,.3); pose(impact(),7,.75,0,.3)
# 7 à 66 s
PAT=[(0,0),(.25,2),(.625,3),(1,1),(1.25,2),(1.5,3),(1.875,2)]
t=7.0;k=0
while t<66:
    ms,b=AC[k%4]; calme=25<=t<34.5; plein=t>=14 and not calme
    d=min(2,66-t)
    pose(nappe(ms,d),t,.12 if not calme else .15,0,.5)
    for j,(dt,n) in enumerate(PAT):
        if dt<d: pose(kalimba(ms[n]+12+(12 if (k%8>5 and j%3==0) else 0)),t+dt,.17 if plein else .13,.45*(-1)**j,.45)
    for dt,dd in ((0,.7),(.75,.5),(1.25,.6)):
        if dt<d and not calme: pose(basse(b,dd),t+dt,.24)
    for s in range(8):
        if s*.25<d: pose(shaker(),t+s*.25,(.06 if s%2 else .10)*(1 if plein else .6),.3)
    if plein:
        for dt in (0,.75,1): 
            if dt<d: pose(caisse(),t+dt,.42)
        for dt in (.5,1.5):
            if dt<d: pose(claque(),t+dt,.15,-.1,.35)
        for dt in (.25,.875,1.25,1.75):
            if dt<d: pose(bois(760),t+dt,.07,-.5,.3)
    t+=2;k+=1
# 66 à 75 s : résolution
pose(impact(),66,.6,0,.3); pose(nappe([50,57,62,66,69],6.2),66,.17,0,.6); pose(basse(38,3),66,.26)
for i,m in enumerate([74,78,81,86,81,86,90,93]): pose(kalimba(m,2.2),66+i*.25,.17,.4*(-1)**i,.7)
for i,m in enumerate([74,81,86]): pose(kalimba(m,3),70+i*.06,.16,0,.8)
# Transitions et gestes
for c in (14,25,35,46,56): pose(souffle(.8),c-.45,.30,-.2,.25)
for i in range(7): pose(souffle(.3),.15+i*.5,.13,.4*(-1)**i)
def clic(): t_=T(.05); return np.sin(2*np.pi*1900*t_)*np.exp(-160*t_)+.5*shaker(.05)
for fr in (411+66,411+118,1041+80): pose(clic(),fr/30,.35)
for i in range(3): pose(souffle(.3),(1371+40+i*28)/30,.16,.3)
for fr in (1041+126,1041+134,1041+142): pose(kalimba(84,.6),fr/30,.12)
pose(kalimba(91,1.6),(1041+200)/30,.2,0,.7)
# Réverbération légère
L=int(1.7*SR); h=np.stack([rng.standard_normal(L)*np.exp(-np.arange(L)/SR*4.2) for _ in range(2)],1); h/=np.sqrt((h**2).sum(0))
n=len(mix)+L; sec=np.stack([np.fft.irfft(np.fft.rfft(filtre(env[:,c],5000),n)*np.fft.rfft(h[:,c],n),n)[:len(mix)] for c in (0,1)],1)
o=(mix+.5*sec)[:N]; o*=np.minimum(1,np.arange(N)/SR/.1)[:,None]*np.clip((D-np.arange(N)/SR)/1.8,0,1)[:,None]
o=np.tanh(o/np.percentile(np.abs(o),99.9)*1.0)*.8
sortie=Path(__file__).resolve().parent.parent/'public'/'recherche.wav'
w=wave.open(str(sortie),'wb');w.setnchannels(2);w.setsampwidth(2);w.setframerate(SR);w.writeframes((o*32767).astype('<i2').tobytes());w.close()
r=[float(np.sqrt((o[int(a*SR):int((a+3)*SR)]**2).mean())) for a in range(0,75,5)];print('crête',abs(o).max(),'niveaux',[round(x,3) for x in r])
