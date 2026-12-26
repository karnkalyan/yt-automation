#!/usr/bin/env python3
"""
Business Decode v2 — Slower, Natural Documentary Explainer Audio Engine
- Completely fresh calm explainer pacing: RATE = "-7%" (NO rushed tempo speedup!)
- Tighter, punchier documentary narration so EVERY line breathes naturally inside its exact slot
- DRY, warm condenser-mic narration (zero bathroom echo/reverb!)
- Subtle warm documentary underscore (felt piano + cello-like pad) + clean foley SFX
- Output: backend/uploads/shorts/business-decode-mcd-v2/master_audio.wav (EXACT ~120s — NO cramped clipping!)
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
WORK_DIR = os.path.join(BACKEND_ROOT, "uploads", "shorts", "business-decode-mcd-v2")
AUDIO_DIR = os.path.join(WORK_DIR, "audio")
os.makedirs(AUDIO_DIR, exist_ok=True)

VOICE = "en-US-BrianMultilingualNeural"
RATE = "-6%"   # Calm, clear, easy-to-follow documentary explainer pace!
PITCH = "-1Hz"

# Concise, powerful documentary lines sized generously so zero fast-forwarding ever happens!
SCENES = [
    {
        "id": "scene_01",
        "title": "The Real Estate Hook",
        "narration": "Most people think McDonald's makes its money selling burgers. But the truth is far bigger: it's a real estate empire.",
        "subtitle": "Most people think McDonald's sells burgers. Actually, it's a real estate empire.",
        "sfx": ["impact"],
        "padAfter": 1.0,
    },
    {
        "id": "scene_02",
        "title": "Origin Story (1940–1955)",
        "narration": "In 1940, the McDonald brothers built a super-fast drive-in kitchen. In 1954, Ray Kroc saw a blueprint that could scale nationwide.",
        "subtitle": "1940: McDonald brothers perfected speed. 1954: Ray Kroc saw nationwide scale.",
        "sfx": ["click"],
        "padAfter": 0.9,
    },
    {
        "id": "scene_03",
        "title": "The Franchise Model",
        "narration": "Instead of building every store alone, Kroc licensed the brand. Today, franchisees run 95 percent of all 43,477 restaurants.",
        "subtitle": "Franchisees fund and operate ~95% of McDonald's 43,477 global restaurants.",
        "sfx": ["coins"],
        "padAfter": 0.9,
    },
    {
        "id": "scene_04",
        "title": "The 1956 Real Estate Shift",
        "narration": "Slim royalties couldn't fund rapid growth. So in 1956, CFO Harry Sonneborn bought prime corner land and leased it back to franchisees.",
        "subtitle": "1956: CFO Harry Sonneborn bought prime corner land and leased it to franchisees.",
        "sfx": ["impact", "click"],
        "padAfter": 1.0,
    },
    {
        "id": "scene_05",
        "title": "Follow the Money",
        "narration": "Customers pay the store. Franchisees pay food, staff, and royalties — plus rent. In 2024, rent alone brought in 10 billion dollars.",
        "subtitle": "2024 Franchised Revenue: $15.72B — including $10.02B from rent alone.",
        "sfx": ["register", "coins"],
        "padAfter": 1.0,
    },
    {
        "id": "scene_06",
        "title": "Store Operations & Risk",
        "narration": "Running a kitchen has razor-thin margins. So McDonald's keeps just 2,168 company stores as labs — while franchisees run 41,309.",
        "subtitle": "2,168 company-operated labs test systems. 41,309 franchised stores run daily ops.",
        "sfx": ["click"],
        "padAfter": 0.9,
    },
    {
        "id": "scene_07",
        "title": "Global Expansion Strategy",
        "narration": "Across more than 100 markets, McDonald's blends local menus with one strict rule: own or control the best corners in every city.",
        "subtitle": "Local menus + prime high-traffic sites drive growth across 100+ markets.",
        "sfx": ["graph"],
        "padAfter": 0.9,
    },
    {
        "id": "scene_08",
        "title": "The 2024 Financial Proof",
        "narration": "Of 25.9 billion dollars in 2024 revenue, over 60 percent came from franchised stores — with rent rising naturally alongside menu prices.",
        "subtitle": "2024 Total Revenue: $25.92B. Over 60% comes from high-margin franchised revenue.",
        "sfx": ["graph", "impact"],
        "padAfter": 1.0,
    },
    {
        "id": "scene_09",
        "title": "The Core Business Lesson",
        "narration": "Here's the lesson. Great products attract the crowd, but owning the system and scarce land builds lasting wealth.",
        "subtitle": "Products attract the crowd. Owning the system and land builds lasting wealth.",
        "sfx": ["impact"],
        "padAfter": 1.0,
    },
    {
        "id": "scene_10",
        "title": "Channel Outro",
        "narration": "Subscribe to Business Decode for more stories behind the world's smartest businesses.",
        "subtitle": "Subscribe to Business Decode for Episode 02.",
        "sfx": ["click"],
        "padAfter": 1.6,
    },
]


async def synth_all():
    voice_plan = [VOICE, VOICE, VOICE, "en-US-AndrewMultilingualNeural", "en-US-EricNeural"]
    for sc in SCENES:
        raw_mp3 = os.path.join(AUDIO_DIR, f"{sc['id']}_raw.mp3")
        if os.path.exists(raw_mp3) and os.path.getsize(raw_mp3) > 5000:
            print(f"TTS cached: {sc['id']}", flush=True)
            continue
        last_err = None
        for attempt, v in enumerate(voice_plan):
            try:
                comm = edge_tts.Communicate(sc["narration"], v, rate=RATE, pitch=PITCH)
                await comm.save(raw_mp3)
                if os.path.exists(raw_mp3) and os.path.getsize(raw_mp3) > 4000:
                    print(f"TTS ok: {sc['id']} ({v})", flush=True)
                    last_err = None
                    break
            except Exception as exc:
                last_err = exc
                print(f"TTS retry {attempt+1} {sc['id']}: {exc}", flush=True)
                await asyncio.sleep(1.5)
        if last_err is not None:
            raise last_err


def process_voice(sc):
    raw_mp3 = os.path.join(AUDIO_DIR, f"{sc['id']}_raw.mp3")
    dry_wav = os.path.join(AUDIO_DIR, f"{sc['id']}_dry.wav")
    # DRY, natural documentary condenser mix — ZERO atempo speedup, ZERO echo!
    af = [
        "silenceremove=start_periods=1:start_silence=0.04:start_threshold=-45dB:stop_periods=-1:stop_duration=0.36:stop_threshold=-45dB",
        "highpass=f=80",
        "equalizer=f=220:t=q:w=1.3:g=-1.2",
        "equalizer=f=3100:t=q:w=1.4:g=2.1",
        "equalizer=f=8800:t=q:w=1.2:g=1.0",
        "acompressor=threshold=-18dB:ratio=2.4:attack=10:release=120:makeup=2.2dB",
        "alimiter=limit=0.92",
    ]
    subprocess.run(
        ["ffmpeg", "-y", "-v", "error", "-i", raw_mp3, "-af", ",".join(af), "-ar", str(SR), "-ac", "2", "-c:a", "pcm_s16le", dry_wav],
        check=True,
    )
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


def warm_pad(freqs, dur=4.5):
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    env = np.sin(np.pi * t / dur) ** 0.78
    l = sum(np.sin(2 * np.pi * f * 0.999 * t) for f in freqs) / len(freqs)
    r = sum(np.sin(2 * np.pi * f * 1.001 * t) for f in freqs) / len(freqs)
    return np.stack([l, r], axis=1) * env[:, None] * 0.28


def felt_piano(freq, dur=1.4):
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    env = (1 - np.exp(-t * 140)) * np.exp(-t * 3.1)
    return (np.sin(2 * np.pi * freq * t) + 0.2 * np.sin(2 * np.pi * freq * 2 * t) * np.exp(-t * 6)) * env * 0.24


def sfx_whoosh(dur=0.44, seed=7):
    rng = np.random.default_rng(seed)
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    env = np.sin(np.pi * t / dur) ** 1.8
    smooth = np.convolve(rng.standard_normal(len(t)), np.ones(18) / 18, mode="same")
    return np.diff(smooth, prepend=0) * 1.6 * env * 0.36


def sfx_impact(dur=0.72):
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    freq = 36.0 + 78.0 * np.exp(-t * 16.0)
    return np.tanh(np.sin(2 * np.pi * np.cumsum(freq) / SR) * np.exp(-t * 4.5) * 1.2) * 0.58


def sfx_register(dur=0.68):
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    bell = (np.sin(2 * np.pi * 2093 * t) + 0.5 * np.sin(2 * np.pi * 3136 * t)) * np.exp(-t * 5.8)
    click = np.sin(2 * np.pi * 900 * t) * np.exp(-t * 140) * 0.45
    return (bell * 0.42 + click * 0.30) * (1 - np.exp(-t * 300))


def sfx_coin(freq=2500, dur=0.32):
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    return (np.sin(2 * np.pi * freq * t) + 0.35 * np.sin(2 * np.pi * freq * 1.98 * t)) * np.exp(-t * 11.5) * 0.26


def sfx_click(freq=1350, dur=0.05):
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    return np.sin(2 * np.pi * freq * t) * np.exp(-t * 120) * 0.24


def sfx_graph(dur=0.58):
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    p = t / dur
    return np.sin(2 * np.pi * np.cumsum(420 + 540 * p) / SR) * np.sin(p * np.pi) * 0.18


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

    entries = []
    clips = []
    cursor = 0.55

    for idx, sc in enumerate(SCENES):
        pcm, dur = process_voice(sc)
        v_start = round(cursor, 3)
        v_end = round(cursor + dur, 3)
        sc_start = 0.0 if idx == 0 else round(v_start - 0.38, 3)
        cursor = v_end + sc["padAfter"]
        entries.append({
            "id": sc["id"],
            "index": idx,
            "title": sc["title"],
            "narration": sc["narration"],
            "subtitle": sc["subtitle"],
            "sfx": sc["sfx"],
            "voiceStart": v_start,
            "voiceEnd": v_end,
            "voiceDuration": round(dur, 3),
            "sceneStart": sc_start,
        })
        clips.append((v_start, pcm))

    total_dur = round(cursor + 0.6, 2)
    for i, e in enumerate(entries):
        e["sceneEnd"] = entries[i + 1]["sceneStart"] if i < len(entries) - 1 else total_dur
        e["duration"] = round(e["sceneEnd"] - e["sceneStart"], 3)

    print(f"Business Decode v2 NATURAL EXPLAINER DURATION: {total_dur:.2f}s (ZERO speedup!)")
    for e in entries:
        print(f"  {e['id']} ({e['title']}): {e['sceneStart']:.2f}–{e['sceneEnd']:.2f}s ({e['duration']:.2f}s) | voice {e['voiceDuration']:.2f}s")

    n = int(total_dur * SR)
    voice_bus = np.zeros((n, 2), dtype=np.float64)
    music_bus = np.zeros((n, 2), dtype=np.float64)
    sfx_bus = np.zeros((n, 2), dtype=np.float64)

    for st, pcm in clips:
        add_stereo(voice_bus, st, pcm, gain=1.02)

    # Warm investigative documentary underscore (Am9 -> Fmaj7 -> Dm9 -> Em7, slow 88 BPM)
    beat = 60.0 / 88.0
    bar_dur = beat * 4
    chords = [
        [220.00, 261.63, 329.63, 392.00],  # Am7
        [174.61, 220.00, 261.63, 329.63],  # Fmaj7
        [146.83, 220.00, 261.63, 349.23],  # Dm7
        [164.81, 246.94, 293.66, 392.00],  # Em7
    ]
    t = 0.0
    bar = 0
    while t < total_dur - 0.6:
        c = chords[bar % 4]
        add_stereo(music_bus, t, warm_pad(c, dur=bar_dur * 1.18), 0.36)
        for b in range(2):
            bt = t + b * beat * 2
            if bt < total_dur - 0.6:
                add_stereo(music_bus, bt, felt_piano(c[b % len(c)] * 2, 1.45), 0.16, -0.22 if b == 0 else 0.22)
        t += bar_dur
        bar += 1

    # Synced foley SFX
    for i, e in enumerate(entries):
        st = e["sceneStart"]
        if i > 0:
            add_stereo(sfx_bus, st - 0.18, sfx_whoosh(0.44, 10 + i), 0.44, 0.14 if i % 2 == 0 else -0.14)
        if "impact" in e["sfx"]:
            add_stereo(sfx_bus, st + 0.18, sfx_impact(), 0.46, 0.0)
        if "click" in e["sfx"]:
            add_stereo(sfx_bus, st + 1.6, sfx_click(), 0.22, -0.1)
        if "register" in e["sfx"]:
            add_stereo(sfx_bus, st + 1.3, sfx_register(), 0.40, 0.1)
        if "coins" in e["sfx"]:
            for k in range(3):
                add_stereo(sfx_bus, st + 2.8 + k * 0.15, sfx_coin(2350 + k * 280), 0.22, -0.2 + k * 0.2)
        if "graph" in e["sfx"]:
            add_stereo(sfx_bus, st + 2.2, sfx_graph(), 0.28, 0.0)

    # Smooth sidechain ducking keeps narration loud & clear!
    venv = moving_avg(np.max(np.abs(voice_bus), axis=1), int(0.28 * SR))
    mask = np.clip((venv - 0.012) / 0.045, 0.0, 1.0)
    music_ducked = music_bus * (0.58 - 0.38 * mask)[:, None]
    fi, fo = int(0.4 * SR), int(1.4 * SR)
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
        json.dump({"title": "Business Decode v2 — McDonald's Real Estate Documentary", "totalDuration": total_dur, "fps": 30, "voice": VOICE, "rate": RATE, "scenes": entries}, f, indent=2)

    print(f"BUSINESS_DECODE_V2_AUDIO_OK -> {master_wav} ({total_dur:.2f}s)")


if __name__ == "__main__":
    main()
