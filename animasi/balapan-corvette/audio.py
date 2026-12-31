"""Soundtrack mesin supercar ORIGINAL kontinu 20 detik, tanpa narasi.

Terinspirasi karakter agresif/dalam/powerful referensi Pixabay
"aggressive supercar engine throttle revs" (376881), tapi BUKAN loop
sampel: seluruh urutan disintesis berlapis dari nol mengikuti profil
kecepatan scene.js (distance(): 0->46 m/s dalam 3,5 dtk, konstan,
surge 16,5-19,5) dan shot kameranya.

Struktur:
  0,00-0,40  ignition: starter motor + crank sputter, mesin menyala
  0,40-0,80  flare lalu idle dalam lopey (~920 rpm)
  0,80-1,60  throttle revving bertahap: 3 blip makin tinggi
  1,60-3,50  launch + akselerasi agresif, RPM naik, gear shift punchy
  3,50-16,5  roar kecepatan tinggi, shift, flyby Doppler di pergantian
             shot (5,4 front tracking, 12,2 close-up), aerial 10,2-12,2
             terdengar jauh/teredam
 16,5-18,7   surge sprint akhir, RPM puncak
 18,7-20,0   lepas gas, downshift blip, exhaust pops/crackles,
             deselerasi natural turun ke idle rumble, fade out

Sintesis per mobil (merah kiri, biru kanan, detune halus): frekuensi
tembak V8 (rpm/60*4) + pulsa firing + sub + harmonik ganjil + growl
AM + noise exhaust termodulasi pulsa + intake hiss. Bila sampel
Pixabay lokal ada di animasi/aset/audio/, dipakai hanya sebagai
tekstur granular varispeed terbatas (grain acak, bukan loop mentah);
bila tidak ada, soundtrack tetap jalan penuh sintetis. Soft-clip tanh
+ normalisasi puncak -1 dBFS, tanpa clipping.
"""
import glob, math, os, random, struct, subprocess, wave

SR, DUR = 44100, 20.0
N = int(SR * DUR)
random.seed(376881)

# Sampel referensi lokal (unduh sekali, JANGAN commit ke repo publik:
# Pixabay Content License bebas komersial, atribusi tidak wajib,
# modifikasi boleh, tapi file tidak boleh didistribusikan standalone).
SAMPLE_STEMS = [
    'pixabay-supercar-376881',        # aggressive supercar throttle revs
    'pixabay-engine-roaring-376881',  # nama lama file yang sama
    'pixabay-corvette-45509',
    'pixabay-v8-idling-48604',
]
AUDIO_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)),
                         '..', 'aset', 'audio')

def load_sample():
    for stem in SAMPLE_STEMS:
        hits = [h for h in sorted(glob.glob(os.path.join(AUDIO_DIR, stem + '.*')))
                if not h.endswith(('.md', '.txt'))]
        if not hits:
            continue
        try:
            raw = subprocess.run(
                ['ffmpeg', '-v', 'error', '-i', hits[0], '-ac', '1',
                 '-ar', str(SR), '-f', 'f32le', '-'],
                capture_output=True, timeout=60).stdout
        except Exception:
            continue
        n = len(raw) // 4
        if n < SR // 2:
            continue
        data = list(struct.unpack('<%df' % n, raw[:n * 4]))
        rms = math.sqrt(sum(x * x for x in data) / n) or 1e-6
        return stem, [x / rms * 0.22 for x in data]
    return None, None

def speed(t):
    """Turunan distance() scene.js, m/s."""
    if t < 3.5:
        k = t / 3.5
        return 46 * (3 * k * k - 2 * k * k * k)
    v = 46.0
    if 16.5 < t < 19.5:
        k = (t - 16.5) / 3.0
        seg = k * k * (3 - 2 * k)
        v += 60 * seg * ((6 * k - 6 * k * k) / 3.0)
    return v

