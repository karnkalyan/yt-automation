import json
import os
import math
import asyncio
import subprocess
import numpy as np
import soundfile as sf
import edge_tts

BACKEND_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FFMPEG_BIN = os.environ.get("FFMPEG_BIN") or ("ffmpeg.exe" if os.name == "nt" else "ffmpeg")

OUT_DIR = os.path.join(BACKEND_ROOT, "uploads", "shorts", "bd-blockbuster-30s-sample")
TTS_DIR = os.path.join(OUT_DIR, "tts")
VOICE = "en-US-BrianMultilingualNeural"
RATE = "+7%"
SR = 44100

SCENES = [
    {
        "id": "s01",
        "chapter": "01 · THE $50M OFFER",
        "title": "Dallas, Year 2000",
        "sfx": "chime",
        "narration": "In 2000, Netflix co-founder Reed Hastings flew to Dallas with a bold offer: sell Netflix to Blockbuster for 50 million dollars.",
    },
    {
        "id": "s02",
        "chapter": "02 · THE LATE-FEE TRAP",
        "title": "9,000 Stores & $800M Late Fees",
        "sfx": "thud",
        "narration": "Blockbuster was earning 800 million dollars a year from late fees across 9,000 stores, so CEO John Antioco turned the deal down.",
    },
    {
        "id": "s03",
        "chapter": "03 · THE PIVOT",
        "title": "Zero Late Fees & Streaming",
        "sfx": "chime",
        "narration": "Netflix doubled down on flat monthly subscriptions, killed late fees, and launched instant streaming straight into millions of homes.",
    },
    {
        "id": "s04",
        "chapter": "04 · THE COLLAPSE",
        "title": "September 2010: Chapter 11",
        "sfx": "thud",
        "narration": "By September 2010, Blockbuster filed for bankruptcy—proving that protecting yesterday's fees can destroy tomorrow's empire.",
    },
]


def synth_whoosh(dur=0.25):
    n = int(dur * SR)
    t = np.linspace(0, dur, n, endpoint=False)
    noise = np.random.default_rng(7).normal(0, 1, n)
    env = np.sin(np.pi * t / dur) ** 1.5
    out = np.zeros(n, dtype=np.float32)
    prev = 0.0
    for i in range(n):
        prev = prev + 0.16 * (noise[i] - prev)
        out[i] = prev * env[i] * 0.18
    return np.stack([out, out * 0.92], axis=1)


def synth_chime(freq=987.77, dur=0.35):
    n = int(dur * SR)
    t = np.linspace(0, dur, n, endpoint=False)
    sig = (0.6 * np.sin(2 * np.pi * freq * t) + 0.4 * np.sin(2 * np.pi * freq * 1.5 * t)) * np.exp(-t * 9.5)
    sig = (sig * 0.15).astype(np.float32)
    return np.stack([sig, sig], axis=1)


def synth_thud(dur=0.24):
    n = int(dur * SR)
    t = np.linspace(0, dur, n, endpoint=False)
    f = 135.0 * np.exp(-t * 14.0) + 42.0
    sig = (np.sin(2 * np.pi * f * t) * np.exp(-t * 11.0) * 0.30).astype(np.float32)
    return np.stack([sig, sig], axis=1)


def synth_story_bed(dur_sec):
    n = int(dur_sec * SR)
    t = np.linspace(0, dur_sec, n, endpoint=False)
    bar = (t // 3.5).astype(int) % 4
    ratios = np.where(bar == 0, 1.0, np.where(bar == 1, 1.125, np.where(bar == 2, 0.89, 0.75)))
    f1 = 110.0 * ratios
    pad = (0.45 * np.sin(2 * np.pi * np.cumsum(f1) / SR) + 0.28 * np.sin(2 * np.pi * np.cumsum(f1 * 1.498) / SR))
    beat = t % 0.875
    pulse = 0.08 * np.sin(2 * np.pi * 55.0 * t) * np.exp(-beat * 9.0)
    w = (pad * 0.032 + pulse * 0.035).astype(np.float32)
    fn = min(n // 4, int(1.0 * SR))
    w[:fn] *= np.linspace(0, 1, fn)
    w[-fn:] *= np.linspace(1, 0, fn)
    return np.stack([w, w * 0.96], axis=1)


def add_sfx(mix, sfx, at_sec):
    idx = max(0, int(at_sec * SR))
    end = min(len(mix), idx + len(sfx))
    if end > idx:
        mix[idx:end] += sfx[: end - idx]


async def main():
    os.makedirs(TTS_DIR, exist_ok=True)
    clips = []
    cur = 0.0
    for sc in SCENES:
        mp3_p = os.path.join(TTS_DIR, f"{sc['id']}.mp3")
        wav_p = os.path.join(TTS_DIR, f"{sc['id']}.wav")
        if not os.path.exists(wav_p):
            comm = edge_tts.Communicate(sc["narration"], VOICE, rate=RATE)
            await comm.save(mp3_p)
            subprocess.run([
                FFMPEG_BIN, "-y", "-v", "error", "-i", mp3_p,
                "-af", "silenceremove=start_periods=1:start_duration=0.04:start_threshold=-42dB,areverse,silenceremove=start_periods=1:start_duration=0.04:start_threshold=-42dB,areverse",
                "-ac", "2", "-ar", str(SR), wav_p,
            ], check=True)
            if os.path.exists(mp3_p):
                os.remove(mp3_p)
        data, _ = sf.read(wav_p, dtype="float32")
        if data.ndim == 1:
            data = np.stack([data, data], axis=1)
        sp_dur = len(data) / SR
        gap = 0.40 if sc["id"] == "s04" else 0.22
        slot_dur = round(math.ceil((0.10 + sp_dur + gap) * 30.0) / 30.0, 3)
        item = dict(sc)
        item["startTime"] = round(cur, 3)
        item["duration"] = slot_dur
        item["endTime"] = round(cur + slot_dur, 3)
        item["voiceStart"] = round(cur + 0.10, 3)
        item["voiceEnd"] = round(cur + 0.10 + sp_dur, 3)
        clips.append((item, data))
        cur += slot_dur

    total_dur = round(cur, 3)
    total_samples = int(math.ceil(total_dur * SR))
    mix = synth_story_bed(total_dur + 0.5)[:total_samples]
    whoosh, chime, thud = synth_whoosh(), synth_chime(), synth_thud()

    for i, (sc, data) in enumerate(clips):
        s_idx = int(sc["voiceStart"] * SR)
        e_idx = min(total_samples, s_idx + len(data))
        mix[s_idx:e_idx] *= 0.38
        mix[s_idx:e_idx] += data[: e_idx - s_idx] * 0.95
        if i > 0:
            add_sfx(mix, whoosh, max(0.0, sc["startTime"] - 0.05))
        add_sfx(mix, chime if sc["sfx"] == "chime" else thud, sc["startTime"] + 0.35)

    raw = os.path.join(OUT_DIR, "raw.wav")
    master = os.path.join(OUT_DIR, "master_audio.wav")
    sf.write(raw, mix, SR)
    subprocess.run([FFMPEG_BIN, "-y", "-v", "error", "-i", raw, "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", master], check=True)
    os.remove(raw)

    tl = {"totalDuration": total_dur, "scenes": [c[0] for c in clips]}
    with open(os.path.join(OUT_DIR, "timeline.json"), "w", encoding="utf-8") as f:
        json.dump(tl, f, indent=2)
    print(f"BUILT_30S_AUDIO: {total_dur:.2f}s (zero dead pauses + SFX)")


if __name__ == "__main__":
    asyncio.run(main())
