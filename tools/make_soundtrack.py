#!/usr/bin/env python3
"""Qingming scroll 90s layered ambient soundtrack (pure synthesis + macOS `say` vendor cries).
Usage: /tmp/snd/bin/python tools/make_soundtrack.py  -> demos/bianjing3d/public/audio/soundtrack.mp3
"""
import os, subprocess, tempfile
import warnings
import numpy as np
warnings.filterwarnings('ignore')
from scipy import signal
from scipy.io import wavfile

SR = 44100; DUR = 90.0; N = int(SR * DUR)
rng = np.random.default_rng(1105)
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "demos/bianjing3d/public/audio/soundtrack.mp3")

# ---------- helpers ----------
def stem(): return np.zeros((2, N))
def curve(pts):
    t = np.arange(N) / SR
    xs, ys = zip(*pts); return np.interp(t, xs, ys)
def bp(x, lo, hi, order=2):
    return signal.sosfilt(signal.butter(order, [lo, hi], "band", fs=SR, output="sos"), x)
def lp(x, f, order=2): return signal.sosfilt(signal.butter(order, f, "low", fs=SR, output="sos"), x)
def hp(x, f, order=2): return signal.sosfilt(signal.butter(order, f, "high", fs=SR, output="sos"), x)
def noise(n): return rng.standard_normal(n)
def slow(n, hz, depth=1.0, base=0.0):
    """smooth random modulation in [base, base+depth]"""
    k = max(int(n / SR * hz * 4), 4)
    v = np.interp(np.linspace(0, k - 1, n), np.arange(k), rng.random(k))
    v = lp(v, hz, 1); v = (v - v.min()) / (np.ptp(v) + 1e-9)
    return base + depth * v
def pan_gains(p): a = (p + 1) * np.pi / 4; return np.cos(a), np.sin(a)
def add(buf, sig, t, pan=0.0, gain=1.0):
    i = int(t * SR)
    if i >= N or i < 0: return
    sig = sig[: N - i]; l, r = pan_gains(pan)
    buf[0, i:i + len(sig)] += sig * gain * l; buf[1, i:i + len(sig)] += sig * gain * r
def add_wide(buf, mono, gain=1.0, width=0.6):
    """decorrelated stereo from a mono bed via short delay"""
    d = int(0.011 * SR); buf[0] += mono * gain
    buf[1, d:] += mono[:-d] * gain * (1 - 0.0 * width)
def env_ad(n, a, d_pow=3.0):
    t = np.arange(n) / n; e = np.minimum(t * n / max(a * SR, 1), 1) * (1 - t) ** d_pow; return e
def midi(m): return 440 * 2 ** ((m - 69) / 12)

IR_CACHE = {}
def reverb(buf, rt=2.5, bright=4000, seed=3):
    r = np.random.default_rng(seed); n = int(rt * SR); t = np.arange(n) / SR
    out = np.zeros_like(buf)
    for c in range(2):
        ir = r.standard_normal(n) * np.exp(-6.9 * t / rt); ir = lp(ir, bright, 1)
        ir[: int(0.012 * SR)] *= np.linspace(0, 1, int(0.012 * SR))
        out[c] = signal.fftconvolve(buf[c], ir / np.sqrt(np.sum(ir ** 2) + 1e-9) * 0.5)[:N]
    return out

# ---------- instruments ----------
def ks(f, dur, bright=0.5, decay=0.996):
    """Karplus-Strong with fractional pitch via resample."""
    P = int(round(SR / f)); n = int(dur * SR)
    x = np.zeros(n); x[:P] = lp(noise(P), 1500 + bright * 6000, 1) * 1.0
    a = np.zeros(P + 2); a[0] = 1; a[P] = -0.5 * decay; a[P + 1] = -0.5 * decay
    y = signal.lfilter([1], a, x)
    fa = SR / (P + 0.5); ratio = fa / f
    idx = np.arange(int(n / ratio)) * ratio; y = np.interp(idx, np.arange(n), y)
    y = y[: int(dur * SR)]; y = y * np.minimum(np.arange(len(y)) / 60, 1)
    return y / (np.max(np.abs(y)) + 1e-9)

