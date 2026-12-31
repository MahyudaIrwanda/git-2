"""AUDIO v9 50 DETIK — soundtrack utama mobil_50s solusi Mahyuda.
Fallback: mobil_27s (di-pad ke 50 dtk), lalu synth v7 di bawah.

AUDIO REPLACEMENT v7 — soundtrack mesin supercar DARI NOL.

Audio mesin lama dibuang total: tidak ada lapisan soundtrack versi
sebelumnya di bawahnya. Soundtrack baru dibangun dari tekstur granular
sample unggahan Mahyuda "Aggressive Supercar Engine Throttle Revs"
(chrysalyn) sebagai karakter utama + lapisan original baru (firing
synth, starter, pops/crackles, wind/tire, Doppler) mengikuti urutan:

   0-4   startup dalam + idle powerful (langsung menyala, tanpa intro sunyi)
   4-8   beberapa throttle revs agresif berkelanjutan
   8-13  akselerasi, RPM naik, gear shifts
  13-20  roar balapan, gear shifts, akselerasi kecepatan tinggi, flyby
  20-24  RPM maksimum, exhaust agresif
  24-27  deselerasi natural, downshift blip, pops, ending sinematik

Sample TIDAK di-loop mentah: grain acak 0,35 dtk dari bagian rev penuh,
varispeed mengikuti RPM, pan acak. Bila sample lokal tidak ada di
animasi/aset/audio/, lapisan original tetap jalan penuh. Spektrum
dikejar ke referensi: dada 120-250 Hz dominan (~55%), mid 250-500
rendah, gigitan 1-2 kHz terasa, sub ditekan. Peak -1 dBFS.
"""
import glob, math, os, random, struct, subprocess, wave

SR, DUR = 44100, 50.0
N = int(SR * DUR)
random.seed(537640)

SAMPLE_STEMS = [
    'chrysalyn-aggressive-supercar-engine-throttle-revs-537640',
    'pixabay-supercar-376881',
    'pixabay-engine-roaring-376881',
]
AUDIO_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)),
                         '..', 'aset', 'audio')

# --- v9 SOLUSI MAHYUDA 50 DETIK: soundtrack jadi mobil_50s ---
# Resintesis sinkron-fase (PSOLA siklus pembakaran V8) dari referensi
# chrysalyn, kurva RPM 50 detik persis storyboard (startup, idle, rev
# prep, launch, battle, challenge, photo finish, ending). File audionya
# hidup lokal di animasi/aset/audio/ (tidak di-commit ke repo publik).
# Urutan: mobil_50s (utama) -> mobil_27s (pad 50 dtk) -> fallback v7.
SOLUTION_FILES = ['mobil_50s.wav', 'mobil_50s.mp3',
                  'mobil_27s.wav', 'mobil_27s.mp3']
for _name in SOLUTION_FILES:
    _path = os.path.join(AUDIO_DIR, _name)
    if not os.path.isfile(_path):
        continue
    try:
        subprocess.run(
            ['ffmpeg', '-v', 'error', '-y', '-i', _path,
             '-t', str(DUR), '-ac', '2', '-ar', str(SR),
             '-af', 'apad=whole_dur=%s' % DUR, 'engine.wav'],
            check=True, timeout=120)
    except Exception as e:
        print(f'solusi {_name} gagal dipakai ({e}), fallback v7.')
        break
    print(f'soundtrack utama dari file lokal: {_name}')
    print('AUDIO_VERSION v9-50detik')
    print(f'engine.wav {DUR:.3f}s dari {_name}')
    raise SystemExit(0)
print('mobil_50s/mobil_27s tidak ada di animasi/aset/audio/, fallback v7.')
print('Salin mobil_50s.wav ke D:\\ANIMASI\\animasi\\aset\\audio\\')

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

def smooth(a, b, t):
    k = min(max((t - a) / (b - a), 0.0), 1.0)
    return k * k * (3 - 2 * k)

SHIFTS = [9.2, 10.4, 11.6, 12.6, 14.8, 16.6, 18.4]   # upshift akselerasi+roar
DOWNSHIFTS = [24.6, 25.4]
FLYBY = [13.6, 17.8, 21.5]

