#!/usr/bin/env python3
"""
Business Decode — 5-Minute Animated Documentary Audio Engine (EXACT 300.00s / 9000 frames @ 30fps)
Topic: How McDonald's Actually Makes Money — The Real Estate Empire Behind the Burgers
- 32 distinct beats spanning all 11 chapter blocks from 00:00 to 05:00 EXACTLY
- Narrator: en-US-BrianMultilingualNeural (RATE="-3%", DRY studio condenser chain, zero echo/reverb!)
- Subtle 92 BPM cinematic documentary score + foley SFX (whoosh, register, coins, graph, impact, click)
- Outputs: master_audio.wav (300.00s), subtitles.srt, timeline.json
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
TOTAL_DUR = 300.00
WORK_DIR = os.path.join(BACKEND_ROOT, "uploads", "shorts", "business-decode-5min-mcd")
AUDIO_DIR = os.path.join(WORK_DIR, "audio")
os.makedirs(AUDIO_DIR, exist_ok=True)

VOICE = "en-US-BrianMultilingualNeural"
RATE = "-3%"
PITCH = "-1Hz"

# 32 beats mapped EXACTLY to the user's 11 chapter timestamp blocks (sum = 300.00s!)
BEATS = [
    # --- Block 1: 00:00–00:15 Hook (15s) ---
    {"id": "s01", "ch": "INTRO", "t0": 0, "t1": 6, "title": "Business Decode Hook", "sfx": ["impact"], "text": "Every day, millions of people buy burgers under the Golden Arches."},
    {"id": "s02", "ch": "HOOK", "t0": 6, "t1": 15, "title": "The Real Estate Twist", "sfx": ["whoosh", "impact"], "text": "Most assume McDonald's built its fortune on fast food. Look closer at its balance sheet, and you'll find a real estate empire."},

    # --- Block 2: 00:15–00:40 Origin Story (25s) ---
    {"id": "s03", "ch": "01 · ORIGINS", "t0": 15, "t1": 23, "title": "1940 San Bernardino Drive-In", "sfx": ["whoosh", "click"], "text": "The story begins in 1940 in San Bernardino, California, where brothers Richard and Maurice McDonald opened a drive-in restaurant."},
    {"id": "s04", "ch": "01 · ORIGINS", "t0": 23, "t1": 31, "title": "1948 Speedee Service System", "sfx": ["click"], "text": "In 1948, they reinvented the kitchen into an assembly line — cutting menus to essentials and serving orders in seconds."},
    {"id": "s05", "ch": "01 · ORIGINS", "t0": 31, "t1": 40, "title": "1954 Ray Kroc Arrives", "sfx": ["whoosh", "impact"], "text": "Then in 1954, milkshake machine salesman Ray Kroc walked in, saw a blueprint for scale, and opened Des Plaines a year later."},

    # --- Block 3: 00:40–01:10 Franchise Business (30s) ---
    {"id": "s06", "ch": "02 · FRANCHISING", "t0": 40, "t1": 49, "title": "Licensing Instead of Owning", "sfx": ["whoosh", "click"], "text": "Opening thousands of stores with corporate cash alone would take decades. So Kroc licensed the brand to independent owners."},
    {"id": "s07", "ch": "02 · FRANCHISING", "t0": 49, "t1": 60, "title": "43,477 Global Restaurants", "sfx": ["graph"], "text": "By the end of 2024, McDonald's reached 43,477 restaurants worldwide — and roughly 95 percent of them were run by franchisees."},
    {"id": "s08", "ch": "02 · FRANCHISING", "t0": 60, "t1": 70, "title": "Franchise Fees & Royalties", "sfx": ["coins"], "text": "A conventional franchise starts with a 45,000-dollar initial fee, a 20-year agreement, and ongoing royalties of four to five percent of sales."},

    # --- Block 4: 01:10–01:45 Hidden Real Estate Strategy (35s) ---
    {"id": "s09", "ch": "03 · REAL ESTATE", "t0": 70, "t1": 79, "title": "The 1956 Cash Problem", "sfx": ["whoosh"], "text": "In the mid-1950s, slim royalties barely covered overhead. Banks were hesitant to finance a young hamburger franchisor."},
    {"id": "s10", "ch": "03 · REAL ESTATE", "t0": 79, "t1": 89, "title": "Harry Sonneborn's Solution", "sfx": ["impact", "click"], "text": "Enter CFO Harry Sonneborn. In 1956, he created Franchise Realty Corporation — using a simple insight banks actually trusted: land."},
    {"id": "s11", "ch": "03 · REAL ESTATE", "t0": 89, "t1": 97, "title": "Prime Corner Selection", "sfx": ["click"], "text": "McDonald's would buy or master-lease prime corner plots, then sublease each restaurant directly to the franchise owner."},
    {"id": "s12", "ch": "03 · REAL ESTATE", "t0": 97, "t1": 105, "title": "The Famous Philosophy", "sfx": ["impact"], "text": "Sonneborn summed it up plainly: we aren't technically in the food business — we are in the real estate business."},

    # --- Block 5: 01:45–02:20 How Money Flows (35s) ---
    {"id": "s13", "ch": "04 · MONEY FLOW", "t0": 105, "t1": 113, "title": "Systemwide Sales ($130B+)", "sfx": ["whoosh", "register"], "text": "Follow a single dollar. In 2024, customers spent over 130 billion dollars in systemwide sales across every McDonald's location."},
    {"id": "s14", "ch": "04 · MONEY FLOW", "t0": 113, "t1": 122, "title": "Customer to Restaurant", "sfx": ["register", "coins"], "text": "First, the customer pays at the counter or drive-thru. Those sales belong to the restaurant — not directly to McDonald's corporate."},
    {"id": "s15", "ch": "04 · MONEY FLOW", "t0": 122, "t1": 131, "title": "Operating Expenses Layer", "sfx": ["click"], "text": "From that register, the franchisee pays for food ingredients, crew wages, local taxes, utilities, and kitchen equipment upkeep."},
    {"id": "s16", "ch": "04 · MONEY FLOW", "t0": 131, "t1": 140, "title": "Rent & Royalties to HQ", "sfx": ["coins", "impact"], "text": "Next come two contractual payments flowing straight to corporate: monthly royalties for the brand, and rent for the property."},

    # --- Block 6: 02:20–02:50 Franchisee Expenses & Revenue (30s) ---
    {"id": "s17", "ch": "05 · UNIT ECONOMICS", "t0": 140, "t1": 150, "title": "Why Restaurants Are Tight", "sfx": ["whoosh", "click"], "text": "Inside a single restaurant, margins are tight. Food inflation, rising wages, and equipment maintenance eat into daily sales."},
    {"id": "s18", "ch": "05 · UNIT ECONOMICS", "t0": 150, "t1": 160, "title": "2,168 Company Testing Labs", "sfx": ["click"], "text": "That's why corporate operates just 2,168 stores itself — five percent of the chain — serving as real-world labs for menus and tech."},
    {"id": "s19", "ch": "05 · UNIT ECONOMICS", "t0": 160, "t1": 170, "title": "41,309 Franchised Operators", "sfx": ["coins"], "text": "Meanwhile, independent franchisees run 41,309 locations — investing local capital and carrying the day-to-day operational risk."},

    # --- Block 7: 02:50–03:20 Corporate Revenue & Rental Income (30s) ---
    {"id": "s20", "ch": "06 · REVENUE VS PROFIT", "t0": 170, "t1": 180, "title": "$25.92B Total Revenue (2024)", "sfx": ["whoosh", "graph"], "text": "Look at McDonald's 2024 Form 10-K. Corporate total revenue reached 25.92 billion dollars — and 15.72 billion came from franchised stores."},
    {"id": "s21", "ch": "06 · REVENUE VS PROFIT", "t0": 180, "t1": 190, "title": "$10.02B Rent vs $5.61B Royalties", "sfx": ["graph", "coins"], "text": "Inside franchised revenue, roughly 10.02 billion came purely from rent, compared with 5.61 billion from royalties and 92 million in fees."},
    {"id": "s22", "ch": "06 · REVENUE VS PROFIT", "t0": 190, "t1": 200, "title": "Revenue Is Not Profit", "sfx": ["impact", "graph"], "text": "Remember: revenue isn't profit. After corporate expenses, 2024 operating income was 11.71 billion, and net income reached 8.22 billion dollars."},

    # --- Block 8: 03:20–03:50 Global Expansion Strategy (30s) ---
    {"id": "s23", "ch": "07 · GLOBAL SCALE", "t0": 200, "t1": 210, "title": "Expanding to 100+ Markets", "sfx": ["whoosh", "graph"], "text": "To scale past the United States, McDonald's didn't run every country from Chicago. It partnered with regional developmental licensees."},
    {"id": "s24", "ch": "07 · GLOBAL SCALE", "t0": 210, "t1": 220, "title": "19,417 Dev. Licensed Stores", "sfx": ["click"], "text": "Those local partners run 19,417 restaurants worldwide — adapting menus for local tastes while keeping the Golden Arches playbook intact."},
    {"id": "s25", "ch": "07 · GLOBAL SCALE", "t0": 220, "t1": 230, "title": "High-Traffic Site Selection", "sfx": ["impact"], "text": "Whether on a highway exit, a busy transit hub, or a dense city corner, disciplined site selection remains the growth engine."},

    # --- Block 9: 03:50–04:20 Competitive Advantages & Risks (30s) ---
    {"id": "s26", "ch": "08 · MOAT & RISKS", "t0": 230, "t1": 240, "title": "Built-In Inflation Hedge", "sfx": ["whoosh", "graph"], "text": "Here's the competitive advantage: because many leases tie rent to a percentage of sales, corporate revenue climbs naturally with menu prices."},
    {"id": "s27", "ch": "08 · MOAT & RISKS", "t0": 240, "t1": 250, "title": "Supply Chain & Brand Consistency", "sfx": ["click"], "text": "Add global supply chain buying power, standardized kitchens, and decades of brand recognition — and competitors face a steep climb."},
    {"id": "s28", "ch": "08 · MOAT & RISKS", "t0": 250, "t1": 260, "title": "Real Risks Remain", "sfx": ["impact"], "text": "Yet risks are real: food and labor costs squeeze franchisees, value wars test traffic, and consumer tastes keep evolving every year."},

    # --- Block 10: 04:20–04:45 Key Business Lessons (25s) ---
    {"id": "s29", "ch": "09 · LESSONS", "t0": 260, "t1": 269, "title": "Lesson 1: Separate Product & Asset", "sfx": ["whoosh"], "text": "Lesson one: the product customers see isn't always the engine that builds wealth. Burgers bring people through the door."},
    {"id": "s30", "ch": "09 · LESSONS", "t0": 269, "t1": 277, "title": "Lesson 2: Own the Platform", "sfx": ["coins"], "text": "Lesson two: owning the underlying system — agreements, data, and prime locations — turns one-time sales into recurring cash flow."},
    {"id": "s31", "ch": "09 · LESSONS", "t0": 277, "t1": 285, "title": "Lesson 3: Align Incentives", "sfx": ["impact"], "text": "And lesson three: align incentives. When franchisees sell more meals, both the local operator and McDonald's corporate win together."},

    # --- Block 11: 04:45–05:00 Branded Outro (15s) ---
    {"id": "s32", "ch": "OUTRO", "t0": 285, "t1": 300, "title": "Business Decode Branded Outro", "sfx": ["whoosh", "impact"], "text": "That's the business behind the burgers. Subscribe to Business Decode, where we decode the business behind everything."},
]


async def synth_all():
    voice_plan = [VOICE, VOICE, VOICE, "en-US-AndrewMultilingualNeural", "en-US-EricNeural"]
    for b in BEATS:
        raw_mp3 = os.path.join(AUDIO_DIR, f"{b['id']}_raw.mp3")
        if os.path.exists(raw_mp3) and os.path.getsize(raw_mp3) > 4000:
            continue
        last_err = None
        for attempt, v in enumerate(voice_plan):
            try:
                comm = edge_tts.Communicate(b["text"], v, rate=RATE, pitch=PITCH)
                await comm.save(raw_mp3)
                if os.path.exists(raw_mp3) and os.path.getsize(raw_mp3) > 3500:
                    print(f"TTS ok: {b['id']} ({v})", flush=True)
                    last_err = None
                    break
            except Exception as exc:
                last_err = exc
                print(f"TTS retry {attempt+1} {b['id']}: {exc}", flush=True)
                await asyncio.sleep(1.3)
        if last_err is not None:
            raise last_err


def process_and_fit(b):
    raw_mp3 = os.path.join(AUDIO_DIR, f"{b['id']}_raw.mp3")
    tmp_wav = os.path.join(AUDIO_DIR, f"{b['id']}_tmp.wav")
    fit_wav = os.path.join(AUDIO_DIR, f"{b['id']}_fit.wav")
    af = [
        "silenceremove=start_periods=1:start_silence=0.03:start_threshold=-45dB:stop_periods=-1:stop_duration=0.30:stop_threshold=-45dB",
        "highpass=f=82",
        "equalizer=f=230:t=q:w=1.3:g=-1.2",
        "equalizer=f=3200:t=q:w=1.4:g=2.2",
        "equalizer=f=9000:t=q:w=1.2:g=1.0",
        "acompressor=threshold=-18dB:ratio=2.4:attack=10:release=115:makeup=2.2dB",
        "alimiter=limit=0.92",
    ]
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", raw_mp3, "-af", ",".join(af), "-ar", str(SR), "-ac", "2", "-c:a", "pcm_s16le", tmp_wav], check=True)
    with wave.open(tmp_wav, "rb") as wf:
        raw_dur = wf.getnframes() / SR
    slot = b["t1"] - b["t0"]
    max_dur = slot - 0.45
    if raw_dur > max_dur and max_dur > 1.2:
        tempo = min(1.22, raw_dur / max_dur)
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", tmp_wav, "-af", f"atempo={tempo:.4f}", "-ar", str(SR), "-ac", "2", "-c:a", "pcm_s16le", fit_wav], check=True)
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


def warm_pad(freqs, dur=4.8):
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    env = np.sin(np.pi * t / dur) ** 0.78
    l = sum(np.sin(2 * np.pi * f * 0.999 * t) for f in freqs) / len(freqs)
    r = sum(np.sin(2 * np.pi * f * 1.001 * t) for f in freqs) / len(freqs)
    return np.stack([l, r], axis=1) * env[:, None] * 0.28


def felt_piano(freq, dur=1.45):
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    env = (1 - np.exp(-t * 150)) * np.exp(-t * 3.1)
    return (np.sin(2 * np.pi * freq * t) + 0.2 * np.sin(2 * np.pi * freq * 2 * t) * np.exp(-t * 6)) * env * 0.22


def sfx_whoosh(dur=0.40, seed=7):
    rng = np.random.default_rng(seed)
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    env = np.sin(np.pi * t / dur) ** 1.8
    sm = np.convolve(rng.standard_normal(len(t)), np.ones(16) / 16, mode="same")
    return np.diff(sm, prepend=0) * 1.6 * env * 0.34


def sfx_impact(dur=0.70):
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    return np.tanh(np.sin(2 * np.pi * np.cumsum(36 + 78 * np.exp(-t * 16)) / SR) * np.exp(-t * 4.5) * 1.2) * 0.54


def sfx_register(dur=0.68):
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    bell = (np.sin(2 * np.pi * 2093 * t) + 0.45 * np.sin(2 * np.pi * 3136 * t)) * np.exp(-t * 5.8)
    click = np.sin(2 * np.pi * 920 * t) * np.exp(-t * 140) * 0.42
    return (bell * 0.40 + click * 0.28) * (1 - np.exp(-t * 300))


def sfx_coin(freq=2450, dur=0.30):
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    return (np.sin(2 * np.pi * freq * t) + 0.35 * np.sin(2 * np.pi * freq * 1.98 * t)) * np.exp(-t * 11.5) * 0.24


def sfx_click(freq=1350, dur=0.05):
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    return np.sin(2 * np.pi * freq * t) * np.exp(-t * 120) * 0.22


def sfx_graph(dur=0.55):
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    p = t / dur
    return np.sin(2 * np.pi * np.cumsum(440 + 520 * p) / SR) * np.sin(p * np.pi) * 0.18


def moving_avg(x, win):
    cs = np.cumsum(np.insert(x, 0, 0.0))
    out = np.empty_like(x)
    half = win // 2
    hi = np.minimum(len(x), np.arange(len(x)) + half + 1)
    lo = np.maximum(0, np.arange(len(x)) - half)
    out[:] = (cs[hi] - cs[lo]) / np.maximum(1, hi - lo)
    return out


def fmt_srt(s):
    ms = int(round((s - int(s)) * 1000))
    return f"{int(s)//3600:02d}:{(int(s)//60)%60:02d}:{int(s)%60:02d},{ms:03d}"


def main():
    asyncio.run(synth_all())

    n = int(TOTAL_DUR * SR)
    voice_bus = np.zeros((n, 2), dtype=np.float64)
    music_bus = np.zeros((n, 2), dtype=np.float64)
    sfx_bus = np.zeros((n, 2), dtype=np.float64)

    out_scenes = []
    srt_rows = []
    for i, b in enumerate(BEATS):
        pcm, dur = process_and_fit(b)
        v_start = round(b["t0"] + 0.22, 3)
        v_end = round(min(b["t1"] - 0.12, v_start + dur), 3)
        add_stereo(voice_bus, v_start, pcm, gain=1.02)
        out_scenes.append({
            "id": b["id"],
            "index": i,
            "chapter": b["ch"],
            "title": b["title"],
            "startTime": float(b["t0"]),
            "endTime": float(b["t1"]),
            "duration": float(b["t1"] - b["t0"]),
            "startFrame": int(b["t0"] * 30),
            "endFrame": int(b["t1"] * 30),
            "durationInFrames": int((b["t1"] - b["t0"]) * 30),
            "voiceStart": v_start,
            "voiceEnd": v_end,
            "narration": b["text"],
            "sfx": b["sfx"],
        })
        srt_rows.append(f"{i+1}\n{fmt_srt(v_start)} --> {fmt_srt(v_end)}\n{b['text']}\n")

    # Warm 92 BPM cinematic documentary score (Am7 -> Fmaj7 -> Cmaj7 -> Em7)
    beat = 60.0 / 92.0
    bar_dur = beat * 4
    chords = [
        [220.00, 261.63, 329.63, 392.00],
        [174.61, 220.00, 261.63, 329.63],
        [261.63, 329.63, 392.00, 493.88],
        [164.81, 246.94, 293.66, 392.00],
    ]
    t, bar = 0.0, 0
    while t < TOTAL_DUR - 0.5:
        c = chords[bar % 4]
        add_stereo(music_bus, t, warm_pad(c, dur=bar_dur * 1.18), 0.34)
        for k in range(2):
            bt = t + k * beat * 2
            if bt < TOTAL_DUR - 0.5:
                add_stereo(music_bus, bt, felt_piano(c[(bar + k) % 4] * 2, 1.4), 0.14, -0.2 if k == 0 else 0.2)
        t += bar_dur
        bar += 1

    # Foley SFX cues per beat
    for i, b in enumerate(BEATS):
        st = float(b["t0"])
        if "whoosh" in b["sfx"] and i > 0:
            add_stereo(sfx_bus, st - 0.16, sfx_whoosh(0.40, 10 + i), 0.40, 0.14 if i % 2 == 0 else -0.14)
        if "impact" in b["sfx"]:
            add_stereo(sfx_bus, st + 0.16, sfx_impact(), 0.44, 0.0)
        if "click" in b["sfx"]:
            add_stereo(sfx_bus, st + 1.2, sfx_click(), 0.20, -0.1)
        if "register" in b["sfx"]:
            add_stereo(sfx_bus, st + 1.1, sfx_register(), 0.38, 0.1)
        if "coins" in b["sfx"]:
            for k in range(3):
                add_stereo(sfx_bus, st + 2.2 + k * 0.14, sfx_coin(2350 + k * 280), 0.20, -0.2 + k * 0.2)
        if "graph" in b["sfx"]:
            add_stereo(sfx_bus, st + 1.6, sfx_graph(), 0.25, 0.0)

    venv = moving_avg(np.max(np.abs(voice_bus), axis=1), int(0.26 * SR))
    mask = np.clip((venv - 0.012) / 0.045, 0.0, 1.0)
    music_ducked = music_bus * (0.56 - 0.36 * mask)[:, None]
    fi, fo = int(0.4 * SR), int(1.8 * SR)
    music_ducked[:fi] *= np.linspace(0, 1, fi)[:, None]
    music_ducked[-fo:] *= np.linspace(1, 0, fo)[:, None]
    sfx_bus[-fo:] *= np.linspace(1, 0, fo)[:, None]

    master = np.tanh((voice_bus * 1.06 + music_ducked * 0.44 + sfx_bus * 0.34) * 1.03) * 0.90
    master_wav = os.path.join(WORK_DIR, "master_audio.wav")
    with wave.open(master_wav, "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes((np.clip(master, -0.96, 0.96) * 32767.0).astype(np.int16).tobytes())

    total_frames = sum(s["durationInFrames"] for s in out_scenes)
    with open(os.path.join(WORK_DIR, "timeline.json"), "w", encoding="utf-8") as f:
        json.dump({
            "channel": "Business Decode",
            "title": "How McDonald's Actually Makes Money — The Real Estate Empire Behind the Burgers",
            "totalDuration": TOTAL_DUR,
            "fps": 30,
            "totalFrames": total_frames,
            "voice": VOICE,
            "rate": RATE,
            "sceneCount": len(out_scenes),
            "scenes": out_scenes,
        }, f, indent=2)

    with open(os.path.join(WORK_DIR, "subtitles.srt"), "w", encoding="utf-8") as f:
        f.write("\n".join(srt_rows))

    print(f"BD_5MIN_AUDIO_OK -> {master_wav} | {len(out_scenes)} scenes | {total_frames} frames ({TOTAL_DUR:.2f}s exact)")


if __name__ == "__main__":
    main()