def bell(f, dur=8.0, gain=1.0):
    t = np.arange(int(dur * SR)) / SR; y = np.zeros_like(t)
    for ratio, amp, dec in [(1, 1, 1), (2.0, .6, .8), (2.76, .5, .6), (4.07, .3, .45), (5.4, .2, .3), (0.5, .5, 1.2)]:
        y += amp * np.sin(2 * np.pi * f * ratio * t + rng.random() * 6) * np.exp(-t * (0.55 / dec))
        y += 0.0
    y *= np.minimum(t / 0.004, 1)
    y += 0.12 * lp(noise(len(t)), 3000, 1) * np.exp(-t * 40)
    return y / np.max(np.abs(y)) * gain

def drum(f0=110, dur=1.2, punch=1.0):
    t = np.arange(int(dur * SR)) / SR
    f = 45 + (f0 - 45) * np.exp(-t * 14); ph = 2 * np.pi * np.cumsum(f) / SR
    y = np.sin(ph) * np.exp(-t * 5.5) + 0.35 * np.sin(2 * ph * 1.5) * np.exp(-t * 9)
    y += punch * 0.5 * lp(noise(len(t)), 1800, 2) * np.exp(-t * 45)
    return y

def formant_voice(f0c, dur, formants, breath=0.03, vib=5.0, vibd=0.012):
    """glottal pulse train through formant filters. f0c: array of f0 in Hz or scalar."""
    n = int(dur * SR); t = np.arange(n) / SR
    f0 = np.broadcast_to(np.asarray(f0c, float), (n,)) if np.ndim(f0c) == 0 else np.interp(np.linspace(0, len(f0c) - 1, n), np.arange(len(f0c)), f0c)
    f0 = f0 * (1 + vibd * np.sin(2 * np.pi * vib * t + rng.random() * 6) + 0.004 * slow(n, 8, 1, -.5))
    ph = np.cumsum(f0) / SR
    src = 2 * (ph % 1) - 1; src = lp(src, 3500, 1) + breath * noise(n)   # saw-ish glottal
    y = np.zeros(n)
    for fc, bw, amp in formants:
        y += amp * signal.sosfilt(signal.butter(2, [max(fc - bw / 2, 40), fc + bw / 2], "band", fs=SR, output="sos"), src)
    return y
V_O = [(500, 100, 1), (880, 120, .6), (2500, 300, .2)]
V_A = [(750, 120, 1), (1200, 150, .6), (2600, 300, .2)]
V_EI = [(420, 90, 1), (2000, 200, .5), (2800, 300, .2)]
V_YO = [(450, 90, 1), (1000, 110, .7), (2600, 300, .2)]

def bray(dur=1.3):
    n = int(dur * SR); t = np.arange(n) / SR
    f0 = np.interp(t, [0, .25, .5, .7, .9, dur], [330, 520, 480, 250, 460, 240])  # hee-haw
    y = formant_voice(f0, dur, [(700, 150, 1), (1500, 200, .7), (2400, 300, .3)], breath=0.08, vib=11, vibd=0.03)
    amp = np.interp(t, [0, .05, .55, .62, .68, .85, dur], [0, 1, .9, .15, .9, .7, 0]); return y * amp

def chirp(f1, f2, dur, shape=2.0):
    n = int(dur * SR); t = np.arange(n) / SR
    f = f1 + (f2 - f1) * (t / dur) ** shape
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * t / dur) ** 1.5