def rpm_load(t):
    """(rpm, throttle) urutan v7 persis permintaan Mahyuda."""
    if t < 0.45:    # crank startup
        k = t / 0.45
        return 260 + 80 * math.sin(t * 51) + 3000 * k * k, 0.2 + 0.55 * k
    if t < 4.0:     # flare -> idle powerful lopey
        k = smooth(0.45, 1.6, t)
        rpm = (3400 * (1 - k) + 1250 * k
               + 110 * math.sin(t * 17.0) + 60 * math.sin(t * 6.7))
        return rpm, 0.62 - 0.24 * k
    if t < 8.0:     # throttle revs agresif, lantai tinggi berkelanjutan
        rpm = 2400 + 100 * math.sin(t * 15.0)
        load = 0.55
        for c, amp, w in [(4.6, 3400, 0.36), (5.6, 4200, 0.40),
                          (6.6, 4800, 0.44), (7.55, 5200, 0.42)]:
            b = math.exp(-((t - c) / w) ** 2)
            rpm += amp * b
            load += 0.45 * b
        return rpm, min(load, 1.0)
    if t < 13.0:    # akselerasi: gigi sawtooth RPM naik
        bounds = [8.0] + SHIFTS[:4] + [13.0]
        for a, b in zip(bounds, bounds[1:]):
            if a <= t < b:
                k = (t - a) / (b - a)
                return 3900 + 3000 * k + 40 * math.sin(t * 9.0), 0.96
    if t < 20.0:    # roar balapan + gear shifts
        bounds = [13.0] + SHIFTS[4:] + [20.0]
        for a, b in zip(bounds, bounds[1:]):
            if a <= t < b:
                k = (t - a) / (b - a)
                return 5200 + 1900 * k + 50 * math.sin(t * 8.0), 0.98
    if t < 24.0:    # RPM maksimum
        k = smooth(20.0, 21.0, t)
        return 6900 + 500 * k + 70 * math.sin(t * 11.0), 1.0
    # 24-27 deselerasi natural + downshift blip
    k = smooth(24.0, DUR, t)
    rpm = 7200 * (1 - k) + 1150 * k
    load = 1.0 * (1 - k) + 0.18 * k
    for c in DOWNSHIFTS:
        b = math.exp(-((t - c) / 0.08) ** 2)
        rpm += 1700 * b
        load += 0.5 * b
    return rpm, min(load, 1.0)

def speed_norm(t):
    """0..1 untuk wind/tire mengikuti fase balapan."""
    if t < 8.0:
        return 0.0
    if t < 13.0:
        return smooth(8.0, 13.0, t) * 0.75
    if t < 24.0:
        return 0.75 + 0.25 * smooth(13.0, 21.0, t)
    return 1.0 - 0.85 * smooth(24.0, DUR, t)

# --- pops / crackles / clunk original ---
pop_l, pop_r = [0.0] * N, [0.0] * N
def burst(t0, dur, amp, pan, tone=0.0):
    n0, lp = int(t0 * SR), 0.0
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

for st in SHIFTS:
    burst(st + 0.03, 0.10, 0.55, random.uniform(0.35, 0.65), 90)
    for _ in range(random.randint(1, 3)):
        burst(st + random.uniform(0.08, 0.30), 0.05,
              random.uniform(0.18, 0.38), random.uniform(0.3, 0.7))
for c in [5.0, 6.0, 7.0, 7.9]:          # crackle rev turun
    for _ in range(4):
        burst(c + random.uniform(0, 0.16), 0.045,
              random.uniform(0.15, 0.34), random.uniform(0.3, 0.7))
for t0 in [24.1, 24.7, 25.5, 26.0, 26.4]:   # overrun ending
    for _ in range(random.randint(2, 5)):
        burst(t0 + random.uniform(0, 0.14), random.uniform(0.04, 0.09),
              random.uniform(0.20, 0.48), random.uniform(0.3, 0.7), 75)

