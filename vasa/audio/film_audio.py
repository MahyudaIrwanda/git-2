# Soundtrack "Lamborghini vs Ferrari" (9:16, 2705 frame = 90,17 dtk): musik orisinal gaya
# Italia ceria (pluck mandolin-ish + horn + pizzicato + glock) + SFX sintesis (traktor,
# kopling, pintu kantor, pabrik, mesin supercar, sorak) + VO Indonesia, semua ditempel ke
# waktu kata/beat story.ts. Mix standar skill: VO gain tidak diubah, musik 8 LU di bawah VO
# sebelum ducking -3 dB saat bicara, SFX 14 LU di bawah VO, limiter -1,2 dBTP.
# Keluaran audio/out/mix.wav (48 kHz stereo, tepat 2705/30 dtk) + stem + cues.md.
import os, json
import numpy as np
from scipy import signal
from dsp import (SR, ns, rng, pan, place, fades, dbg, make_ir, convolve_st, integrated,
                 true_peak, lp, hp, bp, st, read_wav, write_wav)
import instruments as I
import sfx_gen as X

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
OUT = os.path.join(HERE, "out")
os.makedirs(OUT, exist_ok=True)

FPS, TOTAL = 30, 2705
DUR = TOTAL / FPS
N = ns(DUR)
F = I.m2f
R0 = rng(1963)
def R():
    return rng(int(R0.integers(1 << 30)))

# beat mulai (voice/segments.json hasil pemadatan jeda)
B1, B2, B3, B4, B5, B6, B7, B8 = 0.23, 3.61, 16.55, 27.64, 40.13, 45.50, 62.10, 78.06
FLASH = 98 / FPS
CUTS = [108, 285, 398, 496, 618, 718, 829, 971, 1080, 1204, 1365, 1502, 1646, 1863, 1994, 2096, 2189, 2342, 2448, 2561]

cues = []
def cue(t, what):
    cues.append((t, what))

# ============================================================================
# MUSIK: tema orisinal G mayor, birama 4/4, q = 0,52 dtk (115 bpm)
# ============================================================================
class Band:
    def __init__(self):
        self.tr = {}
    def add(self, name, x, t, p=0.0, g=1.0):
        if name not in self.tr:
            self.tr[name] = np.zeros((2, N))
        place(self.tr[name], pan(x, p) if np.ndim(x) == 1 else x, t, g)

B = Band()
def TR(hz, depth=0.3):
    return lambda t: 1 - depth * (0.5 + 0.5 * np.sin(2 * np.pi * hz * t))
Q = 0.52
# tema 8 birama: (offset ketuk, panjang ketuk, midi)
THEME = [(0, 1, 79), (1, 0.5, 83), (1.5, 0.5, 79), (2, 2, 81),
         (4, 1, 83), (5, 0.5, 81), (5.5, 0.5, 79), (6, 2, 76),
         (8, 1, 79), (9, 0.5, 83), (9.5, 0.5, 86), (10, 2, 84),
         (12, 1, 83), (13, 1, 81), (14, 2, 79),
         (16, 1, 81), (17, 0.5, 84), (17.5, 0.5, 81), (18, 2, 79),
         (20, 1, 76), (21, 1, 74), (22, 2, 71),
         (24, 1, 72), (25, 1, 74), (26, 2, 76),
         (28, 4, 79)]
CH = {"G": [43, 55, 59, 62], "C": [48, 55, 60, 64], "D": [50, 57, 62, 66], "Em": [40, 52, 55, 59],
      "Am": [45, 52, 57, 60], "D7": [50, 57, 60, 66]}
CHORDS = ["G", "C", "G", "D", "C", "G", "D7", "G"]

