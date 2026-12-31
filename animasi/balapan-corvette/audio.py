"""Soundtrack mesin supercar ORIGINAL kontinu 27 detik, tanpa narasi.
Opening warm-up 7 detik + balapan asli 20 detik.

Terinspirasi karakter agresif/dalam/powerful referensi Pixabay
"aggressive supercar engine throttle revs" (376881), tapi BUKAN loop
sampel: seluruh urutan disintesis berlapis dari nol mengikuti profil
kecepatan scene.js (distance(): 0->46 m/s dalam 3,5 dtk, konstan,
surge 16,5-19,5) dan shot kameranya.

Struktur:
  0,00-2,60  intro orbit: atmosfer malam gelap, mesin mati
  2,60-3,00  ignition: starter + crank sputter, mesin menyala (exhaust CU)
  3,00-3,60  flare lalu idle dalam lopey agresif (~920 rpm)
  3,60-5,60  warm-up throttle revs makin agresif (blip 3,9/4,5/5,1)
  5,60-7,00  final rev powerful -> launch masuk balapan asli
  7,00-10,5  akselerasi agresif, RPM naik, gear shift punchy
 10,5-23,5   roar kecepatan tinggi, flyby Doppler (12,4/19,2),
             aerial 17,2-19,2 terdengar jauh/teredam
 23,5-25,7   surge sprint akhir, RPM puncak
 25,7-27,0   lepas gas, downshift blip, pops/crackles, deselerasi
             natural turun ke idle rumble, fade out

Sintesis per mobil (merah kiri, biru kanan, detune halus): frekuensi
tembak V8 (rpm/60*4) + pulsa firing + sub + harmonik ganjil + growl
AM + noise exhaust termodulasi pulsa + intake hiss. Bila sampel
Pixabay lokal ada di animasi/aset/audio/, dipakai hanya sebagai
tekstur granular varispeed terbatas (grain acak, bukan loop mentah);
bila tidak ada, soundtrack tetap jalan penuh sintetis. Soft-clip tanh
+ normalisasi puncak -1 dBFS, tanpa clipping.
"""
import glob, math, os, random, struct, subprocess, wave

SR, DUR = 44100, 27.0
OPEN = 7.0  # opening warm-up; balapan asli mulai di detik 7
N = int(SR * DUR)
random.seed(376881)

