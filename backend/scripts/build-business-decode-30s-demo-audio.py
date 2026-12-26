#!/usr/bin/env python3
"""
Business Decode — 30-Second Documentary Animation System Demo Audio
- EXACTLY 30.00 seconds @ 44.1 kHz stereo
- Calm, clear, authoritative international English narrator: en-US-BrianMultilingualNeural (RATE="-4%")
- DRY studio condenser vocal chain (zero echo, zero bathroom reverb!)
- Subtle corporate-documentary underscore + factory click/gear/whoosh/graph-sweep SFX
- Writes master_audio.wav (30.00s) + timeline.json
"""
import asyncio
import json
import os
import subprocess
import wave
import edge_tts
import numpy as np

BACKEND_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

SR = 44100
TOTAL_DUR = 30.00
WORK_DIR = os.path.join(BACKEND_ROOT, "uploads", "shorts", "business-decode-30s-demo")
AUDIO_DIR = os.path.join(WORK_DIR, "audio")
os.makedirs(AUDIO_DIR, exist_ok=True)

VOICE = "en-US-BrianMultilingualNeural"
RATE = "-4%"
PITCH = "-1Hz"

SHOTS = [
    {
        "id": "shot_01",
        "start": 0.0,
        "end": 7.0,
        "title": "Office Strategy & Blueprint",
        "narration": "Behind every billion-dollar brand is a repeatable system — designed in the boardroom before a single unit ships.",
        "subtitle": "Behind every billion-dollar brand is a repeatable system.",
        "sfx": ["click", "whoosh"],
    },
    {
        "id": "shot_02",
        "start": 7.0,
        "end": 15.0,
        "title": "Automated Factory Floor",
        "narration": "Inside the factory, standardized production turns raw materials into consistent products at massive scale.",
        "subtitle": "Standardized production turns raw materials into scale.",
        "sfx": ["click", "machine", "whoosh"],
    },
    {
        "id": "shot_03",
        "start": 15.0,
        "end": 22.0,
        "title": "Global Supply Chain & Map",
        "narration": "Logistics networks connect suppliers, warehouses, and retail stores across continents in real time.",
        "subtitle": "Logistics connect suppliers and stores across continents.",
        "sfx": ["graph", "whoosh"],
    },
    {
        "id": "shot_04",
        "start": 22.0,
        "end": 30.0,
        "title": "Revenue Growth & Business Decode",
        "narration": "That efficiency shows up right where it matters most: steady revenue growth. Welcome to Business Decode.",
        "subtitle": "Efficiency compounds into steady revenue growth. Welcome to Business Decode.",
        "sfx": ["graph", "impact"],
    },
]


async def synth_all():
    voice_plan = [VOICE, VOICE, VOICE, "en-US-AndrewMultilingualNeural"]
    for sh in SHOTS:
        raw_mp3 = os.path.join(AUDIO_DIR, f"{sh['id']}_raw.mp3")
        if os.path.exists(raw_mp3) and os.path.getsize(raw_mp3) > 5000:
            print(f"TTS cached: {sh['id']}", flush=True)
            continue
        last_err = None
        for attempt, v in enumerate(voice_plan):
            try:
                comm = edge_tts.Communicate(sh["narration"], v, rate=RATE, pitch=PITCH)
                await comm.save(raw_mp3)
                if os.path.exists(raw_mp3) and os.path.getsize(raw_mp3) > 4000:
                    print(f"TTS ok: {sh['id']} ({v})", flush=True)
                    last_err = None
                    break
            except Exception as exc:
                last_err = exc
                print(f"TTS retry {attempt+1} {sh['id']}: {exc}", flush=True)
                await asyncio.sleep(1.2)
        if last_err is not None:
            raise last_err


