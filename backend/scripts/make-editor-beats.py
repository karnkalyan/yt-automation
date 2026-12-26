#!/usr/bin/env python3
"""Synthesizes 4 clean, copyright-free studio electronic/percussive beat loops
for Kashtrix Video Editor AE Motion Templates (100% local numpy, zero paid APIs)."""
import os
import wave
import numpy as np

BACKEND_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

SR = 44100
OUT_DIR = os.path.join(BACKEND_ROOT, "uploads", "editor-templates", "audio")
os.makedirs(OUT_DIR, exist_ok=True)


def write_wav(path, stereo):
    stereo = np.clip(stereo, -0.96, 0.96)
    pcm = (stereo * 32767.0).astype(np.int16)
    with wave.open(path, "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())
    print(f"Wrote {os.path.basename(path)} ({len(stereo)/SR:.2f}s)")


def add_mono(buf, start_sec, sig, gain=1.0, pan=0.0):
    i0 = int(start_sec * SR)
    if i0 >= len(buf) or i0 < 0:
        return
    n = min(len(sig), len(buf) - i0)
    if n <= 0:
        return
    l_g = gain * np.cos((pan + 1.0) * np.pi / 4.0)
    r_g = gain * np.sin((pan + 1.0) * np.pi / 4.0)
    buf[i0 : i0 + n, 0] += sig[:n] * l_g
    buf[i0 : i0 + n, 1] += sig[:n] * r_g


def kick(dur=0.22, f0=145.0, f1=44.0):
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    freq = f1 + (f0 - f1) * np.exp(-t * 36.0)
    phase = 2 * np.pi * np.cumsum(freq) / SR
    body = np.sin(phase) * np.exp(-t * 14.0)
    click = np.sin(2 * np.pi * 1800 * t) * np.exp(-t * 180.0) * 0.25
    return np.tanh((body + click) * 1.4)


def snare_clap(dur=0.14, seed=1):
    rng = np.random.default_rng(seed)
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    noise = rng.standard_normal(len(t))
    # simple high-pass via diff
    hp = np.diff(noise, prepend=0) * 0.6
    tone = np.sin(2 * np.pi * 210 * t) * np.exp(-t * 38.0) * 0.35
    env = np.exp(-t * 28.0)
    return (hp * env * 0.75 + tone)


def hat(dur=0.045, seed=7):
    rng = np.random.default_rng(seed)
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    n = rng.standard_normal(len(t))
    hp = np.diff(np.diff(n, prepend=0), prepend=0) * 0.35
    return hp * np.exp(-t * 85.0)


def woodblock(freq=720.0, dur=0.07):
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    sig = np.sin(2 * np.pi * freq * t) + 0.4 * np.sin(2 * np.pi * freq * 2.4 * t)
    return sig * np.exp(-t * 58.0)


def synth_pluck(freq, dur=0.35, bright=0.5):
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    sig = (
        np.sin(2 * np.pi * freq * t)
        + bright * 0.45 * np.sin(2 * np.pi * freq * 2 * t) * np.exp(-t * 10)
        + bright * 0.22 * np.sin(2 * np.pi * freq * 3 * t) * np.exp(-t * 16)
    )
    env = (1 - np.exp(-t * 240.0)) * np.exp(-t * 7.5)
    return sig * env * 0.65


def glass_bell(freq, dur=0.9):
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    sig = (
        np.sin(2 * np.pi * freq * t)
        + 0.38 * np.sin(2 * np.pi * freq * 2.756 * t) * np.exp(-t * 4.5)
        + 0.18 * np.sin(2 * np.pi * freq * 5.404 * t) * np.exp(-t * 8.0)
    )
    env = (1 - np.exp(-t * 160.0)) * np.exp(-t * 3.2)
    return sig * env * 0.55


def riser(dur=0.9, seed=99):
    rng = np.random.default_rng(seed)
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    p = t / dur
    sweep = np.sin(2 * np.pi * np.cumsum(140 + 980 * (p ** 2)) / SR) * 0.35
    noise = np.diff(rng.standard_normal(len(t)), prepend=0) * 0.28
    return (sweep + noise) * (p ** 2.2)


def normalize_peak(buf, target=0.84):
    peak = np.max(np.abs(buf)) + 1e-9
    return buf * (target / peak)


def build_kinetic():
    dur = 16.0
    buf = np.zeros((int(SR * dur), 2), dtype=np.float64)
    beat = 0.5  # 120 BPM locks perfectly to 4.0s scene cuts!
    chords = [
        [220.0, 261.63, 329.63, 392.0],
        [174.61, 220.0, 261.63, 329.63],
        [196.0, 246.94, 293.66, 392.0],
        [164.81, 196.0, 246.94, 329.63],
    ]
    bass_notes = [55.0, 43.65, 49.0, 41.2]
    steps = int(dur / (beat / 4))
    for s in range(steps):
        t = s * (beat / 4)
        bar = int(t // 4.0) % 4
        if s % 4 == 0:
            add_mono(buf, t, kick(), 0.78, 0.0)
        if s % 8 == 4:
            add_mono(buf, t, snare_clap(seed=s + 3), 0.52, 0.05)
        if s % 2 == 1:
            add_mono(buf, t, hat(seed=s + 11), 0.22 if s % 4 == 1 else 0.34, -0.25 if s % 4 == 1 else 0.25)
        if s % 4 in (0, 2):
            add_mono(buf, t, synth_pluck(bass_notes[bar] * (2 if s % 8 == 6 else 1), 0.24, 0.35), 0.55, 0.0)
        if s % 4 == 0 or s % 16 in (6, 10, 14):
            note = chords[bar][(s // 2) % len(chords[bar])]
            add_mono(buf, t, synth_pluck(note, 0.32, 0.75), 0.28, -0.3 if s % 2 == 0 else 0.3)
    for cut in (3.1, 7.1, 11.1):
        add_mono(buf, cut, riser(0.85, int(cut * 10)), 0.35, 0.0)
    # Soft fade out last 0.4s
    fo = int(0.4 * SR)
    buf[-fo:] *= np.linspace(1.0, 0.0, fo)[:, None]
    write_wav(os.path.join(OUT_DIR, "beat-kinetic.wav"), normalize_peak(buf, 0.82))


def build_swiss():
    dur = 16.0
    buf = np.zeros((int(SR * dur), 2), dtype=np.float64)
    beat = 0.5  # 120 BPM strict Zurich pulse
    marimba_seq = [329.63, 392.0, 440.0, 523.25, 440.0, 392.0, 293.66, 329.63]
    steps = int(dur / (beat / 4))
    for s in range(steps):
        t = s * (beat / 4)
        # Brief dramatic silence gate before scene 4 pull-out (11.75 - 12.0s)
        if 11.75 <= t < 11.98:
            continue
        if s % 4 == 0:
            add_mono(buf, t, kick(0.16, 120.0, 48.0), 0.65, 0.0)
        if s % 4 == 2:
            add_mono(buf, t, woodblock(760.0 if s % 8 == 2 else 620.0), 0.38, -0.2 if s % 8 == 2 else 0.2)
        if s % 2 == 0:
            freq = marimba_seq[(s // 2) % len(marimba_seq)]
            add_mono(buf, t, synth_pluck(freq, 0.22, 0.25), 0.32, 0.25 * np.sin(s))
        if s % 16 == 0:
            add_mono(buf, t, glass_bell(659.25, 0.7), 0.30, 0.0)
    fo = int(0.35 * SR)
    buf[-fo:] *= np.linspace(1.0, 0.0, fo)[:, None]
    write_wav(os.path.join(OUT_DIR, "beat-swiss.wav"), normalize_peak(buf, 0.80))


def build_glass3d():
    dur = 16.0
    buf = np.zeros((int(SR * dur), 2), dtype=np.float64)
    # Warm minimal dark sub drone
    t_all = np.linspace(0, dur, int(SR * dur), endpoint=False)
    drone = (np.sin(2 * np.pi * 55.0 * t_all) * 0.22 + np.sin(2 * np.pi * 110.0 * t_all) * 0.09) * (0.7 + 0.3 * np.sin(2 * np.pi * 0.25 * t_all))
    buf[:, 0] += drone
    buf[:, 1] += drone
    beat = 0.5
    glass_notes = [523.25, 659.25, 783.99, 987.77, 880.0, 659.25]
    steps = int(dur / (beat / 2))
    for s in range(steps):
        t = s * (beat / 2)
        if s % 4 == 0:
            add_mono(buf, t, kick(0.28, 110.0, 38.0), 0.72, 0.0)
        if s % 2 == 1:
            add_mono(buf, t, woodblock(1900.0, 0.025), 0.16, 0.35 if s % 4 == 1 else -0.35)
        if s % 3 == 0:
            n = glass_notes[(s // 3) % len(glass_notes)]
            add_mono(buf, t, glass_bell(n, 0.85), 0.34, -0.4 if s % 2 == 0 else 0.4)
    for cut in (3.2, 7.2, 11.2):
        add_mono(buf, cut, riser(0.78, int(cut * 17)), 0.32, 0.0)
    fo = int(0.5 * SR)
    buf[-fo:] *= np.linspace(1.0, 0.0, fo)[:, None]
    write_wav(os.path.join(OUT_DIR, "beat-glass3d.wav"), normalize_peak(buf, 0.82))


def build_viral916():
    dur = 12.0
    buf = np.zeros((int(SR * dur), 2), dtype=np.float64)
    beat = 0.375  # 160 BPM high-energy vertical shorts pulse (3.0s = 8 beats exact!)
    steps = int(dur / (beat / 4))
    for s in range(steps):
        t = s * (beat / 4)
        if s % 8 in (0, 6):
            add_mono(buf, t, kick(0.24, 165.0, 42.0), 0.85, 0.0)
        if s % 8 == 4:
            add_mono(buf, t, snare_clap(0.15, seed=s + 5), 0.62, 0.0)
        if s % 2 == 0 or (s % 16 >= 12):
            add_mono(buf, t, hat(0.038, seed=s + 21), 0.28, -0.25 if s % 2 == 0 else 0.25)
        if s % 4 == 0:
            freq = [110.0, 130.81, 146.83, 164.81][(s // 4) % 4]
            add_mono(buf, t, synth_pluck(freq * 2, 0.20, 0.8), 0.32, 0.3 if s % 8 == 0 else -0.3)
    for cut in (2.3, 5.3, 8.3):
        add_mono(buf, cut, riser(0.68, int(cut * 23)), 0.42, 0.0)
    fo = int(0.35 * SR)
    buf[-fo:] *= np.linspace(1.0, 0.0, fo)[:, None]
    write_wav(os.path.join(OUT_DIR, "beat-viral916.wav"), normalize_peak(buf, 0.84))


if __name__ == "__main__":
    build_kinetic()
    build_swiss()
    build_glass3d()
    build_viral916()
    print("ALL_BEATS_READY")
