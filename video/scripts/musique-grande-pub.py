"""Bande-son de la grande publicité Keyli, entièrement calculée (aucune
musique ni aucun son sous droits). 120 battements par minute : un temps =
0,5 s = 15 images à 30 images/s ; le montage (src/grande-pub/montage.ts) est
calé dessus. Rythme d'inspiration ouest-africaine (cloche 3-2, basse
« log drum »), effets de transition aux changements de scène.
Entrée : src/grande-pub/reperes.json. Sortie : public/grande-pub.wav."""
import json, os
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt, fftconvolve

SR = 44100
RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
R = json.load(open(os.path.join(RACINE, 'src', 'grande-pub', 'reperes.json'), encoding='utf-8'))
FPS = R['fps']
DUREE = R['duree'] / FPS
COUPES = [c / FPS for c in R['coupes']]          # changements de scène
FRAPPES = [c / FPS for c in R['frappes']]        # mots frappés de l'ouverture
DEPART = R['depart'] / FPS                       # le rythme commence (logo)
FIN = R['fin'] / FPS                             # dernier accord (écran final)
T = 0.5
N = int(SR * DUREE)
alea = np.random.default_rng(7)

sec = np.zeros((N, 2))
reverb = np.zeros((N, 2))

def poser(son, t, vol=1.0, pan=0.0, env=0.0):
    i = int(t * SR)
    if i >= N or i < 0:
        return
    s = son[: N - i]
    g, d = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    st = np.stack([s * g, s * d], 1) * vol
    sec[i : i + len(s)] += st
    if env:
        reverb[i : i + len(s)] += st * env

def temps(d):
    return np.arange(int(SR * d)) / SR

def filtre(x, f, genre):
    return sosfilt(butter(2, f, genre, fs=SR, output='sos'), x)

# --- Instruments
def grosse_caisse():
    t = temps(0.35)
    f = 48 + 110 * np.exp(-t * 38)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 9) + 0.25 * alea.normal(size=len(t)) * np.exp(-t * 300)

def clap():
    t = temps(0.25)
    e = sum(np.where(t >= d, np.exp(-(t - d) * 55), 0) for d in (0, 0.011, 0.023)) + 0.5 * np.exp(-t * 16)
    return filtre(alea.normal(size=len(t)), [900, 5200], 'band') * e * 0.6

def shaker(d=0.06):
    t = temps(d)
    return filtre(alea.normal(size=len(t)), 6500, 'high') * np.sin(np.pi * t / d) ** 1.5 * 0.5

def cloche():
    t = temps(0.16)
    return (np.sin(2 * np.pi * 812 * t) + 0.6 * np.sin(2 * np.pi * 1218 * t)) * np.exp(-t * 26) * 0.4

def basse_log(f):
    t = temps(0.42)
    fr = f * (1 + 0.9 * np.exp(-t * 45))
    x = np.sin(2 * np.pi * np.cumsum(fr) / SR)
    return np.tanh(2.1 * x) * np.exp(-t * 6.5) * np.minimum(1, t * 400)

def marimba(f):
    t = temps(0.7)
    return (np.sin(2 * np.pi * f * t) + 0.35 * np.sin(2 * np.pi * 4 * f * t) * np.exp(-t * 22)) * np.exp(-t * 6.5) * np.minimum(1, t * 700)

def nappe(notes, d, coupe=1500):
    t = temps(d)
    x = np.zeros(len(t))
    for n in notes:
        for det in (0.996, 1.0, 1.004):
            ph = alea.random()
            x += 2 * ((n * det * t + ph) % 1) - 1
    x = filtre(x / (3 * len(notes)), coupe, 'low')
    return x * np.minimum(1, t / 0.12) * np.minimum(1, (d - t) / 0.25)

# --- Effets de transition
def souffle(d=0.7):
    """Passage d'air : bruit dont la hauteur monte puis redescend."""
    t = temps(d)
    b = alea.normal(size=len(t))
    p = t / d
    e = np.sin(np.pi * p) ** 2.2
    grave, medium, aigu = filtre(b, [250, 900], 'band'), filtre(b, [900, 3000], 'band'), filtre(b, [3000, 9000], 'band')
    m = np.sin(np.pi * p)
    return (grave * (1 - m) + medium * m + aigu * m ** 3 * 0.8) * e

def impact():
    t = temps(1.5)
    f = 36 + 60 * np.exp(-t * 16)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 3.4) + filtre(alea.normal(size=len(t)), 1800, 'low') * np.exp(-t * 12) * 0.7

def montee(d):
    t = temps(d)
    p = t / d
    f = 180 * 2 ** (3 * p)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.25 + filtre(alea.normal(size=len(t)), 2500, 'high') * 0.6
    return x * p ** 2.4