def bird_song(kind=0):
    out = []
    if kind == 0:  # fast repeated tweets
        for _ in range(rng.integers(3, 7)):
            d = rng.uniform(.05, .11); out += [chirp(rng.uniform(3200, 4200), rng.uniform(4600, 6200), d), np.zeros(int(rng.uniform(.04, .09) * SR))]
    elif kind == 1:  # falling whistle
        out = [chirp(5200, 3000, .22, 1), np.zeros(int(.08 * SR)), chirp(4800, 2800, .2, 1), np.zeros(int(.07 * SR)), chirp(3600, 4400, .12)]
    else:  # trill
        n = int(.6 * SR); t = np.arange(n) / SR
        out = [np.sin(2 * np.pi * np.cumsum(3600 + 600 * np.sin(2 * np.pi * 28 * t)) / SR) * np.sin(np.pi * t / .6)]
    return np.concatenate(out)

def creak(dur=0.7, f=260):
    n = int(dur * SR); t = np.arange(n) / SR
    fm = f * (1 + 0.25 * slow(n, 6, 1, -.4)) * (1 + 0.1 * np.sin(2 * np.pi * 9 * t))
    s = signal.sawtooth(2 * np.pi * np.cumsum(fm) / SR) * (0.4 + 0.6 * (noise(n) > .3))
    s = bp(s, 300, 2400) * np.sin(np.pi * t / dur) ** 1.2; return s / np.max(np.abs(s))

def splash(dur=1.2):
    n = int(dur * SR); t = np.arange(n) / SR
    y = bp(noise(n), 600, 7000) * np.exp(-t * 4.5) * np.minimum(t / .01, 1)
    for _ in range(25):  # droplets
        tt = rng.uniform(.05, dur * .8); f = rng.uniform(900, 2800); k = int(.06 * SR); i = int(tt * SR)
        tk = np.arange(k) / SR; y[i:i + k] += 0.35 * np.sin(2 * np.pi * (f * (1 + 6 * tk)) * tk) * np.exp(-tk * 60)
    return y

def clink(f=None):
    f = f or rng.uniform(2500, 5200); t = np.arange(int(.35 * SR)) / SR
    y = sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-t * d) for r, a, d in [(1, 1, 22), (2.3, .5, 35), (3.9, .25, 50)])
    return y * 0.5

def camel_bell(f=None):
    f = f or rng.uniform(1800, 2600); t = np.arange(int(.9 * SR)) / SR
    y = sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-t * d) for r, a, d in [(1, 1, 7), (2.4, .7, 10), (3.7, .5, 13), (5.2, .3, 18)])
    return y * np.minimum(t / .002, 1)

def say_clip(text, voice="Tingting", rate=170):
    with tempfile.TemporaryDirectory() as d:
        a, w = os.path.join(d, "a.aiff"), os.path.join(d, "a.wav")
        subprocess.run(["say", "-v", voice, "-r", str(rate), "-o", a, text], check=True)
        subprocess.run(["afconvert", "-f", "WAVE", "-d", f"LEI16@{SR}", "-c", "1", a, w], check=True)
        sr, x = wavfile.read(w)
    x = x.astype(float) / 32768; return x / (np.max(np.abs(x)) + 1e-9)

# ---------- stems ----------
amb, mus, evt, vox = stem(), stem(), stem(), stem()   # vox/evt get their own reverb sends

# --- WIND (0..90) ---
def wind_layer(lo, hi, seed_hz):
    return bp(noise(N), lo, hi) * slow(N, seed_hz, 1.0, 0.15)
wind_g = curve([(0, 0), (2, .35), (5, .6), (14, .8), (26, .55), (38, .3), (56, .18), (66, .12), (76, .3), (82, .6), (86, .5), (89, .1), (90, 0)])
wl = (wind_layer(120, 600, .12) * 1.0 + wind_layer(500, 1600, .2) * .5) * wind_g
wr = (wind_layer(120, 600, .1) * 1.0 + wind_layer(500, 1600, .17) * .5) * wind_g
amb[0] += wl * .7; amb[1] += wr * .7

# willow rustle 14-26 (airy band-passed noise, swelling)
wil = bp(noise(N), 2500, 7000) * slow(N, .35, 1, 0) ** 2 * curve([(10, 0), (15, .5), (22, .6), (28, .1), (30, 0)])
amb[0] += wil * .18; amb[1] += np.roll(bp(noise(N), 2500, 7000) * slow(N, .3, 1, 0) ** 2, 0) * curve([(10, 0), (15, .5), (22, .6), (28, .1), (30, 0)]) * .18

