"""SFX mesin sintetis 20 detik, tanpa narasi. Ditulis sebagai WAV 44.1kHz stereo."""
import math, random, struct, wave

SR, DUR = 44100, 20.0
random.seed(5)
frames = []
phase1 = phase2 = 0.0
lp = 0.0
for n in range(int(SR * DUR)):
    t = n / SR
    # rpm: idle -> naik saat start -> gigi naik turun -> sprint akhir
    if t < 1.0: rpm = 0.25 + 0.1 * math.sin(t * 30) * (t)
    elif t < 3.5: rpm = 0.3 + 0.7 * (t - 1.0) / 2.5
    else:
        gear = ((t - 3.5) % 2.6) / 2.6
        rpm = 0.62 + 0.38 * gear
    if t > 16.5: rpm = min(1.15, rpm + (t - 16.5) * 0.09)
    f1 = 55 + rpm * 165          # fundamental mesin
    f2 = f1 * 1.5 + 3            # mobil kedua sedikit beda
    phase1 += 2 * math.pi * f1 / SR
    phase2 += 2 * math.pi * f2 / SR
    eng = (0.55 * math.sin(phase1) + 0.30 * math.sin(2 * phase1) + 0.18 * math.sin(3 * phase1)
           + 0.35 * math.sin(phase2) + 0.15 * math.sin(2 * phase2))
    eng *= 0.35 + 0.65 * min(rpm, 1.0)
    # angin / whoosh: noise lowpass, naik dengan kecepatan
    noise = random.uniform(-1, 1)
    lp += 0.06 * (noise - lp)
    wind = lp * (0.15 + 0.85 * min(max((t - 1) / 4, 0), 1)) * 1.4
    # skid ban saat drift (7.4-10.8 dan 12.3-14.8)
    skid = 0.0
    for a, b in [(7.4, 10.8), (12.3, 14.8)]:
        if a < t < b:
            env = math.sin(math.pi * (t - a) / (b - a))
            skid += env * 0.20 * math.sin(2 * math.pi * (950 + 180 * math.sin(t * 9)) * t) * random.uniform(0.6, 1.0)
    # beep start + nada finish
    beep = 0.0
    for bt, bf in [(0.2, 440), (0.7, 440), (1.2, 880)]:
        if bt < t < bt + 0.22:
            beep += 0.25 * math.sin(2 * math.pi * bf * t) * (1 - (t - bt) / 0.22)
    if 19.2 < t < 19.9:
        beep += 0.22 * math.sin(2 * math.pi * 1320 * t) * (1 - (t - 19.2) / 0.7)
    # fade in/out
    g = min(t / 0.15, 1) * min((DUR - t) / 0.4, 1)
    left = max(-0.95, min(0.95, (eng * 0.8 + wind * 0.7 + skid + beep) * g))
    right = max(-0.95, min(0.95, (eng * 0.75 + wind * 0.8 - skid * 0.6 + beep) * g))
    frames.append(struct.pack('<hh', int(left * 32767), int(right * 32767)))

with wave.open('engine.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes(b''.join(frames))
print('engine.wav written')
