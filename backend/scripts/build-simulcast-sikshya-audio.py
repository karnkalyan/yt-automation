#!/usr/bin/env python3
"""
Builds the ~2-minute DRY, upbeat studio audio master for:
Simulcast Technologies Pvt. Ltd. — 9:16 Vertical Explainer Reel (HamroSikshya style)
- Voice: en-US-BrianMultilingualNeural (+6% natural explainer pace, 0Hz warm pitch)
- DRY broadcast condenser vocal chain (ZERO bathroom reverb, ZERO heavy echo!)
- Fresh 120 BPM friendly modern tech-explainer bed (marimba/pluck + warm chords + light kick/clap/hats)
- Crisp card-pop ticks, silky transition swishes & clean counter chimes
- Sidechain auto-ducked under speech -> simulcast-sikshya-916/master_audio.wav + timeline.json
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
WORK_DIR = os.path.join(BACKEND_ROOT, "uploads", "shorts", "simulcast-sikshya-916")
AUDIO_DIR = os.path.join(WORK_DIR, "audio")
os.makedirs(AUDIO_DIR, exist_ok=True)

VOICE = "en-US-BrianMultilingualNeural"
RATE = "+6%"
PITCH = "+0Hz"

SCENES = [
    {
        "id": "sc_01",
        "title": "Sunburst Hook",
        "text": (
            "Looking to build a modern television channel, I S P network, or enterprise platform? "
            "Meet Simulcast Technologies — Nepal's complete, all-in-one technology partner."
        ),
        "padAfter": 0.65,
    },
    {
        "id": "sc_02",
        "title": "One Partner vs Six Vendors",
        "text": (
            "Most organizations end up juggling six different vendors — one for broadcast hardware, one for software, "
            "another for streaming, cloud, networking, and support. "
            "With Simulcast, you replace all that chaos with one integrated partner, already trusted by fifteen plus broadcasters and I S Ps."
        ),
        "padAfter": 0.70,
    },
    {
        "id": "sc_03",
        "title": "At A Glance Overview",
        "text": (
            "Founded in twenty nineteen in Lalitpur, Nepal, Simulcast delivers mission-critical systems built to run twenty-four seven. "
            "Across six core disciplines — from initial planning and installation to team training and long-term A M C support."
        ),
        "padAfter": 0.65,
    },
    {
        "id": "sc_04",
        "title": "Seven Core Capabilities",
        "text": (
            "Here is what comes under one roof: automated Broadcast Playout, real-time On-Air Graphics and C G, "
            "digital Newsroom N R C S, I P T V and O T T streaming, Telecom O S S and B S S billing, "
            "Agentic A I automation, and enterprise Cloud and Server infrastructure."
        ),
        "padAfter": 0.70,
    },
    {
        "id": "sc_05",
        "title": "Complete Solutions Stack",
        "text": (
            "Let us break down the five complete solutions we build for real-world operations. "
            "First, Broadcast and Media — twenty-four seven studio-to-screen playout and D V B headends. "
            "Second, Custom Software and SaaS — web apps, mobile apps, and secure A P Is. "
            "Third, Streaming and Distribution — live ingest, transcoding, and multiviewer walls. "
            "Fourth, A I and Smart Automation — cutting manual work across teams. "
            "And fifth, Data Centers and Networks — engineered for high availability."
        ),
        "padAfter": 0.75,
    },
    {
        "id": "sc_06",
        "title": "Fragmented Cost vs Unified Value",
        "text": (
            "When you buy from multiple disconnected vendors, integration breaks, fingers get pointed, and maintenance costs double. "
            "Simulcast designs every piece to talk together from day one — giving you faster deployment, clean accountability, and zero gaps."
        ),
        "padAfter": 0.65,
    },
    {
        "id": "sc_07",
        "title": "10x10 Connected Network Matrix",
        "text": (
            "Dozens of studios, newsrooms, control rooms, fiber hubs, and enterprise teams across Nepal already run smoothly on connected workflows. "
            "Now it is your turn to upgrade your entire operation."
        ),
        "padAfter": 0.65,
    },
    {
        "id": "sc_08",
        "title": "5-Stage Delivery Process",
        "text": (
            "Getting started is simple with our five-stage delivery roadmap. "
            "Step one: Understand your workflow. "
            "Step two: Architect the modular system. "
            "Step three: Integrate and commission. "
            "Step four: Train your team. "
            "And step five: Long-term A M C support."
        ),
        "padAfter": 0.70,
    },
    {
        "id": "sc_09",
        "title": "Trusted Partners Grid",
        "text": (
            "We are proud to work alongside leading broadcasters, partners, and I S Ps including A P One H D, T V Today, "
            "Fewa H D, Laxmi T V, Earth News, Kisan Net, Appan T V, Kanchan Sky, and Blackmagic Design partners."
        ),
        "padAfter": 0.70,
    },
    {
        "id": "sc_10",
        "title": "Contact & Call To Action",
        "text": (
            "Ready to connect your software, systems, and infrastructure? "
            "Visit simulcast dot com dot N P, email info at simulcast dot com dot N P, "
            "or call us directly at nine eight five one one eight eight two seven four. "
            "Visit our office in Kumaripati, Lalitpur, Nepal — and let us build your next system together."
        ),
        "padAfter": 1.6,
    },
]


async def synth_all():
    voice_plan = [VOICE, VOICE, VOICE, "en-US-EricNeural", "en-US-SteffanNeural"]
    for sc in SCENES:
        raw_mp3 = os.path.join(AUDIO_DIR, f"{sc['id']}_raw.mp3")
        if os.path.exists(raw_mp3) and os.path.getsize(raw_mp3) > 8000:
            print(f"TTS cached: {sc['id']}", flush=True)
            continue
        last_err = None
        for attempt, v in enumerate(voice_plan):
            try:
                comm = edge_tts.Communicate(sc["text"], v, rate=RATE, pitch=PITCH)
                await comm.save(raw_mp3)
                if os.path.exists(raw_mp3) and os.path.getsize(raw_mp3) > 5000:
                    print(f"TTS ok: {sc['id']} ({v})", flush=True)
                    last_err = None
                    break
            except Exception as exc:
                last_err = exc
                print(f"TTS retry {attempt+1} for {sc['id']} ({v}): {exc}", flush=True)
                await asyncio.sleep(1.8)
        if last_err is not None:
            raise last_err


def process_voice(sc):
    raw_mp3 = os.path.join(AUDIO_DIR, f"{sc['id']}_raw.mp3")
    dry_wav = os.path.join(AUDIO_DIR, f"{sc['id']}_dry.wav")
    # Crystal-clear DRY explainer vocal chain (ZERO bathroom echo/reverb!)
    af = [
        "silenceremove=start_periods=1:start_silence=0.04:start_threshold=-44dB:stop_periods=-1:stop_duration=0.34:stop_threshold=-44dB",
        "highpass=f=85",
        "equalizer=f=240:t=q:w=1.4:g=-1.2",
        "equalizer=f=3400:t=q:w=1.4:g=2.3",
        "equalizer=f=9500:t=q:w=1.2:g=1.2",
        "acompressor=threshold=-18dB:ratio=2.6:attack=9:release=105:makeup=2.2dB",
        "alimiter=limit=0.92",
    ]
    subprocess.run(
        ["ffmpeg", "-y", "-v", "error", "-i", raw_mp3, "-af", ",".join(af), "-ar", str(SR), "-ac", "2", "-c:a", "pcm_s16le", dry_wav],
        check=True,
    )
    with wave.open(dry_wav, "rb") as wf:
        frames = wf.getnframes()
        raw = np.frombuffer(wf.readframes(frames), dtype=np.int16).astype(np.float64)
        return raw.reshape(-1, 2) / 32768.0, frames / SR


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


def soft_kick(dur=0.22):
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    freq = 48.0 + 95.0 * np.exp(-t * 32.0)
    return np.tanh(np.sin(2 * np.pi * np.cumsum(freq) / SR) * np.exp(-t * 14.0) * 1.2) * 0.78


def light_snap(dur=0.075, seed=3):
    rng = np.random.default_rng(seed)
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    tone = np.sin(2 * np.pi * 780 * t) * np.exp(-t * 72.0) * 0.45
    nz = np.diff(rng.standard_normal(len(t)), prepend=0) * np.exp(-t * 60.0) * 0.25
    return (tone + nz) * 0.65


def shaker_hat(dur=0.032, seed=9):
    rng = np.random.default_rng(seed)
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    n = rng.standard_normal(len(t))
    return np.diff(np.diff(n, prepend=0), prepend=0) * 0.18 * np.exp(-t * 120.0)


def bright_marimba(freq, dur=0.26):
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    s = np.sin(2 * np.pi * freq * t) + 0.22 * np.sin(2 * np.pi * freq * 3 * t) * np.exp(-t * 24)
    return s * (1 - np.exp(-t * 220)) * np.exp(-t * 9.5) * 0.36


def warm_pad(freqs, dur=2.2):
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    env = np.sin(np.pi * t / dur) ** 0.9
    sig = sum(np.sin(2 * np.pi * f * t) for f in freqs) / max(1, len(freqs))
    return sig * env * 0.22


def pop_tick(freq=1480.0, dur=0.045):
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    return np.sin(2 * np.pi * np.linspace(freq * 0.7, freq * 1.25, len(t)) * t) * np.exp(-t * 95.0) * 0.32


def silky_swish(dur=0.38, seed=13):
    rng = np.random.default_rng(seed)
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    env = np.sin(np.pi * t / dur) ** 1.7
    smooth = np.convolve(rng.standard_normal(len(t)), np.ones(16) / 16, mode="same")
    return np.diff(smooth, prepend=0) * 1.6 * env * 0.36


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
    cursor = 0.45
    for idx, sc in enumerate(SCENES):
        stereo, dur = process_voice(sc)
        st = round(cursor, 3)
        en = round(cursor + dur, 3)
        sc_start = 0.0 if idx == 0 else round(st - 0.28, 3)
        cursor = en + sc["padAfter"]
        entries.append({
            "index": idx, "id": sc["id"], "title": sc["title"], "text": sc["text"],
            "voiceStart": st, "voiceEnd": en, "sceneStart": sc_start,
        })
        clips.append((st, stereo))

    total_dur = round(cursor + 0.5, 2)
    for i, e in enumerate(entries):
        e["sceneEnd"] = entries[i + 1]["sceneStart"] if i < len(entries) - 1 else total_dur
        e["sceneDuration"] = round(e["sceneEnd"] - e["sceneStart"], 3)

    print(f"Simulcast Sikshya 9:16 Total Duration: {total_dur:.2f}s ({total_dur/60:.2f} min)")
    for e in entries:
        print(f"  {e['id']} ({e['title']}): {e['sceneStart']:.2f}s -> {e['sceneEnd']:.2f}s ({e['sceneDuration']:.2f}s)")

    n = int(total_dur * SR)
    voice_bus = np.zeros((n, 2), dtype=np.float64)
    music_bus = np.zeros((n, 2), dtype=np.float64)
    sfx_bus = np.zeros((n, 2), dtype=np.float64)

    for st, stereo in clips:
        add_stereo(voice_bus, st, stereo, gain=1.0)

    # Bright, upbeat 120 BPM Explainer Groove (G -> D -> Em -> C) — friendly Sikshya vibe!
    beat = 60.0 / 120.0
    step = beat / 4.0
    chords = [
        [392.00, 493.88, 587.33],  # G
        [293.66, 369.99, 440.00],  # D
        [329.63, 392.00, 493.88],  # Em
        [261.63, 329.63, 392.00],  # C
    ]
    bass_roots = [98.00, 73.42, 82.41, 65.41]
    total_steps = int((total_dur - 0.5) / step)
    for s in range(total_steps):
        t = s * step
        bar = (s // 16) % 4
        if s % 16 == 0:
            add_stereo(music_bus, t, warm_pad(chords[bar], dur=beat * 4.2), 0.45, 0.0)
        if s % 4 == 0:
            add_stereo(music_bus, t, soft_kick(), 0.42, 0.0)
            add_stereo(music_bus, t, bright_marimba(bass_roots[bar], 0.30), 0.45, 0.0)
        if s % 8 == 4:
            add_stereo(music_bus, t, light_snap(seed=s + 7), 0.30, 0.05)
        if s % 2 == 1:
            add_stereo(music_bus, t, shaker_hat(seed=s + 17), 0.18, -0.22 if s % 4 == 1 else 0.22)
        if s % 4 in (0, 2, 3):
            note = chords[bar][(s // 2 + bar) % 3] * (2.0 if s % 8 == 6 else 1.0)
            add_stereo(music_bus, t, bright_marimba(note, 0.24), 0.22, 0.24 if s % 2 == 0 else -0.24)

    # Crisp UI card pop ticks & silky swishes synced to every scene cut
    for i, e in enumerate(entries):
        st = e["sceneStart"]
        dur = e["sceneDuration"]
        if i > 0:
            add_stereo(sfx_bus, max(0, st - 0.16), silky_swish(0.38, 30 + i), 0.48, 0.18 if i % 2 == 0 else -0.18)
        for frac, freq in [(0.10, 1280), (0.30, 1480), (0.52, 1620), (0.74, 1760)]:
            add_stereo(sfx_bus, st + dur * frac, pop_tick(freq), 0.26, -0.2 if frac < 0.5 else 0.2)

    # Smooth sidechain auto-ducking so dry narration stays crystal clear!
    venv = moving_avg(np.max(np.abs(voice_bus), axis=1), int(0.24 * SR))
    mask = np.clip((venv - 0.012) / 0.045, 0.0, 1.0)
    music_ducked = music_bus * (0.64 - 0.44 * mask)[:, None]

    fo = int(1.0 * SR)
    music_ducked[-fo:] *= np.linspace(1.0, 0.0, fo)[:, None]
    sfx_bus[-fo:] *= np.linspace(1.0, 0.0, fo)[:, None]

    master = np.tanh((voice_bus * 1.04 + music_ducked * 0.52 + sfx_bus * 0.36) * 1.03) * 0.90
    master_wav = os.path.join(WORK_DIR, "master_audio.wav")
    with wave.open(master_wav, "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes((np.clip(master, -0.96, 0.96) * 32767.0).astype(np.int16).tobytes())

    with open(os.path.join(WORK_DIR, "timeline.json"), "w", encoding="utf-8") as f:
        json.dump({"title": "Simulcast Technologies — 2-Min Vertical Explainer (Sikshya Style)", "totalDuration": total_dur, "bpm": 120, "voice": VOICE, "scenes": entries}, f, indent=2)

    print(f"SIMULCAST_SIKSHYA_AUDIO_OK -> {master_wav} ({total_dur:.2f}s)")


if __name__ == "__main__":
    main()
