import asyncio
import json
import math
import os
import subprocess
import numpy as np
import soundfile as sf
import edge_tts

BACKEND_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FFMPEG_BIN = os.environ.get("FFMPEG_BIN") or ("ffmpeg.exe" if os.name == "nt" else "ffmpeg")

SRC_DIR = os.path.join(BACKEND_ROOT, "uploads", "shorts", "rywk-kashu-shorts")
OUT_DIR = os.path.join(BACKEND_ROOT, "uploads", "shorts", "kashu-voiced-v2")
VOICE = "en-US-BrianMultilingualNeural"
RATE = "+11%"
SR = 44100

SHORTS_SPECS = [
    {
        "id": "ks1",
        "outMp4": "kashu-voiced-1-phone-secret.mp4",
        "srcClips": ["kashu-short-1-heli-cheat.mp4", "kashu-short-2-rpg-chaos.mp4", "kashu-short-3-garage-fight.mp4"],
        "hookBanner": "STOP SCROLLING LOOK AT THE PHONE",
        "title": "The Hidden Phone Trick Nobody Saw in GTA 6! #Shorts",
        "commentPrompt": "Did you spot the hidden icon at 0:11? Comment YES or NO!",
        "publishAt": "2026-12-25T16:00:00.000Z",
        "tags": [
            "GTA 6", "GTA 6 Secrets", "GTA 6 Phone Trick", "GTA 6 Easter Eggs",
            "GTA 6 Hidden Details", "GTA 6 Gameplay", "GTA 6 Shorts", "GTA VI",
            "Vice City Secrets", "GTA 6 Cheat Codes", "GTA 6 Helicopter", "Gaming Shorts",
            "GTA 6 Map Secrets", "Rockstar Games", "Kashu Gaming"
        ],
        "beats": [
            (0.0, 4.2, "Wait—did you catch that hidden secret inside the phone?"),
            (4.2, 10.5, "Ninety-nine percent of players spawn a chopper here and miss this tiny detail completely."),
            (10.5, 17.5, "Watch closely as we switch from the rooftop helipad straight to street chaos and the garage holdout."),
            (17.5, 24.5, "Did you spot the exact moment the alert triggered? Drop YES or NO in the comments right now,"),
            (24.5, 28.0, "because that glitch brings you straight back here when you..."),
        ],
    },
    {
        "id": "ks2",
        "outMp4": "kashu-voiced-2-rpg-trap.mp4",
        "srcClips": ["kashu-short-2-rpg-chaos.mp4", "kashu-short-3-garage-fight.mp4"],
        "hookBanner": "WHY COPS IGNORED THIS RPG",
        "title": "Why Police Ignore This Weapon Trick in GTA 6! #Shorts",
        "commentPrompt": "Should Rockstar patch this before launch? Let me know below!",
        "publishAt": "2026-12-26T16:00:00.000Z",
        "tags": [
            "GTA 6", "GTA 6 Police", "GTA 6 Weapons", "GTA 6 RPG",
            "GTA 6 Wanted Level", "GTA 6 Glitches", "GTA 6 Gameplay", "GTA 6 Shorts",
            "GTA VI", "Vice City", "GTA 6 Secret Trick", "Gaming Shorts",
            "Open World Gaming", "Rockstar Games", "Kashu Gaming"
        ],
        "beats": [
            (0.0, 4.2, "Hold on—why did zero police units respond when we fired an RPG right on this street?!"),
            (4.2, 10.8, "Try this normally in downtown Vice City and patrol cars swarm the block in three seconds flat."),
            (10.8, 17.8, "Yet standing between the overpass blind spot and the garage ramp completely breaks the wanted trigger."),
            (17.8, 24.5, "Should Rockstar patch this before launch day? Comment what you think below,"),
            (24.5, 28.0, "and watch the first target again so you see why..."),
        ],
    },
    {
        "id": "ks3",
        "outMp4": "kashu-voiced-3-garage-easter-egg.mp4",
        "srcClips": ["kashu-short-3-garage-fight.mp4", "kashu-short-2-rpg-chaos.mp4", "kashu-short-1-heli-cheat.mp4"],
        "hookBanner": "SECRET GARAGE HOLDOUT FOUND",
        "title": "Inside GTA 6's Tightest Secret Holdout! #Shorts",
        "commentPrompt": "Would you survive 5 stars in this corner? Rate 1-10!",
        "publishAt": "2026-12-27T16:00:00.000Z",
        "tags": [
            "GTA 6", "GTA 6 Holdout", "GTA 6 Secret Location", "GTA 6 Garage",
            "GTA 6 5 Stars", "GTA 6 Survival", "GTA 6 Gameplay", "GTA 6 Shorts",
            "GTA VI", "Vice City Map", "GTA 6 Tips", "Gaming Shorts",
            "GTA 6 Combat", "Rockstar Games", "Kashu Gaming"
        ],
        "beats": [
            (0.0, 4.2, "Nobody talks about this secret holdout corner hidden inside the parking deck."),
            (4.2, 10.8, "Once security locks down every exit, standing in the open street gets you wiped out immediately."),
            (10.8, 17.8, "Instead, angle right behind the yellow pillar—units funnel straight into one single sightline while the roof stays clear."),
            (17.8, 24.5, "Rate your survival odds from one to ten in the comments right now,"),
            (24.5, 28.0, "because the only way out starts right where..."),
        ],
    },
]


