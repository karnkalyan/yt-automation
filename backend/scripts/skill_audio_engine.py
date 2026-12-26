#!/usr/bin/env python3
"""
Kashtrix Skill-Aware Python Audio Studio Engine (100% Free Local numpy + ffmpeg)
Generates unique skill-matched background music, foley SFX, and balanced broadcast
voice FX (clean EQ, compression, tasteful room/hook-only echo — NEVER muddy!)
for all 72 Kashtrix skills across 10 distinct musical & acoustic profiles.

Usage:
  python skill_audio_engine.py --mode bgm --spec spec.json
  python skill_audio_engine.py --mode voice_fx --in raw.mp3 --out clean.mp3 --profile kinetic_commercial [--hook-echo]
"""
import argparse
import hashlib
import json
import os
import subprocess
import wave
import numpy as np

SR = 44100


# ==============================================================================
# 10 DISTINCT SKILL AUDIO PROFILES (Music Genre, BPM, Voice FX, Echo Policy)
# ==============================================================================
AUDIO_PROFILES = {
    "kinetic_commercial": {
        "label": "Fast Kinetic Commercial Montage",
        "bpm": 128,
        "musicStyle": "128 BPM energetic electronic commercial groove (sidechained kick, clap, 16th hats, bright chord plucks & transition risers)",
        "sfxPalette": ["riser", "sub_impact", "whoosh", "ui_click", "chime"],
        "voiceRate": "+11%",
        "voiceEq": "highpass=f=85,equalizer=f=180:t=q:w=1.2:g=1.5,equalizer=f=3200:t=q:w=1.3:g=2.8,equalizer=f=9000:t=q:w=1.2:g=1.4",
        "compressor": "acompressor=threshold=-16dB:ratio=3.0:attack=6:release=85:makeup=2.2dB",
        "roomFx": "",
        "hookEchoFx": "aecho=0.88:0.84:210|420:0.12|0.05",
        "allowHookEcho": True,
        "bgmGain": 0.22,
    },
    "swiss_editorial": {
        "label": "Zurich Swiss Editorial Pulse",
        "bpm": 116,
        "musicStyle": "116 BPM minimal Zurich motorik pulse (dry woodblock ticks, warm marimba ostinato, clean minimal bass — zero heavy EDM)",
        "sfxPalette": ["ui_click", "paper_swish", "wood_tick", "felt_thump"],
        "voiceRate": "+2%",
        "voiceEq": "highpass=f=90,equalizer=f=240:t=q:w=1.2:g=1.0,equalizer=f=2800:t=q:w=1.3:g=2.0",
        "compressor": "acompressor=threshold=-18dB:ratio=2.4:attack=10:release=110:makeup=1.5dB",
        "roomFx": "",
        "hookEchoFx": "",
        "allowHookEcho": False,
        "bgmGain": 0.22,
    },
    "glass_3d_luxury": {
        "label": "Dark-Field 3D Glass & Titanium Launch",
        "bpm": 110,
        "musicStyle": "110 BPM dark-field minimal electronic (deep warm 808 sub drone, crystalline FM glass bells, precision micro-ticks & shimmer sweeps)",
        "sfxPalette": ["glass_shimmer", "sub_impact", "ui_click", "chime"],
        "voiceRate": "+0%",
        "voiceEq": "highpass=f=80,equalizer=f=160:t=q:w=1.1:g=1.8,equalizer=f=3500:t=q:w=1.4:g=2.0,equalizer=f=10000:t=q:w=1.2:g=1.2",
        "compressor": "acompressor=threshold=-17dB:ratio=2.6:attack=8:release=100:makeup=1.8dB",
        "roomFx": "aecho=0.88:0.88:32|64:0.08|0.03",
        "hookEchoFx": "",
        "allowHookEcho": False,
        "bgmGain": 0.22,
    },
    "indian_mythology": {
        "label": "Indian Classical & Shadow-Puppet Theatre",
        "bpm": 84,
        "musicStyle": "84 BPM Indian classical soundscape (warm Sa-Pa-Sa tanpura drone, gentle dholak/tabla cycle, devotional temple bells & shankh accents)",
        "sfxPalette": ["temple_bell", "conch", "gong", "whoosh"],
        "voiceRate": "-4%",
        "voiceEq": "highpass=f=85,equalizer=f=200:t=q:w=1.2:g=1.8,equalizer=f=2800:t=q:w=1.3:g=2.0",
        "compressor": "acompressor=threshold=-18dB:ratio=2.4:attack=10:release=120:makeup=1.6dB",
        "roomFx": "aecho=0.88:0.86:38|76:0.10|0.04",
        "hookEchoFx": "",
        "allowHookEcho": False,
        "bgmGain": 0.22,
    },
    "horror_suspense": {
        "label": "Psychological Suspense & Thriller",
        "bpm": 64,
        "musicStyle": "64 BPM tense atmospheric underscore (42Hz deep sub-bass hum, minimalist clock ticking, eerie minor swells & strategic silence drops)",
        "sfxPalette": ["clock_tick", "sub_impact", "heartbeat", "stinger"],
        "voiceRate": "-2%",
        "voiceEq": "highpass=f=85,equalizer=f=150:t=q:w=1.2:g=1.6,equalizer=f=3400:t=q:w=1.4:g=2.2",
        "compressor": "acompressor=threshold=-17dB:ratio=2.6:attack=8:release=100:makeup=1.8dB",
        "roomFx": "",
        "hookEchoFx": "",
        "allowHookEcho": False,
        "bgmGain": 0.22,
    },
    "cartoon_2d_playful": {
        "label": "Upbeat 2D Cartoon & Explainer",
        "bpm": 122,
        "musicStyle": "122 BPM playful upbeat groove (bouncy acoustic pizzicato plucks, cheerful marimba melody, crisp wood snaps & comic pops)",
        "sfxPalette": ["comic_pop", "whoosh", "chime", "paper_swish"],
        "voiceRate": "+6%",
        "voiceEq": "highpass=f=95,equalizer=f=3600:t=q:w=1.3:g=2.4,equalizer=f=8500:t=q:w=1.2:g=1.2",
        "compressor": "acompressor=threshold=-17dB:ratio=2.8:attack=6:release=85:makeup=2.0dB",
        "roomFx": "",
        "hookEchoFx": "",
        "allowHookEcho": False,
        "bgmGain": 0.22,
    },
    "viral_shorts_hype": {
        "label": "High-Retention Viral Shorts Pulse",
        "bpm": 142,
        "musicStyle": "142 BPM punchy high-retention vertical pulse (tight 808 kicks, crisp claps, 16th hi-hat rolls, kinetic stabs & fast risers)",
        "sfxPalette": ["riser", "sub_impact", "whoosh", "comic_pop", "ui_click"],
        "voiceRate": "+13%",
        "voiceEq": "highpass=f=90,equalizer=f=180:t=q:w=1.2:g=1.2,equalizer=f=3400:t=q:w=1.3:g=3.0,equalizer=f=9500:t=q:w=1.2:g=1.5",
        "compressor": "acompressor=threshold=-15dB:ratio=3.2:attack=5:release=80:makeup=2.4dB",
        "roomFx": "",
        "hookEchoFx": "aecho=0.90:0.86:180|360:0.10|0.04",
        "allowHookEcho": True,
        "bgmGain": 0.24,
    },
    "fine_art_cinematic": {
        "label": "Organic Fine-Art & Gallery Cinema",
        "bpm": 88,
        "musicStyle": "88 BPM warm organic chamber score (delicate harp/koto plucks, sustained airy harmonic pad, gentle brushed texture & wind chimes)",
        "sfxPalette": ["paper_swish", "chime", "whoosh"],
        "voiceRate": "-3%",
        "voiceEq": "highpass=f=80,equalizer=f=190:t=q:w=1.2:g=1.5,equalizer=f=3000:t=q:w=1.4:g=1.6",
        "compressor": "acompressor=threshold=-19dB:ratio=2.2:attack=12:release=130:makeup=1.4dB",
        "roomFx": "aecho=0.88:0.88:34|68:0.08|0.03",
        "hookEchoFx": "",
        "allowHookEcho": False,
        "bgmGain": 0.36,
    },
    "retro_tech_cyber": {
        "label": "Synthwave & Cyber Telemetry",
        "bpm": 124,
        "musicStyle": "124 BPM retro-tech synthwave arpeggio (pulsing analog bassline, 16th cyber arps, tight gated snare & telemetry pings)",
        "sfxPalette": ["glitch_snap", "ui_click", "riser", "sub_impact"],
        "voiceRate": "+4%",
        "voiceEq": "highpass=f=95,equalizer=f=3200:t=q:w=1.3:g=2.5",
        "compressor": "acompressor=threshold=-16dB:ratio=2.8:attack=6:release=90:makeup=2.0dB",
        "roomFx": "",
        "hookEchoFx": "",
        "allowHookEcho": False,
        "bgmGain": 0.40,
    },
    "documentary_data": {
        "label": "Investigative Documentary & DataViz",
        "bpm": 104,
        "musicStyle": "104 BPM investigative documentary underscore (muted pulse bass, crisp hi-hat ticker grid, subtle minor piano-like motif & sonar pings)",
        "sfxPalette": ["ui_click", "paper_swish", "whoosh", "chime"],
        "voiceRate": "+2%",
        "voiceEq": "highpass=f=85,equalizer=f=200:t=q:w=1.2:g=1.2,equalizer=f=2900:t=q:w=1.3:g=2.2",
        "compressor": "acompressor=threshold=-17dB:ratio=2.5:attack=8:release=105:makeup=1.8dB",
        "roomFx": "",
        "hookEchoFx": "",
        "allowHookEcho": False,
        "bgmGain": 0.36,
    },
}