def theme(t0, bars, vel=0.75, q=Q, lead="pluck", band=True, glock=False, snare=False):
    lo, hi = min(bars), max(bars)
    for (b, d, m) in THEME:
        bar = int(b // 4) + 1
        if bar < lo or bar > hi:
            continue
        t = t0 + (b - (lo - 1) * 4) * q
        if lead == "horn":
            B.add("lead", I.brass(F(m), d * q * 0.95, vel, R(), kind="horn"), t, -0.08)
        elif lead == "fife":
            B.add("lead", I.fife(F(m), d * q * 0.95, vel * 0.8, R()), t, 0.1)
        else:  # pluck mandolin-ish: dua petikan cepat per nada panjang
            B.add("lead", I.pluck(F(m), vel, R(), dur=0.9, bright=0.75), t, 0.12)
            if d >= 1.5:
                B.add("lead", I.pluck(F(m), vel * 0.55, R(), dur=0.7, bright=0.7), t + q * 0.5, 0.12)
                B.add("lead", I.pluck(F(m), vel * 0.4, R(), dur=0.7, bright=0.7), t + q, 0.12)
        if glock:
            B.add("glock", I.glock(F(m + 12), vel * 0.5, R()), t, -0.25)
    if band:
        for bar in range(lo, hi + 1):
            t = t0 + (bar - lo) * 4 * q
            ch = CH[CHORDS[bar - 1]]
            B.add("bass", I.brass(F(ch[0]), 4 * q * 0.9, vel * 0.62, R(), kind="tuba"), t, 0.0)
            for k in range(4):  # pizzicato akord tiap ketuk, aksen offbeat
                for m in ch[1:]:
                    B.add("pizz", I.pluck(F(m + 12), vel * (0.34 if k % 2 else 0.24), R(), dur=0.5, bright=0.35),
                          t + k * q, -0.15 + 0.1 * (m % 3))
            if snare:
                for k in (1, 3):
                    B.add("perc", I.snare(vel * 0.5, R(), dur=0.22), t + k * q, 0.18)
                B.add("perc", I.brush(vel * 0.4, R(), dur=0.3), t + 0.5 * q, -0.2)
                B.add("perc", I.brush(vel * 0.4, R(), dur=0.3), t + 2.5 * q, -0.2)

def stab(t, midis, vel=0.8, dur=0.7):
    for m in midis:
        B.add("lead", I.brass(F(m), dur, vel, R(), kind="stab"), t, 0.0)
    B.add("perc", I.cymbal(0.5, R(), dur=1.6), t, 0.2)
    B.add("bass", I.timpani(F(43), vel, R(), dur=1.4), t, 0.0)

# --- hook: stab + tangga naik, crash di kilat
stab(0.18, [67, 71, 74], 0.85, 0.55)
for i, m in enumerate([71, 74, 79, 83]):
    B.add("lead", I.pluck(F(m), 0.65, R(), dur=0.6, bright=0.8), 0.85 + i * 0.42, 0.15)
stab(FLASH, [79, 83, 86], 0.95, 0.9)
cue(0.18, "musik: stab hook; crash di kilat 3,27")

# --- ladang ceria: tema penuh pluck
theme(B2 + 0.1, range(1, 9), vel=0.72)
cue(B2, "musik: tema ladang (pluck)")

# --- bengkel: pizzicato tegang minor + ketukan kopling
q2 = 0.46
for i in range(24):
    t = B3 + 0.15 + i * q2
    if t > B4 - 0.4:
        break
    m = [64, 64, 67, 64, 62, 64, 59, 62][i % 8]
    B.add("pizz", I.pluck(F(m), 0.55, R(), dur=0.45, bright=0.3), t, -0.2 + (i % 3) * 0.2)
    if i % 4 == 0:
        B.add("bass", I.brass(F(40), q2 * 3.4, 0.5, R(), kind="tuba"), t, 0.0)
    if i % 2 == 1:
        B.add("perc", I.brush(0.35, R(), dur=0.25), t, 0.25)
cue(B3, "musik: pizzicato tegang bengkel")

# --- kantor: brass pompous pelan, hening sebelum kutipan, sting hinaan
for i, (m, d) in enumerate([(55, 2), (59, 2), (62, 2), (59, 2), (57, 2), (55, 4)]):
    t = B4 + 0.2 + i * 1.05
    B.add("lead", I.brass(F(m + 12), d * 0.5, 0.6, R(), kind="soft"), t, -0.1)
    B.add("bass", I.brass(F(m - 12), d * 0.5, 0.55, R(), kind="tuba"), t, 0.0)
    B.add("pad", I.pad([F(m), F(m + 4), F(m + 7)], d * 0.55, 0.32, R(), trem=TR(4.5, 0.2)), t, 0.0)
stab(36.02, [62, 65, 69], 0.9, 1.1)  # sting tepat di "Kamu bisa menyetir traktor"
for i, m in enumerate([69, 65, 62, 58]):
    B.add("lead", I.brass(F(m), 0.62, 0.55, R(), kind="soft", fall=2.0), 37.3 + i * 0.68, -0.1)
cue(B4, "musik: brass pompous kantor; sting hinaan 36,02")

# --- lelucon: HENING 40,13-42,72 (gate di mix), lalu tema megah horn
theme(42.78, range(1, 5), vel=0.88, lead="horn", glock=True, snare=True)
cue(42.78, "musik: hening lelucon lalu tema horn (pabrik terungkap)")

# --- dua pabrik: tema membangun + insinyur pindah
theme(B6 + 0.1, range(1, 9), vel=0.74, lead="pluck", snare=True)
theme(54.95, range(5, 9), vel=0.8, lead="fife", glock=True)
for i in range(6):  # langkah insinyur 59,0-61,7
    B.add("pizz", I.pluck(F(72 + [0, 4, 7, 12, 7, 12][i]), 0.5, R(), dur=0.5, bright=0.6), 59.05 + i * 0.45, -0.3 + i * 0.12)
cue(B6, "musik: tema dua pabrik; fife target; langkah insinyur")

# --- 350 GT + Miura: tempo dorong, snare rapat
theme(B7 + 0.05, range(1, 9), vel=0.82, lead="horn", snare=True, glock=True)
cue(B7, "musik: tema dorong 350 GT/Miura")

# --- plaza golden: tema hangat penutup + kadens akhir
theme(B8 + 0.05, range(1, 9), vel=0.8, lead="pluck", glock=True, snare=True)
for m in [67, 71, 74, 79]:
    B.add("lead", I.brass(F(m), 1.5, 0.7, R(), kind="horn"), 88.75, 0.0)
B.add("perc", I.cymbal(0.65, R(), dur=2.2), 88.75, 0.2)
B.add("bass", I.timpani(F(43), 0.85, R(), dur=1.8), 88.75, 0.0)
cue(B8, "musik: tema penutup plaza; kadens 88,75")

# ============================================================================
# SFX sintesis
# ============================================================================
S = {}
def sfx(name, x, t, p=0.0, g=1.0):
    if name not in S:
        S[name] = np.zeros((2, N))
    place(S[name], pan(x, p) if np.ndim(x) == 1 else x, t, g)

def env_cut(x, fin=0.3, fout=0.6):
    x = np.array(x, float)
    n = x.shape[-1]
    e = np.ones(n)
    a, b = min(n, ns(fin)), min(n, ns(fout))
    e[:a] = np.linspace(0, 1, a)
    e[n - b:] *= np.linspace(1, 0, b)
    return x * e

def thock(r, f=180.0, d=0.25):
    t = np.arange(ns(d)) / SR
    y = np.sin(2 * np.pi * f * t * (1 + 0.3 * np.exp(-t / 0.01))) * np.exp(-t / 0.05) \
        + bp(r.standard_normal(len(t)), 300, 2500, 1) * np.exp(-t / 0.008) * 0.5
    return fades(y, 0.0003, 0.03)

def crowd(dur, r, voices=12, base=(110, 230), level=1.0):
    out = np.zeros((2, ns(dur)))
    for k in range(voices):
        b0 = r.uniform(*base)
        x = X.babble(dur, rng(int(r.integers(1 << 30))), b0, r.uniform(0.95, 1.15),
                     rate=r.uniform(3.5, 5.0), active=r.uniform(0.5, 0.8))
        out += pan(x, r.uniform(-0.8, 0.8))
    return out * level / np.sqrt(voices)

def cheer(t, dur, r, n=16, g=1.0):
    for k in range(n):
        rr = rng(int(r.integers(1 << 30)))
        sfx("crowd", X.hurrah(rr, rr.uniform(110, 260), rr.uniform(0.95, 1.2), kid=k % 6 == 0),
            t + rr.uniform(0, dur * 0.6), rr.uniform(-0.8, 0.8), g * rr.uniform(0.5, 1.0))
    sfx("crowd", X.applause(dur, R(), people=28), t + 0.1, 0.0, 0.7 * g)

def gasp(t, r, n=10, g=1.0):
    for k in range(n):
        rr = rng(int(r.integers(1 << 30)))
        sfx("crowd", X.whoa(rr), t + rr.uniform(0, 0.35), rr.uniform(-0.8, 0.8), g * rr.uniform(0.5, 1.0))

def tractor_engine(dur, r, rate=9.0):
    """putt-putt traktor tua: pulsa rendah + desis knalpot"""
    n = ns(dur)
    t = np.arange(n) / SR
    pulse = np.zeros(n)
    times = np.arange(0, dur, 1.0 / rate)
    for tt in times:
        i = ns(tt)
        seg = np.sin(2 * np.pi * 55 * np.arange(ns(0.09)) / SR) * np.exp(-np.arange(ns(0.09)) / ns(0.03))
        pulse[i:i + len(seg)] += seg[:max(0, n - i)]
    noise = lp(r.standard_normal(n), 700, 2) * (0.35 + 0.65 * np.abs(np.sin(np.pi * rate * t)) ** 3)
    return fades(lp(pulse * 0.9 + noise * 0.35, 900, 2), 0.15, 0.3)

def car_engine(dur, r, f0=70, f1=210, rough=0.5):
    """mesin mobil: harmonik gergaji naik + noise, untuk rev/meluncur"""
    n = ns(dur)
    t = np.arange(n) / SR
    f = f0 + (f1 - f0) * (1 - np.exp(-t / (dur * 0.45)))
    ph = np.cumsum(f) / SR
    y = sum(np.sin(2 * np.pi * ph * k + 0.3 * np.sin(2 * np.pi * ph)) / k for k in (1, 2, 3, 4, 6))
    y = lp(y, 1600, 2) * 0.55 + bp(r.standard_normal(n), 400, 3200, 1) * rough * 0.22
    env = np.minimum(1, t / 0.12) * np.minimum(1, (dur - t) / 0.25 + 0.2)
    return fades(y * env, 0.02, 0.1)

def clutch_clank(r):
    y = sum(np.sin(2 * np.pi * f * np.arange(ns(0.5)) / SR) * np.exp(-np.arange(ns(0.5)) / ns(tau))
            for f, tau in [(1240, 0.09), (1870, 0.06), (2630, 0.04), (720, 0.12)])
    y += bp(r.standard_normal(ns(0.5)), 900, 6000, 1) * np.exp(-np.arange(ns(0.5)) / ns(0.03)) * 0.7
    return fades(y * 0.7, 0.001, 0.05)

def door(r):
    y = X.creak(0.7, r, rate0=140, rate1=90) * 0.8
    out = np.zeros(ns(1.1)); out[:len(y)] += y
    out[ns(0.72):ns(0.72) + ns(0.3)] += thock(r, 120, 0.3)[:ns(0.3)]
    return fades(out, 0.005, 0.05)

def factory_amb(dur, r):
    n = ns(dur)
    y = lp(r.standard_normal(n), 320, 2) * 0.5
    for tt in np.arange(0.4, dur - 0.5, 1.13):
        i = ns(tt)
        seg = clutch_clank(r) * 0.35
        y[i:i + len(seg)] += seg[:max(0, n - i)]
    return env_cut(y, 0.5, 0.8)

r = R()
# ambience luar: angin + burung + bendera; gumam kerumunan per adegan ramai
for a, b in [(0, 16.4), (40.0, 62.0), (62.0, 90.1)]:
    sfx("amb", env_cut(X.breeze(b - a, R(), level=0.75, gust=0.14), 0.4, 0.6), a, 0.0, 0.45)
for a, b in [(B2, 16.4), (45.5, 62.0), (66.5, 78.0)]:
    sfx("amb", env_cut(X.bird_chirps(b - a, R(), density=0.55), 0.4, 0.6), a, 0.3, 0.4)
for a, b, lv in [(0, 3.6, 0.45), (9.2, 16.4, 0.5), (45.5, 62.0, 0.55), (62.0, 78.0, 0.6), (78.0, 90.1, 0.65)]:
    sfx("crowd", env_cut(crowd(b - a, R(), voices=12, level=lv), 0.5, 0.8), a)
sfx("amb", env_cut(X.flag_flutter(16.0, R()), 0.3, 0.5), 45.5, -0.3, 0.4)
sfx("amb", env_cut(X.flag_flutter(12.0, R()), 0.3, 0.5), 78.0, 0.3, 0.4)
for f in CUTS:
    sfx("whoosh", X.whoosh(0.5, R(), peak=0.55, tail=0.2), f / FPS - 0.35, 0.0, 0.4)

# hook: supercar melesat + traktor putt-putt
sfx("engine", car_engine(1.9, R(), 90, 260, 0.7), 1.3, 0.2, 0.85)
sfx("whoosh", X.whoosh(1.6, R(), peak=0.6, f_lo=250, f_hi=1800), 1.45, 0.0, 0.7)
sfx("tractor", tractor_engine(3.4, R(), 8.0), 0.1, -0.45, 0.55)
cue(1.3, "sfx: supercar melesat hook + traktor")
# ladang: traktor melintas, mobil merah tiba + sorak
sfx("tractor", tractor_engine(12.6, R(), 9.0), B2, -0.25, 0.6)
sfx("engine", car_engine(2.6, R(), 65, 150, 0.4), 12.15, 0.4, 0.7)
cheer(14.55, 1.8, R(), n=14, g=0.8)
cue(12.15, "sfx: Ferrari merah tiba; sorak 14,55")
# bengkel: mesin kasar bergetar, kopling dibongkar, koin
sfx("engine", car_engine(3.9, R(), 55, 85, 0.95), B3, 0.15, 0.8)
for tt in [17.4, 18.3, 19.2, 20.1]:
    sfx("clank", clutch_clank(R()), tt, 0.3, 0.55)
sfx("clank", X.rattle(1.6, R(), density=34, heavy=True), 20.7, -0.3, 0.6)
for tt in [21.6, 22.4, 23.25]:
    sfx("clank", clutch_clank(R()), tt, -0.35, 0.8)
gasp(23.3, R(), n=8, g=0.8)
for i in range(7):
    sfx("coin", X.clink(R(), f0=3200 + i * 220, dur=0.09), 26.35 + i * 0.13, 0.45, 0.55)
cue(B3, "sfx: mesin kasar + kopling clank + koin harga")
# kantor: pintu, langkah, mesin tik, hening, gasp hinaan
sfx("door", door(R()), 27.75, -0.4, 0.8)
for i in range(8):
    sfx("feet", X.stroll_step(R()), 28.9 + i * 0.42, -0.5 + i * 0.1, 0.4)
for i in range(26):
    sfx("type", thock(R(), 900 + (i % 5) * 160, 0.07), 29.6 + i * 0.19 + (i % 3) * 0.03, 0.55, 0.22)
sfx("door", door(R()), 32.15, 0.3, 0.65)
gasp(36.1, R(), n=12, g=0.95)
sfx("wood", thock(R(), 105, 0.35), 38.95, 0.2, 0.8)
cue(27.75, "sfx: pintu kantor, langkah, mesin tik; gasp hinaan")
# lelucon: traktor santai, lalu sorak + pabrik
sfx("tractor", tractor_engine(5.3, R(), 7.5), 40.05, -0.2, 0.75)
cheer(42.8, 2.2, R(), n=16, g=0.9)
sfx("factory", factory_amb(19.5, R()), 42.8, 0.0, 0.55)
cue(40.05, "sfx: traktor lelucon; sorak + ambience pabrik")
# dua pabrik: ambience lanjut, langkah insinyur, sorak gerbang
for i in range(7):
    sfx("feet", X.boot(R(), hard=0.7), 59.1 + i * 0.4, -0.5 + i * 0.15, 0.4)
cheer(61.65, 1.6, R(), n=14, g=0.85)
cue(59.1, "sfx: langkah insinyur pindah; sorak")
# 350 GT keluar + Miura: rev, meluncur, sorak
sfx("engine", car_engine(4.2, R(), 70, 190, 0.55), 62.25, -0.2, 0.85)
cheer(64.2, 2.4, R(), n=18, g=0.95)
sfx("engine", car_engine(2.2, R(), 80, 230, 0.6), 68.6, 0.2, 0.7)
sfx("clank", X.clink(R(), f0=2600, dur=0.14), 71.45, 0.3, 0.6)
sfx("engine", car_engine(4.6, R(), 85, 275, 0.75), 73.15, 0.0, 0.95)
sfx("whoosh", X.whoosh(3.4, R(), peak=0.6, f_lo=220, f_hi=1700), 74.2, 0.0, 0.75)
cheer(75.2, 2.6, R(), n=18, g=0.95)
cue(62.25, "sfx: 350 GT keluar; rev Miura; meluncur + sorak")
# plaza: sorak besar, traktor + supercar penutup
cheer(78.15, 3.0, R(), n=20, g=1.0)
sfx("tractor", tractor_engine(6.0, R(), 8.0), 82.4, -0.45, 0.45)
cheer(85.4, 2.2, R(), n=16, g=0.9)
sfx("engine", car_engine(2.4, R(), 90, 285, 0.8), 88.3, 0.25, 1.0)
sfx("whoosh", X.whoosh(1.8, R(), peak=0.6, f_lo=250, f_hi=1900), 88.55, 0.0, 0.8)
cheer(88.6, 1.5, R(), n=16, g=0.9)
cue(78.15, "sfx: sorak plaza; supercar meluncur penutup")

# ============================================================================
# MIX (standar skill, sama pola template)
# ============================================================================
def load_voice():
    v, sr = read_wav(os.path.join(ROOT, "voice", "voice.wav"))
    v = v.mean(0)
    if sr != SR:
        g = np.gcd(sr, SR)
        v = signal.resample_poly(v, SR // g, sr // g)
    out = np.zeros(N)
    out[:min(N, len(v))] = v[:N]
    return st(out)

def ndimax(p, w):
    from scipy.ndimage import maximum_filter1d
    return maximum_filter1d(p, size=2 * w + 1, mode="nearest")

def limiter(x, ceil_db=-1.45, look=0.003, rel=0.08):
    c = dbg(ceil_db)
    peak = np.max(np.abs(x), axis=0)
    pk = ndimax(peak, ns(look))
    g = np.minimum(1.0, c / np.maximum(pk, 1e-9))
    a = np.exp(-1.0 / (rel * SR))
    gs = np.empty_like(g)
    cur = 1.0
    for i in range(len(g)):
        cur = g[i] if g[i] < cur else g[i] + (cur - g[i]) * a
        gs[i] = cur
    return x * gs

words = json.load(open(os.path.join(ROOT, "voice", "words.json"), encoding="utf-8"))
def duck_curve(depth=-3.0, pre=0.08, post=0.15):
    g = np.zeros(N)
    for w in words:
        a, b = ns(max(0, w["s"] - pre)), ns(min(DUR, w["e"] + post))
        g[a:b] = 1
    k = ns(0.12)
    g = np.convolve(g, np.ones(k) / k, mode="same")
    return dbg(depth * g)

voice = load_voice()
Lv = integrated(voice)
hall = make_ir(1.3, 7, pre=0.015, hf=1.4)
music = sum(B.tr.values())
music = music + 0.2 * convolve_st(music.mean(0), hall)[:, :N]
music = hp(music, 35, 2)
music *= dbg((Lv - 8.0) - integrated(music))
music *= duck_curve(-3.0)[None, :]
# hening lelucon datar + jeda sebelum kutipan Enzo
gate = np.ones(N)
for a_s, b_s in [(40.0, 42.72), (35.55, 36.0)]:
    a, b = ns(a_s), ns(b_s)
    gate[a:b] = 0
    gate[ns(a_s - 0.3):a] = np.linspace(1, 0, a - ns(a_s - 0.3))
    gate[b:ns(b_s + 0.12)] = np.linspace(0, 1, ns(b_s + 0.12) - b)
music *= gate[None, :]
sfxbus = sum(S.values())
sfxbus = hp(sfxbus, 28, 2)
sfxbus *= dbg((Lv - 14.0) - integrated(sfxbus))
mix = voice + music + sfxbus
mix = limiter(mix)
fi, fo = ns(0.02), ns(1.0)
mix[:, :fi] *= np.linspace(0, 1, fi)
mix[:, -fo:] *= np.linspace(1, 0, fo)
write_wav(os.path.join(OUT, "mix.wav"), mix)
write_wav(os.path.join(OUT, "stem_voice.wav"), voice)
write_wav(os.path.join(OUT, "stem_music.wav"), music)
write_wav(os.path.join(OUT, "stem_sfx.wav"), sfxbus)
rep = {"voice_LUFS": round(Lv, 2), "music_LUFS": round(integrated(music), 2),
       "sfx_LUFS": round(integrated(sfxbus), 2), "mix_LUFS": round(integrated(mix), 2),
       "mix_dBTP": round(float(true_peak(mix)), 2), "seconds": N / SR, "frames": TOTAL}
with open(os.path.join(OUT, "cues.md"), "w", encoding="utf-8") as f:
    f.write("# Lamborghini vs Ferrari - sound cues\n\n")
    for t_, w in sorted(cues):
        f.write(f"- {t_:6.2f} s  {w}\n")
    f.write("\n## Loudness\n\n" + json.dumps(rep, indent=1) + "\n")
print(json.dumps(rep))