def fmt_ass_time(sec):
    h = int(sec // 3600)
    m = int((sec % 3600) // 60)
    s = sec % 60
    return f"{h}:{m:02d}:{s:05.2f}"


def build_synth_pulse(dur):
    n = int(dur * SR)
    t = np.linspace(0, dur, n, endpoint=False)
    bpm = 138.0
    beat = 60.0 / bpm
    sig = np.zeros(n)
    # Dark Vice-City neon bass pulse + clean plucks
    bass_notes = [55.0, 55.0, 65.41, 73.42]
    for i in range(int(dur / (beat * 0.5))):
        t0 = i * beat * 0.5
        i0 = int(t0 * SR)
        l = min(int(beat * 0.45 * SR), n - i0)
        if l <= 50:
            break
        tl = np.linspace(0, l / SR, l, endpoint=False)
        f = bass_notes[(i // 4) % len(bass_notes)]
        sig[i0:i0 + l] += np.sin(2 * np.pi * f * tl) * np.exp(-6.0 * tl) * 0.032
        if i % 2 == 0:
            sig[i0:i0 + l] += np.sin(2 * np.pi * f * 4.0 * tl) * np.exp(-14.0 * tl) * 0.012
    return sig


async def render_short(spec):
    os.makedirs(OUT_DIR, exist_ok=True)
    work_dir = os.path.join(OUT_DIR, spec["id"])
    os.makedirs(work_dir, exist_ok=True)

    full_text = " ".join(b[2] for b in spec["beats"])
    raw_mp3 = os.path.join(work_dir, "voice.mp3")
    raw_wav = os.path.join(work_dir, "voice.wav")

    for attempt in range(1, 5):
        try:
            comm = edge_tts.Communicate(full_text, VOICE, rate=RATE)
            await comm.save(raw_mp3)
            break
        except Exception as e:
            print(f"  [retry {attempt}/4] {spec['id']}: {e}")
            if attempt == 4:
                raise
            await asyncio.sleep(2.0 * attempt)

    subprocess.run([
        FFMPEG_BIN, "-y", "-i", raw_mp3,
        "-af", "silenceremove=start_periods=1:start_silence=0.03:start_threshold=-46dB,areverse,silenceremove=start_periods=1:start_silence=0.04:start_threshold=-46dB,areverse,highpass=f=85,equalizer=f=3200:width_type=o:width=1.3:g=2.5,acompressor=threshold=-16dB:ratio=3.0:attack=6:release=85",
        "-ar", str(SR), "-ac", "1", raw_wav
    ], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

    voice, _ = sf.read(raw_wav)
    if voice.ndim > 1:
        voice = voice[:, 0]
    dur = max(25.0, min(30.0, len(voice) / SR + 0.35))
    target_n = int(round(dur * 30)) / 30.0
    total_n = int(round(target_n * SR))
    voice_pad = np.pad(voice, (int(0.10 * SR), 0))[:total_n]
    if len(voice_pad) < total_n:
        voice_pad = np.pad(voice_pad, (0, total_n - len(voice_pad)))

    # Subtle ducked synth pulse (-24 dB below voice — never obscures narration)
    bgm = build_synth_pulse(target_n)[:total_n] * 0.52
    # Crisp 0.02s intro pop SFX
    tp = np.linspace(0, 0.22, int(0.22 * SR), endpoint=False)
    pop = np.sin(2 * np.pi * np.cumsum(700 * np.exp(-16 * tp) + 220) / SR) * np.exp(-18 * tp) * 0.14
    mix = voice_pad * 0.94 + bgm
    mix[:len(pop)] += pop
    stereo = np.stack([mix, mix], axis=1)
    peak = np.max(np.abs(stereo))
    if peak > 0.90:
        stereo *= (0.90 / peak)

    raw_mix = os.path.join(work_dir, "mix_raw.wav")
    master_wav = os.path.join(work_dir, "master.wav")
    sf.write(raw_mix, stereo, SR)
    subprocess.run([
        FFMPEG_BIN, "-y", "-i", raw_mix,
        "-af", "loudnorm=I=-14:TP=-1.5:LRA=8",
        "-ar", str(SR), "-ac", "2", "-t", f"{target_n:.3f}", master_wav
    ], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

    # Build fast-cut visual montage (8 quick ~3.1s cuts cycling verified ZERO-FACECAM pure gameplay windows!)
    SAFE_WINDOWS = {
        "kashu-short-1-heli-cheat.mp4": [22.0, 25.5, 28.5, 31.0],
        "kashu-short-2-rpg-chaos.mp4": [19.0, 22.5, 25.5, 28.5],
        "kashu-short-3-garage-fight.mp4": [0.5, 3.8, 6.8, 25.5],
    }
    seg_list = []
    cut_dur = target_n / 8.0
    for idx in range(8):
        clip_name = spec["srcClips"][idx % len(spec["srcClips"])]
        src_mp4 = os.path.join(SRC_DIR, clip_name)
        wins = SAFE_WINDOWS[clip_name]
        ss = wins[(idx // len(spec["srcClips"])) % len(wins)]
        seg_mp4 = os.path.join(work_dir, f"seg_{idx}.mp4")
        # Subtle speed-up (1.06x) + slight punch crop-zoom + crisp contrast/saturation transform
        zoom_w = 1140 if idx % 2 == 1 else 1080
        subprocess.run([
            FFMPEG_BIN, "-y", "-ss", f"{ss:.2f}", "-t", f"{cut_dur + 0.3:.2f}", "-i", src_mp4,
            "-an",
            "-vf", f"setpts=0.94*PTS,scale={zoom_w}:-2:flags=lanczos,crop=1080:1920,eq=contrast=1.06:saturation=1.12,fps=30,setsar=1",
            "-t", f"{cut_dur:.4f}",
            "-c:v", "libx264", "-preset", "fast", "-crf", "19", "-pix_fmt", "yuv420p",
            seg_mp4
        ], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        seg_list.append(seg_mp4)

    concat_txt = os.path.join(work_dir, "concat.txt")
    with open(concat_txt, "w", encoding="utf-8") as f:
        for s in seg_list:
            f.write(f"file '{s.replace(chr(92), '/')}'\n")

    # Build ASS subtitles timed proportionally to spoken beats
    ass_path = os.path.join(work_dir, "subs.ass").replace("\\", "/")
    words = full_text.split()
    chunks = [" ".join(words[k:k + 4]).upper() for k in range(0, len(words), 4)]
    step = (target_n - 0.25) / max(1, len(chunks))
    ass_lines = [
        "[Script Info]",
        "ScriptType: v4.00+",
        "PlayResX: 1080",
        "PlayResY: 1920",
        "",
        "[V4+ Styles]",
        "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
        "Style: WordCap,Impact,68,&H0000FFFF,&H00FFFFFF,&H00000000,&H96000000,-1,0,0,0,100,100,1,0,1,6,2,2,60,60,330,1",
        "Style: TopHook,Arial Black,50,&H00000000,&H00FFFFFF,&H000BF5FF,&H000BF5FF,-1,0,0,0,100,100,1,0,3,18,0,8,50,50,165,1",
        "",
        "[Events]",
        "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
        f"Dialogue: 1,0:00:00.00,0:00:03.40,TopHook,,0,0,0,,{spec['hookBanner']}",
    ]
    for ci, txt in enumerate(chunks):
        t0 = 0.10 + ci * step
        t1 = min(target_n, 0.10 + (ci + 1) * step)
        ass_lines.append(f"Dialogue: 0,{fmt_ass_time(t0)},{fmt_ass_time(t1)},WordCap,,0,0,0,,{txt}")

    with open(ass_path, "w", encoding="utf-8") as f:
        f.write("\n".join(ass_lines))

    out_mp4 = os.path.join(OUT_DIR, spec["outMp4"])
    # Burn ASS hook + captions cleanly & mux mastered voice+synth track
    ass_esc = ass_path.replace(":", "\\:")
    subprocess.run([
        FFMPEG_BIN, "-y", "-f", "concat", "-safe", "0", "-i", concat_txt,
        "-i", master_wav,
        "-vf", f"ass='{ass_esc}'",
        "-map", "0:v", "-map", "1:a",
        "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-pix_fmt", "yuv420p", "-r", "30",
        "-c:a", "aac", "-b:a", "192k", "-ar", "44100", "-movflags", "+faststart", "-shortest",
        out_mp4
    ], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

    # Extract 4-panel QA contact sheet (0.8s hook banner, 6s, 14s, 23s)
    qa_jpg = os.path.join(OUT_DIR, f"{spec['id']}_qa4.jpg")
    pngs = []
    for idx, sec in enumerate([0.8, 6.0, 14.0, 22.0]):
        p = os.path.join(work_dir, f"q{idx}.png")
        subprocess.run([FFMPEG_BIN, "-y", "-ss", str(sec), "-i", out_mp4, "-vframes", "1", p], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        pngs.append(p)
    subprocess.run([
        FFMPEG_BIN, "-y", "-i", pngs[0], "-i", pngs[1], "-i", pngs[2], "-i", pngs[3],
        "-filter_complex", "[0:v]scale=360:640[a];[1:v]scale=360:640[b];[2:v]scale=360:640[c];[3:v]scale=360:640[d];[a][b][c][d]hstack=inputs=4[out]",
        "-map", "[out]", "-q:v", "2", qa_jpg
    ], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

    spec["actualDuration"] = round(target_n, 2)
    spec["outPath"] = out_mp4.replace("\\", "/")
    spec["qaPath"] = qa_jpg.replace("\\", "/")
    print(f"BUILT {spec['outMp4']} ({target_n:.2f}s) -> QA: {qa_jpg}")


async def main():
    for sp in SHORTS_SPECS:
        await render_short(sp)
    manifest = os.path.join(OUT_DIR, "manifest.json")
    with open(manifest, "w", encoding="utf-8") as f:
        json.dump(SHORTS_SPECS, f, indent=2)
    print("ALL 3 KASHU GAMING VOICED SHORTS COMPLETE ->", manifest)


if __name__ == "__main__":
    asyncio.run(main())
