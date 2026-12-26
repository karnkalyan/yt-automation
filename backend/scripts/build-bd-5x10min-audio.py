import json
import os
import sys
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
RATE = "-3%"
SR = 44100


async def tts_to_wav(text: str, mp3_path: str, wav_path: str):
    if not os.path.exists(wav_path):
        comm = edge_tts.Communicate(text, VOICE, rate=RATE)
        await comm.save(mp3_path)
        subprocess.run(
            [FFMPEG_BIN, "-y", "-v", "error", "-i", mp3_path, "-ac", "2", "-ar", str(SR), wav_path],
            check=True,
        )
        if os.path.exists(mp3_path):
            os.remove(mp3_path)


def synth_ambient_pad(dur_sec: float, root_hz: float = 110.0) -> np.ndarray:
    n = int(dur_sec * SR)
    t = np.linspace(0, dur_sec, n, endpoint=False)
    # Warm gentle documentary pad (root + fifth + octave) with slow breathing LFO
    lfo = 0.75 + 0.25 * np.sin(2 * np.pi * 0.08 * t)
    pad = (
        0.45 * np.sin(2 * np.pi * root_hz * t)
        + 0.30 * np.sin(2 * np.pi * (root_hz * 1.498) * t)
        + 0.20 * np.sin(2 * np.pi * (root_hz * 2.0) * t)
    ) * lfo
    # Gentle low-volume stereo spread
    fade_n = int(1.5 * SR)
    pad[:fade_n] *= np.linspace(0, 1, fade_n)
    pad[-fade_n:] *= np.linspace(1, 0, fade_n)
    stereo = np.stack([pad, pad * 0.96], axis=1)
    return (stereo * 0.028).astype(np.float32)


def fmt_srt_ts(sec: float) -> str:
    ms = int(round(sec * 1000))
    h = ms // 3600000
    m = (ms % 3600000) // 60000
    s = (ms % 60000) // 1000
    r = ms % 1000
    return f"{h:02d}:{m:02d}:{s:02d},{r:03d}"


async def build_video_audio(video: dict, idx: int):
    slug = video["slug"]
    work_dir = os.path.join(BASE_OUT, slug)
    tts_dir = os.path.join(work_dir, "tts")
    os.makedirs(tts_dir, exist_ok=True)

    master_wav = os.path.join(work_dir, "master_audio.wav")
    srt_path = os.path.join(work_dir, "subtitles.srt")
    timeline_path = os.path.join(work_dir, "timeline.json")

    if os.path.exists(master_wav) and os.path.exists(timeline_path):
        print(f"SKIP_AUDIO [{slug}] already exists")
        return

    scenes = video["scenes"]
    total_dur = len(scenes) * 15.0
    total_samples = int(total_dur * SR)

    root_freqs = [110.0, 123.47, 98.0, 130.81, 103.83]
    mix = synth_ambient_pad(total_dur, root_freqs[idx % len(root_freqs)])

    srt_lines = []
    srt_idx = 1

    for i, sc in enumerate(scenes):
        mp3_p = os.path.join(tts_dir, f"{sc['id']}.mp3")
        wav_p = os.path.join(tts_dir, f"{sc['id']}.wav")
        await tts_to_wav(sc["narration"], mp3_p, wav_p)

        data, rate = sf.read(wav_p, dtype="float32")
        if data.ndim == 1:
            data = np.stack([data, data], axis=1)

        slot_start = sc["startTime"]
        slot_dur = sc["duration"]
        # Fit gently inside 14.3s of the 15s slot so there is zero overlap or cutoff
        max_speech_samples = int((slot_dur - 0.65) * SR)
        if len(data) > max_speech_samples:
            ratio = len(data) / max_speech_samples
            stretched_wav = os.path.join(tts_dir, f"{sc['id']}_fit.wav")
            subprocess.run(
                [FFMPEG_BIN, "-y", "-v", "error", "-i", wav_p, "-af", f"atempo={min(1.35, ratio):.3f}", stretched_wav],
                check=True,
            )
            data, _ = sf.read(stretched_wav, dtype="float32")
            if data.ndim == 1:
                data = np.stack([data, data], axis=1)
            data = data[:max_speech_samples]

        start_sample = int((slot_start + 0.35) * SR)
        end_sample = min(total_samples, start_sample + len(data))
        seg_len = end_sample - start_sample

        # Duck music slightly during speech and add dry speech
        mix[start_sample:end_sample] *= 0.45
        mix[start_sample:end_sample] += data[:seg_len] * 0.92

        sc["voiceStart"] = round(slot_start + 0.35, 2)
        sc["voiceEnd"] = round(slot_start + 0.35 + (seg_len / SR), 2)

        srt_lines.append(f"{srt_idx}\n{fmt_srt_ts(sc['voiceStart'])} --> {fmt_srt_ts(sc['voiceEnd'])}\n{sc['narration']}\n")
        srt_idx += 1

    raw_mix = os.path.join(work_dir, "raw_mix.wav")
    sf.write(raw_mix, mix, SR)
    # Normalize to -14 LUFS broadcast standard
    subprocess.run(
        [FFMPEG_BIN, "-y", "-v", "error", "-i", raw_mix, "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", master_wav],
        check=True,
    )
    if os.path.exists(raw_mix):
        os.remove(raw_mix)

    with open(srt_path, "w", encoding="utf-8") as f:
        f.write("\n".join(srt_lines))
    with open(timeline_path, "w", encoding="utf-8") as f:
        json.dump(video, f, indent=2)

    print(f"BUILT_AUDIO [{slug}] -> {master_wav} (600.00s)")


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