# ==============================================================================
# INSTRUMENT & FOLEY SYNTHESIZERS (100% Local numpy)
# ==============================================================================
def add_mono(buf, start_sec, sig, gain=1.0, pan=0.0):
    i0 = int(start_sec * SR)
    if i0 < 0 or i0 >= len(buf):
        return
    n = min(len(sig), len(buf) - i0)
    if n <= 0:
        return
    lg = gain * np.cos((pan + 1.0) * np.pi / 4.0)
    rg = gain * np.sin((pan + 1.0) * np.pi / 4.0)
    buf[i0 : i0 + n, 0] += sig[:n] * lg
    buf[i0 : i0 + n, 1] += sig[:n] * rg


def synth_kick(dur=0.22, f0=150.0, f1=42.0):
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    freq = f1 + (f0 - f1) * np.exp(-t * 36.0)
    ph = 2 * np.pi * np.cumsum(freq) / SR
    body = np.sin(ph) * np.exp(-t * 14.0)
    click = np.sin(2 * np.pi * 2100 * t) * np.exp(-t * 190.0) * 0.22
    return np.tanh((body + click) * 1.4)


def synth_clap(dur=0.14, seed=1):
    rng = np.random.default_rng(seed)
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    hp = np.diff(rng.standard_normal(len(t)), prepend=0) * 0.62
    tone = np.sin(2 * np.pi * 215 * t) * np.exp(-t * 40.0) * 0.34
    return hp * np.exp(-t * 27.0) + tone


