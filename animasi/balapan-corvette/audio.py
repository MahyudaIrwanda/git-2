"""Sound design V8 Amerika agresif 20 detik, sinkron profil kecepatan scene.

Profil kecepatan sama dengan distance() di scene.js: akselerasi 0->46 m/s
dalam 3,5 dtk, konstan, surge akhir 16,5-19,5. RPM mengikuti kecepatan +
gigi (shift punchy), pitch = frekuensi tembak V8 (rpm/60*4). Exhaust pops
saat shift/deselerasi, wind + tire noise, whoosh Doppler saat pergantian
shot flyby, stereo: mobil merah kiri, biru kanan. Engine dominan, tanpa
musik, soft-clip tanh + normalisasi -1 dBFS (tanpa clipping).
"""
import math, random, struct, wave

SR, DUR = 44100, 20.0
random.seed(11)

def speed(t):
    # turunan distance() scene.js
    if t < 3.5:
        k = t / 3.5
        return 46 * (3 * k * k - 2 * k * k * k)
    v = 46.0
    if 16.5 < t < 19.5:  # surge akhir: turunan 30*seg^2 (seg smoothstep)
        k = (t - 16.5) / 3.0
        seg = k * k * (3 - 2 * k)
        dseg = (6 * k - 6 * k * k) / 3.0
        v += 60 * seg * dseg
    return v

# gigi: batas kecepatan (m/s) tiap gigi, rpm 3200..6800 di dalam gigi
GEARS = [0, 14, 24, 33, 41, 48, 60]
def rpm_at(v):
    for g in range(len(GEARS) - 1):
        if v <= GEARS[g + 1] or g == len(GEARS) - 2:
            k = (v - GEARS[g]) / max(GEARS[g + 1] - GEARS[g], 1)
            return 3200 + 3600 * min(max(k, 0), 1), g
    return 6800, len(GEARS) - 2

# waktu shift (kecepatan menembus batas gigi) untuk pops + cut sesaat
shift_times = []
prev_g = 0
for n in range(int(SR * DUR)):
    _, g = rpm_at(speed(n / SR))
    if g != prev_g:
        shift_times.append(n / SR)
        prev_g = g

FLYBY = [5.4, 12.2, 17.2]  # pergantian shot kamera flyby -> whoosh Doppler

N = int(SR * DUR)
left = [0.0] * N
right = [0.0] * N
phase = [0.0, 0.0]
lp_wind = lp_tire = 0.0
pop_env = 0.0
for n in range(N):
    t = n / SR
    v = speed(t)
    rpm, gear = rpm_at(v)
    load = min(v / 46, 1.15)                      # beban mesin
    # cut sesaat + pops tepat setelah shift
    cut = 1.0
    for st in shift_times:
        dt = t - st
        if 0 <= dt < 0.09:
            cut = 0.35 + 0.65 * (dt / 0.09)       # throttle cut saat shift
        if 0.02 <= dt < 0.30:
            pop_env = max(pop_env, math.exp(-(dt - 0.02) * 22))
    if t > 19.55:                                  # lepas gas di finish
        cut *= max(0.45, 1 - (t - 19.55) * 1.2)
        pop_env = max(pop_env, 0.6 * math.exp(-(t - 19.55) * 6))
    eng = [0.0, 0.0]
    for car in range(2):
        r = rpm * (1.0 if car == 0 else 0.965)     # biru sedikit lebih rendah
        f = r / 60 * 4                             # frekuensi tembak V8
        phase[car] += 2 * math.pi * f / SR
        p = phase[car]
        # harmonik ganjil dominan = karakter V8 cross-plane yang kasar
        tone = (0.62 * math.sin(p) + 0.34 * math.sin(2 * p + 0.4)
                + 0.30 * math.sin(3 * p) + 0.16 * math.sin(5 * p + 1.1)
                + 0.10 * math.sin(7 * p) + 0.05 * math.sin(11 * p))
        sub = 0.55 * math.sin(p / 2)               # bass dalam
        growl = 0.18 * math.sin(p * 0.5 + 2.2 * math.sin(p))  # AM kasar
        eng[car] = (tone + sub + growl) * (0.30 + 0.85 * load) * cut
    # exhaust pops: burst noise teredam cepat
    pop = pop_env * random.uniform(-1, 1) * 0.8
    pop_env *= 0.9995
    # angin + ban: noise lowpass naik dengan kecepatan
    noise = random.uniform(-1, 1)
    lp_wind += 0.045 * (noise - lp_wind)
    wind = lp_wind * 2.4 * (v / 52) ** 1.6
    lp_tire += 0.35 * (random.uniform(-1, 1) - lp_tire)
    tire = lp_tire * 0.16 * min(v / 46, 1)
    # whoosh Doppler flyby: sweep pitch turun + noise menyapu stereo
    whoosh_l = whoosh_r = 0.0
    for ft in FLYBY:
        dt = t - ft
        if -0.45 < dt < 0.55:
            env = math.sin(math.pi * (dt + 0.45) / 1.0) ** 2
            sweep = 1400 - 900 * ((dt + 0.45) / 1.0)
            w = env * (0.20 * math.sin(2 * math.pi * sweep * t)
                       + 0.30 * lp_wind * 3)
            pan = (dt + 0.45) / 1.0                # menyapu kiri -> kanan
            whoosh_l += w * (1 - pan)
            whoosh_r += w * pan
    g = min(t / 0.12, 1) * min((DUR - t) / 0.35, 1)
    # stereo: merah dominan kiri, biru dominan kanan, engine paling depan
    left[n] = (eng[0] * 0.95 + eng[1] * 0.45 + pop + wind * 0.8 + tire + whoosh_l) * g
    right[n] = (eng[1] * 0.95 + eng[0] * 0.45 + pop * 0.9 + wind * 0.85 + tire + whoosh_r) * g

# soft clip + normalisasi -1 dBFS
left = [math.tanh(x * 0.62) for x in left]
right = [math.tanh(x * 0.62) for x in right]
peak = max(max(abs(x) for x in left), max(abs(x) for x in right), 1e-6)
scale = 0.89 / peak
frames = []
for l, r in zip(left, right):
    frames.append(struct.pack('<hh',
        int(l * scale * 32767),
        int(r * scale * 32767)))

with wave.open('engine.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes(b''.join(frames))
print(f'engine.wav written, shift di {[round(s,2) for s in shift_times]} dtk')
