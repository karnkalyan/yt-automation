import json
import os
import sys
import math
import asyncio
import subprocess
import numpy as np
import soundfile as sf
import edge_tts

BACKEND_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FFMPEG_BIN = os.environ.get("FFMPEG_BIN") or ("ffmpeg.exe" if os.name == "nt" else "ffmpeg")

SPECS_PATH = os.path.join(BACKEND_ROOT, "src", "data", "bd5x10minSpecs.json")
BASE_OUT = os.path.join(BACKEND_ROOT, "uploads", "shorts")
VOICE = "en-US-BrianMultilingualNeural"
RATE = "+6%"  # Brisk, engaging storytelling pace
SR = 44100


async def tts_trimmed_wav(text: str, mp3_path: str, wav_path: str):
    if not os.path.exists(wav_path):
        comm = edge_tts.Communicate(text, VOICE, rate=RATE)
        await comm.save(mp3_path)
        # Trim leading/trailing dead silence so scenes chain tightly with zero awkward pauses
        subprocess.run(
            [
                FFMPEG_BIN, "-y", "-v", "error", "-i", mp3_path,
                "-af", "silenceremove=start_periods=1:start_duration=0.05:start_threshold=-42dB,areverse,silenceremove=start_periods=1:start_duration=0.05:start_threshold=-42dB,areverse",
                "-ac", "2", "-ar", str(SR), wav_path,
            ],
            check=True,
        )
        if os.path.exists(mp3_path):
            os.remove(mp3_path)


def synth_whoosh(dur: float = 0.28) -> np.ndarray:
    n = int(dur * SR)
    t = np.linspace(0, dur, n, endpoint=False)
    noise = np.random.default_rng(42).normal(0, 1, n)
    # Soft band-limited sweep envelope
    env = np.sin(np.pi * t / dur) ** 1.6
    # Simple 1-pole lowpass sweep
    out = np.zeros(n, dtype=np.float32)
    alpha = 0.14
    prev = 0.0
    for i in range(n):
        prev = prev + alpha * (noise[i] - prev)
        out[i] = prev * env[i] * 0.18
    return np.stack([out, out * 0.92], axis=1)


def synth_chime(freq: float = 880.0, dur: float = 0.35) -> np.ndarray:
    n = int(dur * SR)
    t = np.linspace(0, dur, n, endpoint=False)
    sig = (0.6 * np.sin(2 * np.pi * freq * t) + 0.4 * np.sin(2 * np.pi * (freq * 1.5) * t)) * np.exp(-t * 9.0)
    sig = (sig * 0.16).astype(np.float32)
    return np.stack([sig, sig], axis=1)


def synth_thud(dur: float = 0.24) -> np.ndarray:
    n = int(dur * SR)
    t = np.linspace(0, dur, n, endpoint=False)
    f = 130.0 * np.exp(-t * 14.0) + 42.0
    sig = np.sin(2 * np.pi * f * t) * np.exp(-t * 12.0) * 0.32
    sig = sig.astype(np.float32)
    return np.stack([sig, sig], axis=1)


