# Contoh audio.py: buat SFX/musik sintetis ke file WAV dari argumen pertama.
# render.mjs memanggil: python audio.py <out.wav> (bila file ini ada di proyek).
import math, struct, sys, wave
out = sys.argv[1] if len(sys.argv) > 1 else "audio.wav"
sr, dur = 44100, 20.0
with wave.open(out, "wb") as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr)
    frames = b"".join(struct.pack("<h", int(6000 * math.sin(2 * math.pi * 220 * i / sr))) for i in range(int(sr * dur)))
    w.writeframes(frames)
