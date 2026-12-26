#!/usr/bin/env python3
"""
Builds the complete ~2-minute studio audio master for the Kashtrix Promotional Ad:
- Fast, bold free Edge-TTS voiceover (en-US-AndrewMultilingualNeural, +14% rate)
- Balanced broadcast EQ, compression & subtle studio room reverb (crystal clear!)
- Tasteful echo tail ONLY on opening hook & final brand tagline
- Full 128 BPM evolving electronic montage beat + risers + sub-impacts + UI clicks + whooshes
- Smooth O(N) auto-ducking of music under speech -> writes master_audio.wav + timeline.json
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
WORK_DIR = os.path.join(BACKEND_ROOT, "uploads", "shorts", "kashtrix-promo-2min")
AUDIO_DIR = os.path.join(WORK_DIR, "audio")
os.makedirs(AUDIO_DIR, exist_ok=True)

VOICE = "en-US-AndrewMultilingualNeural"
RATE = "+13%"
PITCH = "+1Hz"

ACTS = [
    {
        "id": "act_01",
        "title": "The Fast Hook",
        "text": (
            "Are you looking for social media automation? An omni-channel growth engine? "
            "Pro video editing, smart auto-posting, and YouTube SEO optimization — all in one studio? "
            "Stop juggling ten disconnected tools."
        ),
        "echoTail": True,
        "padAfter": 0.9,
    },
    {
        "id": "act_02",
        "title": "Omni-Channel Command Center",
        "text": (
            "Meet Kashtrix — the complete omni-channel operating system built for modern creators, agencies, and brands. "
            "Connect YouTube, Instagram, Facebook, and TikTok into one unified workspace. "
            "Sync live views, audience growth, and real-time account health in a single click."
        ),
        "echoTail": False,
        "padAfter": 0.85,
    },
    {
        "id": "act_03",
        "title": "YouTube SEO & Diagnostics",
        "text": (
            "Never guess why a video stalls again. Kashtrix runs a live CTR and retention diagnostic matrix across every upload. "
            "It automatically spots hidden gems with high watch time, warns you against over-editing penalties, "
            "and generates high-ranking SEO titles, descriptions, and viral tags ready to publish live."
        ),
        "echoTail": False,
        "padAfter": 0.85,
    },
    {
        "id": "act_04",
        "title": "Pro Video Editor Studio",
        "text": (
            "Need studio-grade edits in minutes? Launch the built-in Video Editor Studio. "
            "Cut on an unlimited multi-track timeline with zero-gap cross dissolves, RGB color wheels, adjustment layers, "
            "smooth optical slow-motion, fast-motion speed ramp curves, and autonomous AI auto-editing with synced kinetic captions."
        ),
        "echoTail": False,
        "padAfter": 0.9,
    },
    {
        "id": "act_05",
        "title": "AI Motion Studio & 72 Skills",
        "text": (
            "Go even further with the AI Motion Studio. Turn one prompt into full animated films using seventy-two specialized visual skills — "
            "from After Effects kinetic typography and 3D WebGL glass product launches to Swiss editorial grids and shadow-puppet storytelling. "
            "Or paste any YouTube URL to auto-clip viral vertical shorts instantly."
        ),
        "echoTail": False,
        "padAfter": 0.9,
    },
    {
        "id": "act_06",
        "title": "Script Lab & Smart Auto-Poster",
        "text": (
            "Never run out of winning content. Script and Flow Lab generates channel-tuned viral hooks, full pacing beats, and ready-to-shoot prompts. "
            "Then send any video straight to the Smart Uploader — AI auto-fills your highest-ranking metadata and auto-posts across every platform right on schedule."
        ),
        "echoTail": False,
        "padAfter": 0.85,
    },
    {
        "id": "act_07",
        "title": "Analytics, Reports & AI Automation",
        "text": (
            "Track every win with live database reconciliation, daily snapshot deltas, before-and-after change history, and seven-day growth forecasts. "
            "Let AI Comment Triage draft replies in your voice, and connect custom MCP workflows to run your entire media operation on autopilot."
        ),
        "echoTail": False,
        "padAfter": 1.0,
    },
    {
        "id": "act_08",
        "title": "Montage Finale & CTA",
        "text": (
            "Automate. Optimize. Edit. Publish. Scale. "
            "One platform. Zero bottlenecks. Unlimited creative speed. "
            "Power your entire social media empire — with Kashtrix."
        ),
        "echoTail": True,
        "padAfter": 2.4,
    },
]


async def synth_all_tts():
    fallback_voices = [VOICE, "en-US-GuyNeural", "en-US-ChristopherNeural"]
    for act in ACTS:
        raw_mp3 = os.path.join(AUDIO_DIR, f"{act['id']}_raw.mp3")
        if os.path.exists(raw_mp3) and os.path.getsize(raw_mp3) > 10000:
            print(f"TTS cached: {act['id']}", flush=True)
            continue
        last_err = None
        for attempt in range(4):
            v = fallback_voices[min(attempt, len(fallback_voices) - 1)]
            try:
                comm = edge_tts.Communicate(act["text"], v, rate=RATE, pitch=PITCH)
                await comm.save(raw_mp3)
                if os.path.exists(raw_mp3) and os.path.getsize(raw_mp3) > 5000:
                    print(f"TTS ok: {act['id']} ({v})", flush=True)
                    last_err = None
                    break
            except Exception as exc:
                last_err = exc
                print(f"TTS retry {attempt+1} for {act['id']} ({v}): {exc}", flush=True)
                await asyncio.sleep(2.0)
        if last_err is not None:
            raise last_err


def process_voice_clip(act):
    """Trim silence + clean broadcast EQ + punchy compressor + subtle clear studio room reverb."""
    raw_mp3 = os.path.join(AUDIO_DIR, f"{act['id']}_raw.mp3")
    clean_wav = os.path.join(AUDIO_DIR, f"{act['id']}_clean.wav")

    # Balanced, clear broadcast vocal chain:
    # - highpass 85Hz removes mud
    # - subtle warmth (+1.5dB @ 180Hz) + crisp broadcast presence (+3dB @ 3.2kHz) + air (+1.5dB @ 9kHz)
    # - punchy studio compression for bold commercial presence
    # - subtle tight studio room reverb (12% wet) so it sounds cinematic without ever muddying words
    # - optional light rhythmic echo tail on Act 1 hook & Act 8 brand CTA (18% / 8% wet)
    af_parts = [
        "silenceremove=start_periods=1:start_silence=0.04:start_threshold=-42dB:stop_periods=-1:stop_duration=0.38:stop_threshold=-42dB",
        "highpass=f=85",
        "equalizer=f=180:t=q:w=1.2:g=1.5",
        "equalizer=f=3200:t=q:w=1.4:g=3.0",
        "equalizer=f=9000:t=q:w=1.2:g=1.5",
        "acompressor=threshold=-16dB:ratio=3.2:attack=6:release=85:makeup=2.5dB",
        "aecho=0.85:0.88:26|52:0.11|0.05",
    ]
    if act.get("echoTail"):
        af_parts.append("aecho=0.85:0.82:210|420:0.16|0.07")
        af_parts.append("apad=pad_dur=0.6")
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
    if sig.ndim == 1:
        n = min(len(sig), len(buf) - i0)
        if n <= 0:
            return
        lg = gain * np.cos((pan + 1.0) * np.pi / 4.0)
        rg = gain * np.sin((pan + 1.0) * np.pi / 4.0)
        buf[i0 : i0 + n, 0] += sig[:n] * lg
        buf[i0 : i0 + n, 1] += sig[:n] * rg
    else:
        n = min(len(sig), len(buf) - i0)
        if n <= 0:
            return
        buf[i0 : i0 + n] += sig[:n] * gain


def kick(dur=0.22, f0=155.0, f1=42.0):
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    freq = f1 + (f0 - f1) * np.exp(-t * 38.0)
    ph = 2 * np.pi * np.cumsum(freq) / SR
    body = np.sin(ph) * np.exp(-t * 14.0)
    click = np.sin(2 * np.pi * 2200 * t) * np.exp(-t * 200.0) * 0.25
    return np.tanh((body + click) * 1.45)


def clap_snare(dur=0.14, seed=1):
    rng = np.random.default_rng(seed)
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    n = rng.standard_normal(len(t))
    hp = np.diff(n, prepend=0) * 0.65
    tone = np.sin(2 * np.pi * 220 * t) * np.exp(-t * 42.0) * 0.35
    return hp * np.exp(-t * 26.0) + tone


def hihat(dur=0.042, seed=7):
    rng = np.random.default_rng(seed)
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    n = rng.standard_normal(len(t))
    hp = np.diff(np.diff(n, prepend=0), prepend=0) * 0.35
    return hp * np.exp(-t * 90.0)


def synth_pluck(freq, dur=0.28, bright=0.65):
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    s = (
        np.sin(2 * np.pi * freq * t)
        + bright * 0.48 * np.sin(2 * np.pi * freq * 2 * t) * np.exp(-t * 9)
        + bright * 0.24 * np.sin(2 * np.pi * freq * 3 * t) * np.exp(-t * 15)
    )
    env = (1 - np.exp(-t * 240.0)) * np.exp(-t * 7.8)
    return s * env * 0.6


def sfx_whoosh(dur=0.55, seed=19):
    rng = np.random.default_rng(seed)
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    p = t / dur
    env = np.sin(p * np.pi) ** 1.6
    n = rng.standard_normal(len(t))
    # Smooth band-like sweep using cumulative average diff
    w = np.diff(n, prepend=0) * 0.45
    tone = np.sin(2 * np.pi * np.cumsum(160 + 720 * np.sin(p * np.pi)) / SR) * 0.25
    return (w + tone) * env * 0.72


def sfx_sub_impact(dur=0.85):
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    freq = 36.0 + 135.0 * np.exp(-t * 22.0)
    ph = 2 * np.pi * np.cumsum(freq) / SR
    sub = np.sin(ph) * np.exp(-t * 4.2)
    snap = np.sin(2 * np.pi * 1650 * t) * np.exp(-t * 110.0) * 0.35
    return np.tanh((sub + snap) * 1.4) * 0.85


def sfx_riser(dur=0.95, seed=42):
    rng = np.random.default_rng(seed)
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    p = t / dur
    sweep = np.sin(2 * np.pi * np.cumsum(150 + 1150 * (p ** 2.1)) / SR) * 0.32
    noise = np.diff(rng.standard_normal(len(t)), prepend=0) * 0.28
    return (sweep + noise) * (p ** 2.2) * 0.7


def sfx_ui_click(freq=1850.0, dur=0.04):
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    return (np.sin(2 * np.pi * freq * t) + 0.45 * np.sin(2 * np.pi * freq * 1.8 * t)) * np.exp(-t * 140.0) * 0.55


def sfx_chime(freq=880.0, dur=0.75):
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    sig = np.sin(2 * np.pi * freq * t) + 0.35 * np.sin(2 * np.pi * freq * 2.0 * t) * np.exp(-t * 4) + 0.18 * np.sin(2 * np.pi * freq * 3.0 * t) * np.exp(-t * 7)
    return sig * (1 - np.exp(-t * 220)) * np.exp(-t * 3.8) * 0.55


def moving_avg_fast(x, win):
    cs = np.cumsum(np.insert(x, 0, 0.0))
    out = np.empty_like(x)
    half = win // 2
    idx_hi = np.minimum(len(x), np.arange(len(x)) + half + 1)
    idx_lo = np.maximum(0, np.arange(len(x)) - half)
    out[:] = (cs[idx_hi] - cs[idx_lo]) / np.maximum(1, idx_hi - idx_lo)
    return out


def main():
    asyncio.run(synth_all_tts())

    # 1. Process all 8 voice acts and compute exact timeline map
    act_entries = []
    voice_clips = []
    cursor = 0.65  # punchy intro impact before voice begins

    for idx, act in enumerate(ACTS):
        stereo, dur = process_voice_clip(act)
        start_sec = round(cursor, 3)
        end_sec = round(cursor + dur, 3)
        scene_start = 0.0 if idx == 0 else round(start_sec - 0.35, 3)
        cursor = end_sec + act["padAfter"]
        act_entries.append({
            "index": idx,
            "id": act["id"],
            "title": act["title"],
            "text": act["text"],
            "voiceStart": start_sec,
            "voiceEnd": end_sec,
            "sceneStart": scene_start,
        })
        voice_clips.append((start_sec, stereo))

    total_dur = round(cursor + 0.6, 2)
    for i, e in enumerate(act_entries):
        e["sceneEnd"] = act_entries[i + 1]["sceneStart"] if i < len(act_entries) - 1 else total_dur
        e["sceneDuration"] = round(e["sceneEnd"] - e["sceneStart"], 3)

    print(f"Total timeline duration: {total_dur:.2f}s across {len(act_entries)} acts")
    for e in act_entries:
        print(f"  {e['id']} ({e['title']}): scene {e['sceneStart']:.2f}s -> {e['sceneEnd']:.2f}s ({e['sceneDuration']:.2f}s) | voice {e['voiceStart']:.2f}s -> {e['voiceEnd']:.2f}s")

    n_samples = int(total_dur * SR)
    voice_bus = np.zeros((n_samples, 2), dtype=np.float64)
    music_bus = np.zeros((n_samples, 2), dtype=np.float64)
    sfx_bus = np.zeros((n_samples, 2), dtype=np.float64)

    for st, stereo in voice_clips:
        add_stereo(voice_bus, st, stereo, gain=0.95)

    # 2. Synthesize energetic 128 BPM evolving electronic montage beat across full duration
    beat = 60.0 / 128.0  # 0.46875s per beat
    step = beat / 4.0    # 16th note
    chords = [
        [220.0, 261.63, 329.63, 392.0],   # Am7
        [174.61, 220.0, 261.63, 329.63],  # Fmaj7
        [196.0, 246.94, 293.66, 392.0],   # G6
        [164.81, 196.0, 246.94, 329.63],  # Em7
    ]
    bass_roots = [55.0, 43.65, 49.0, 41.2]

    final_act_start = act_entries[-1]["sceneStart"]
    total_steps = int((total_dur - 0.8) / step)
    for s in range(total_steps):
        t = s * step
        # Brief dramatic silence drop right before Act 8 montage finale!
        if final_act_start - 0.42 <= t < final_act_start - 0.02:
            continue
        bar = (s // 16) % 4
        # Energetic four-on-the-floor kick + syncopated montage punches in Act 1 & Act 8
        in_finale = t >= final_act_start
        if s % 4 == 0 or (in_finale and s % 16 == 14):
            add_stereo(music_bus, t, kick(), 0.72 if in_finale else 0.62, 0.0)
        if s % 8 == 4:
            add_stereo(music_bus, t, clap_snare(seed=s + 5), 0.46 if in_finale else 0.36, 0.06)
        if s % 2 == 1 or (in_finale and s % 16 >= 12):
            add_stereo(music_bus, t, hihat(seed=s + 17), 0.22 if s % 4 == 1 else 0.30, -0.25 if s % 2 == 1 else 0.25)
        if s % 4 in (0, 2):
            b_freq = bass_roots[bar] * (2.0 if s % 8 == 6 else 1.0)
            add_stereo(music_bus, t, synth_pluck(b_freq, 0.22, 0.4), 0.48, 0.0)
        if s % 4 == 0 or s % 16 in (6, 10, 14):
            ch = chords[bar]
            note = ch[(s // 2) % len(ch)] * (2.0 if in_finale and s % 8 == 0 else 1.0)
            add_stereo(music_bus, t, synth_pluck(note, 0.26, 0.78), 0.24, -0.32 if s % 2 == 0 else 0.32)

    # 3. Precision Foley SFX locked to every Act transition, riser, UI click & finale montage cuts!
    add_stereo(sfx_bus, 0.02, sfx_sub_impact(), 0.85, 0.0)
    add_stereo(sfx_bus, 0.32, sfx_whoosh(0.45, 11), 0.55, -0.2)

    for i, e in enumerate(act_entries):
        st = e["sceneStart"]
        if i > 0:
            add_stereo(sfx_bus, max(0, st - 0.92), sfx_riser(0.90, 30 + i), 0.48, 0.0)
            add_stereo(sfx_bus, max(0, st - 0.16), sfx_whoosh(0.48, 50 + i), 0.62, 0.25 if i % 2 == 0 else -0.25)
            add_stereo(sfx_bus, st, sfx_sub_impact(0.75), 0.78, 0.0)
        # Subtle UI clicks & chimes inside each act synced to animation reveals
        dur = e["sceneDuration"]
        for frac, freq in [(0.18, 1750.0), (0.42, 2100.0), (0.68, 1920.0)]:
            add_stereo(sfx_bus, st + dur * frac, sfx_ui_click(freq), 0.30, -0.25 if frac < 0.5 else 0.25)
        add_stereo(sfx_bus, st + dur * 0.52, sfx_chime(880.0 if i % 2 == 0 else 1046.5), 0.26, 0.2)

    # Extra rapid montage slam SFX during Act 8 rapid flash-cuts
    for k in range(5):
        add_stereo(sfx_bus, final_act_start + 0.35 + k * 0.65, sfx_ui_click(1450 + k * 160, 0.055), 0.42, -0.2 if k % 2 == 0 else 0.2)
    add_stereo(sfx_bus, total_dur - 2.6, sfx_sub_impact(0.95), 0.85, 0.0)
    add_stereo(sfx_bus, total_dur - 2.55, sfx_chime(659.25, 1.4), 0.48, 0.0)

    # 4. O(N) Smooth Sidechain Auto-Ducking of Music under Voice!
    voice_env = moving_avg_fast(np.max(np.abs(voice_bus), axis=1), int(0.28 * SR))
    speech_mask = np.clip((voice_env - 0.012) / 0.045, 0.0, 1.0)
    # Duck music to 26% when speaking, swell cleanly to 78% between acts & finale!
    music_gain = 0.76 - 0.50 * speech_mask
    music_ducked = music_bus * music_gain[:, None]

    # Soft master fade-out last 0.7s
    fo = int(0.7 * SR)
    music_ducked[-fo:] *= np.linspace(1.0, 0.0, fo)[:, None]
    sfx_bus[-fo:] *= np.linspace(1.0, 0.0, fo)[:, None]

    # Combine & gentle soft-clip master bus
    master = voice_bus * 1.05 + music_ducked * 0.58 + sfx_bus * 0.46
    master = np.tanh(master * 1.08) * 0.90

    master_wav = os.path.join(WORK_DIR, "master_audio.wav")
    pcm = (np.clip(master, -0.96, 0.96) * 32767.0).astype(np.int16)
    with wave.open(master_wav, "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())

    timeline_json = {
        "title": "Kashtrix — Omni-Channel Social Media & AI Video Studio (2-Min Commercial)",
        "totalDuration": total_dur,
        "bpm": 128,
        "acts": act_entries,
    }
    with open(os.path.join(WORK_DIR, "timeline.json"), "w", encoding="utf-8") as f:
        json.dump(timeline_json, f, indent=2)

    print(f"MASTER_AUDIO_OK -> {master_wav} ({total_dur:.2f}s)")


if __name__ == "__main__":
    main()