# --- lapisan original baru: firing synth dua mobil ---
left, right = [0.0] * N, [0.0] * N
phase, lp_exh = [0.0, 0.0], [0.0, 0.0]
lp_wind, prev_noise = 0.0, 0.0
BLOCK, env = 256, None
for n in range(N):
    if n % BLOCK == 0:
        t = n / SR
        rpm, load = rpm_load(t)
        cut = 1.0
        for st in SHIFTS:               # throttle cut saat shift
            dt = t - st
            if 0 <= dt < 0.10:
                cut = min(cut, 0.30 + 0.70 * (dt / 0.10))
        dop, fly_gain, fly_pan = 1.0, 1.0, 0.5
        for ft in FLYBY:                # Doppler flyby
            dt = t - ft
            if -0.55 < dt < 0.65:
                k = (dt + 0.55) / 1.20
                dop *= 1.06 - 0.14 * k
                fly_gain *= 1 + 0.45 * math.sin(math.pi * k) ** 2
                fly_pan = 0.25 + 0.5 * k
        env = (rpm, load, cut, dop, fly_gain, fly_pan, speed_norm(t))
    rpm, load, cut, dop, fly_gain, fly_pan, vn = env
    t = n / SR
    eng = [0.0, 0.0]
    for car in range(2):
        r = rpm * (1.0 if car == 0 else 0.962) * dop
        f = 58.0 + r * 0.028            # fundamental di pita dada
        phase[car] += 2 * math.pi * f / SR
        p = phase[car]
        frac = (p / (2 * math.pi)) % 1.0
        pulse = math.exp(-4.2 * frac) - 0.24
        bright = 0.45 + 0.85 * load
        tone = (0.82 * math.sin(p) + 0.42 * math.sin(2 * p + 0.4)
                + 0.36 * bright * math.sin(3 * p)
                + 0.24 * bright * math.sin(5 * p + 1.1)
                + 0.19 * bright * math.sin(7 * p)
                + 0.11 * bright * math.sin(9 * p + 0.7)
                + 0.045 * bright * math.sin(13 * p))
        sub = 0.12 * math.sin(p / 2)
        growl = 0.20 * math.sin(p * 0.5 + 2.3 * math.sin(p))
        nz = random.uniform(-1, 1)
        lp_exh[car] += 0.22 * (nz - lp_exh[car])
        exh = lp_exh[car] * (0.35 + 0.65 * abs(pulse)) * (0.25 + 0.75 * load)
        hiss = (nz - prev_noise) * 0.05 * load * min(rpm / 5000, 1.2)
        if car == 0:
            prev_noise = nz
        crank = 1.0
        if t < 0.45:
            crank = 0.25 + 0.75 * max(0.0, math.sin(t * 55)) ** 3
        eng[car] = (tone + sub + growl + 0.55 * pulse * load
                    + exh + hiss) * (0.16 + 0.84 * load) * cut * crank
    starter = 0.0
    if t < 0.48:
        k = t / 0.48
        starter = 0.16 * math.sin(2 * math.pi * (330 + 260 * k) * t) * (1 - k)
        if t < 0.03:
            starter += 0.5 * random.uniform(-1, 1) * (1 - t / 0.03)
    lp_wind += 0.045 * (random.uniform(-1, 1) - lp_wind)
    wind = lp_wind * 2.3 * vn ** 1.6
    tire = lp_wind * 0.35 * vn
    g = min(t / 0.03, 1) * min((DUR - t) / 0.45, 1) * fly_gain
    pan_mix = 0.5 + (fly_pan - 0.5) * 0.6
    left[n] = (eng[0] * (1.15 - pan_mix * 0.5) + eng[1] * (0.25 + pan_mix * 0.4)
               + starter + wind * 0.8 + tire + pop_l[n]) * g
    right[n] = (eng[1] * (0.65 + pan_mix * 0.5) + eng[0] * (0.65 - pan_mix * 0.4)
                + starter + wind * 0.85 + tire + pop_r[n]) * g