# --- RIVER 26..~60 (faint continued afterwards under bridge) ---
rg = curve([(24, 0), (28, .6), (36, 1), (44, .8), (56, .5), (62, .15), (68, 0), (74, 0), (78, .04), (80, 0)])
riv = bp(noise(N), 250, 2200) * (0.6 + 0.4 * slow(N, 1.3, 1, 0)) + 0.8 * lp(noise(N), 160) * slow(N, .4, 1, .4)
riv2 = bp(noise(N), 250, 2200) * (0.6 + 0.4 * slow(N, 1.1, 1, 0)) + 0.8 * lp(noise(N), 160) * slow(N, .35, 1, .4)
amb[0] += riv * rg * .22; amb[1] += riv2 * rg * .22
for _ in range(220):  # bubbles
    t0 = rng.uniform(26, 60); f = rng.uniform(500, 1800); k = int(.07 * SR); tk = np.arange(k) / SR
    b = np.sin(2 * np.pi * f * (1 + 8 * tk) * tk) * np.exp(-tk * 55) * 0.12
    add(amb, b, t0, rng.uniform(-.9, .9), float(np.interp(t0, [26, 36, 60], [.3, 1, .4])))

# --- BIRDS 14..27 ---
for t0 in np.sort(rng.uniform(14.3, 25.5, 16)):
    add(evt, bird_song(rng.integers(0, 3)), t0, rng.uniform(-.9, .9), rng.uniform(.04, .09))
for t0 in [33.2, 40.5, 71.0]:   # stray birds
    add(evt, bird_song(1), t0, rng.uniform(-.8, .8), .025)