def synth_hat(dur=0.04, seed=7):
    rng = np.random.default_rng(seed)
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    n = rng.standard_normal(len(t))
    return np.diff(np.diff(n, prepend=0), prepend=0) * 0.32 * np.exp(-t * 92.0)


def synth_pluck(freq, dur=0.28, bright=0.6):
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    s = (
        np.sin(2 * np.pi * freq * t)
        + bright * 0.45 * np.sin(2 * np.pi * freq * 2 * t) * np.exp(-t * 9.5)
        + bright * 0.22 * np.sin(2 * np.pi * freq * 3 * t) * np.exp(-t * 15.0)
    )
    return s * (1 - np.exp(-t * 240.0)) * np.exp(-t * 7.5) * 0.62


def synth_woodblock(freq=720.0, dur=0.065):
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    return (np.sin(2 * np.pi * freq * t) + 0.38 * np.sin(2 * np.pi * freq * 2.4 * t)) * np.exp(-t * 62.0) * 0.65


def synth_glass_bell(freq=660.0, dur=0.95):
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    s = (
        np.sin(2 * np.pi * freq * t)
        + 0.36 * np.sin(2 * np.pi * freq * 2.756 * t) * np.exp(-t * 4.2)
        + 0.16 * np.sin(2 * np.pi * freq * 5.404 * t) * np.exp(-t * 7.8)
    )
    return s * (1 - np.exp(-t * 170.0)) * np.exp(-t * 3.1) * 0.55