# --- tekstur granular sample: karakter utama, BUKAN loop ---
stem, sample = load_sample()
if sample:
    print(f'tekstur granular dari sampel lokal: {stem}')
    grain, hop = int(0.35 * SR), int(0.12 * SR)
    lo, hi = int(len(sample) * 0.02), int(len(sample) * 0.52) - grain
    for start in range(0, N - grain, hop):
        t = start / SR
        rpm, load = rpm_load(t)
        rate = 0.48 + (rpm / 7400) * 0.55
        pos = random.randint(lo, max(hi, lo + 1))
        pan = random.uniform(0.35, 0.65)
        gain = 1.70 * (0.45 + 0.55 * load)
        if t < 0.45:
            gain *= t / 0.45
        for i in range(grain):
            w = math.sin(math.pi * i / grain) ** 2
            idx = int(pos + i * rate)
            if idx >= len(sample):
                break
            s = sample[idx] * gain * w
            left[start + i] += s * (1 - pan)
            right[start + i] += s * pan
else:
    print('sampel lokal tidak ada: soundtrack penuh lapisan original.')
    print('Salin file unggahanmu ke D:\\ANIMASI\\animasi\\aset\\audio\\'
          'chrysalyn-aggressive-supercar-engine-throttle-revs-537640.mp3')

# --- EQ ke spektrum referensi ---
def biquad(sig, kind, freq, q, gain_db):
    a_ = 10 ** (gain_db / 40)
    w = 2 * math.pi * freq / SR
    alpha = math.sin(w) / (2 * q)
    cw = math.cos(w)
    if kind == 'peak':
        b0, b1, b2 = 1 + alpha * a_, -2 * cw, 1 - alpha * a_
        a0, a1, a2 = 1 + alpha / a_, -2 * cw, 1 - alpha / a_
    else:
        b0, b1, b2 = (1 + cw) / 2, -(1 + cw), (1 + cw) / 2
        a0, a1, a2 = 1 + alpha, -2 * cw, 1 - alpha
    b0, b1, b2, a1, a2 = b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0
    out, x1, x2, y1, y2 = [0.0] * len(sig), 0.0, 0.0, 0.0, 0.0
    for i, x in enumerate(sig):
        y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2
        out[i] = y
        x2, x1, y2, y1 = x1, x, y1, y
    return out

for kind, freq, q, gdb in [('hp', 62, 0.707, 0), ('peak', 185, 0.9, 3.5),
                           ('peak', 360, 0.9, -2.0), ('peak', 750, 0.9, -4.0),
                           ('peak', 1500, 0.8, 4.0)]:
    left = biquad(left, kind, freq, q, gdb)
    right = biquad(right, kind, freq, q, gdb)

# loudness staging per segmen urutan v7, soft-clip, peak -1 dBFS
def stage_gain(t):
    pts = [(0.0, 1.55), (4.0, 1.45), (8.0, 1.25), (13.0, 1.05),
           (20.0, 0.95), (24.0, 0.95), (27.0, 1.10)]
    for (t0, g0), (t1, g1) in zip(pts, pts[1:]):
        if t <= t1:
            return g0 + (g1 - g0) * smooth(t0, t1, t)
    return pts[-1][1]

left = [math.tanh(x * stage_gain(i / SR) * 0.45) for i, x in enumerate(left)]
right = [math.tanh(x * stage_gain(i / SR) * 0.45) for i, x in enumerate(right)]
peak = max(max(abs(x) for x in left), max(abs(x) for x in right), 1e-6)
scale = 0.891 / peak
rms = math.sqrt(sum(x * x for x in left + right) / (2 * N)) * scale
for a, b, label in [(0, 4, 'startup-idle'), (4, 8, 'revs'), (8, 13, 'akselerasi'),
                    (13, 20, 'roar-shifts'), (20, 24, 'rpm-maks'), (24, 27, 'deselerasi')]:
    seg = left[int(a * SR):int(b * SR)] + right[int(a * SR):int(b * SR)]
    srms = math.sqrt(sum(x * x for x in seg) / len(seg)) * scale
    print(f'RMS {label} {a}-{b}s {20 * math.log10(srms):.1f} dBFS')
frames = [struct.pack('<hh', int(l * scale * 32767), int(r * scale * 32767))
          for l, r in zip(left, right)]
with wave.open('engine.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes(b''.join(frames))
print('AUDIO_VERSION v7-replacement-total-2026-12-31')
print(f'engine.wav {DUR:.3f}s peak {20 * math.log10(0.891):.1f} dBFS '
      f'RMS {20 * math.log10(rms):.1f} dBFS, shift {SHIFTS} dtk')