def synth_story_bed(dur_sec: float, root_hz: float = 110.0) -> np.ndarray:
    """Slow, warm documentary background music bed (soft chord progression, zero harshness)."""
    n = int(dur_sec * SR)
    t = np.linspace(0, dur_sec, n, endpoint=False)
    # 4-bar chord cycle every 16s: I - V - vi - IV feel
    bar = (t // 4.0).astype(int) % 4
    ratios = np.where(bar == 0, 1.0, np.where(bar == 1, 1.125, np.where(bar == 2, 0.89, 0.75)))
    f1 = root_hz * ratios
    f2 = f1 * 1.498
    f3 = f1 * 2.0
    lfo = 0.78 + 0.22 * np.sin(2 * np.pi * 0.12 * t)
    pad = (0.45 * np.sin(2 * np.pi * np.cumsum(f1) / SR)
           + 0.30 * np.sin(2 * np.pi * np.cumsum(f2) / SR)
           + 0.20 * np.sin(2 * np.pi * np.cumsum(f3) / SR)) * lfo
    # Gentle pulse every 1.0s
    beat = (t % 1.0)
    pulse = 0.08 * np.sin(2 * np.pi * (root_hz * 0.5) * t) * np.exp(-beat * 8.0)
    wave = (pad * 0.032 + pulse * 0.035).astype(np.float32)
    fade_n = min(n // 4, int(1.5 * SR))
    wave[:fade_n] *= np.linspace(0, 1, fade_n)
    wave[-fade_n:] *= np.linspace(1, 0, fade_n)
    return np.stack([wave, wave * 0.96], axis=1)


def fmt_srt_ts(sec: float) -> str:
    ms = int(round(sec * 1000))
    h = ms // 3600000
    m = (ms % 3600000) // 60000
    s = (ms % 60000) // 1000
    r = ms % 1000
    return f"{h:02d}:{m:02d}:{s:02d},{r:03d}"


def add_sfx(mix: np.ndarray, sfx: np.ndarray, at_sec: float):
    idx = max(0, int(at_sec * SR))
    end = min(len(mix), idx + len(sfx))
    if end > idx:
        mix[idx:end] += sfx[: end - idx]


async def build_video_audio(video: dict, idx: int):
    slug = f"{video['slug']}-v2"
    work_dir = os.path.join(BASE_OUT, slug)
    tts_dir = os.path.join(work_dir, "tts")
    os.makedirs(tts_dir, exist_ok=True)

    master_wav = os.path.join(work_dir, "master_audio.wav")
    srt_path = os.path.join(work_dir, "subtitles.srt")
    timeline_path = os.path.join(work_dir, "timeline.json")

    scenes = video["scenes"]
    clips = []
    cur_t = 0.0

    # 1. Generate all trimmed TTS clips first and compute tight, zero-gap timeline
    for i, sc in enumerate(scenes):
        mp3_p = os.path.join(tts_dir, f"{sc['id']}.mp3")
        wav_p = os.path.join(tts_dir, f"{sc['id']}.wav")
        await tts_trimmed_wav(sc["narration"], mp3_p, wav_p)
        data, _ = sf.read(wav_p, dtype="float32")
        if data.ndim == 1:
            data = np.stack([data, data], axis=1)

        speech_dur = len(data) / SR
        gap = 0.45 if sc.get("type") == "outro_brand" else 0.25
        # Exact frame-aligned duration (30fps)
        slot_dur = round(math.ceil((0.12 + speech_dur + gap) * 30.0) / 30.0, 3)

        sc_copy = dict(sc)
        sc_copy["startTime"] = round(cur_t, 3)
        sc_copy["duration"] = slot_dur
        sc_copy["endTime"] = round(cur_t + slot_dur, 3)
        sc_copy["voiceStart"] = round(cur_t + 0.12, 3)
        sc_copy["voiceEnd"] = round(cur_t + 0.12 + speech_dur, 3)
        clips.append((sc_copy, data))
        cur_t += slot_dur

    total_dur = round(cur_t, 3)
    total_samples = int(math.ceil(total_dur * SR))

    # 2. Synthesize slow story bed + mix voice + Foley SFX
    root_freqs = [110.0, 123.47, 98.0, 130.81, 103.83]
    mix = synth_story_bed(total_dur + 0.5, root_freqs[idx % len(root_freqs)])[:total_samples]

    whoosh = synth_whoosh()
    chime = synth_chime(987.77)
    thud = synth_thud()

    srt_lines = []
    for i, (sc, data) in enumerate(clips):
        s_idx = int(sc["voiceStart"] * SR)
        e_idx = min(total_samples, s_idx + len(data))
        seg = e_idx - s_idx

        # Duck background music under voice
        mix[s_idx:e_idx] *= 0.40
        mix[s_idx:e_idx] += data[:seg] * 0.94

        # Transition whoosh right before scene entrance
        if i > 0:
            add_sfx(mix, whoosh, max(0.0, sc["startTime"] - 0.06))
        # Contextual Foley SFX
        if sc["type"] in ("metric_hero", "donut_stat", "waterfall_3", "comparison_bars", "dual_pipes"):
            add_sfx(mix, chime, sc["startTime"] + 0.35)
        elif sc["type"] in ("contract_stamp", "margin_squeeze", "hook_flip"):
            add_sfx(mix, thud, sc["startTime"] + 0.85)

        srt_lines.append(f"{i + 1}\n{fmt_srt_ts(sc['voiceStart'])} --> {fmt_srt_ts(sc['voiceEnd'])}\n{sc['narration']}\n")

    raw_mix = os.path.join(work_dir, "raw_mix.wav")
    sf.write(raw_mix, mix, SR)
    subprocess.run(
        [FFMPEG_BIN, "-y", "-v", "error", "-i", raw_mix, "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", master_wav],
        check=True,
    )
    if os.path.exists(raw_mix):
        os.remove(raw_mix)

    out_video = dict(video)
    out_video["slug"] = slug
    out_video["totalDuration"] = total_dur
    out_video["scenes"] = [c[0] for c in clips]

    with open(srt_path, "w", encoding="utf-8") as f:
        f.write("\n".join(srt_lines))
    with open(timeline_path, "w", encoding="utf-8") as f:
        json.dump(out_video, f, indent=2)

    print(f"BUILT_TIGHT_AUDIO [{slug}] -> {total_dur:.2f}s ({len(clips)} zero-gap scenes + SFX)")


async def main():
    with open(SPECS_PATH, "r", encoding="utf-8") as f:
        videos = json.load(f)

    only_idx = int(sys.argv[1]) if len(sys.argv) > 1 else None
    for i, v in enumerate(videos):
        if only_idx is not None and i != only_idx:
            continue
        await build_video_audio(v, i)


if __name__ == "__main__":
    asyncio.run(main())