def synth_saw_arp(freq, dur=0.14):
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    # Band-limited warm saw approximation
    s = sum((1.0 / k) * np.sin(2 * np.pi * freq * k * t) for k in range(1, 6)) * 0.48
    return s * (1 - np.exp(-t * 280.0)) * np.exp(-t * 14.0)


def synth_tanpura(dur_sec, sa=130.81):
    t = np.linspace(0, dur_sec, int(SR * dur_sec), endpoint=False)
    pa = sa * 1.5
    sa2 = sa * 2.0
    env_lfo = 0.72 + 0.28 * np.sin(2 * np.pi * 0.22 * t)
    s = (
        0.42 * np.sin(2 * np.pi * sa * t)
        + 0.24 * np.sin(2 * np.pi * pa * t) * (0.75 + 0.25 * np.sin(2 * np.pi * 0.31 * t + 1.1))
        + 0.18 * np.sin(2 * np.pi * sa2 * t) * (0.7 + 0.3 * np.sin(2 * np.pi * 0.43 * t + 2.3))
        + 0.08 * np.sin(2 * np.pi * sa * 3.0 * t)
    )
    return s * env_lfo * 0.38


def synth_dholak_hit(dur=0.18, high=False):
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    if high:
        return (np.sin(2 * np.pi * 320 * t) + 0.4 * np.sin(2 * np.pi * 640 * t)) * np.exp(-t * 34.0) * 0.52
    freq = 92.0 + 55.0 * np.exp(-t * 24.0)
    return np.sin(2 * np.pi * np.cumsum(freq) / SR) * np.exp(-t * 14.0) * 0.65


def synth_riser(dur=0.85, seed=31):
    rng = np.random.default_rng(seed)
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    p = t / dur
    sweep = np.sin(2 * np.pi * np.cumsum(140 + 1080 * (p ** 2.1)) / SR) * 0.30
    noise = np.diff(rng.standard_normal(len(t)), prepend=0) * 0.26
    return (sweep + noise) * (p ** 2.2) * 0.65


def synth_whoosh(dur=0.48, seed=17):
    rng = np.random.default_rng(seed)
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    p = t / dur
    env = np.sin(p * np.pi) ** 1.6
    n = np.diff(rng.standard_normal(len(t)), prepend=0) * 0.42
    tone = np.sin(2 * np.pi * np.cumsum(150 + 680 * np.sin(p * np.pi)) / SR) * 0.24
    return (n + tone) * env * 0.68


def synth_sub_impact(dur=0.75):
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    freq = 36.0 + 130.0 * np.exp(-t * 22.0)
    sub = np.sin(2 * np.pi * np.cumsum(freq) / SR) * np.exp(-t * 4.5)
    snap = np.sin(2 * np.pi * 1650 * t) * np.exp(-t * 115.0) * 0.32
    return np.tanh((sub + snap) * 1.35) * 0.80


