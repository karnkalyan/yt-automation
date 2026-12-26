#!/usr/bin/env python3
"""
Business Decode — 2-Minute Animated Business Documentary Audio Engine
Topic: How McDonald's Actually Makes Money (The Real Estate Business Behind the Golden Arches)
- EXACTLY 120.00 seconds @ 44.1 kHz stereo
- Crisp, authoritative international English narrator: en-US-BrianMultilingualNeural
- DRY studio condenser documentary EQ (zero muddy echo/bathroom reverb!)
- Fits each scene's narration strictly inside its exact allocated window:
    S01: 00–08s | S02: 08–18s | S03: 18–30s | S04: 30–45s | S05: 45–60s
    S06: 60–75s | S07: 75–90s | S08: 90–105s | S09: 105–115s | S10: 115–120s
- Original subtle cinematic documentary score + foley SFX:
  cash register cha-ching, coin clinks, whooshes, subtle graph sweeps, fact-impact booms, button clicks
- Smooth sidechain ducking keeps narration crystal clear above the score
- Writes master_audio.wav (120.00s), timeline.json & captions.srt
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
TOTAL_DUR = 120.00
WORK_DIR = os.path.join(BACKEND_ROOT, "uploads", "shorts", "business-decode-mcdonalds")
AUDIO_DIR = os.path.join(WORK_DIR, "audio")
os.makedirs(AUDIO_DIR, exist_ok=True)

VOICE = "en-US-BrianMultilingualNeural"
RATE = "+6%"
PITCH = "-1Hz"

SCENES = [
    {
        "id": "scene_01",
        "start": 0.0,
        "end": 8.0,
        "title": "The Opening Hook",
        "narration": "Most people think McDonald's makes its fortune selling burgers. In reality, it's one of the world's most powerful real estate empires.",
        "subtitle": "Most people think McDonald's sells burgers. Actually, it runs a global real estate empire.",
        "sfx": ["impact", "whoosh"],
    },
    {
        "id": "scene_02",
        "start": 8.0,
        "end": 18.0,
        "title": "Origin Story (1940–1955)",
        "narration": "It began in 1940 with the McDonald brothers in San Bernardino, perfecting rapid kitchen assembly. Then in 1954, salesman Ray Kroc saw a blueprint for nationwide scale.",
        "subtitle": "1940: The McDonald brothers perfected speed. 1954: Ray Kroc saw nationwide scale.",
        "sfx": ["click", "whoosh"],
    },
    {
        "id": "scene_03",
        "start": 18.0,
        "end": 30.0,
        "title": "How the Franchise Model Works",
        "narration": "Kroc licensed the brand to independent owners. Instead of funding every restaurant alone, franchisees paid upfront fees and ongoing royalties — while operating 95 percent of today's 43,477 locations.",
        "subtitle": "Franchisees fund and operate ~95% of McDonald's 43,477 global restaurants.",
        "sfx": ["click", "coins", "whoosh"],
    },
    {
        "id": "scene_04",
        "start": 30.0,
        "end": 45.0,
        "title": "The Real Estate Breakthrough",
        "narration": "But slim royalties couldn't fund rapid expansion. In 1956, CFO Harry Sonneborn created Franchise Realty Corporation. McDonald's bought or leased prime corner land — then subleased it to franchisees for steady, inflation-linked rent.",
        "subtitle": "1956: Harry Sonneborn bought prime land and leased it back to franchisees for steady rent.",
        "sfx": ["impact", "click", "whoosh"],
    },
    {
        "id": "scene_05",
        "start": 45.0,
        "end": 60.0,
        "title": "How the Money Flows",
        "narration": "Follow the cash flow. Customers pay the restaurant. Franchisees cover food, labor, and local expenses — then pay royalties and rent to McDonald's. In 2024, franchised revenue reached 15.7 billion dollars: 10 billion from rent alone.",
        "subtitle": "2024 Franchised Revenue: $15.7B — including $10.0B in rent and $5.6B in royalties.",
        "sfx": ["register", "coins", "graph", "whoosh"],
    },
    {
        "id": "scene_06",
        "start": 60.0,
        "end": 75.0,
        "title": "Restaurant Operations",
        "narration": "Inside each restaurant, margins are razor-thin because of food, staffing, and energy costs. That's why McDonald's keeps 2,168 company-operated stores as testing labs — while shifting operational risk to franchisees across 41,309 locations.",
        "subtitle": "2,168 company-operated labs test systems. 41,309 franchised stores shoulder daily risk.",
        "sfx": ["ambience", "click", "whoosh"],
    },
    {
        "id": "scene_07",
        "start": 75.0,
        "end": 90.0,
        "title": "Global Expansion Strategy",
        "narration": "Globally, the system adapts without losing its engine. McDonald's pairs local menus and developmental licensees with disciplined site selection — placing Golden Arches on high-traffic highways, transit hubs, and urban corners across more than 100 markets.",
        "subtitle": "Localized menus + prime high-traffic sites power growth across 100+ global markets.",
        "sfx": ["graph", "coins", "whoosh"],
    },
    {
        "id": "scene_08",
        "start": 90.0,
        "end": 105.0,
        "title": "The Competitive Advantage",
        "narration": "Look at the numbers from McDonald's 2024 annual report. Out of 25.9 billion dollars in total revenue, franchised stores delivered over 60 percent — with rent as a percentage of sales climbing automatically alongside inflation and menu prices.",
        "subtitle": "2024 Total Revenue: $25.9B. Over 60% comes from high-margin franchised streams.",
        "sfx": ["graph", "impact", "whoosh"],
    },
    {
        "id": "scene_09",
        "start": 105.0,
        "end": 115.0,
        "title": "The Core Business Lesson",
        "narration": "The lesson is timeless: products attract the crowd, but owning the underlying system and scarce assets builds lasting wealth. Burgers drive traffic — real estate compounds it.",
        "subtitle": "Products attract the crowd. Owning the system and land compounds lasting wealth.",
        "sfx": ["impact", "coins"],
    },
    {
        "id": "scene_10",
        "start": 115.0,
        "end": 120.0,
        "title": "Channel Outro",
        "narration": "Subscribe to Business Decode for more stories behind the world's smartest business models.",
        "subtitle": "Subscribe to Business Decode for more smart business breakdowns.",
        "sfx": ["whoosh", "click"],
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
                print(f"TTS retry {attempt+1} {sc['id']} ({v}): {exc}", flush=True)
                await asyncio.sleep(1.5)
        if last_err is not None:
            raise last_err


def process_and_fit_voice(sc):
    raw_mp3 = os.path.join(AUDIO_DIR, f"{sc['id']}_raw.mp3")
    tmp_wav = os.path.join(AUDIO_DIR, f"{sc['id']}_tmp.wav")
    fit_wav = os.path.join(AUDIO_DIR, f"{sc['id']}_fit.wav")

    # 1. Clean DRY documentary vocal EQ + light compression (NO echo/reverb!)
    af = [
        "silenceremove=start_periods=1:start_silence=0.03:start_threshold=-45dB:stop_periods=-1:stop_duration=0.30:stop_threshold=-45dB",
        "highpass=f=85",
        "equalizer=f=240:t=q:w=1.4:g=-1.3",
        "equalizer=f=3200:t=q:w=1.4:g=2.4",
        "equalizer=f=9000:t=q:w=1.2:g=1.2",
        "acompressor=threshold=-18dB:ratio=2.8:attack=8:release=100:makeup=2.4dB",
        "alimiter=limit=0.92",
    ]
    subprocess.run(
        ["ffmpeg", "-y", "-v", "error", "-i", raw_mp3, "-af", ",".join(af), "-ar", str(SR), "-ac", "2", "-c:a", "pcm_s16le", tmp_wav],
        check=True,
    )
    with wave.open(tmp_wav, "rb") as wf:
        raw_dur = wf.getnframes() / SR

    # Fit cleanly inside allocated scene window (with crisp breathing padding!)
    slot = sc["end"] - sc["start"]
    max_dur = slot - 0.55
    if raw_dur > max_dur and max_dur > 1.0:
        tempo = min(1.38, raw_dur / max_dur)
        subprocess.run(
            ["ffmpeg", "-y", "-v", "error", "-i", tmp_wav, "-af", f"atempo={tempo:.4f}", "-ar", str(SR), "-ac", "2", "-c:a", "pcm_s16le", fit_wav],
            check=True,
        )
    else:
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", tmp_wav, "-c", "copy", fit_wav], check=True)

    with wave.open(fit_wav, "rb") as wf:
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


# Subtle, warm documentary underscore generators
def warm_pad(freqs, dur=4.0):
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    env = np.sin(np.pi * t / dur) ** 0.75
    s_l = np.zeros_like(t)
    s_r = np.zeros_like(t)
    for f in freqs:
        s_l += np.sin(2 * np.pi * f * 0.999 * t) + 0.14 * np.sin(2 * np.pi * f * 2 * t) * np.exp(-t * 1.4)
        s_r += np.sin(2 * np.pi * f * 1.001 * t) + 0.14 * np.sin(2 * np.pi * f * 2 * t) * np.exp(-t * 1.4)
    return np.stack([s_l, s_r], axis=1) / max(1, len(freqs)) * env[:, None] * 0.30


def soft_bass(freq, dur=2.0):
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    env = (1 - np.exp(-t * 20)) * np.exp(-t * 1.35)
    return np.sin(2 * np.pi * freq * t) * env * 0.36


def felt_piano(freq, dur=1.1):
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    env = (1 - np.exp(-t * 160)) * np.exp(-t * 3.8)
    s = np.sin(2 * np.pi * freq * t) + 0.25 * np.sin(2 * np.pi * freq * 2 * t) * np.exp(-t * 6.5)
    return s * env * 0.26


def soft_pulse_tick(seed=1):
    rng = np.random.default_rng(seed)
    t = np.linspace(0, 0.032, int(SR * 0.032), endpoint=False)
    return (np.sin(2 * np.pi * 120 * t) * 0.4 + rng.standard_normal(len(t)) * 0.12) * np.exp(-t * 140)


# Foley SFX
def sfx_whoosh(dur=0.45, seed=7):
    rng = np.random.default_rng(seed)
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    env = np.sin(np.pi * t / dur) ** 1.8
    smooth = np.convolve(rng.standard_normal(len(t)), np.ones(16) / 16, mode="same")
    return np.diff(smooth, prepend=0) * 1.8 * env * 0.42


def sfx_impact(dur=0.65):
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    freq = 38.0 + 95.0 * np.exp(-t * 20.0)
    return np.tanh(np.sin(2 * np.pi * np.cumsum(freq) / SR) * np.exp(-t * 5.2) * 1.25) * 0.72


def sfx_cash_register(dur=0.72):
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    # Metallic drawer click + bright classic bell ring
    bell = (np.sin(2 * np.pi * 2093 * t) + 0.55 * np.sin(2 * np.pi * 3136 * t) + 0.35 * np.sin(2 * np.pi * 4186 * t)) * np.exp(-t * 5.8)
    click = np.sin(2 * np.pi * 920 * t) * np.exp(-t * 140) * 0.5
    return (bell * 0.45 + click * 0.35) * (1 - np.exp(-t * 320))


def sfx_coin(freq=2637, dur=0.35):
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    return (np.sin(2 * np.pi * freq * t) + 0.4 * np.sin(2 * np.pi * freq * 1.98 * t)) * np.exp(-t * 11.0) * 0.30


def sfx_click(freq=1450, dur=0.05):
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    return np.sin(2 * np.pi * freq * t) * np.exp(-t * 120) * 0.28


def sfx_graph_sweep(dur=0.55):
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    p = t / dur
    freq = 440 + 660 * p
    return np.sin(2 * np.pi * np.cumsum(freq) / SR) * np.sin(p * np.pi) * 0.20


def moving_avg(x, win):
    cs = np.cumsum(np.insert(x, 0, 0.0))
    out = np.empty_like(x)
    half = win // 2
    hi = np.minimum(len(x), np.arange(len(x)) + half + 1)
    lo = np.maximum(0, np.arange(len(x)) - half)
    out[:] = (cs[hi] - cs[lo]) / np.maximum(1, hi - lo)
    return out


def fmt_srt_time(s):
    ms = int(round((s - int(s)) * 1000))
    sec = int(s) % 60
    mn = (int(s) // 60) % 60
    hr = int(s) // 3600
    return f"{hr:02d}:{mn:02d}:{sec:02d},{ms:03d}"


def main():
    asyncio.run(synth_all())

    n_samples = int(TOTAL_DUR * SR)
    voice_bus = np.zeros((n_samples, 2), dtype=np.float64)
    music_bus = np.zeros((n_samples, 2), dtype=np.float64)
    sfx_bus = np.zeros((n_samples, 2), dtype=np.float64)

    timeline_scenes = []
    srt_lines = []

    for i, sc in enumerate(SCENES):
        pcm, dur = process_and_fit_voice(sc)
        v_start = round(sc["start"] + 0.24, 3)
        v_end = round(min(sc["end"] - 0.15, v_start + dur), 3)
        add_stereo(voice_bus, v_start, pcm, gain=1.02)

        timeline_scenes.append({
            "id": sc["id"],
            "index": i,
            "startTime": sc["start"],
            "endTime": sc["end"],
            "duration": sc["end"] - sc["start"],
            "startFrame": int(sc["start"] * 30),
            "durationInFrames": int((sc["end"] - sc["start"]) * 30),
            "voiceStart": v_start,
            "voiceEnd": v_end,
            "title": sc["title"],
            "narration": sc["narration"],
            "subtitle": sc["subtitle"],
            "sfx": sc["sfx"],
        })
        srt_lines.append(f"{i+1}\n{fmt_srt_time(v_start)} --> {fmt_srt_time(v_end)}\n{sc['subtitle']}\n")
        print(f"  {sc['id']}: {sc['start']:05.1f}–{sc['end']:05.1f}s | voice {v_start:05.2f}–{v_end:05.2f}s ({dur:.2f}s)")

    # Subtle 104 BPM Investigative Documentary Underscore (Dm9 -> Bbmaj7 -> F -> C)
    beat = 60.0 / 104.0
    bar_dur = beat * 4
    chords = [
        [293.66, 349.23, 440.00, 523.25],  # Dm7
        [233.08, 293.66, 349.23, 440.00],  # Bbmaj7
        [261.63, 349.23, 440.00, 523.25],  # F
        [261.63, 329.63, 392.00, 493.88],  # Cmaj7
    ]
    roots = [73.42, 58.27, 87.31, 65.41]
    t = 0.0
    bar = 0
    while t < TOTAL_DUR - 0.5:
        c = chords[bar % 4]
        add_stereo(music_bus, t, warm_pad(c, dur=bar_dur * 1.15), 0.42)
        add_stereo(music_bus, t, soft_bass(roots[bar % 4], dur=bar_dur * 0.85), 0.36)
        # Gentle curious documentary felt-piano ostinato
        for b in range(4):
            bt = t + b * beat
            if bt < TOTAL_DUR - 0.5:
                add_stereo(music_bus, bt, felt_piano(c[b % len(c)], 1.05), 0.22, -0.22 if b % 2 == 0 else 0.22)
                if b in (1, 3):
                    add_stereo(music_bus, bt, soft_pulse_tick(bar * 4 + b), 0.14, 0.15)
        t += bar_dur
        bar += 1

    # Synced Foley SFX cues per scene
    for i, sc in enumerate(SCENES):
        st = sc["start"]
        if i > 0:
            add_stereo(sfx_bus, st - 0.18, sfx_whoosh(0.42, 10 + i), 0.48, 0.15 if i % 2 == 0 else -0.15)
        if "impact" in sc["sfx"]:
            add_stereo(sfx_bus, st + 0.18, sfx_impact(0.62), 0.52, 0.0)
        if "click" in sc["sfx"]:
            add_stereo(sfx_bus, st + 1.8, sfx_click(1500), 0.26, -0.12)
        if "register" in sc["sfx"]:
            add_stereo(sfx_bus, st + 1.4, sfx_cash_register(0.72), 0.45, 0.1)
        if "coins" in sc["sfx"]:
            for k in range(3):
                add_stereo(sfx_bus, st + 3.2 + k * 0.14, sfx_coin(2400 + k * 320, 0.28), 0.28, -0.2 + k * 0.2)
        if "graph" in sc["sfx"]:
            add_stereo(sfx_bus, st + 2.4, sfx_graph_sweep(0.65), 0.34, 0.0)

    # Smooth sidechain auto-ducking so dry narration stays crystal clear above music!
    venv = moving_avg(np.max(np.abs(voice_bus), axis=1), int(0.25 * SR))
    mask = np.clip((venv - 0.012) / 0.045, 0.0, 1.0)
    music_ducked = music_bus * (0.62 - 0.42 * mask)[:, None]

    # Gentle fade-in (0.4s) & fade-out (1.2s)
    fi, fo = int(0.4 * SR), int(1.2 * SR)
    music_ducked[:fi] *= np.linspace(0, 1, fi)[:, None]
    music_ducked[-fo:] *= np.linspace(1, 0, fo)[:, None]
    sfx_bus[-fo:] *= np.linspace(1, 0, fo)[:, None]

    master = np.tanh((voice_bus * 1.05 + music_ducked * 0.46 + sfx_bus * 0.38) * 1.03) * 0.90
    master_wav = os.path.join(WORK_DIR, "master_audio.wav")
    with wave.open(master_wav, "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes((np.clip(master, -0.96, 0.96) * 32767.0).astype(np.int16).tobytes())

    with open(os.path.join(WORK_DIR, "timeline.json"), "w", encoding="utf-8") as f:
        json.dump({
            "channel": "Business Decode",
            "title": "How McDonald's Actually Makes Money — The Real Estate Business Behind the Golden Arches",
            "totalDuration": TOTAL_DUR,
            "fps": 30,
            "totalFrames": 3600,
            "voice": VOICE,
            "sources": [
                "McDonald's Corporation 2024 Form 10-K Annual Report (Total Revenue $25.92B, Franchised $15.72B [Rent ~$10.02B, Royalties ~$5.61B], Company-Operated $9.78B, Other $0.42B)",
                "McDonald's Corporation 2024 Store Count (43,477 worldwide: 41,309 franchised [~95%], 2,168 company-operated [~5%])",
                "Historical record: San Bernardino 1940 opening, Ray Kroc 1954 partnership, Harry Sonneborn 1956 Franchise Realty Corporation",
            ],
            "scenes": timeline_scenes,
        }, f, indent=2)

    with open(os.path.join(WORK_DIR, "subtitles.srt"), "w", encoding="utf-8") as f:
        f.write("\n".join(srt_lines))

    print(f"BUSINESS_DECODE_AUDIO_OK -> {master_wav} ({TOTAL_DUR:.2f}s exact)")


if __name__ == "__main__":
    main()