GEARS = [0, 14, 24, 33, 41, 48, 60]
def gear_rpm(v):
    for g in range(len(GEARS) - 1):
        if v <= GEARS[g + 1] or g == len(GEARS) - 2:
            k = min(max((v - GEARS[g]) / max(GEARS[g + 1] - GEARS[g], 1), 0), 1)
            return 3400 + 3400 * k, g
    return 6800, len(GEARS) - 2

SHIFT_TIMES = []
_prev_g = None
for _n in range(0, N, 64):
    _, _g = gear_rpm(speed(_n / SR))
    if _prev_g is not None and _g != _prev_g and 1.6 < _n / SR < 18.7:
        SHIFT_TIMES.append(_n / SR)
    _prev_g = _g
DOWNSHIFTS = [18.85, 19.35]
FLYBY = [5.4, 12.2, 17.2]          # pergantian shot flyby kamera
# gain + keteredaman per shot kamera scene.js (aerial = jauh/teredam)
SHOTS = [(0.0, 1.00, 1.0), (2.8, 0.96, 1.0), (5.4, 1.06, 1.0),
         (8.0, 0.96, 1.0), (10.2, 0.58, 0.35), (12.2, 1.16, 1.0),
         (14.6, 1.06, 1.0), (17.2, 1.02, 1.0)]

def smooth(a, b, t):
    k = min(max((t - a) / (b - a), 0.0), 1.0)
    return k * k * (3 - 2 * k)

def rpm_load(t):
    """(rpm, throttle 0..1) urutan penuh soundtrack."""
    v = speed(t)
    if t < 0.40:   # crank: putaran starter tidak rata, belum menyala
        return 240 + 90 * math.sin(t * 47) + 60 * math.sin(t * 13), 0.12
    if t < 0.80:   # catch + flare, turun ke idle
        k = (t - 0.40) / 0.40
        return 920 + 2100 * math.exp(-k * 4.5) * (1 - k * 0.4), 0.55 - 0.35 * k
    if t < 1.60:   # idle lopey + 3 rev blip bertahap
        rpm = 920 + 75 * math.sin(t * 19.5) + 40 * math.sin(t * 7.3)
        load = 0.18
        for c, amp, w in [(1.02, 2400, 0.085), (1.28, 3600, 0.095),
                          (1.52, 4700, 0.10)]:
            b = math.exp(-((t - c) / w) ** 2)
            rpm += amp * b
            load += 0.75 * b
        return rpm, min(load, 1.0)
    rpm, _g = gear_rpm(v)
    load = 0.92
    # variasi natural: napas throttle halus, bukan garis lurus
    rpm *= 1 + 0.012 * math.sin(t * 2.7) + 0.008 * math.sin(t * 6.1 + 1.3)
    if t > 18.70:  # lepas gas: turun bertahap + downshift blip
        k = smooth(18.70, 20.0, t)
        rpm = rpm * (1 - k) + 1050 * k
        load = 0.92 * (1 - k) + 0.16 * k
        for c in DOWNSHIFTS:
            b = math.exp(-((t - c) / 0.07) ** 2)
            rpm += 1500 * b
            load += 0.45 * b
    return rpm, min(load, 1.0)

def shot_gain(t):
    g, m = 1.0, 1.0
    for t0, gg, mm in SHOTS:
        if t >= t0:
            k = smooth(t0, t0 + 0.7, t)   # blend antar shot seperti kamera
            g = g * (1 - k) + gg * k
            m = m * (1 - k) + mm * k
    return g, m

# --- pops / crackles / clunk: burst ditulis langsung ke buffer ---
pop_l = [0.0] * N
pop_r = [0.0] * N
def burst(t0, dur, amp, pan, tone=0.0):
    n0 = int(t0 * SR)
    lp = 0.0
    for i in range(int(dur * SR)):
        n = n0 + i
        if n >= N:
            break
        env = math.exp(-i / (dur * SR) * 4.5)
        lp += 0.30 * (random.uniform(-1, 1) - lp)
        s = amp * env * (lp * 2.2 + (0.5 * math.sin(2 * math.pi * tone * i / SR)
                                      if tone else 0.0))
        pop_l[n] += s * (1 - pan)
        pop_r[n] += s * pan