def eclat():
    t = temps(1.6)
    x = np.zeros(len(t))
    for k, f in enumerate([1318.5, 1760, 2217.5, 2637, 3520]):
        r = k * 0.045
        x += np.where(t >= r, np.sin(2 * np.pi * f * (t - r)) * np.exp(-(t - r) * 4.5), 0)
    return x / 5

# --- Harmonie (la majeur : lumineuse) — deux temps par changement : 4 mesures
LA = 110.0
def n(d):
    return LA * 2 ** (d / 12)
ACCORDS = [(0, [12, 16, 19, 23]), (-4, [8, 12, 15, 19]), (-7, [5, 9, 12, 16]), (-5, [7, 11, 14, 19])]
MELODIE = [24, None, 28, 31, None, 28, 26, None, 24, 23, None, 19, None, 21, 23, None]

# Ouverture : tension grave, un coup sourd par mot
poser(nappe([n(-12), n(-5), n(0)], DEPART, 420) * np.linspace(0.35, 1, int(SR * DEPART)), 0, 0.55, env=0.4)
for f in FRAPPES:
    poser(impact(), f, 0.62, env=0.35)
poser(montee(min(1.5, DEPART)), DEPART - min(1.5, DEPART), 0.42, env=0.3)
poser(impact(), DEPART, 0.95, env=0.5)
poser(eclat(), DEPART + 0.1, 0.35, env=0.9)

k = 0
t0 = DEPART
while t0 + k * T < FIN - 0.01:
    t = t0 + k * T
    mesure, temps_m = k // 4, k % 4
    fond, accord = ACCORDS[mesure % 4]
    ouverture = k < 8  # le logo reste léger
    if temps_m == 0:
        d = min(4 * T, FIN - t)
        poser(nappe([n(a) for a in accord], d, 1100 if ouverture else 2100), t, 0.42, env=0.35)
    if not ouverture:
        poser(grosse_caisse(), t, 0.8)
        if temps_m in (1, 3):
            poser(clap(), t, 0.5, env=0.25)
        for q in range(4):
            poser(shaker(), t + q * T / 4, 0.16 + 0.12 * (q == 2), pan=0.35 if q % 2 else -0.35)
        # Basse syncopée
        motif = {0: [0, 0.75], 1: [0.5], 2: [0.25, 0.75], 3: [0.5, 0.75]}[temps_m]
        for m in motif:
            poser(basse_log(n(fond - 12) if m != 0.75 else n(fond)), t + m * T, 0.55)
        # Cloche 3-2
        for m in ({0: [0, 0.75], 1: [0.5], 2: [0.5], 3: [0]} if mesure % 2 == 0 else {0: [0.5], 1: [0], 2: [0, 0.75], 3: [0.5]})[temps_m]:
            poser(cloche(), t + m * T, 0.13, pan=0.5, env=0.2)
    for q in range(2):
        note = MELODIE[(k * 2 + q) % 16]
        if note is not None and (not ouverture or q == 0):
            ton = note + (0 if mesure % 4 in (0, 1) else -2 if note in (28, 23) else 0)
            poser(marimba(n(ton)), t + q * T / 2, 0.24, pan=(-0.3, 0.3)[q], env=0.35)
    k += 1

# Transitions : le souffle culmine exactement sur la coupe
for i, c in enumerate(COUPES):
    d = 0.8
    poser(souffle(d), c - d / 2, 0.42, pan=(-0.25, 0.25)[i % 2], env=0.25)
    poser(impact(), c, 0.3, env=0.2)

# Accord final tenu
poser(montee(1.0), FIN - 1.0, 0.35, env=0.3)
poser(impact(), FIN, 0.9, env=0.5)
poser(eclat(), FIN + 0.1, 0.4, env=1.0)
poser(nappe([n(0), n(7), n(12), n(16), n(19), n(23)], DUREE - FIN, 1900), FIN, 0.55, env=0.6)

# Réverbération douce
t = temps(1.9)
for c in range(2):
    ri = filtre(alea.normal(size=len(t)), [300, 6000], 'band') * np.exp(-t * 3.6)
    ri /= np.sqrt((ri ** 2).sum())
    reverb[:, c] = fftconvolve(reverb[:, c], ri)[:N]
mix = sec + reverb * 0.55
# Compression légère puis limite, fondu de fin
mix = np.tanh(mix * 1.25)
mix *= 0.89 / np.abs(mix).max()
fondu = int(1.2 * SR)
mix[-fondu:] *= np.linspace(1, 0, fondu)[:, None] ** 1.5
wavfile.write(os.path.join(RACINE, 'public', 'grande-pub.wav'), SR, (mix * 32767).astype(np.int16))
rms = 20 * np.log10(np.sqrt((mix ** 2).mean()))
print(f'grande-pub.wav : {DUREE:.1f} s, niveau moyen {rms:.1f} dBFS, crête {20*np.log10(np.abs(mix).max()):.1f} dBFS')
