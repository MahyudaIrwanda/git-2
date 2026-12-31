"""Sound design V8 Amerika agresif 20 detik, sinkron profil kecepatan scene.

Profil kecepatan sama dengan distance() di scene.js: akselerasi 0->46 m/s
dalam 3,5 dtk, konstan, surge akhir 16,5-19,5. RPM mengikuti kecepatan +
gigi (shift punchy), pitch = frekuensi tembak V8 (rpm/60*4). Exhaust pops
saat shift/deselerasi, wind + tire noise, whoosh Doppler saat pergantian
shot flyby, stereo: mobil merah kiri, biru kanan. Engine dominan, tanpa
musik, soft-clip tanh + normalisasi -1 dBFS (tanpa clipping).
"""
import glob, math, os, random, struct, subprocess, wave

# --- Sampel V8 asli Pixabay (unduh sekali, simpan lokal, JANGAN commit) ---
# Lisensi Pixabay Content License: bebas komersial, atribusi tidak wajib,
# modifikasi boleh, tapi file tidak boleh didistribusikan standalone --
# karena itu sampel hanya hidup di laptop, tidak masuk repo publik.
# Unduh dari halaman berikut lalu simpan dengan nama persis ini di
# animasi/aset/audio/ :
SAMPLES = {
    'rev':  ('pixabay-corvette-45509',
             'https://pixabay.com/sound-effects/city-starting-and-revving-a-74-corvette-45509/'),
    'roar': ('pixabay-engine-roaring-376881',
             'https://pixabay.com/sound-effects/film-special-effects-car-engine-roaring-376881/'),
    'idle': ('pixabay-v8-idling-48604',
             'https://pixabay.com/sound-effects/city-009988-open-header-v8-cars-idling-and-revving-48604/'),
}
AUDIO_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)),
                         '..', 'aset', 'audio')

def load_sample(stem):
    """Decode sampel apa pun ekstensinya jadi mono float via ffmpeg."""
    hits = sorted(glob.glob(os.path.join(AUDIO_DIR, stem + '.*')))
    hits = [h for h in hits if not h.endswith(('.md', '.txt'))]
    if not hits:
        return None
    try:
        raw = subprocess.run(
            ['ffmpeg', '-v', 'error', '-i', hits[0], '-ac', '1',
             '-ar', '44100', '-f', 'f32le', '-'],
            capture_output=True, timeout=60).stdout
    except Exception:
        return None
    n = len(raw) // 4
    if n < 4410:
        return None
    data = list(struct.unpack('<%df' % n, raw[:n * 4]))
    rms = math.sqrt(sum(x * x for x in data) / n) or 1e-6
    return [x / rms * 0.22 for x in data]  # normalisasi RMS antar sampel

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

# --- Lapisan sampel asli di atas fondasi sintetis ---
samples = {k: load_sample(stem) for k, (stem, _u) in SAMPLES.items()}
have = [k for k, v in samples.items() if v]
if have:
    print('sampel Pixabay dipakai:', ', '.join(have))
    # fondasi sintetis diturunkan: sampel jadi engine dominan, synth
    # tinggal mengisi pops/wind/tire/doppler + body bass
    left = [x * 0.45 for x in left]
    right = [x * 0.45 for x in right]
    # varispeed loop: posisi baca maju mengikuti RPM (pitch naik-turun
    # realistis), loop di segmen tengah sampel dengan crossfade ujung
    def add_varispeed(data, t0, t1, gain, pan, rate_fn, phase0=0.35):
        if not data:
            return
        lo = int(len(data) * 0.18); hi = int(len(data) * 0.92)
        span = max(hi - lo, 1)
        pos = lo + span * phase0
        fade = int(0.06 * SR)
        for n in range(int(t0 * SR), min(int(t1 * SR), N)):
            t = n / SR
            env = min((t - t0) / 0.25, 1, (t1 - t) / 0.35, 1)
            if env <= 0:
                continue
            i = int(pos)
            frac = pos - i
            a = data[i % len(data)]; b = data[(i + 1) % len(data)]
            s = (a + (b - a) * frac) * gain * env
            # crossfade saat mendekati ujung loop
            d = hi - pos
            if d < fade:
                j = lo + (fade - d)
                s = s * (d / fade) + data[int(j) % len(data)] * gain * env * (1 - d / fade)
            left[n] += s * (1 - pan)
            right[n] += s * pan
            pos += rate_fn(t)
            if pos >= hi:
                pos = lo + (pos - hi)
    def rate_rpm(t, base=0.72):
        rpm, _g = rpm_at(speed(t))
        return base + (rpm - 3200) / 3600 * 0.85   # 0.72 .. 1.57
    # idle open-header di start, rev Corvette saat launch, roar selama
    # balapan, idle/rev lagi saat surge + lepas gas finish (downshift)
    add_varispeed(samples['idle'], 0.0, 1.2, 0.55, 0.5, lambda t: 0.8)
    add_varispeed(samples['rev'], 0.4, 4.2, 1.15, 0.38, rate_rpm, 0.1)
    add_varispeed(samples['roar'], 3.2, 17.0, 1.25, 0.42, rate_rpm, 0.5)
    add_varispeed(samples['roar'], 3.2, 17.0, 0.8, 0.62,
                  lambda t: rate_rpm(t) * 0.965, 0.75)   # mobil biru kanan
    add_varispeed(samples['idle'], 16.5, 20.0, 0.95, 0.5,
                  lambda t: 1.25 - max(t - 19.55, 0) * 0.9, 0.3)
else:
    print('SAMPEL PIXABAY TIDAK DITEMUKAN - pakai V8 sintetis saja.')
    print('Unduh sekali dari halaman berikut, simpan di animasi/aset/audio/ :')
    for stem, url in SAMPLES.values():
        print(f'  {stem}.mp3  <-  {url}')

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