def generate_skill_bgm_buffer(profile_id, duration_sec, seed_text="kashtrix", scene_cuts=None):
    prof = AUDIO_PROFILES.get(profile_id, AUDIO_PROFILES["kinetic_commercial"])
    dur = max(4.0, float(duration_sec))
    n_samples = int(dur * SR)
    buf = np.zeros((n_samples, 2), dtype=np.float64)
    seed_int = int(hashlib.sha256(f"{profile_id}:{seed_text}".encode("utf-8")).hexdigest()[:8], 16)
    rng = np.random.default_rng(seed_int)

    # Transpose slightly per prompt seed (-2..+3 semitones) so NO two renders sound identical!
    semi = int(rng.integers(-2, 4))
    pitch_mul = 2.0 ** (semi / 12.0)

    bpm = prof["bpm"]
    beat = 60.0 / bpm
    step = beat / 4.0
    total_steps = int(dur / step)
    cuts = [float(c) for c in (scene_cuts or []) if 0.5 < float(c) < dur - 0.5]

    if profile_id in ("kinetic_commercial", "viral_shorts_hype"):
        chords = [
            [220.0, 261.63, 329.63, 392.0],
            [174.61, 220.0, 261.63, 329.63],
            [196.0, 246.94, 293.66, 392.0],
            [164.81, 196.0, 246.94, 329.63],
        ]
        bass = [55.0, 43.65, 49.0, 41.2]
        is_hype = profile_id == "viral_shorts_hype"
        for s in range(total_steps):
            t = s * step
            bar = (s // 16) % 4
            if (s % 4 == 0) or (is_hype and s % 16 in (6, 14)):
                add_mono(buf, t, synth_kick(0.22, 160 if is_hype else 148, 42), 0.70, 0.0)
            if s % 8 == 4:
                add_mono(buf, t, synth_clap(0.14, seed_int + s), 0.44, 0.05)
            if s % 2 == 1 or (is_hype and s % 16 >= 12):
                add_mono(buf, t, synth_hat(0.04, seed_int + s + 11), 0.24, -0.25 if s % 2 == 1 else 0.25)
            if s % 4 in (0, 2):
                add_mono(buf, t, synth_pluck(bass[bar] * pitch_mul * (2 if s % 8 == 6 else 1), 0.22, 0.4), 0.48, 0.0)
            if s % 4 == 0 or s % 16 in (6, 10, 14):
                note = chords[bar][(s // 2) % 4] * pitch_mul
                add_mono(buf, t, synth_pluck(note, 0.26, 0.78), 0.25, -0.3 if s % 2 == 0 else 0.3)
        for c in cuts:
            add_mono(buf, max(0, c - 0.85), synth_riser(0.82, seed_int + int(c * 10)), 0.36, 0.0)
            add_mono(buf, c, synth_sub_impact(0.65), 0.55, 0.0)

    elif profile_id == "swiss_editorial":
        seq = [329.63, 392.0, 440.0, 523.25, 440.0, 392.0, 293.66, 329.63]
        for s in range(total_steps):
            t = s * step
            if s % 4 == 0:
                add_mono(buf, t, synth_kick(0.15, 115.0, 48.0), 0.52, 0.0)
            if s % 4 == 2:
                add_mono(buf, t, synth_woodblock((740 if s % 8 == 2 else 600) * pitch_mul), 0.36, -0.22 if s % 8 == 2 else 0.22)
            if s % 2 == 0:
                add_mono(buf, t, synth_pluck(seq[(s // 2) % len(seq)] * pitch_mul, 0.20, 0.22), 0.30, 0.24 * np.sin(s))
            if s % 16 == 0:
                add_mono(buf, t, synth_glass_bell(659.25 * pitch_mul, 0.65), 0.22, 0.0)

    elif profile_id == "glass_3d_luxury":
        t_all = np.linspace(0, dur, n_samples, endpoint=False)
        sub_f = 55.0 * pitch_mul
        drone = (np.sin(2 * np.pi * sub_f * t_all) * 0.22 + np.sin(2 * np.pi * sub_f * 2 * t_all) * 0.08) * (0.7 + 0.3 * np.sin(2 * np.pi * 0.22 * t_all))
        buf[:, 0] += drone
        buf[:, 1] += drone
        bells = [523.25, 659.25, 783.99, 987.77, 880.0, 659.25]
        for s in range(total_steps):
            t = s * step
            if s % 8 == 0:
                add_mono(buf, t, synth_kick(0.28, 108.0, 38.0), 0.60, 0.0)
            if s % 4 == 2:
                add_mono(buf, t, synth_woodblock(1950.0, 0.025), 0.14, 0.35 if s % 8 == 2 else -0.35)
            if s % 6 == 0:
                add_mono(buf, t, synth_glass_bell(bells[(s // 6) % len(bells)] * pitch_mul, 0.9), 0.32, -0.38 if s % 12 == 0 else 0.38)
        for c in cuts:
            add_mono(buf, max(0, c - 0.5), synth_whoosh(0.55, seed_int + int(c * 7)), 0.34, 0.0)

    elif profile_id == "indian_mythology":
        tanp = synth_tanpura(dur, sa=130.81 * pitch_mul)
        buf[:, 0] += tanp
        buf[:, 1] += tanp * 0.96
        # Gentle 8-beat kaherwa dholak rhythm + occasional temple bell
        for s in range(total_steps):
            t = s * step
            m = s % 16
            if m in (0, 6):
                add_mono(buf, t, synth_dholak_hit(0.18, high=False), 0.42, -0.15)
            elif m in (4, 12, 14):
                add_mono(buf, t, synth_dholak_hit(0.11, high=True), 0.32, 0.2)
            if s % 32 == 0:
                add_mono(buf, t, synth_glass_bell(523.25 * pitch_mul, 1.3), 0.28, 0.15)
        for c in cuts:
            add_mono(buf, c, synth_glass_bell(659.25 * pitch_mul, 1.1), 0.30, 0.0)

    elif profile_id == "horror_suspense":
        t_all = np.linspace(0, dur, n_samples, endpoint=False)
        drone = (np.sin(2 * np.pi * 42.0 * t_all) * 0.28 + np.sin(2 * np.pi * 63.0 * t_all) * 0.10) * (0.65 + 0.35 * np.sin(2 * np.pi * 0.14 * t_all))
        buf[:, 0] += drone
        buf[:, 1] += drone
        for s in range(total_steps):
            t = s * step
            # Eerie minimalist clock ticking + rare dissonant bowed bell
            if s % 4 == 0:
                add_mono(buf, t, synth_woodblock(1420.0 if s % 8 == 0 else 1180.0, 0.03), 0.30, -0.18 if s % 8 == 0 else 0.18)
            if s % 24 == 12:
                add_mono(buf, t, synth_glass_bell(233.08 * pitch_mul, 1.4), 0.24, 0.3)
        for c in cuts:
            add_mono(buf, c, synth_sub_impact(0.9), 0.58, 0.0)

    elif profile_id == "cartoon_2d_playful":
        mel = [261.63, 329.63, 392.0, 523.25, 392.0, 329.63, 293.66, 392.0]
        bass = [130.81, 146.83, 164.81, 196.0]
        for s in range(total_steps):
            t = s * step
            if s % 4 == 0:
                add_mono(buf, t, synth_pluck(bass[(s // 4) % 4] * pitch_mul, 0.22, 0.3), 0.52, -0.1)
            if s % 4 == 2:
                add_mono(buf, t, synth_woodblock(880.0, 0.045), 0.28, 0.25)
            if s % 2 == 0:
                add_mono(buf, t, synth_pluck(mel[(s // 2) % len(mel)] * pitch_mul, 0.18, 0.65), 0.32, 0.2 * np.sin(s))
        for c in cuts:
            add_mono(buf, c, synth_whoosh(0.32, seed_int + int(c * 13)), 0.38, 0.0)

    elif profile_id == "fine_art_cinematic":
        t_all = np.linspace(0, dur, n_samples, endpoint=False)
        pad = (np.sin(2 * np.pi * 174.61 * pitch_mul * t_all) * 0.14 + np.sin(2 * np.pi * 261.63 * pitch_mul * t_all) * 0.10) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.18 * t_all))
        buf[:, 0] += pad
        buf[:, 1] += pad
        harp = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25]
        for s in range(total_steps):
            t = s * step
            if s % 3 == 0:
                note = harp[(s // 3 + int(rng.integers(0, 2))) % len(harp)] * pitch_mul
                add_mono(buf, t, synth_pluck(note, 0.65, 0.35), 0.26, -0.35 if s % 6 == 0 else 0.35)
            if s % 16 == 0:
                add_mono(buf, t, synth_glass_bell(523.25 * pitch_mul, 1.2), 0.22, 0.0)

    elif profile_id == "retro_tech_cyber":
        arp = [220.0, 261.63, 329.63, 440.0, 329.63, 261.63, 196.0, 329.63]
        for s in range(total_steps):
            t = s * step
            if s % 4 == 0:
                add_mono(buf, t, synth_kick(0.20, 145.0, 44.0), 0.66, 0.0)
            if s % 8 == 4:
                add_mono(buf, t, synth_clap(0.16, seed_int + s), 0.45, 0.0)
            if s % 2 == 0:
                add_mono(buf, t, synth_saw_arp(55.0 * pitch_mul * (2 if s % 4 == 2 else 1), 0.14), 0.42, 0.0)
            add_mono(buf, t, synth_saw_arp(arp[s % len(arp)] * pitch_mul, 0.11), 0.20, -0.32 if s % 2 == 0 else 0.32)

    else:  # documentary_data
        motif = [220.0, 246.94, 261.63, 329.63, 261.63, 246.94]
        for s in range(total_steps):
            t = s * step
            if s % 8 == 0:
                add_mono(buf, t, synth_kick(0.18, 105.0, 44.0), 0.50, 0.0)
            if s % 2 == 1:
                add_mono(buf, t, synth_hat(0.032, seed_int + s), 0.16, 0.2 if s % 4 == 1 else -0.2)
            if s % 4 == 0:
                add_mono(buf, t, synth_pluck(motif[(s // 4) % len(motif)] * pitch_mul, 0.42, 0.30), 0.34, -0.2 if s % 8 == 0 else 0.2)
            if s % 16 == 0:
                add_mono(buf, t, synth_pluck(55.0 * pitch_mul, 0.6, 0.2), 0.44, 0.0)

    # Smooth fade in/out
    fi = min(int(0.4 * SR), n_samples // 4)
    fo = min(int(0.8 * SR), n_samples // 3)
    buf[:fi] *= np.linspace(0.0, 1.0, fi)[:, None]
    buf[-fo:] *= np.linspace(1.0, 0.0, fo)[:, None]

    # Normalize cleanly to target headroom
    peak = np.max(np.abs(buf)) + 1e-9
    buf = buf * (0.78 / peak)
    return buf


def save_mp3_from_stereo(buf, out_mp3):
    wav_tmp = out_mp3 + ".tmp.wav"
    pcm = (np.clip(buf, -0.96, 0.96) * 32767.0).astype(np.int16)
    with wave.open(wav_tmp, "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())
    subprocess.run(
        ["ffmpeg", "-y", "-v", "error", "-i", wav_tmp, "-ar", str(SR), "-ac", "2", "-c:a", "libmp3lame", "-b:a", "160k", out_mp3],
        check=True,
    )
    if os.path.exists(wav_tmp):
        os.remove(wav_tmp)


def apply_voice_fx(in_path, out_path, profile_id, hook_echo=False, bold_override=False):
    prof = AUDIO_PROFILES.get(profile_id, AUDIO_PROFILES["kinetic_commercial"])
    filters = [
        "silenceremove=start_periods=1:start_silence=0.04:start_threshold=-44dB",
        prof["voiceEq"],
        prof["compressor"],
    ]
    if prof.get("roomFx"):
        filters.append(prof["roomFx"])
    if (hook_echo or bold_override) and prof.get("allowHookEcho") and prof.get("hookEchoFx"):
        filters.append(prof["hookEchoFx"])
    filters.append("alimiter=limit=0.92")

    subprocess.run(
        [
            "ffmpeg", "-y", "-v", "error",
            "-i", in_path,
            "-af", ",".join(f for f in filters if f),
            "-ar", str(SR), "-ac", "2", "-c:a", "libmp3lame", "-b:a", "160k",
            out_path,
        ],
        check=True,
    )


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--mode", required=True, choices=["bgm", "voice_fx", "list_profiles"])
    ap.add_argument("--spec", default="")
    ap.add_argument("--in", dest="in_file", default="")
    ap.add_argument("--out", dest="out_file", default="")
    ap.add_argument("--profile", default="kinetic_commercial")
    ap.add_argument("--hook-echo", action="store_true")
    ap.add_argument("--bold", action="store_true")
    args = ap.parse_args()

    if args.mode == "list_profiles":
        print(json.dumps(AUDIO_PROFILES, indent=2))
        return

    if args.mode == "voice_fx":
        apply_voice_fx(args.in_file, args.out_file, args.profile, hook_echo=args.hook_echo, bold_override=args.bold)
        print(f"VOICE_FX_OK:{args.profile}")
        return

    if args.mode == "bgm":
        with open(args.spec, "r", encoding="utf-8-sig") as f:
            spec = json.load(f)
        profile_id = spec.get("profile", "kinetic_commercial")
        duration_sec = float(spec.get("durationSec", 35.0))
        seed_text = str(spec.get("seedText", "kashtrix"))
        scene_cuts = spec.get("sceneCuts", [])
        out_bgm = spec["outBgmPath"]
        os.makedirs(os.path.dirname(out_bgm), exist_ok=True)
        buf = generate_skill_bgm_buffer(profile_id, duration_sec, seed_text=seed_text, scene_cuts=scene_cuts)
        save_mp3_from_stereo(buf, out_bgm)
        print(f"BGM_OK:{profile_id}:{duration_sec:.2f}s")


if __name__ == "__main__":
    main()