def process_voice(sh):
    raw_mp3 = os.path.join(AUDIO_DIR, f"{sh['id']}_raw.mp3")
    dry_wav = os.path.join(AUDIO_DIR, f"{sh['id']}_dry.wav")
    af = [
        "silenceremove=start_periods=1:start_silence=0.03:start_threshold=-45dB:stop_periods=-1:stop_duration=0.30:stop_threshold=-45dB",
        "highpass=f=85",
        "equalizer=f=240:t=q:w=1.4:g=-1.2",
        "equalizer=f=3200:t=q:w=1.4:g=2.2",
        "equalizer=f=9000:t=q:w=1.2:g=1.0",
        "acompressor=threshold=-18dB:ratio=2.4:attack=10:release=115:makeup=2.2dB",
        "alimiter=limit=0.92",
    ]
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", raw_mp3, "-af", ",".join(af), "-ar", str(SR), "-ac", "2", "-c:a", "pcm_s16le", dry_wav], check=True)
    with wave.open(dry_wav, "rb") as wf:
        frames = wf.getnframes()
        pcm = np.frombuffer(wf.readframes(frames), dtype=np.int16).astype(np.float64).reshape(-1, 2) / 32768.0
    return pcm, frames / SR


def add_stereo(buf, start_sec, sig, gain=1.0, pan=0.0):
    i0 = int(start_sec * SR)
    if i0 < 0 or i0 >= len(buf):
        return
    n = min(len(sig), len(buf) - i0)
    if n <= 0:
        return
    if sig.ndim == 1:
        lg = gain * np.cos((pan + 1.0) * np.pi / 4.0)
        rg = gain * np.sin((pan + 1.0) * np.pi / 4.0)
        buf[i0 : i0 + n, 0] += sig[:n] * lg
        buf[i0 : i0 + n, 1] += sig[:n] * rg
    else:
        buf[i0 : i0 + n] += sig[:n] * gain


def warm_pad(freqs, dur=3.8):
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    env = np.sin(np.pi * t / dur) ** 0.8
    l = sum(np.sin(2 * np.pi * f * 0.999 * t) for f in freqs) / len(freqs)
    r = sum(np.sin(2 * np.pi * f * 1.001 * t) for f in freqs) / len(freqs)
    return np.stack([l, r], axis=1) * env[:, None] * 0.30


def pluck(freq, dur=0.5):
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    return (np.sin(2 * np.pi * freq * t) + 0.25 * np.sin(2 * np.pi * freq * 2 * t) * np.exp(-t * 8)) * (1 - np.exp(-t * 180)) * np.exp(-t * 4.5) * 0.28


def sfx_whoosh(dur=0.40, seed=5):
    rng = np.random.default_rng(seed)
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    env = np.sin(np.pi * t / dur) ** 1.8
    sm = np.convolve(rng.standard_normal(len(t)), np.ones(16) / 16, mode="same")
    return np.diff(sm, prepend=0) * 1.7 * env * 0.38


def sfx_click(freq=1400, dur=0.045):
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    return np.sin(2 * np.pi * freq * t) * np.exp(-t * 130) * 0.25


def sfx_graph(dur=0.55):
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    p = t / dur
    return np.sin(2 * np.pi * np.cumsum(480 + 520 * p) / SR) * np.sin(p * np.pi) * 0.20


def sfx_impact(dur=0.65):
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    return np.tanh(np.sin(2 * np.pi * np.cumsum(38 + 80 * np.exp(-t * 18)) / SR) * np.exp(-t * 4.8) * 1.2) * 0.56


def moving_avg(x, win):
    cs = np.cumsum(np.insert(x, 0, 0.0))
    out = np.empty_like(x)
    half = win // 2
    hi = np.minimum(len(x), np.arange(len(x)) + half + 1)
    lo = np.maximum(0, np.arange(len(x)) - half)
    out[:] = (cs[hi] - cs[lo]) / np.maximum(1, hi - lo)
    return out


