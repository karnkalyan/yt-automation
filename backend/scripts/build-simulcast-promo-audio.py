#!/usr/bin/env python3
"""
Builds the complete studio commercial audio master for Simulcast Technologies Pvt. Ltd. (simulcast.com.np)
Matching the exact energetic broadcast audio style of build-kashtrix-promo-audio.py:
- Fast, bold Edge-TTS voiceover (en-US-AndrewMultilingualNeural, +13% rate, +1Hz pitch)
- Clean broadcast EQ + punchy compressor + subtle clear studio room reverb (zero mud!)
- Balanced echo tail ONLY on opening hook (Act 1) & closing brand tagline (Act 8)
- Fresh 126 BPM broadcast-tech electronic montage beat (F#m -> D -> A -> E progression — distinct key!)
- Precision risers, whooshes, sub-impacts, broadcast tone pings, UI clicks & montage slams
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
WORK_DIR = os.path.join(BACKEND_ROOT, "uploads", "shorts", "simulcast-promo-ad")
AUDIO_DIR = os.path.join(WORK_DIR, "audio")
os.makedirs(AUDIO_DIR, exist_ok=True)

VOICE = "en-US-AndrewMultilingualNeural"
RATE = "+13%"
PITCH = "+1Hz"

ACTS = [
    {
        "id": "act_01",
        "title": "Kinetic Opening Hook",
        "text": (
            "Software. Systems. Infrastructure. Connected by design. "
            "Most companies sell you separate pieces. "
            "Simulcast Technologies engineers the complete broadcast, cloud, and enterprise ecosystem — built right in Nepal."
        ),
        "echoTail": True,
        "padAfter": 0.85,
    },
    {
        "id": "act_02",
        "title": "Broadcast & Media Engineering",
        "text": (
            "Reliable from studio to screen — twenty-four seven. "
            "Automated channel playout, real-time motion graphics and on-air C G, digital newsroom workflows, "
            "media asset management, and D V B C or S two digital headends engineered into one seamless pipeline."
        ),
        "echoTail": False,
        "padAfter": 0.8,
    },
    {
        "id": "act_03",
        "title": "IPTV, OTT & Live Monitoring",
        "text": (
            "Deliver every frame across satellite, cable, and every connected screen. "
            "Live ingest, multi-bitrate transcoding, end-to-end I P T V and O T T platforms, "
            "paired with centralized multiviewer monitoring that protects every single signal in real time."
        ),
        "echoTail": False,
        "padAfter": 0.8,
    },
    {
        "id": "act_04",
        "title": "Enterprise Software & Telecom OSS/BSS",
        "text": (
            "More than services — systems built for real work. "
            "From carrier-grade telecom O S S and B S S subscriber billing to custom web platforms, "
            "i O S and Android apps, and secure A P I integrations crafted around the way your team actually operates."
        ),
        "echoTail": False,
        "padAfter": 0.8,
    },
    {
        "id": "act_05",
        "title": "Agentic AI & Smart Automation",
        "text": (
            "Multiply your team's speed with intelligent operations. "
            "Agentic A I automation, smart customer engagement, automated newsroom handoffs, "
            "and task orchestration workflows designed to remove bottlenecks across your entire organization."
        ),
        "echoTail": False,
        "padAfter": 0.8,
    },
    {
        "id": "act_06",
        "title": "Data Centers, Servers & Networks",
        "text": (
            "Every great platform stands on rock-solid infrastructure. "
            "High-resiliency servers, scalable cloud architecture, data-center integration, "
            "and secure enterprise networking — engineered for continuous uptime from day one."
        ),
        "echoTail": False,
        "padAfter": 0.8,
    },
    {
        "id": "act_07",
        "title": "Trusted Partners & End-to-End Delivery",
        "text": (
            "Trusted by leading broadcasters, I S Ps, and institutions across Nepal — "
            "from A P One H D, T V Today, Fewa H D, and Laxmi T V to Earth News and Kisan Net. "
            "We deliver every stage: Understand, Architect, Integrate, Train, and ongoing A M C support."
        ),
        "echoTail": False,
        "padAfter": 0.9,
    },
    {
        "id": "act_08",
        "title": "Finale & Brand CTA",
        "text": (
            "Every frame. Every signal. Every second. "
            "Software. Systems. Infrastructure. Connected by design. "
            "Start your next mission-critical project — with Simulcast Technologies."
        ),
        "echoTail": True,
        "padAfter": 2.3,
    },
]


async def synth_all_tts():
    # Retry primary voice 3 times first so narrator voice stays 100% consistent across all 8 acts!
    voice_plan = [VOICE, VOICE, VOICE, "en-US-GuyNeural", "en-US-ChristopherNeural"]
    for act in ACTS:
        raw_mp3 = os.path.join(AUDIO_DIR, f"{act['id']}_raw.mp3")
        if os.path.exists(raw_mp3) and os.path.getsize(raw_mp3) > 8000:
            print(f"TTS cached: {act['id']}", flush=True)
            continue
        last_err = None
        for attempt, v in enumerate(voice_plan):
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
    raw_mp3 = os.path.join(AUDIO_DIR, f"{act['id']}_raw.mp3")
    clean_wav = os.path.join(AUDIO_DIR, f"{act['id']}_clean.wav")

    # Exact clean commercial broadcast chain (same clarity & tasteful echo as Kashtrix promo!)
    af_parts = [
        "silenceremove=start_periods=1:start_silence=0.04:start_threshold=-42dB:stop_periods=-1:stop_duration=0.36:stop_threshold=-42dB",
        "highpass=f=85",
        "equalizer=f=185:t=q:w=1.2:g=1.6",
        "equalizer=f=3250:t=q:w=1.4:g=3.1",
        "equalizer=f=9200:t=q:w=1.2:g=1.6",
        "acompressor=threshold=-16dB:ratio=3.2:attack=6:release=85:makeup=2.6dB",
        "aecho=0.85:0.88:26|52:0.11|0.05",
    ]
    if act.get("echoTail"):
        af_parts.append("aecho=0.85:0.82:215|430:0.16|0.07")
        af_parts.append("apad=pad_dur=0.55")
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


def kick(dur=0.22, f0=162.0, f1=44.0):
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    freq = f1 + (f0 - f1) * np.exp(-t * 36.0)
    ph = 2 * np.pi * np.cumsum(freq) / SR
    body = np.sin(ph) * np.exp(-t * 14.0)
    click = np.sin(2 * np.pi * 2350 * t) * np.exp(-t * 210.0) * 0.24
    return np.tanh((body + click) * 1.48)


def clap_snare(dur=0.14, seed=1):
    rng = np.random.default_rng(seed)
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    hp = np.diff(rng.standard_normal(len(t)), prepend=0) * 0.65
    tone = np.sin(2 * np.pi * 235 * t) * np.exp(-t * 42.0) * 0.34
    return hp * np.exp(-t * 26.0) + tone


def hihat(dur=0.042, seed=7):
    rng = np.random.default_rng(seed)
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    n = rng.standard_normal(len(t))
    return np.diff(np.diff(n, prepend=0), prepend=0) * 0.34 * np.exp(-t * 90.0)


def synth_pluck(freq, dur=0.28, bright=0.68):
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    s = (
        np.sin(2 * np.pi * freq * t)
        + bright * 0.48 * np.sin(2 * np.pi * freq * 2 * t) * np.exp(-t * 9)
        + bright * 0.22 * np.sin(2 * np.pi * freq * 3 * t) * np.exp(-t * 15)
    )
    return s * (1 - np.exp(-t * 240.0)) * np.exp(-t * 7.6) * 0.6


def warm_pad(freqs, dur=1.9):
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    env = np.sin(np.pi * t / dur) ** 0.85
    sig = sum(np.sin(2 * np.pi * f * t) + 0.25 * np.sin(2 * np.pi * f * 1.003 * t) for f in freqs)
    return sig / len(freqs) * env * 0.22


def sfx_whoosh(dur=0.52, seed=19):
    rng = np.random.default_rng(seed)
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    p = t / dur
    env = np.sin(p * np.pi) ** 1.55
    w = np.diff(rng.standard_normal(len(t)), prepend=0) * 0.45
    tone = np.sin(2 * np.pi * np.cumsum(190 + 780 * np.sin(p * np.pi)) / SR) * 0.26
    return (w + tone) * env * 0.72


def sfx_sub_impact(dur=0.88):
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    freq = 38.0 + 145.0 * np.exp(-t * 22.0)
    ph = 2 * np.pi * np.cumsum(freq) / SR
    sub = np.sin(ph) * np.exp(-t * 4.1)
    snap = np.sin(2 * np.pi * 1850 * t) * np.exp(-t * 115.0) * 0.34
    return np.tanh((sub + snap) * 1.42) * 0.86


def sfx_riser(dur=0.92, seed=42):
    rng = np.random.default_rng(seed)
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    p = t / dur
    sweep = np.sin(2 * np.pi * np.cumsum(165 + 1280 * (p ** 2.15)) / SR) * 0.32
    noise = np.diff(rng.standard_normal(len(t)), prepend=0) * 0.28
    return (sweep + noise) * (p ** 2.2) * 0.7


def sfx_ui_click(freq=1950.0, dur=0.04):
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    return (np.sin(2 * np.pi * freq * t) + 0.45 * np.sin(2 * np.pi * freq * 1.85 * t)) * np.exp(-t * 145.0) * 0.55


def sfx_chime(freq=987.77, dur=0.80):
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    sig = (
        np.sin(2 * np.pi * freq * t)
        + 0.34 * np.sin(2 * np.pi * freq * 2.0 * t) * np.exp(-t * 4)
        + 0.18 * np.sin(2 * np.pi * freq * 3.0 * t) * np.exp(-t * 7)
    )
    return sig * (1 - np.exp(-t * 220)) * np.exp(-t * 3.6) * 0.55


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

    act_entries = []
    voice_clips = []
    cursor = 0.62

    for idx, act in enumerate(ACTS):
        stereo, dur = process_voice_clip(act)
        start_sec = round(cursor, 3)
        end_sec = round(cursor + dur, 3)
        scene_start = 0.0 if idx == 0 else round(start_sec - 0.34, 3)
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

    print(f"Simulcast Total duration: {total_dur:.2f}s across {len(act_entries)} acts")
    for e in act_entries:
        print(f"  {e['id']} ({e['title']}): {e['sceneStart']:.2f}s -> {e['sceneEnd']:.2f}s ({e['sceneDuration']:.2f}s) | voice {e['voiceStart']:.2f}s -> {e['voiceEnd']:.2f}s")

    n_samples = int(total_dur * SR)
    voice_bus = np.zeros((n_samples, 2), dtype=np.float64)
    music_bus = np.zeros((n_samples, 2), dtype=np.float64)
    sfx_bus = np.zeros((n_samples, 2), dtype=np.float64)

    for st, stereo in voice_clips:
        add_stereo(voice_bus, st, stereo, gain=0.96)

    # Fresh 126 BPM Broadcast-Tech Electronic Progression (F#m - D - A - E)
    beat = 60.0 / 126.0
    step = beat / 4.0
    chords = [
        [185.00, 220.00, 277.18, 329.63],  # F#m7
        [146.83, 185.00, 220.00, 277.18],  # Dmaj7
        [220.00, 277.18, 329.63, 415.30],  # Amaj7
        [164.81, 207.65, 246.94, 329.63],  # E6
    ]
    bass_roots = [46.25, 36.71, 55.00, 41.20]

    final_act_start = act_entries[-1]["sceneStart"]
    total_steps = int((total_dur - 0.7) / step)
    for s in range(total_steps):
        t = s * step
        # Dramatic breath drop right before finale!
        if final_act_start - 0.42 <= t < final_act_start - 0.02:
            continue
        bar = (s // 16) % 4
        in_finale = t >= final_act_start
        if s % 16 == 0:
            add_stereo(music_bus, t, warm_pad(chords[bar], dur=beat * 4.2), 0.34 if in_finale else 0.24, 0.0)
        if s % 4 == 0 or (in_finale and s % 16 == 14):
            add_stereo(music_bus, t, kick(), 0.74 if in_finale else 0.62, 0.0)
        if s % 8 == 4:
            add_stereo(music_bus, t, clap_snare(seed=s + 9), 0.48 if in_finale else 0.37, 0.05)
        if s % 2 == 1 or (in_finale and s % 16 >= 12):
            add_stereo(music_bus, t, hihat(seed=s + 21), 0.22 if s % 4 == 1 else 0.31, -0.26 if s % 2 == 1 else 0.26)
        if s % 4 in (0, 2):
            b_freq = bass_roots[bar] * (2.0 if s % 8 == 6 else 1.0)
            add_stereo(music_bus, t, synth_pluck(b_freq, 0.23, 0.42), 0.50, 0.0)
        if s % 4 == 0 or s % 16 in (6, 10, 14):
            ch = chords[bar]
            note = ch[(s // 2) % len(ch)] * (2.0 if in_finale and s % 8 == 0 else 1.0)
            add_stereo(music_bus, t, synth_pluck(note, 0.27, 0.78), 0.26, -0.32 if s % 2 == 0 else 0.32)

    # Precision broadcast SFX locked to every Act cut, reveal & finale slam
    add_stereo(sfx_bus, 0.02, sfx_sub_impact(), 0.86, 0.0)
    add_stereo(sfx_bus, 0.28, sfx_whoosh(0.45, 11), 0.56, -0.22)
    add_stereo(sfx_bus, 0.90, sfx_ui_click(2100, 0.05), 0.38, 0.2)
    add_stereo(sfx_bus, 1.55, sfx_ui_click(2350, 0.05), 0.38, -0.2)

    for i, e in enumerate(act_entries):
        st = e["sceneStart"]
        dur = e["sceneDuration"]
        if i > 0:
            add_stereo(sfx_bus, max(0, st - 0.90), sfx_riser(0.88, 30 + i), 0.50, 0.0)
            add_stereo(sfx_bus, max(0, st - 0.15), sfx_whoosh(0.46, 50 + i), 0.62, 0.26 if i % 2 == 0 else -0.26)
            add_stereo(sfx_bus, st, sfx_sub_impact(0.76), 0.78, 0.0)
        for frac, freq in [(0.16, 1800.0), (0.38, 2150.0), (0.62, 1960.0), (0.82, 2320.0)]:
            add_stereo(sfx_bus, st + dur * frac, sfx_ui_click(freq), 0.30, -0.24 if frac < 0.5 else 0.24)
        add_stereo(sfx_bus, st + dur * 0.48, sfx_chime(987.77 if i % 2 == 0 else 1174.66), 0.25, 0.2)

    for k in range(3):
        add_stereo(sfx_bus, final_act_start + 0.30 + k * 0.62, sfx_sub_impact(0.42), 0.55, 0.0)
        add_stereo(sfx_bus, final_act_start + 0.32 + k * 0.62, sfx_ui_click(1600 + k * 240, 0.055), 0.45, -0.2 if k % 2 == 0 else 0.2)

    add_stereo(sfx_bus, total_dur - 2.4, sfx_sub_impact(0.95), 0.88, 0.0)
    add_stereo(sfx_bus, total_dur - 2.35, sfx_chime(739.99, 1.5), 0.50, 0.0)

    # Smooth sidechain auto-ducking of music under speech (crystal clear narration!)
    voice_env = moving_avg_fast(np.max(np.abs(voice_bus), axis=1), int(0.28 * SR))
    speech_mask = np.clip((voice_env - 0.012) / 0.045, 0.0, 1.0)
    music_gain = 0.76 - 0.52 * speech_mask
    music_ducked = music_bus * music_gain[:, None]

    fo = int(0.75 * SR)
    music_ducked[-fo:] *= np.linspace(1.0, 0.0, fo)[:, None]
    sfx_bus[-fo:] *= np.linspace(1.0, 0.0, fo)[:, None]

    master = voice_bus * 1.06 + music_ducked * 0.54 + sfx_bus * 0.45
    master = np.tanh(master * 1.08) * 0.90

    master_wav = os.path.join(WORK_DIR, "master_audio.wav")
    pcm = (np.clip(master, -0.96, 0.96) * 32767.0).astype(np.int16)
    with wave.open(master_wav, "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())

    timeline_json = {
        "title": "Simulcast Technologies Pvt. Ltd. — Official Promotional Commercial",
        "brandUrl": "https://simulcast.com.np/",
        "totalDuration": total_dur,
        "bpm": 126,
        "acts": act_entries,
    }
    with open(os.path.join(WORK_DIR, "timeline.json"), "w", encoding="utf-8") as f:
        json.dump(timeline_json, f, indent=2)

    print(f"SIMULCAST_AUDIO_OK -> {master_wav} ({total_dur:.2f}s)")


if __name__ == "__main__":
    main()