for st in SHIFT_TIMES:                    # pops + clunk tiap upshift
    burst(st + 0.03, 0.10, 0.55, random.uniform(0.35, 0.65), 90)
    for _ in range(random.randint(1, 3)):
        burst(st + random.uniform(0.08, 0.30), 0.05,
              random.uniform(0.18, 0.38), random.uniform(0.3, 0.7))
for c in [1.10, 1.37, 1.60]:              # crackle saat rev turun
    for _ in range(4):
        burst(c + random.uniform(0, 0.16), 0.045,
              random.uniform(0.15, 0.34), random.uniform(0.3, 0.7))
for t0 in [18.75, 18.92, 19.10, 19.42, 19.60, 19.80]:  # overrun crackles
    for _ in range(random.randint(2, 5)):
        burst(t0 + random.uniform(0, 0.14), random.uniform(0.04, 0.09),
              random.uniform(0.20, 0.48), random.uniform(0.3, 0.7), 75)

left = [0.0] * N
right = [0.0] * N
phase = [0.0, 0.0]
lp_wind = 0.0
lp_exh = [0.0, 0.0]
lp_muffle = [0.0, 0.0]
prev_noise = 0.0
BLOCK = 256
env = None
for n in range(N):
    if n % BLOCK == 0:                    # envelope per blok, hemat CPU
        t = n / SR
        rpm, load = rpm_load(t)
        # throttle cut sesaat saat shift
        cut = 1.0
        for st in SHIFT_TIMES:
            dt = t - st
            if 0 <= dt < 0.10:
                cut = min(cut, 0.32 + 0.68 * (dt / 0.10))
        # Doppler flyby: pitch +6% mendekat -> -8% menjauh, gain membumbung
        dop, fly_gain, fly_pan = 1.0, 1.0, 0.5
        for ft in FLYBY:
            dt = t - ft
            if -0.55 < dt < 0.65:
                k = (dt + 0.55) / 1.20
                dop *= 1.06 - 0.14 * k
                fly_gain *= 1 + 0.45 * math.sin(math.pi * k) ** 2
                fly_pan = 0.25 + 0.5 * k
        sg, muffle = shot_gain(t)
        env = (rpm, load, cut, dop, fly_gain, fly_pan, sg, muffle, speed(t))
    rpm, load, cut, dop, fly_gain, fly_pan, sg, muffle, v = env
    t = n / SR
    eng = [0.0, 0.0]
    for car in range(2):
        r = rpm * (1.0 if car == 0 else 0.962) * dop
        f = r / 60.0 * 4                  # frekuensi tembak V8
        phase[car] += 2 * math.pi * f / SR
        p = phase[car]
        frac = (p / (2 * math.pi)) % 1.0
        pulse = math.exp(-4.2 * frac) - 0.24          # pulsa firing
        bright = 0.45 + 0.85 * load
        tone = (0.60 * math.sin(p) + 0.34 * math.sin(2 * p + 0.4)
                + 0.30 * bright * math.sin(3 * p)
                + 0.17 * bright * math.sin(5 * p + 1.1)
                + 0.10 * bright * math.sin(7 * p)
                + 0.055 * bright * math.sin(9 * p + 0.7)
                + 0.030 * bright * math.sin(13 * p))
        sub = 0.58 * math.sin(p / 2)                  # bass dalam
        growl = 0.20 * math.sin(p * 0.5 + 2.3 * math.sin(p))
        # noise exhaust termodulasi pulsa + intake hiss saat throttle
        nz = random.uniform(-1, 1)
        lp_exh[car] += 0.22 * (nz - lp_exh[car])
        exh = lp_exh[car] * (0.35 + 0.65 * abs(pulse)) * (0.25 + 0.75 * load)
        hiss = (nz - prev_noise) * 0.05 * load * min(rpm / 5000, 1.2)
        if car == 0:
            prev_noise = nz
        crank_gate = 1.0
        if t < 0.40:  # sputter crank: firing belum stabil
            crank_gate = 0.25 + 0.75 * max(0.0, math.sin(t * 55)) ** 3
        eng[car] = (tone + sub + growl + 0.55 * pulse * load
                    + exh + hiss) * (0.16 + 0.84 * load) * cut * crank_gate
    # starter motor: whine naik + klik solenoid di awal crank
    starter = 0.0
    if t < 0.42:
        sf = 330 + 260 * (t / 0.42)
        starter = 0.16 * math.sin(2 * math.pi * sf * t) * (1 - t / 0.42)
        if t < 0.03:
            starter += 0.5 * random.uniform(-1, 1) * (1 - t / 0.03)
    # angin + ban mengikuti kecepatan
    lp_wind += 0.045 * (random.uniform(-1, 1) - lp_wind)
    wind = lp_wind * 2.3 * (v / 52) ** 1.6 * (0.4 + 0.6 * load)
    tire = lp_wind * 0.35 * min(v / 46, 1)
    g = min(t / 0.05, 1) * min((DUR - t) / 0.45, 1) * sg * fly_gain
    # stereo: merah dominan kiri, biru kanan; flyby menyapu pan
    pan_mix = 0.5 + (fly_pan - 0.5) * 0.6
    l = (eng[0] * (1.15 - pan_mix * 0.5) + eng[1] * (0.25 + pan_mix * 0.4)
         + starter + wind * 0.8 + tire + pop_l[n])
    r_ = (eng[1] * (0.65 + pan_mix * 0.5) + eng[0] * (0.65 - pan_mix * 0.4)
          + starter + wind * 0.85 + tire + pop_r[n])
    # aerial: lowpass muffle (jauh), shot lain terbuka
    a = 0.08 + 0.92 * muffle
    lp_muffle[0] += a * (l - lp_muffle[0])
    lp_muffle[1] += a * (r_ - lp_muffle[1])
    left[n] = lp_muffle[0] * g
    right[n] = lp_muffle[1] * g