# Sampel referensi lokal (unduh sekali, JANGAN commit ke repo publik:
# Pixabay Content License bebas komersial, atribusi tidak wajib,
# modifikasi boleh, tapi file tidak boleh didistribusikan standalone).
SAMPLE_STEMS = [
    'chrysalyn-aggressive-supercar-engine-throttle-revs-537640',  # unggahan Mahyuda, tekstur utama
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
        return stem, [x / rms * 0.30 for x in data]
    return None, None

def speed(t):
    """Turunan distance() scene.js, m/s. Opening: mobil diam."""
    t = t - OPEN
    if t < 0:
        return 0.0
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
    if _prev_g is not None and _g != _prev_g and OPEN < _n / SR < OPEN + 18.7:
        SHIFT_TIMES.append(_n / SR)
    _prev_g = _g
DOWNSHIFTS = [OPEN + 18.85, OPEN + 19.35]
FLYBY = [OPEN + 5.4, OPEN + 12.2, OPEN + 17.2]          # pergantian shot flyby kamera
# gain + keteredaman per shot kamera scene.js (aerial = jauh/teredam)
SHOTS = [(0.0, 0.85, 1.0), (2.6, 1.12, 1.0), (4.2, 1.08, 1.0),
         (5.8, 1.10, 1.0), (OPEN + 0.0, 1.00, 1.0), (OPEN + 2.8, 0.96, 1.0),
         (OPEN + 5.4, 1.06, 1.0), (OPEN + 8.0, 0.96, 1.0),
         (OPEN + 10.2, 0.58, 0.35), (OPEN + 12.2, 1.16, 1.0),
         (OPEN + 14.6, 1.06, 1.0), (OPEN + 17.2, 1.02, 1.0)]

def smooth(a, b, t):
    k = min(max((t - a) / (b - a), 0.0), 1.0)
    return k * k * (3 - 2 * k)

def rpm_load(t):
    """(rpm, throttle 0..1) urutan penuh: opening warm-up + balapan."""
    if t < 2.60:   # intro orbit, mesin mati: atmosfer saja
        return 0.0, 0.0
    if t < 3.00:   # ignition: crank sputter lalu menyala
        k = (t - 2.60) / 0.40
        return 240 + 90 * math.sin(t * 47) + 2600 * k * k, 0.15 + 0.5 * k
    if t < 3.60:   # flare turun ke idle dalam lopey
        k = (t - 3.00) / 0.60
        return 920 + 1900 * math.exp(-k * 4.0), 0.50 - 0.32 * k
    if t < OPEN:   # idle + warm-up revs BERKELANJUTAN seperti referensi:
        # rev ditahan penuh, tidak turun dalam di antara blip
        rpm = 1500 + 90 * math.sin(t * 19.5) + 50 * math.sin(t * 7.3)
        load = 0.42
        for c, amp, w in [(4.05, 2400, 0.34), (4.75, 3400, 0.38),
                          (5.45, 4400, 0.42), (6.25, 5200, 0.50)]:
            b = math.exp(-((t - c) / w) ** 2)
            rpm += amp * b
            load += 0.58 * b
        if t > 6.55:  # final rev ditahan menuju launch
            k = smooth(6.55, OPEN, t)
            rpm = rpm * (1 - k) + 6200 * k
            load = load * (1 - k) + 0.98 * k
        return rpm, min(load, 1.0)
    rt = t - OPEN
    rpm, _g = gear_rpm(speed(t))
    if rt < 1.2:  # launch menyambung final rev, tanpa jeda
        k = smooth(0.0, 1.2, rt)
        rpm = 6200 * (1 - k) + rpm * k
    load = 0.92
    rpm *= 1 + 0.012 * math.sin(t * 2.7) + 0.008 * math.sin(t * 6.1 + 1.3)
    if rt > 18.70:  # lepas gas: turun + downshift blip
        k = smooth(OPEN + 18.70, DUR, t)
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
for c in [4.08, 4.70, 5.32, 6.55]:              # crackle saat rev turun
    for _ in range(4):
        burst(c + random.uniform(0, 0.16), 0.045,
              random.uniform(0.15, 0.34), random.uniform(0.3, 0.7))
for t0 in [OPEN + x for x in (18.75, 18.92, 19.10, 19.42, 19.60, 19.80)]:  # overrun crackles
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
        # Frekuensi tembak dikompresi ke pita dada referensi (puncak
        # ~234 Hz): idle ~85 Hz, rev/race ~190-250 Hz. Fundamental
        # dominan 120-250, harmonik 2-3 ditekan (250-500), harmonik
        # 5-9 dijaga untuk gigitan exhaust 1-2 kHz.
        f = 58.0 + r * 0.028
        phase[car] += 2 * math.pi * f / SR
        p = phase[car]
        frac = (p / (2 * math.pi)) % 1.0
        pulse = math.exp(-4.2 * frac) - 0.24          # pulsa firing
        bright = 0.45 + 0.85 * load
        tone = (0.82 * math.sin(p) + 0.42 * math.sin(2 * p + 0.4)
                + 0.36 * bright * math.sin(3 * p)
                + 0.24 * bright * math.sin(5 * p + 1.1)
                + 0.19 * bright * math.sin(7 * p)
                + 0.11 * bright * math.sin(9 * p + 0.7)
                + 0.045 * bright * math.sin(13 * p))
        sub = 0.12 * math.sin(p / 2)                  # sub ditekan drastis
        growl = 0.20 * math.sin(p * 0.5 + 2.3 * math.sin(p))
        # noise exhaust termodulasi pulsa + intake hiss saat throttle
        nz = random.uniform(-1, 1)
        lp_exh[car] += 0.22 * (nz - lp_exh[car])
        exh = lp_exh[car] * (0.35 + 0.65 * abs(pulse)) * (0.25 + 0.75 * load)
        hiss = (nz - prev_noise) * 0.05 * load * min(rpm / 5000, 1.2)
        if car == 0:
            prev_noise = nz
        crank_gate = 1.0
        if 2.60 <= t < 3.00:  # sputter crank: firing belum stabil
            crank_gate = 0.25 + 0.75 * max(0.0, math.sin(t * 55)) ** 3
        eng[car] = (tone + sub + growl + 0.55 * pulse * load
                    + exh + hiss) * (0.16 + 0.84 * load) * cut * crank_gate \
                    * (0.0 if t < 2.60 else 1.0)
    # starter motor: whine naik + klik solenoid di awal crank
    starter = 0.0
    if 2.60 <= t < 3.02:
        k = (t - 2.60) / 0.42
        sf = 330 + 260 * k
        starter = 0.16 * math.sin(2 * math.pi * sf * t) * (1 - k)
        if t < 2.63:
            starter += 0.5 * random.uniform(-1, 1) * (1 - (t - 2.60) / 0.03)
    # angin + ban mengikuti kecepatan
    lp_wind += 0.045 * (random.uniform(-1, 1) - lp_wind)
    wind = lp_wind * (2.3 * (v / 52) ** 1.6 * (0.4 + 0.6 * load)
                      + (0.55 if t < 2.60 else 0.0))  # atmosfer intro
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
    grain = int(0.35 * SR)
    hop = int(0.12 * SR)
    # grain diambil dari bagian rev penuh referensi (bukan ekor idle),
    # karena di situlah karakter dada 120-250 Hz + gigitan 1-2 kHz-nya
    lo, hi = int(len(sample) * 0.02), int(len(sample) * 0.52) - grain
    for start in range(int(2.6 * SR), N - grain, hop):
        t = start / SR
        rpm, load = rpm_load(t)
        rate = 0.48 + (rpm / 6800) * 0.55      # varispeed diturunkan, centroid turun
        pos = random.randint(lo, max(hi, lo + 1))  # grain acak, anti-loop
        pan = random.uniform(0.35, 0.65)
        gain = 1.70 * (0.45 + 0.55 * load)  # porsi sample asli dominan vs sintetis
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
    print('Salin file unggahanmu ke D:\\ANIMASI\\animasi\\aset\\audio\\'
          'chrysalyn-aggressive-supercar-engine-throttle-revs-537640.mp3')

# --- EQ pembentuk spektrum ke referensi (biquad RBJ, stdlib saja) ---
# Target terukur referensi: 120-250 Hz ~55%, 250-500 ~14%, 1-2 kHz
# ~15%, sub 60-120 ~4%. Boost dada, potong mid-growl, angkat gigitan,
# highpass membuang sub berlebih terutama di opening.
def biquad(sig, kind, freq, q, gain_db):
    a_ = 10 ** (gain_db / 40)
    w = 2 * math.pi * freq / SR
    alpha = math.sin(w) / (2 * q)
    cw = math.cos(w)
    if kind == 'peak':
        b0, b1, b2 = 1 + alpha * a_, -2 * cw, 1 - alpha * a_
        a0, a1, a2 = 1 + alpha / a_, -2 * cw, 1 - alpha / a_
    else:  # highpass
        b0, b1, b2 = (1 + cw) / 2, -(1 + cw), (1 + cw) / 2
        a0, a1, a2 = 1 + alpha, -2 * cw, 1 - alpha
    b0, b1, b2, a1, a2 = b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0
    out = [0.0] * len(sig)
    x1 = x2 = y1 = y2 = 0.0
    for i, x in enumerate(sig):
        y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2
        out[i] = y
        x2, x1, y2, y1 = x1, x, y1, y
    return out

for kind, freq, q, gdb in [('hp', 62, 0.707, 0), ('peak', 185, 0.9, 2.0),
                           ('peak', 360, 0.9, -1.0), ('peak', 750, 0.9, -2.0),
                           ('peak', 1500, 0.8, 4.0)]:
    left = biquad(left, kind, freq, q, gdb)
    right = biquad(right, kind, freq, q, gdb)

# Loudness staging: normalisasi puncak saja membuat opening pelan karena
# puncak global ada di roar balapan. Naikkan intro/ignition/rev secara
# halus, kompres lebih kuat, baru normalisasi puncak -1 dBFS.
def stage_gain(t):
    pts = [(0.0, 2.0), (2.6, 2.0), (3.0, 1.65), (3.6, 1.45),
           (5.6, 1.35), (7.0, 1.15), (10.5, 1.0), (23.5, 0.95),
           (27.0, 1.05)]
    for (t0, g0), (t1, g1) in zip(pts, pts[1:]):
        if t <= t1:
            return g0 + (g1 - g0) * smooth(t0, t1, t)
    return pts[-1][1]
left = [math.tanh(x * stage_gain(i / SR) * 0.45) for i, x in enumerate(left)]
right = [math.tanh(x * stage_gain(i / SR) * 0.45) for i, x in enumerate(right)]
peak = max(max(abs(x) for x in left), max(abs(x) for x in right), 1e-6)
scale = 0.891 / peak
rms = math.sqrt(sum(x * x for x in left + right) / (2 * N)) * scale
for a, b, label in [(0,2.6,'intro'),(2.6,3.6,'ignition-idle'),(3.6,5.6,'rev'),(5.6,7,'final-rev'),(7,10.5,'akselerasi'),(10.5,23.5,'roar')]:
    seg = left[int(a*SR):int(b*SR)] + right[int(a*SR):int(b*SR)]
    srms = math.sqrt(sum(x*x for x in seg)/len(seg)) * scale
    print(f'RMS {label} {a}-{b}s {20*math.log10(srms):.1f} dBFS')
frames = [struct.pack('<hh', int(l * scale * 32767), int(r * scale * 32767))
          for l, r in zip(left, right)]
with wave.open('engine.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes(b''.join(frames))
print('AUDIO_VERSION v6-persis-referensi-2026-12-31')
print(f'engine.wav {DUR:.3f}s peak {20 * math.log10(0.891):.1f} dBFS '
      f'RMS {20 * math.log10(rms):.1f} dBFS, shift '
      f'{[round(s, 2) for s in SHIFT_TIMES]} dtk')
