#!/usr/bin/env python3
"""
Kashtrix Real Audio Beat, Tempo, Drop & Energy-Section Analyzer
Powered by librosa + numpy + scipy (100% local, zero paid APIs).

Analyzes ANY audio track (MP3, WAV, M4A, MP4) and outputs JSON describing:
- Exact duration & detected BPM
- Every beat timestamp (`beatTimes`) & strongest downbeats (`strongBeatTimes`)
- Energy drops / climax hits (`dropTimes`)
- Continuous musical energy sections (`intro`, `calm`, `groove`, `build`, `drop`, `outro`)
  so the AI Video Editor can dynamically drive:
    * slow-mo (0.45x - 0.72x) on `calm` / emotional sections
    * normal rhythmic cuts on `groove`
    * fast cuts (1.15x - 1.45x) on `build`
    * VERY FAST beat-synced speed ramps (2.0x -> 0.55x -> 1.8x), PiP split-screens,
      flash/zoom-blur transitions & SFX hits on `drop` / peak hits!
"""
import argparse
import json
import sys
import numpy as np
import librosa


def analyze_audio(path: str, max_duration: float = 0.0):
    load_kwargs = {"sr": 22050, "mono": True}
    if max_duration and max_duration > 0:
        load_kwargs["duration"] = max_duration
    y, sr = librosa.load(path, **load_kwargs)
    duration = float(librosa.get_duration(y=y, sr=sr))
    if duration < 1.0 or y.size == 0:
        return {
            "durationSec": round(duration, 3),
            "bpm": 120.0,
            "beatTimes": [],
            "strongBeatTimes": [],
            "dropTimes": [],
            "sections": [],
        }

    # 1. Onset envelope & real BPM / beat tracking
    hop_length = 512
    onset_env = librosa.onset.onset_strength(y=y, sr=sr, hop_length=hop_length)
    tempo, beat_frames = librosa.beat.beat_track(onset_envelope=onset_env, sr=sr, hop_length=hop_length)
    bpm_val = float(tempo[0] if isinstance(tempo, (np.ndarray, list)) else tempo)
    if bpm_val < 55 or bpm_val > 210 or not np.isfinite(bpm_val):
        bpm_val = 120.0

    beat_times = librosa.frames_to_time(beat_frames, sr=sr, hop_length=hop_length)
    beat_strengths = onset_env[np.clip(beat_frames, 0, len(onset_env) - 1)] if len(beat_frames) else np.array([])

    # Identify strongest accented beats (top ~35% strength or every 4th bar downbeat)
    strong_beats = []
    if len(beat_times) > 0:
        thresh = float(np.percentile(beat_strengths, 65)) if len(beat_strengths) > 4 else 0.0
        for i, bt in enumerate(beat_times):
            if beat_strengths[i] >= thresh or i % 4 == 0:
                strong_beats.append(round(float(bt), 3))

    # 2. RMS energy curve smoothed per 2-second window for true musical dynamics
    rms = librosa.feature.rms(y=y, hop_length=hop_length)[0]
    rms_times = librosa.frames_to_time(np.arange(len(rms)), sr=sr, hop_length=hop_length)
    win_sec = 2.0
    n_bins = max(1, int(np.ceil(duration / win_sec)))
    energy_bins = []
    for b in range(n_bins):
        t0 = b * win_sec
        t1 = min(duration, (b + 1) * win_sec)
        mask = (rms_times >= t0) & (rms_times < t1)
        val = float(np.mean(rms[mask])) if np.any(mask) else 0.0
        energy_bins.append({"t0": round(t0, 2), "t1": round(t1, 2), "raw": val})

    vals = np.array([e["raw"] for e in energy_bins], dtype=float)
    vmax = float(np.percentile(vals, 96)) if len(vals) > 2 else float(np.max(vals))
    if vmax <= 1e-6:
        vmax = 1.0
    for e in energy_bins:
        e["norm"] = round(min(1.0, max(0.0, e["raw"] / vmax)), 3)

    # 3. Detect dramatic Energy Drops / Beat Explosions (jump >= 0.24 over preceding 6s)
    drop_times = []
    last_drop = -12.0
    for i in range(3, len(energy_bins)):
        prev_avg = float(np.mean([energy_bins[j]["norm"] for j in range(max(0, i - 3), i)]))
        cur = energy_bins[i]["norm"]
        t_cur = energy_bins[i]["t0"]
        if (cur - prev_avg >= 0.22 and cur >= 0.62) and (t_cur - last_drop >= 10.0):
            # Snap drop to nearest beat if available
            snap_t = t_cur
            if len(beat_times) > 0:
                nearest_idx = int(np.argmin(np.abs(beat_times - t_cur)))
                if abs(float(beat_times[nearest_idx]) - t_cur) < 1.5:
                    snap_t = float(beat_times[nearest_idx])
            drop_times.append(round(snap_t, 3))
            last_drop = snap_t

    # 4. Segment energy bins into cohesive musical sections
    def label_for(idx, total, norm, prev_norm):
        if idx == 0 or (energy_bins[idx]["t0"] < min(12.0, duration * 0.08) and norm < 0.65):
            return "intro"
        if energy_bins[idx]["t1"] > duration - min(14.0, duration * 0.08) and norm < 0.72:
            return "outro"
        if norm >= 0.78:
            return "drop"
        if norm >= 0.58 and norm - prev_norm > 0.08:
            return "build"
        if norm >= 0.52:
            return "groove"
        return "calm"

    sections = []
    for i, e in enumerate(energy_bins):
        prev_n = energy_bins[i - 1]["norm"] if i > 0 else e["norm"]
        lbl = label_for(i, len(energy_bins), e["norm"], prev_n)
        if sections and sections[-1]["kind"] == lbl and (e["t1"] - sections[-1]["start"]) < 26.0:
            sections[-1]["end"] = e["t1"]
            sections[-1]["avgEnergy"] = round((sections[-1]["avgEnergy"] * sections[-1]["_n"] + e["norm"]) / (sections[-1]["_n"] + 1), 3)
            sections[-1]["_n"] += 1
        else:
            sections.append({"kind": lbl, "start": e["t0"], "end": e["t1"], "avgEnergy": e["norm"], "_n": 1})

    for s in sections:
        s.pop("_n", None)

    return {
        "durationSec": round(duration, 3),
        "bpm": round(bpm_val, 1),
        "beatCount": int(len(beat_times)),
        "beatTimes": [round(float(t), 3) for t in beat_times[:900]],
        "strongBeatTimes": strong_beats[:300],
        "dropTimes": drop_times[:40],
        "sections": sections[:80],
    }


def main():
    parser = argparse.ArgumentParser(description="Analyze audio beats, BPM, drops, and energy sections.")
    parser.add_argument("--in", dest="in_path", required=True, help="Path to audio or video file")
    parser.add_argument("--max-dur", dest="max_dur", type=float, default=0.0, help="Optional max duration seconds")
    args = parser.parse_args()
    result = analyze_audio(args.in_path, args.max_dur)
    print(json.dumps(result))


if __name__ == "__main__":
    main()