# --- Tekstur granular sampel lokal (opsional, BUKAN loop mentah) ---
stem, sample = load_sample()
if sample:
    print(f'tekstur granular dari sampel lokal: {stem}')
    grain = int(0.18 * SR)
    hop = int(0.09 * SR)
    lo, hi = int(len(sample) * 0.08), int(len(sample) * 0.92) - grain
    for start in range(int(0.8 * SR), N - grain, hop):
        t = start / SR
        rpm, load = rpm_load(t)
        rate = 0.62 + (rpm / 6800) * 0.95      # varispeed mengikuti RPM
        pos = random.randint(lo, max(hi, lo + 1))  # grain acak, anti-loop
        pan = random.uniform(0.35, 0.65)
        gain = 0.20 * (0.3 + 0.7 * load)
        for i in range(grain):
            w = math.sin(math.pi * i / grain) ** 2
            idx = int(pos + i * rate)
            if idx >= len(sample):
                break
            s = sample[idx] * gain * w
            left[start + i] += s * (1 - pan)
            right[start + i] += s * pan
else:
    print('sampel lokal tidak ada: soundtrack penuh sintetis original.')
    print('Opsional unduh referensi 376881, simpan sebagai '
          'animasi/aset/audio/pixabay-supercar-376881.mp3')

# soft-clip + normalisasi puncak -1 dBFS
left = [math.tanh(x * 0.60) for x in left]
right = [math.tanh(x * 0.60) for x in right]
peak = max(max(abs(x) for x in left), max(abs(x) for x in right), 1e-6)
scale = 0.891 / peak
rms = math.sqrt(sum(x * x for x in left + right) / (2 * N)) * scale
frames = [struct.pack('<hh', int(l * scale * 32767), int(r * scale * 32767))
          for l, r in zip(left, right)]
with wave.open('engine.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes(b''.join(frames))
print(f'engine.wav {DUR:.3f}s peak {20 * math.log10(0.891):.1f} dBFS '
      f'RMS {20 * math.log10(rms):.1f} dBFS, shift '
      f'{[round(s, 2) for s in SHIFT_TIMES]} dtk')