def main():
    asyncio.run(synth_all())

    n = int(TOTAL_DUR * SR)
    voice_bus = np.zeros((n, 2), dtype=np.float64)
    music_bus = np.zeros((n, 2), dtype=np.float64)
    sfx_bus = np.zeros((n, 2), dtype=np.float64)

    out_shots = []
    for i, sh in enumerate(SHOTS):
        pcm, dur = process_voice(sh)
        v_start = round(sh["start"] + 0.25, 3)
        add_stereo(voice_bus, v_start, pcm, gain=1.02)
        out_shots.append({
            **sh,
            "duration": sh["end"] - sh["start"],
            "voiceStart": v_start,
            "voiceEnd": round(min(sh["end"] - 0.1, v_start + dur), 3),
            "voiceDuration": round(dur, 3),
        })
        print(f"  {sh['id']}: {sh['start']:04.1f}–{sh['end']:04.1f}s | voice {dur:.2f}s")

    # Warm upbeat corporate-explainer underscore (96 BPM: Cmaj7 -> Am7 -> Fmaj7 -> G6)
    beat = 60.0 / 96.0
    bar = beat * 4
    chords = [
        [261.63, 329.63, 392.00, 493.88],
        [220.00, 261.63, 329.63, 392.00],
        [174.61, 220.00, 261.63, 329.63],
        [196.00, 246.94, 293.66, 392.00],
    ]
    t, idx = 0.0, 0
    while t < TOTAL_DUR - 0.5:
        c = chords[idx % 4]
        add_stereo(music_bus, t, warm_pad(c, dur=bar * 1.15), 0.36)
        for b in range(4):
            bt = t + b * beat
            if bt < TOTAL_DUR - 0.5:
                add_stereo(music_bus, bt, pluck(c[b % len(c)] * 2, 0.45), 0.18, -0.2 if b % 2 == 0 else 0.2)
        t += bar
        idx += 1

    # Synced foley SFX
    for i, sh in enumerate(SHOTS):
        st = sh["start"]
        if i > 0:
            add_stereo(sfx_bus, st - 0.16, sfx_whoosh(0.38, 10 + i), 0.44, 0.15 if i % 2 == 0 else -0.15)
        if "click" in sh["sfx"]:
            add_stereo(sfx_bus, st + 0.9, sfx_click(), 0.24, -0.12)
        if "machine" in sh["sfx"]:
            for k in range(4):
                add_stereo(sfx_bus, st + 1.2 + k * 1.4, sfx_click(680, 0.06), 0.22, 0.2)
        if "graph" in sh["sfx"]:
            add_stereo(sfx_bus, st + 1.3, sfx_graph(), 0.28, 0.0)
        if "impact" in sh["sfx"]:
            add_stereo(sfx_bus, st + 4.8, sfx_impact(), 0.46, 0.0)

    venv = moving_avg(np.max(np.abs(voice_bus), axis=1), int(0.24 * SR))
    mask = np.clip((venv - 0.012) / 0.045, 0.0, 1.0)
    music_ducked = music_bus * (0.58 - 0.38 * mask)[:, None]
    fi, fo = int(0.3 * SR), int(1.0 * SR)
    music_ducked[:fi] *= np.linspace(0, 1, fi)[:, None]
    music_ducked[-fo:] *= np.linspace(1, 0, fo)[:, None]
    sfx_bus[-fo:] *= np.linspace(1, 0, fo)[:, None]

    master = np.tanh((voice_bus * 1.06 + music_ducked * 0.45 + sfx_bus * 0.35) * 1.03) * 0.90
    master_wav = os.path.join(WORK_DIR, "master_audio.wav")
    with wave.open(master_wav, "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes((np.clip(master, -0.96, 0.96) * 32767.0).astype(np.int16).tobytes())

    with open(os.path.join(WORK_DIR, "timeline.json"), "w", encoding="utf-8") as f:
        json.dump({"title": "Business Decode — 30-Second Documentary Animation System Demo", "totalDuration": TOTAL_DUR, "fps": 30, "totalFrames": 900, "shots": out_shots}, f, indent=2)

    print(f"DEMO_30S_AUDIO_OK -> {master_wav} (30.00s exact)")


if __name__ == "__main__":
    main()
