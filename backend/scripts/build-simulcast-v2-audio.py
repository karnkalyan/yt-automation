#!/usr/bin/env python3
"""
Simulcast Technologies v2 — Fresh, Ultra-Clean Studio Broadcast Audio Master
- Completely original from Kashtrix & Simulcast v1! (Never touches v1 files!)
- Voice: en-US-BrianMultilingualNeural (+9% natural pace, 0Hz warm pitch)
- DRY, CRYSTAL-CLEAR studio condenser vocal chain (ZERO bathroom reverb, ZERO heavy echo!)
  Only an ultra-subtle 6% single-tap shimmer on the very final brand sign-off!
- Original 118 BPM Broadcast-Cinema Breakbeat score in C#m9 -> Aadd9 -> E -> Bsus4
  (warm Rhodes-style stereo chords, smooth sub-bass glides, crisp rimshot breakbeat)
- Refined broadcast SFX (soft air-swishes, harmonic signal pips, gentle cinema sub-pulses)
- Smooth sidechain ducking keeps narration front-and-center -> simulcast-promo-v2/master_audio.wav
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
WORK_DIR = os.path.join(BACKEND_ROOT, "uploads", "shorts", "simulcast-promo-v2")
AUDIO_DIR = os.path.join(WORK_DIR, "audio")
os.makedirs(AUDIO_DIR, exist_ok=True)

VOICE = "en-US-BrianMultilingualNeural"
RATE = "+9%"
PITCH = "+0Hz"

SCENES = [
    {
        "id": "sc_01",
        "title": "Brand Identity Open",
        "text": (
            "Software. Systems. Infrastructure. Connected by design. "
            "In a world full of disconnected vendors, Simulcast Technologies builds one unified ecosystem — right from Nepal."
        ),
        "finalShimmer": False,
        "padAfter": 0.65,
    },
    {
        "id": "sc_02",
        "title": "Broadcast Studio Panorama",
        "text": (
            "From studio floor to every living room, twenty-four hours a day. "
            "Automated playout, live on-air graphics, digital newsroom workflows, and D V B headends engineered for zero-downtime television."
        ),
        "finalShimmer": False,
        "padAfter": 0.60,
    },
    {
        "id": "sc_03",
        "title": "IPTV, OTT & Multi-Screen Signal",
        "text": (
            "Move every signal effortlessly across satellite, cable, and connected screens. "
            "Multi-bitrate transcoding, end-to-end I P T V and O T T delivery, backed by real-time multiviewer health monitoring."
        ),
        "finalShimmer": False,
        "padAfter": 0.60,
    },
    {
        "id": "sc_04",
        "title": "Enterprise Software & OSS/BSS",
        "text": (
            "Beyond broadcast, we engineer software built for real operations. "
            "Carrier-grade telecom O S S and B S S billing, cloud SaaS platforms, mobile apps, and secure A P I architecture tailored to your business."
        ),
        "finalShimmer": False,
        "padAfter": 0.60,
    },
    {
        "id": "sc_05",
        "title": "Agentic AI Poster",
        "text": (
            "Step into intelligent operations. "
            "Agentic A I automation connects your newsroom, customer support, and internal workflows — turning hours of manual work into seconds."
        ),
        "finalShimmer": False,
        "padAfter": 0.60,
    },
    {
        "id": "sc_06",
        "title": "Cloud, Servers & Networks Split",
        "text": (
            "Built on dependable infrastructure. "
            "High-availability servers, scalable cloud foundations, structured fiber, and enterprise security — all integrated by one engineering team."
        ),
        "finalShimmer": False,
        "padAfter": 0.60,
    },
    {
        "id": "sc_07",
        "title": "Partner Proof & Clean Brand Close",
        "text": (
            "Trusted by A P One H D, T V Today, Fewa H D, Laxmi T V, Earth News, and Kisan Net. "
            "Understand. Architect. Integrate. Train. Support. "
            "Start your next project at simulcast dot com dot N P."
        ),
        "finalShimmer": True,
        "padAfter": 2.1,
    },
]


async def synth_all_tts():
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
                await asyncio.sleep(2.0)
        if last_err is not None:
            raise last_err


def process_voice_clip(sc):
    raw_mp3 = os.path.join(AUDIO_DIR, f"{sc['id']}_raw.mp3")
    clean_wav = os.path.join(AUDIO_DIR, f"{sc['id']}_dry.wav")

    # ULTRA-CLEAN DRY BROADCAST VOCAL CHAIN (zero muddy reverb!)
    af_parts = [
        "silenceremove=start_periods=1:start_silence=0.04:start_threshold=-44dB:stop_periods=-1:stop_duration=0.34:stop_threshold=-44dB",
        "highpass=f=85",
        "equalizer=f=240:t=q:w=1.4:g=-1.2",   # cut boxy room buildup
        "equalizer=f=3500:t=q:w=1.5:g=2.2",   # crisp broadcast articulation
        "equalizer=f=9500:t=q:w=1.2:g=1.2",   # clean studio air
        "acompressor=threshold=-18dB:ratio=2.6:attack=10:release=110:makeup=2.2dB",
    ]
    if sc.get("finalShimmer"):
        # Barely-there single-tap polish (6% wet!) — NO double echo, NO bathroom tail!
        af_parts.append("aecho=0.92:0.86:140:0.06")
        af_parts.append("apad=pad_dur=0.25")
    af_parts.append("alimiter=limit=0.92")

    subprocess.run(
        [
            "ffmpeg", "-y", "-v", "error",
            "-i", raw_mp3,
            "-af", ",".join(af_parts),
            "-ar", str(SR), "-ac", "2", "-c:a", "pcm_s16le",
            clean_wav,
        ],
        check=True,
    )
    with wave.open(clean_wav, "rb") as wf:
        frames = wf.getnframes()
        raw = np.frombuffer(wf.readframes(frames), dtype=np.int16).astype(np.float64)
        stereo = raw.reshape(-1, 2) / 32768.0
    return stereo, frames / SR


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


def soft_kick(dur=0.26, f0=128.0, f1=44.0):
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    freq = f1 + (f0 - f1) * np.exp(-t * 28.0)
    ph = 2 * np.pi * np.cumsum(freq) / SR
    return np.tanh(np.sin(ph) * np.exp(-t * 11.5) * 1.25) * 0.85


def rim_snare(dur=0.085, seed=3):
    rng = np.random.default_rng(seed)
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    wood = np.sin(2 * np.pi * 640 * t) * np.exp(-t * 68.0) * 0.55
    body = np.sin(2 * np.pi * 210 * t) * np.exp(-t * 48.0) * 0.35
    brush = np.diff(rng.standard_normal(len(t)), prepend=0) * np.exp(-t * 52.0) * 0.25
    return (wood + body + brush) * 0.72


def soft_hat(dur=0.036, seed=11):
    rng = np.random.default_rng(seed)
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    n = rng.standard_normal(len(t))
    return np.diff(np.diff(n, prepend=0), prepend=0) * 0.22 * np.exp(-t * 110.0)


def rhodes_chord(freqs, dur=2.2):
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    env = (1 - np.exp(-t * 24.0)) * np.exp(-t * 1.15)
    left = np.zeros_like(t)
    right = np.zeros_like(t)
    for i, f in enumerate(freqs):
        # Gentle stereo warmth detune + subtle tine overtone
        tone_l = np.sin(2 * np.pi * f * 0.9992 * t) + 0.16 * np.sin(2 * np.pi * f * 2 * t) * np.exp(-t * 5.0)
        tone_r = np.sin(2 * np.pi * f * 1.0008 * t) + 0.16 * np.sin(2 * np.pi * f * 2 * t) * np.exp(-t * 5.0)
        left += tone_l
        right += tone_r
    out = np.stack([left, right], axis=1) / max(1, len(freqs))
    return out * env[:, None] * 0.42


def smooth_sub_bass(freq, dur=1.6):
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    env = (1 - np.exp(-t * 28.0)) * np.exp(-t * 1.5)
    return (np.sin(2 * np.pi * freq * t) + 0.22 * np.sin(2 * np.pi * freq * 2 * t)) * env * 0.50


def soft_pulse_marimba(freq, dur=0.22):
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    env = (1 - np.exp(-t * 180.0)) * np.exp(-t * 11.5)
    return (np.sin(2 * np.pi * freq * t) + 0.18 * np.sin(2 * np.pi * freq * 4 * t) * np.exp(-t * 28)) * env * 0.36


def sfx_silky_swish(dur=0.46, seed=7):
    rng = np.random.default_rng(seed)
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    p = t / dur
    env = np.sin(p * np.pi) ** 1.8
    # Simple smooth lowpass feel via moving avg difference
    raw = rng.standard_normal(len(t))
    smooth = np.convolve(raw, np.ones(18) / 18, mode="same")
    air = np.diff(smooth, prepend=0) * 1.8
    return air * env * 0.42


def sfx_signal_pip(freq=1318.5, dur=0.14):
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    env = (1 - np.exp(-t * 260)) * np.exp(-t * 19.0)
    return (np.sin(2 * np.pi * freq * t) + 0.22 * np.sin(2 * np.pi * freq * 1.5 * t)) * env * 0.32


def sfx_cinema_pulse(dur=0.65):
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    freq = 40.0 + 78.0 * np.exp(-t * 18.0)
    ph = 2 * np.pi * np.cumsum(freq) / SR
    return np.tanh(np.sin(ph) * np.exp(-t * 5.0) * 1.15) * 0.65


def moving_avg_fast(x, win):
    cs = np.cumsum(np.insert(x, 0, 0.0))
    out = np.empty_like(x)
    half = win // 2
    hi = np.minimum(len(x), np.arange(len(x)) + half + 1)
    lo = np.maximum(0, np.arange(len(x)) - half)
    out[:] = (cs[hi] - cs[lo]) / np.maximum(1, hi - lo)
    return out


def main():
    asyncio.run(synth_all_tts())

    scene_entries = []
    voice_clips = []
    cursor = 0.55

    for idx, sc in enumerate(SCENES):
        stereo, dur = process_voice_clip(sc)
        start_sec = round(cursor, 3)
        end_sec = round(cursor + dur, 3)
        scene_start = 0.0 if idx == 0 else round(start_sec - 0.32, 3)
        cursor = end_sec + sc["padAfter"]
        scene_entries.append({
            "index": idx,
            "id": sc["id"],
            "title": sc["title"],
            "text": sc["text"],
            "voiceStart": start_sec,
            "voiceEnd": end_sec,
            "sceneStart": scene_start,
        })
        voice_clips.append((start_sec, stereo))

    total_dur = round(cursor + 0.55, 2)
    for i, e in enumerate(scene_entries):
        e["sceneEnd"] = scene_entries[i + 1]["sceneStart"] if i < len(scene_entries) - 1 else total_dur
        e["sceneDuration"] = round(e["sceneEnd"] - e["sceneStart"], 3)

    print(f"Simulcast v2 Total duration: {total_dur:.2f}s across {len(scene_entries)} scenes")
    for e in scene_entries:
        print(f"  {e['id']} ({e['title']}): {e['sceneStart']:.2f}s -> {e['sceneEnd']:.2f}s ({e['sceneDuration']:.2f}s) | voice {e['voiceStart']:.2f}s -> {e['voiceEnd']:.2f}s")

    n_samples = int(total_dur * SR)
    voice_bus = np.zeros((n_samples, 2), dtype=np.float64)
    music_bus = np.zeros((n_samples, 2), dtype=np.float64)
    sfx_bus = np.zeros((n_samples, 2), dtype=np.float64)

    for st, stereo in voice_clips:
        add_stereo(voice_bus, st, stereo, gain=1.0)

    # Original 118 BPM Warm Broadcast-Cinema Breakbeat (C#m9 -> Aadd9 -> E -> Bsus4)
    beat = 60.0 / 118.0
    step = beat / 4.0
    chords = [
        [277.18, 329.63, 415.30, 493.88, 622.25],  # C#m9
        [220.00, 277.18, 329.63, 493.88],          # Aadd9
        [246.94, 329.63, 415.30, 493.88],          # E/B
        [246.94, 329.63, 369.99, 493.88],          # Bsus4
    ]
    bass_roots = [69.30, 55.00, 82.41, 61.74]

    close_start = scene_entries[-1]["sceneStart"]
    total_steps = int((total_dur - 0.6) / step)
    for s in range(total_steps):
        t = s * step
        bar = (s // 16) % 4
        # Warm stereo Rhodes chord at start of every bar
        if s % 16 == 0:
            add_stereo(music_bus, t, rhodes_chord(chords[bar], dur=beat * 4.3), 0.72 if t >= close_start else 0.58)
            add_stereo(music_bus, t, smooth_sub_bass(bass_roots[bar], dur=beat * 3.0), 0.62, 0.0)
        # Syncopated tasteful breakbeat (NOT EDM 4-on-the-floor!)
        if s % 16 in (0, 6, 10):
            add_stereo(music_bus, t, soft_kick(), 0.52 if t < close_start else 0.36, 0.0)
        if s % 16 in (4, 12):
            add_stereo(music_bus, t, rim_snare(seed=s + 5), 0.34 if t < close_start else 0.24, 0.08)
        if s % 2 == 1:
            swing = 0.018 if s % 4 == 3 else 0.0
            add_stereo(music_bus, t + swing, soft_hat(seed=s + 13), 0.20, -0.24 if s % 4 == 1 else 0.24)
        # Subtle warm marimba pulse on upbeat grooves
        if s % 4 == 2 or s % 16 == 14:
            note = chords[bar][(s // 4) % len(chords[bar])]
            add_stereo(music_bus, t, soft_pulse_marimba(note, 0.22), 0.22, 0.28 if s % 8 < 4 else -0.28)

    # Refined broadcast transition SFX (clean, tactile, zero harshness!)
    add_stereo(sfx_bus, 0.02, sfx_cinema_pulse(), 0.72, 0.0)
    add_stereo(sfx_bus, 0.30, sfx_signal_pip(1046.5, 0.16), 0.38, -0.15)
    add_stereo(sfx_bus, 0.92, sfx_signal_pip(1318.5, 0.16), 0.38, 0.15)

    for i, e in enumerate(scene_entries):
        st = e["sceneStart"]
        dur = e["sceneDuration"]
        if i > 0:
            add_stereo(sfx_bus, max(0, st - 0.18), sfx_silky_swish(0.46, 20 + i), 0.58, 0.22 if i % 2 == 0 else -0.22)
            add_stereo(sfx_bus, st, sfx_cinema_pulse(0.55), 0.55, 0.0)
        add_stereo(sfx_bus, st + dur * 0.24, sfx_signal_pip(1174.66 if i % 2 == 0 else 1318.5, 0.12), 0.24, -0.18)
        add_stereo(sfx_bus, st + dur * 0.62, sfx_signal_pip(1567.98 if i % 2 == 0 else 1479.98, 0.12), 0.24, 0.18)

    # Clean resolved warm bell chord at brand close
    add_stereo(sfx_bus, total_dur - 2.35, sfx_signal_pip(1046.5, 0.75), 0.36, -0.12)
    add_stereo(sfx_bus, total_dur - 2.35, sfx_signal_pip(1318.5, 0.75), 0.32, 0.12)

    # Smooth sidechain auto-ducking: music stays nicely tucked (22%) under crisp dry narration!
    voice_env = moving_avg_fast(np.max(np.abs(voice_bus), axis=1), int(0.24 * SR))
    speech_mask = np.clip((voice_env - 0.012) / 0.045, 0.0, 1.0)
    music_gain = 0.68 - 0.46 * speech_mask
    music_ducked = music_bus * music_gain[:, None]

    # Gentle fade-out at end
    fo = int(1.1 * SR)
    music_ducked[-fo:] *= np.linspace(1.0, 0.0, fo)[:, None]
    sfx_bus[-fo:] *= np.linspace(1.0, 0.0, fo)[:, None]

    master = voice_bus * 1.04 + music_ducked * 0.56 + sfx_bus * 0.38
    master = np.tanh(master * 1.03) * 0.90

    master_wav = os.path.join(WORK_DIR, "master_audio.wav")
    pcm = (np.clip(master, -0.96, 0.96) * 32767.0).astype(np.int16)
    with wave.open(master_wav, "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())

    timeline_json = {
        "title": "Simulcast Technologies Pvt. Ltd. — Broadcast Commercial v2",
        "brandUrl": "https://simulcast.com.np/",
        "totalDuration": total_dur,
        "bpm": 118,
        "voice": VOICE,
        "scenes": scene_entries,
    }
    with open(os.path.join(WORK_DIR, "timeline.json"), "w", encoding="utf-8") as f:
        json.dump(timeline_json, f, indent=2)

    print(f"SIMULCAST_V2_AUDIO_OK -> {master_wav} ({total_dur:.2f}s)")


if __name__ == "__main__":
    main()