# --- DONKEY ---
for t0 in [18.5, 23.0]:
    # hoofbeats before
    for k in range(6):
        h = bp(noise(int(.09 * SR)), 300, 1800) * np.exp(-np.arange(int(.09 * SR)) / SR * 70)
        add(evt, h, t0 - 3.0 + k * (.42 if k % 2 == 0 else .3) + (k // 2) * .3 * 0, .6, .25 * (k + 1) / 6)
add(vox, bray(1.3), 22.0, .65, .09)
add(vox, bray(.9) * .7, 24.6, -.4, .05)
for k in range(14):   # hoof clops
    h = bp(noise(int(.07 * SR)), 250, 1500) * np.exp(-np.arange(int(.07 * SR)) / SR * 90)
    add(evt, h, 20.0 + k * .46 + (.12 if k % 2 else 0), .6 - k * .05, .2)

# --- OAR creaks, haozi ---
for t0, p in [(28.5, -.5), (31.0, .5), (33.6, -.3), (36.2, .6)]:
    add(evt, creak(rng.uniform(.5, .9), rng.uniform(200, 320)), t0, p, .14)
    # oar plash
    add(evt, bp(noise(int(.5 * SR)), 400, 4000) * env_ad(int(.5 * SR), .05, 2), t0 + .55, p, .12)

def haozi(t0, pan, gain, base=130):
    """'hei-yo' worker chant: 2 pitched syllables"""
    a = formant_voice(base * np.array([1, 1.15, 1.1]), .38, V_EI, vib=0, vibd=.01) * env_ad(int(.38 * SR), .04, 1.2)
    b = formant_voice(base * np.array([1.2, 1.0, .85]), .6, V_YO, vib=4, vibd=.015) * env_ad(int(.6 * SR), .06, 1.4)
    add(vox, a, t0, pan, gain); add(vox, b, t0 + .42, pan, gain)
for t0 in [31.5, 35.5]:
    haozi(t0, -.6, .05)
# 38-56 denser chants
t = 38.8
while t < 56:
    dens = np.interp(t, [38, 48, 56], [3.4, 1.9, 2.6])
    haozi(t, rng.uniform(-.8, .8), float(np.interp(t, [38, 48, 56], [.05, .10, .06])), base=rng.choice([115, 130, 145]))
    t += dens + rng.uniform(-.3, .3)

# rope tension + wood creaks (bridge)
for t0 in np.sort(rng.uniform(39, 55, 11)):
    add(evt, creak(rng.uniform(.4, 1.1), rng.uniform(140, 260)), t0, rng.uniform(-.8, .8), .13)
for t0 in np.sort(rng.uniform(40, 55, 7)):  # rope strain: rising taut squeal
    n = int(rng.uniform(.8, 1.4) * SR); tt = np.arange(n) / SR
    f = np.linspace(180, 420, n) * (1 + .05 * slow(n, 12, 1, -.5))
    s = bp(signal.sawtooth(2 * np.pi * np.cumsum(f) / SR) * (0.5 + 0.5 * slow(n, 30)), 500, 2500) * np.sin(np.pi * tt / (n / SR)) ** 2
    add(evt, s / np.max(np.abs(s)), t0, rng.uniform(-.8, .8), .08)

# --- CROWD murmur (bridge builds, market, tavern) ---
def babble(gain_curve, lo=220, hi=1100, pan=0.0, k=4):
    out = np.zeros(N)
    for i in range(k):
        out += bp(noise(N), lo * (1 + .15 * i), hi * (1 + .1 * i)) * slow(N, 3 + i, 1, 0.1) ** 1.5
    return out * gain_curve / k
crowd_g = curve([(36, 0), (40, .12), (48, .6), (52, .45), (55, .6), (57, 1.1), (62, 1.25), (66, .9), (70, 1.0), (75, .9), (79, .2), (84, 0)])
cl = babble(crowd_g, k=5); cr = babble(crowd_g, k=5)
amb[0] += cl * .55; amb[1] += cr * .55
# dedicated market bed 54-67s (the crowd must not be a trough after the 48s climax)
mk_g = curve([(53, 0), (56, 1.0), (62, 1.3), (66, 1.0), (68, 0)])
mkl = babble(mk_g, lo=260, hi=1500, k=6); mkr = babble(mk_g, lo=260, hi=1500, k=6)
amb[0] += mkl * 1.6; amb[1] += mkr * 1.6
# syllabic mumbles: random short voiced bursts (hum of voices) with density rising
def mumble_events(t_a, t_b, rate_curve, gscale):
    t = t_a
    while t < t_b:
        rate = float(np.interp(t, *zip(*rate_curve)))
        d = rng.uniform(.25, .7); f0 = rng.uniform(100, 240) * (1 if rng.random() < .6 else 1.9)
        v = formant_voice(f0 * np.array([1, rng.uniform(.9, 1.2), rng.uniform(.8, 1.1)]), d, rng.choice([V_O, V_A, V_EI, V_YO], p=[.25, .3, .2, .25]).tolist() if False else [V_O, V_A, V_EI, V_YO][rng.integers(0, 4)], breath=.05)
        v = bp(v, 200, 3200) * env_ad(len(v), .04, 1.0)
        add(vox, v, t, rng.uniform(-.9, .9), gscale * rng.uniform(.4, 1))
        t += rng.exponential(1 / rate)
mumble_events(40, 56, [(40, 1.0), (47, 3.5), (56, 3.0)], .018)
mumble_events(54, 66, [(54, 3.0), (66, 4.0)], .04)
mumble_events(66, 76, [(66, 5.0), (76, 4.0)], .02)
mumble_events(76, 82, [(76, 2.0), (82, .3)], .008)

# --- DRUMS 38-56 rising, climax at 48 ---
bpm_beat = 60 / 76
t = 38.0; k = 0
while t < 56.5:
    vel = float(np.interp(t, [38, 46, 48, 52, 56], [.08, .35, .45, .3, .12]))
    if abs(t - 48.0) < bpm_beat * .5: t += bpm_beat; continue
    pat = [1, 0.3, .55, .3][k % 4]
    add(evt, drum(105 if k % 4 else 80, 1.0), t, 0, vel * pat * 1.0)
    if t > 42 and k % 2: add(evt, drum(150, .5, 0.2), t + bpm_beat / 2, .2, vel * .35)
    t += bpm_beat; k += 1
# Climax at 48.0 : big drum + cheer + splash
add(evt, drum(95, 2.2, 1.5), 48.0, 0, .85)
add(evt, drum(65, 2.8, 0.2), 48.0, 0, .55)
add(evt, bp(noise(int(1.8 * SR)), 300, 6000) * env_ad(int(1.8 * SR), .03, 2.2), 48.03, 0, .13)
for i in range(9):   # rising "哦——" cheers
    f0 = rng.uniform(130, 260); d = rng.uniform(1.1, 1.7)
    cont = f0 * np.array([1, 1.05, 1.19, 1.26, 1.2])
    v = formant_voice(cont, d, V_O if i % 3 else V_A, breath=.05, vib=5.5, vibd=.02)
    v *= np.minimum(np.arange(len(v)) / (.12 * SR), 1) * np.exp(-np.arange(len(v)) / SR * 1.3)
    add(vox, v, 48.05 + rng.uniform(0, .35), rng.uniform(-.9, .9), .13)
for i in range(4):
    add(evt, splash(rng.uniform(1.0, 1.6)), 48.25 + i * .45 + rng.uniform(0, .2), rng.uniform(-.7, .7), .22 / (1 + i * .5))
# applause-like crackle after climax
cn = int(4 * SR); crack = hp(noise(cn), 1800) * (noise(cn) > 1.9) * np.exp(-np.arange(cn) / SR * .7)
add(evt, bp(crack * 4, 1500, 8000), 48.6, 0, .09)

# --- MARKET 56-66: camel bells, wheels, vendors ---
t = 64.0; k = 0
while t < 74.5:
    g = float(np.interp(t, [64, 67, 71, 74.5], [.05, .12, .1, 0]))
    add(evt, camel_bell(), t, .5 * np.sin(k * .7), g)
    if k % 3 == 0: add(evt, camel_bell(rng.uniform(1500, 2000)), t + .21, -.3, g * .7)
    t += 0.52 + (.07 if k % 2 else 0); k += 1
wh_g = curve([(62, 0), (65, .6), (68, 1), (72, .4), (75, 0)])
wh = lp(noise(N), 220) * (0.5 + 0.5 * np.sin(2 * np.pi * 5.5 * np.arange(N) / SR)) * wh_g
wh += bp(noise(N), 800, 2200) * (noise(N) > 2.3) * wh_g * .6   # rattles
amb[0] += wh * .32 * np.linspace(1, .6, N); amb[1] += np.roll(wh, 300) * .32
vend = [(64.0, "卖梨嘞", .9, "Tingting"), (66.2, "新鲜的梨", -.7, "Meijia"), (68.0, "热腾腾的胡饼", .4, "Tingting"),
        (70.0, "卖梨嘞", -.8, "Tingting"), (71.4, "新鲜的呀", .8, "Meijia")]
for t0, txt, p, v in vend:
    c = say_clip(txt, v, 140)
    c = bp(c, 350, 3400) ; c = signal.resample_poly(c, 9, 8)[: len(c)]  # slightly lower-pitched/slower
    add(vox, c, t0, p, .20)
# tavern vendors/shouts 66-76
for t0, txt, p in [(77.2, "客官里边请", -.8), (79.6, "上酒喽", .8)]:
    add(vox, bp(say_clip(txt, "Meijia" if p > 0 else "Tingting", 150), 300, 3200), t0, p, .16)

# --- TAVERN 66-76: dishes, laughter ---
for t0 in np.sort(rng.uniform(66.3, 76, 34)):
    add(evt, clink() * (rng.random() * .6 + .4), t0, rng.uniform(-.9, .9), .09 * float(np.interp(t0, [66, 70, 76], [.5, 1, .6])))
for t0 in np.sort(rng.uniform(66.5, 75.5, 4)) if False else [68.2, 71.4, 74.2]:  # laughs
    p = rng.uniform(-.8, .8); f = rng.uniform(170, 240)
    for j in range(5):
        v = formant_voice(f * (1.1 - j * .05), .13, V_A, breath=.1, vib=0) * env_ad(int(.13 * SR), .01, 1.2)
        add(vox, v, t0 + j * .17, p, .09)

# --- MUSIC ---
D = 50  # D3-ish root. D major pentatonic: 宫D 商E 角F# 徵A 羽B
PENT = [0, 2, 4, 7, 9]
def pent(deg, octv=0): return midi(62 + PENT[deg % 5] + 12 * (deg // 5) + 12 * octv)
# 0-5 far bell (low) + open string
add(evt, bell(midi(38), 9, .5), 0.9, -.2, .55)
add(mus, ks(midi(38), 4.5, .1, .9985), 3.2, .1, .22)
# 5-14 sparse guqin/guzheng
for t0, deg, p in [(5.5, 0, -.3), (7.3, 3, .3), (9.2, 4, -.5), (10.4, 2, .2), (12.2, 5, .5), (13.4, 3, -.1)]:
    add(mus, ks(pent(deg, -1), 4.0, .25, .9975), t0, p, .3)
# 14-26 sparse, cool
for t0, deg, p in [(15.0, 5, .4), (17.5, 4, -.4), (20.5, 2, .3), (23.5, 3, -.3), (25.0, 0, 0)]:
    add(mus, ks(pent(deg, 0), 3.5, .3, .997), t0, p, .17)
# 26-38 rhythm starts: slow arpeggio gets denser
t = 26.5; seq = [0, 2, 3, 4, 3, 2, 4, 5]; k = 0
while t < 38:
    g = float(np.interp(t, [26, 38], [.12, .26]))
    add(mus, ks(pent(seq[k % 8] - 5 + (5 if k % 8 > 3 else 0), 0), 2.5, .4, .997), t, np.sin(k) * .5, g)
    t += 1.2 - .25 * (t - 26) / 12; k += 1
add(mus, ks(midi(38), 6, .1, .999), 26.0, 0, .25); add(mus, ks(midi(45), 6, .1, .999), 32.0, 0, .2)
# 38-56 bridge: guzheng arpeggios mounting, bass drone
t = 38.5; k = 0
while t < 56:
    g = float(np.interp(t, [38, 48, 56], [.18, .3, .2]))
    deg = [0, 2, 3, 4, 5, 4, 3, 2][k % 8] + (5 if t > 46 else 0)
    add(mus, ks(pent(deg - 5, 0), 2.0, .5, .996), t, np.sin(k * .8) * .6, g)
    t += float(np.interp(t, [38, 48, 56], [.95, .5, .6])); k += 1
add(mus, ks(midi(38), 8, .1, .9992), 40, 0, .3); add(mus, ks(midi(43), 8, .1, .9992), 49, 0, .25)
# 56-66 light march, plucks with a pulse
t = 56.3; k = 0
while t < 66:
    add(mus, ks(pent([4, 3, 2, 0, 3, 2, 4, 5][k % 8], 0), 1.5, .6, .995), t, .3 * np.cos(k), .16)
    t += .52; k += 1
# 66-76 tavern: dizi melody + pipa tremolo
def dizi(f, dur, gain=1.0):
    n = int(dur * SR); t = np.arange(n) / SR
    vib = 1 + .006 * np.sin(2 * np.pi * 5.2 * t) * np.minimum(t / .3, 1)
    ph = np.cumsum(f * vib) / SR * 2 * np.pi
    y = np.sin(ph) + .35 * np.sin(2 * ph) + .12 * np.sin(3 * ph) + .15 * bp(noise(n), f * 1.5, f * 4) * 2
    return y * np.minimum(t / .06, 1) * np.minimum((dur - t) / .1, 1).clip(0, 1) * gain
mel = [(66.2, 5, 1.0), (67.3, 4, .5), (67.9, 3, .5), (68.5, 4, 1.4), (70.2, 2, .5), (70.8, 3, .5), (71.4, 4, 1.0), (72.5, 5, .5), (73.1, 7, 1.5), (74.8, 5, .6), (75.5, 4, 1.4)]
for t0, deg, d in mel:
    add(mus, dizi(pent(deg, 1), d, .20), t0, .35, 1.0)
    add(mus, ks(pent(deg, 0), 1.8, .8, .996), t0, -.35, .20)
    if d > .7:  # tremolo
        for j in range(int(d / .11)): add(mus, ks(pent(deg, 0), .5, .8, .99), t0 + j * .11, -.35, .07)
for t0, deg in [(66.5, 0), (68.5, 3), (70.5, 0), (72.5, 3), (74.5, 0)]:
    add(mus, ks(pent(deg, -1), 2.5, .3, .997), t0, 0, .2)
# 76-90 fading echo & final bell
add(mus, ks(pent(0, 0), 5, .3, .998), 76.5, -.2, .12); add(mus, ks(pent(3, 0), 5, .3, .998), 79.0, .2, .08)
add(evt, bell(midi(38), 13, .8), 77.0, 0, .75)
add(evt, bell(midi(50), 10, .5), 77.0, 0, .25)

# ---------- mix ----------
rev_evt = reverb(evt + vox * 1.0, rt=2.2, bright=3500, seed=5)
rev_mus = reverb(mus, rt=3.0, bright=5000, seed=7)
# distance: vox & vendors pushed back with extra reverb already; far-away cue via lowpass on vox
vox_far = np.stack([lp(vox[c], 5000, 1) for c in range(2)])
mix = amb * 1.0 + evt * .75 + vox_far * .8 + mus * .8 + rev_evt * .9 + rev_mus * .9
# 76-90 recede: gain curve on everything but the bell wind (bell is in evt: keep ducking gentle)
recede = curve([(0, 1), (76, 1), (84, .55), (88, .3), (90, .1)])
mix = mix * recede
# dynamic arc: hold back the long middle, swell into the 48s bridge climax, ease through market/tavern
arc = curve([(0, 1), (6, .85), (36, .85), (46, 1.2), (50, 1.28), (56, .85), (62, .74), (70, .7), (78, .68), (90, .68)])
mix = mix * arc
# tail: last 3 s nearly silent, head fade
fade = curve([(0, 0), (1.0, 1), (86.5, 1), (87.5, .12), (88.3, .035), (89.5, .01), (90, 0)])
mix *= fade
mix = np.stack([hp(mix[c], 28, 1) for c in range(2)])
# soft limiter + normalise to -4 dBFS peak, target gentle loudness
mix = np.tanh(mix / (np.max(np.abs(mix)) * .8)) ; mix /= np.max(np.abs(mix))
mix *= 10 ** (-4.0 / 20)
# first 5s extremely quiet: enforce additional scale
mix *= curve([(0, .3), (4.5, .3), (7, 1)])
print("peak dBFS", 20 * np.log10(np.max(np.abs(mix))))
for a, b in [(0, 5), (5, 14), (14, 26), (26, 38), (38, 47), (47, 50), (50, 56), (56, 66), (66, 76), (76, 87), (87, 90)]:
    s = mix[:, a * SR:b * SR]; print(f"{a:3d}-{b:3d}s rms {20 * np.log10(np.sqrt(np.mean(s ** 2)) + 1e-9):6.1f} dB")

os.makedirs(os.path.dirname(OUT), exist_ok=True)
wav = os.path.join(tempfile.gettempdir(), "qm_soundtrack.wav")
wavfile.write(wav, SR, (mix.T * 32767).astype(np.int16))
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", wav, "-ar", "44100", "-ac", "2", "-b:a", "192k", OUT], check=True)
print("wrote", os.path.abspath(OUT))
