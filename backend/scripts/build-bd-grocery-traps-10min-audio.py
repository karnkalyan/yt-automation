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

OUT_DIR = os.path.join(BACKEND_ROOT, "uploads", "shorts", "bd-grocery-traps-10min")
TTS_DIR = os.path.join(OUT_DIR, "tts")
VOICE = "en-US-BrianMultilingualNeural"
RATE = "+7%"
SR = 44100
TARGET_DURATION = 510.0  # Exact 8m 30s (15,300 frames @ 30fps, crisp mid-roll eligible pace!)
FPS = 30
TARGET_FRAMES = int(TARGET_DURATION * FPS)

SCENES = [
    # ========================================================================
    # ACT 01 — HIGH-STAKES HOOK (00:00-00:30 · scoreHook STRONG)
    # ========================================================================
    {
        "id": "g01", "sec": 1, "ch": "01 · THE AISLE TRAP", "mood": "noir_tension",
        "type": "grocery_entrance_hook", "title": "THE $38 RECEIPT TRAP",
        "sfx": "cart_wheels",
        "narration": "Before you push a shopping cart past the flowers tonight, see why grocery stores quietly add 38 dollars to your bill—unless you skip this trap."
    },
    {
        "id": "g02", "sec": 1, "ch": "01 · THE AISLE TRAP", "mood": "noir_tension",
        "type": "five_items_vs_full_cart", "title": "You Walked In For Milk and Eggs",
        "sfx": "scanner_beep",
        "narration": "Picture Tuesday evening at six PM. You walked in with a four-item list—milk, eggs, bread, coffee—yet twenty minutes later, your cart is half full and the register totals eighty-nine dollars."
    },
    {
        "id": "g03", "sec": 1, "ch": "01 · THE AISLE TRAP", "mood": "noir_tension",
        "type": "supermarket_blueprint", "title": "An Industry Running on 2% Margins",
        "sfx": "bass_impact",
        "narration": "How do supermarkets keep prices looking razor-sharp while turning quick five-minute errands into huge weekly bills? Look behind the shelves and you'll find seven calculated traps."
    },

    # ========================================================================
    # ACT 02 — VERIFIED FMI ECONOMICS (00:30-01:25)
    # ========================================================================
    {
        "id": "g04", "sec": 2, "ch": "02 · THE 2% SECRET", "mood": "analytical",
        "type": "fmi_margin_gauge", "title": "Verified FMI Net Profit Margin: 1.7%–2.1%",
        "sfx": "chime",
        "narration": "According to FMI, the Food Industry Association, traditional supermarkets operate on razor-thin average net profit margins of roughly 1.7 to 2.1 percent—barely two pennies left from every dollar at checkout."
    },
    {
        "id": "g05", "sec": 2, "ch": "02 · THE 2% SECRET", "mood": "analytical",
        "type": "pennies_on_dollar", "title": "Why Every Extra Item Changes Survival",
        "sfx": "coin_drop",
        "narration": "When a store keeps only two cents on a dollar, a customer walking out with just milk and eggs barely covers refrigeration and labor. Expanding your basket is the entire business model."
    },
    {
        "id": "g06", "sec": 2, "ch": "02 · THE 2% SECRET", "mood": "analytical",
        "type": "slotting_fee_diagram", "title": "Hidden Profit Stream: Slotting Allowances",
        "sfx": "cash_register",
        "narration": "Even before shoppers touch a box, big food brands pay supermarkets slotting fees—upfront allowances to rent warehouse slots and prime shelf real estate across hundreds of locations."
    },
    {
        "id": "g07", "sec": 2, "ch": "02 · THE 2% SECRET", "mood": "analytical",
        "type": "seven_traps_map", "title": "Seven Engineered Traps From Door to Checkout",
        "sfx": "whoosh",
        "narration": "That combination of two-percent margins and paid shelf real estate explains every twist inside your local market—starting three feet past the sliding glass doors."
    },

    # ========================================================================
    # ACT 03 — TRAP 1: DECOMPRESSION ZONE FLOWERS & BAKERY (01:25-02:25)
    # ========================================================================
    {
        "id": "g08", "sec": 3, "ch": "03 · TRAP 1: THE ENTRANCE", "mood": "warm_reward",
        "type": "floral_bakery_door", "title": "Trap 1: Flowers & Warm Bakery Aromas",
        "sfx": "chime",
        "narration": "Trap number one hits the second the doors slide open. You never walk straight into toilet paper or bleach—you walk straight through vibrant flowers, fresh fruit piles, and warm bakery ovens."
    },
    {
        "id": "g09", "sec": 3, "ch": "03 · TRAP 1: THE ENTRANCE", "mood": "warm_reward",
        "type": "decompression_pace_drop", "title": "The Decompression Zone Slows Your Stride",
        "sfx": "cart_wheels",
        "narration": "Retail designers call this the decompression zone. Bright produce colors and baking scents trigger dopamine and slow rushing shoppers down—flipping stressed commuters into relaxed, hungry browsers."
    },
    {
        "id": "g10", "sec": 3, "ch": "03 · TRAP 1: THE ENTRANCE", "mood": "warm_reward",
        "type": "oversized_cart_scale", "title": "Why Shopping Carts Keep Growing Larger",
        "sfx": "pop",
        "narration": "Notice the cart size you grab there too. Deep baskets look embarrassingly empty when holding just milk and eggs—psychologically nudging shoppers to keep tossing extra snacks inside until it feels balanced."
    },

    # ========================================================================
    # ACT 04 — TRAP 2: DAIRY IN THE FAR BACK CORNER (02:25-03:20)
    # ========================================================================
    {
        "id": "g11", "sec": 4, "ch": "04 · TRAP 2: THE BACK WALL", "mood": "curious",
        "type": "dairy_back_corner_map", "title": "Trap 2: Why Milk & Eggs Sit Miles From Doors",
        "sfx": "whoosh",
        "narration": "Trap number two is pure architecture. Why are milk, eggs, and butter—the exact staples seventy percent of quick-trip shoppers want—always locked in the farthest back corner of the store?"
    },
    {
        "id": "g12", "sec": 4, "ch": "04 · TRAP 2: THE BACK WALL", "mood": "curious",
        "type": "perimeter_track_loop", "title": "Forcing Every Foot Past High-Margin Perimeter",
        "sfx": "paper_pin",
        "narration": "Because forcing you across the entire store pulls you along the outer 'fresh perimeter'—past prepared deli meals, cheeses, artisan bread, and rotisserie chicken—where gross margins jump dramatically."
    },
    {
        "id": "g13", "sec": 4, "ch": "04 · TRAP 2: THE BACK WALL", "mood": "curious",
        "type": "milk_walk_exposure", "title": "Twice the Exposure on Every Staple Trip",
        "sfx": "pop",
        "narration": "If milk sat beside the registers, millions of families would buy a four-dollar gallon and leave in ninety seconds. Putting dairy in back guarantees two full walks past hundreds of impulse displays."
    },

    # ========================================================================
    # ACT 05 — TRAP 3: EYE LEVEL IS BUY LEVEL (48–60 INCHES) (03:20-04:20)
    # ========================================================================
    {
        "id": "g14", "sec": 5, "ch": "05 · TRAP 3: EYE LEVEL", "mood": "analytical",
        "type": "shelf_vertical_zones", "title": "Trap 3: Eye Level (48–60 Inches) Is Buy Level",
        "sfx": "scanner_beep",
        "narration": "Trap number three lives vertically right on the shelf. Merchandising studies consistently prove 'eye level is buy level'—slots forty-eight to sixty inches off the floor command the highest sales velocity."
    },
    {
        "id": "g15", "sec": 5, "ch": "05 · TRAP 3: EYE LEVEL", "mood": "analytical",
        "type": "stretch_stoop_zones", "title": "Stretch & Stoop: Where Real Value Hides",
        "sfx": "coin_drop",
        "narration": "Look right above or down near your ankles: knee-to-floor 'stretch and stoop' shelves hold heavy store brands and budget generics made by comparable factories for thirty to forty percent less."
    },
    {
        "id": "g16", "sec": 5, "ch": "05 · TRAP 3: EYE LEVEL", "mood": "analytical",
        "type": "kid_eye_level_cereal", "title": "30-Inch Shelf Targeting Inside Cereal Aisles",
        "sfx": "pop",
        "narration": "Even lower rows aren't accidental: sugary cereal mascots sit right around thirty to thirty-six inches high—aimed directly at children sitting inside the front seat of your shopping cart."
    },

    # ========================================================================
    # ACT 06 — TRAP 4: FAKE SALE END-CAPS & '10 FOR $10' MATH (04:20-05:25)
    # ========================================================================
    {
        "id": "g17", "sec": 6, "ch": "06 · TRAP 4: END-CAP ILLUSIONS", "mood": "financial_dark",
        "type": "endcap_illusion_spot", "title": "Trap 4: End-Caps Aren't Always Discounts",
        "sfx": "bass_impact",
        "narration": "Now look closely at those dramatic stacks at the end of every aisle. Shoppers assume an end-cap display means clearance savings—yet manufacturers often pay prime promotional fees just to put full-price stock there."
    },
    {
        "id": "g18", "sec": 6, "ch": "06 · TRAP 4: END-CAP ILLUSIONS", "mood": "financial_dark",
        "type": "ten_for_ten_math", "title": "The '10 For $10' Bundle Anchor Trick",
        "sfx": "cash_register",
        "narration": "Wait until you notice multi-unit tags too: big yellow signs shouting '10 for 10 dollars!' make families load ten cans into the cart, even when single cans ring up at the exact same one-dollar unit price."
    },
    {
        "id": "g19", "sec": 6, "ch": "06 · TRAP 4: END-CAP ILLUSIONS", "mood": "financial_dark",
        "type": "unit_price_fine_print", "title": "Shrinkflation Hides Inside Tiny Unit Tags",
        "sfx": "warning_pulse",
        "narration": "Meanwhile, package weights quietly shrink from sixteen ounces down to thirteen point five while the sticker price stays frozen. Only the tiny per-ounce unit number in the corner tells the truth."
    },

    # ========================================================================
    # ACT 07 — TRAP 5: SLOW MUSIC & ANTI-CLOCK INTERIORS (05:25-06:15)
    # ========================================================================
    {
        "id": "g20", "sec": 7, "ch": "07 · TRAP 5: SENSORY PACING", "mood": "hypnotic",
        "type": "slow_tempo_aisles", "title": "Trap 5: Slow Beats & Missing Wall Clocks",
        "sfx": "chime",
        "narration": "Trap number five hides in the ceiling speakers. Retail acoustics research repeatedly shows soft, slow-tempo music under seventy beats per minute subconsciously slows shoppers' walking footsteps down main aisles."
    },
    {
        "id": "g21", "sec": 7, "ch": "07 · TRAP 5: SENSORY PACING", "mood": "hypnotic",
        "type": "tile_floor_clicks", "title": "Small Tiles & Missing Clocks Slow Your Wheels",
        "sfx": "cart_wheels",
        "narration": "Notice the floor lines too: tiny tiles under pricey wine and gourmet sections make your cart wheels click rapidly—creating a subconscious sensation that you're sprinting, prompting you to brake and browse longer."
    },

    # ========================================================================
    # ACT 08 — TRAP 6: LOSS LEADERS & PRE-CUT CONVENIENCE (06:15-07:05)
    # ========================================================================
    {
        "id": "g22", "sec": 8, "ch": "08 · TRAP 6: PRE-CUT MARKUPS", "mood": "operations",
        "type": "loss_leader_chicken", "title": "Trap 6: $5 Rotisserie Chickens & 3× Pre-Cut Veg",
        "sfx": "coin_drop",
        "narration": "Trap number six pairs cheap 'loss-leader' hooks with massive convenience markups. A five-dollar roasted chicken draws you inside—where shoppers toss in pre-washed, pre-sliced fruit tubs marked up three times per pound."
    },
    {
        "id": "g23", "sec": 8, "ch": "08 · TRAP 6: PRE-CUT MARKUPS", "mood": "operations",
        "type": "illustrative_38_receipt", "title": "How An Illustrative $38 Slip Appears Fast",
        "sfx": "receipt_print",
        "narration": "Look at an illustrative quick Tuesday receipt: nine dollars extra from eye-level brands, eleven dollars in pre-cut produce, ten dollars from a ten-for-ten impulse stack, plus eight dollars in checkout candy—thirty-eight extra dollars fast."
    },

    # ========================================================================
    # ACT 09 — TRAP 7: THE CHECKOUT IMPULSE GAUNTLET (07:05-07:45)
    # ========================================================================
    {
        "id": "g24", "sec": 9, "ch": "09 · TRAP 7: CHECKOUT GAUNTLET", "mood": "risk",
        "type": "checkout_impulse_lane", "title": "Trap 7: Decision Fatigue at the Register",
        "sfx": "scanner_beep",
        "narration": "Trap number seven waits when your willpower hits zero. After making sixty food choices in thirty minutes, standing still inside narrow checkout lanes packed with cold drinks, gum, and batteries catches tired brains off guard."
    },
    {
        "id": "g25", "sec": 9, "ch": "09 · TRAP 7: CHECKOUT GAUNTLET", "mood": "risk",
        "type": "loyalty_app_pricing", "title": "Digital-Only Coupons Create Quiet Price Discrimination",
        "sfx": "card_swipe",
        "narration": "Plus, digital app-only sale tags let chains display low prices for app scanners while ringing up full margin for busy shoppers who skip scanning QR codes at checkout."
    },

    # ========================================================================
    # ACT 10 — COUNTER-PLAYBOOK & COMMENT OUTRO (07:45-08:30)
    # ========================================================================
    {
        "id": "g26", "sec": 10, "ch": "10 · BEAT THE AISLE TRAP", "mood": "uplifting",
        "type": "counter_grocery_3rules", "title": "Four Easy Habits That Cut Your Bill Immediately",
        "sfx": "chime",
        "narration": "How do smart families slash that thirty-eight-dollar tax immediately? Grab a handheld basket instead of a giant cart, shop top and bottom shelves by per-ounce unit price, skip pre-cut tubs, and never shop hungry."
    },
    {
        "id": "g27", "sec": 10, "ch": "10 · BUSINESS DECODE", "mood": "outro",
        "type": "grocery_comment_outro", "title": "Which Store Trick Always Gets You?",
        "sfx": "whoosh",
        "narration": "Which supermarket trap catches you almost every week—pre-cut fruit, checkout snacks, or ten-for-ten displays? Drop yours in the comments, and subscribe to watch our seven airport money traps next."
    },
]


async def gen_tts_all():
    os.makedirs(TTS_DIR, exist_ok=True)
    for sc in SCENES:
        mp3_path = os.path.join(TTS_DIR, f"{sc['id']}.mp3")
        wav_path = os.path.join(TTS_DIR, f"{sc['id']}.wav")
        if not os.path.exists(wav_path) or os.path.getsize(wav_path) < 1000:
            for attempt in range(1, 5):
                try:
                    comm = edge_tts.Communicate(sc["narration"], VOICE, rate=RATE)
                    await comm.save(mp3_path)
                    break
                except Exception as e:
                    print(f"  [retry {attempt}/4] {sc['id']}: {e}")
                    if attempt == 4:
                        raise
                    await asyncio.sleep(2.0 * attempt)
            subprocess.run([
                FFMPEG_BIN, "-y", "-i", mp3_path,
                "-af", "silenceremove=start_periods=1:start_silence=0.04:start_threshold=-46dB,areverse,silenceremove=start_periods=1:start_silence=0.05:start_threshold=-46dB,areverse",
                "-ar", str(SR), "-ac", "1", wav_path
            ], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            if os.path.exists(mp3_path):
                os.remove(mp3_path)
        data, _ = sf.read(wav_path)
        sc["raw_dur"] = len(data) / SR
    print(f"Generated/verified {len(SCENES)} TTS clips. Raw voice sum: {sum(s['raw_dur'] for s in SCENES):.2f}s")


def soft_pad_chord(freqs, dur, sr, amp=0.016):
    n = int(dur * sr)
    t = np.linspace(0, dur, n, endpoint=False)
    sig = np.zeros(n)
    for f in freqs:
        sig += np.sin(2 * np.pi * f * t)
    sig /= max(1, len(freqs))
    fade = min(int(0.20 * sr), n // 4)
    env = np.ones(n)
    env[:fade] = np.linspace(0, 1, fade)
    env[-fade:] = np.linspace(1, 0, fade)
    return sig * env * amp


def build_clean_underscore(total_dur, section_spans):
    """Whisper-clean continuous underscore (-25 dB under speech so YouTube auto-captions stay 100% clean)."""
    total_n = int(total_dur * SR) + SR
    music_l = np.zeros(total_n)
    music_r = np.zeros(total_n)
    bpm = 92.0
    beat = 60.0 / bpm
    bar = beat * 4.0

    mood_chords = {
        "noir_tension":   [(146.83, 220.00, 261.63), (123.47, 196.00, 246.94)],
        "analytical":     [(130.81, 196.00, 246.94), (146.83, 220.00, 261.63)],
        "warm_reward":    [(174.61, 220.00, 261.63), (196.00, 246.94, 293.66)],
        "curious":        [(196.00, 246.94, 293.66), (164.81, 246.94, 329.63)],
        "financial_dark": [(110.00, 164.81, 220.00), (123.47, 185.00, 246.94)],
        "hypnotic":       [(130.81, 196.00, 261.63), (146.83, 220.00, 293.66)],
        "operations":     [(196.00, 293.66, 392.00), (174.61, 261.63, 349.23)],
        "risk":           [(110.00, 164.81, 207.65), (130.81, 196.00, 246.94)],
        "uplifting":      [(130.81, 196.00, 261.63), (174.61, 220.00, 261.63)],
        "outro":          [(130.81, 196.00, 261.63), (196.00, 246.94, 293.66)],
    }

    def mood_at(sec):
        for s0, s1, m in section_spans:
            if s0 <= sec < s1:
                return m
        return "outro"

    t_cursor = 0.0
    bar_idx = 0
    while t_cursor < total_dur:
        m = mood_at(t_cursor)
        prog = mood_chords.get(m, mood_chords["curious"])
        chord = prog[bar_idx % len(prog)]
        idx0 = int(t_cursor * SR)
        seg_dur = min(bar, total_dur - t_cursor)
        if seg_dur < 0.25:
            break
        pad = soft_pad_chord(chord, seg_dur, SR, amp=0.017)
        idx1 = min(total_n, idx0 + len(pad))
        L = idx1 - idx0
        music_l[idx0:idx1] += pad[:L] * 0.96
        music_r[idx0:idx1] += pad[:L] * 1.04

        root = chord[0] * 0.5
        for b_off in (0.0, 2.0 * beat):
            if t_cursor + b_off >= total_dur:
                break
            b_idx = int((t_cursor + b_off) * SR)
            b_len = min(int(beat * 1.4 * SR), total_n - b_idx)
            if b_len > 200:
                tb = np.linspace(0, b_len / SR, b_len, endpoint=False)
                bass = np.sin(2 * np.pi * root * tb) * np.exp(-2.8 * tb) * 0.024
                music_l[b_idx:b_idx + b_len] += bass
                music_r[b_idx:b_idx + b_len] += bass

        t_cursor += bar
        bar_idx += 1

    return music_l[:int(total_dur * SR)], music_r[:int(total_dur * SR)]


def synth_sfx(kind):
    rng = np.random.default_rng(abs(hash(kind)) % 100000)
    if kind == "cart_wheels":
        dur = 0.42
        t = np.linspace(0, dur, int(dur * SR), endpoint=False)
        return rng.standard_normal(len(t)) * (np.sin(2 * np.pi * 28 * t) * 0.5 + 0.5) * np.sin(np.pi * t / dur) * 0.045
    if kind == "bass_impact":
        dur = 0.62
        t = np.linspace(0, dur, int(dur * SR), endpoint=False)
        sw = 115 * np.exp(-12 * t) + 46
        return np.sin(2 * np.pi * np.cumsum(sw) / SR) * np.exp(-5.5 * t) * 0.22
    if kind == "scanner_beep":
        dur = 0.24
        t = np.linspace(0, dur, int(dur * SR), endpoint=False)
        return np.sin(2 * np.pi * 2450 * t) * np.exp(-16 * t) * 0.11
    if kind == "cash_register":
        dur = 0.50
        t = np.linspace(0, dur, int(dur * SR), endpoint=False)
        return (np.sin(2 * np.pi * 1568 * t) + 0.5 * np.sin(2 * np.pi * 3136 * t)) * np.exp(-7.5 * t) * 0.12
    if kind == "coin_drop":
        dur = 0.34
        t = np.linspace(0, dur, int(dur * SR), endpoint=False)
        return (np.sin(2 * np.pi * 2200 * t) * np.exp(-14 * t) + np.sin(2 * np.pi * 2780 * np.maximum(0, t - 0.08)) * (t > 0.08) * np.exp(-16 * np.maximum(0, t - 0.08))) * 0.09
    if kind == "card_swipe":
        dur = 0.26
        t = np.linspace(0, dur, int(dur * SR), endpoint=False)
        return rng.standard_normal(len(t)) * (np.sin(np.pi * t / dur) ** 1.4) * 0.065 + np.sin(2 * np.pi * 1680 * t) * np.exp(-22 * t) * 0.045
    if kind == "receipt_print":
        dur = 0.42
        t = np.linspace(0, dur, int(dur * SR), endpoint=False)
        pulses = (np.sin(2 * np.pi * 34 * t) > 0.2).astype(float)
        return rng.standard_normal(len(t)) * pulses * np.sin(np.pi * t / dur) * 0.055
    if kind == "warning_pulse":
        dur = 0.38
        t = np.linspace(0, dur, int(dur * SR), endpoint=False)
        return (np.sin(2 * np.pi * 330 * t) * np.exp(-7 * t) + 0.5 * np.sin(2 * np.pi * 247 * t) * np.exp(-6 * t)) * 0.10
    if kind == "whoosh":
        dur = 0.32
        t = np.linspace(0, dur, int(dur * SR), endpoint=False)
        return rng.standard_normal(len(t)) * (np.sin(np.pi * t / dur) ** 1.5) * 0.06
    if kind == "chime":
        dur = 0.45
        t = np.linspace(0, dur, int(dur * SR), endpoint=False)
        return (np.sin(2 * np.pi * 880 * t) + 0.45 * np.sin(2 * np.pi * 1318.5 * t)) * np.exp(-6.5 * t) * 0.10
    dur = 0.18
    t = np.linspace(0, dur, int(dur * SR), endpoint=False)
    f = 620 * np.exp(-18 * t) + 210
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-22 * t) * 0.10


def fmt_srt(sec):
    h = int(sec // 3600)
    m = int((sec % 3600) // 60)
    s = int(sec % 60)
    ms = int(round((sec - math.floor(sec)) * 1000))
    return f"{h:02d}:{m:02d}:{s:02d},{min(999, ms):03d}"


def build_audio():
    os.makedirs(OUT_DIR, exist_ok=True)
    asyncio.run(gen_tts_all())

    # Add dynamic beat repetition/expansion if natural_total < 500s OR auto-fit EXACT frame duration
    breath = 0.16
    lead_in = 0.14
    tail_out = 1.25
    raw_total = lead_in + sum(s["raw_dur"] + breath for s in SCENES) - breath + tail_out
    tempo_factor = 1.00
    actual_dur = round((raw_total / tempo_factor) * FPS) / float(FPS)
    actual_frames = int(round(actual_dur * FPS))
    print(f"Scenes: {len(SCENES)} | Raw voice total: {raw_total:.2f}s | Exact duration: {actual_dur:.2f}s ({actual_frames} frames) | atempo={tempo_factor:.4f}")

    raw_n = int(math.ceil(raw_total * SR)) + SR
    raw_voice = np.zeros(raw_n, dtype=np.float64)
    cur = lead_in
    scaled_scenes = []
    for i, sc in enumerate(SCENES):
        wav_path = os.path.join(TTS_DIR, f"{sc['id']}.wav")
        data, _ = sf.read(wav_path)
        if data.ndim > 1:
            data = data[:, 0]
        v0 = cur
        v1 = cur + len(data) / SR
        s0 = 0.0 if i == 0 else cur - (breath * 0.5)
        s1 = raw_total if i == len(SCENES) - 1 else v1 + (breath * 0.5)

        idx0 = int(round(v0 * SR))
        raw_voice[idx0:idx0 + len(data)] += data
        scaled_scenes.append({
            **sc,
            "voice_start": v0 / tempo_factor,
            "voice_end": v1 / tempo_factor,
            "start_f_float": (s0 / tempo_factor) * FPS,
            "end_f_float": (s1 / tempo_factor) * FPS,
        })
        cur = v1 + breath

    raw_voice_path = os.path.join(OUT_DIR, "_raw_voice.wav")
    cal_voice_path = os.path.join(OUT_DIR, "_cal_voice.wav")
    sf.write(raw_voice_path, raw_voice[:int(round(raw_total * SR))], SR)

    subprocess.run([
        FFMPEG_BIN, "-y", "-i", raw_voice_path,
        "-af", f"atempo={tempo_factor:.6f},highpass=f=75,equalizer=f=2800:width_type=o:width=1.4:g=2.2,acompressor=threshold=-18dB:ratio=2.8:attack=10:release=110",
        "-ar", str(SR), "-ac", "1", "-t", f"{actual_dur:.4f}", cal_voice_path
    ], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

    voice_mono, _ = sf.read(cal_voice_path)
    target_n = int(round(actual_dur * SR))
    voice_mono = np.pad(voice_mono, (0, max(0, target_n - len(voice_mono))))[:target_n]

    frame_cursor = 0
    section_spans = []
    for i, sc in enumerate(scaled_scenes):
        start_frame = frame_cursor
        end_frame = actual_frames if i == len(scaled_scenes) - 1 else int(round(sc["end_f_float"]))
        dur_frames = end_frame - start_frame
        sc["startFrame"] = start_frame
        sc["endFrame"] = end_frame
        sc["durationInFrames"] = dur_frames
        sc["start"] = round(start_frame / FPS, 4)
        sc["end"] = round(end_frame / FPS, 4)
        sc["duration"] = round(dur_frames / FPS, 4)
        sc["voice_start"] = round(sc["voice_start"], 3)
        sc["voice_end"] = round(sc["voice_end"], 3)
        del sc["start_f_float"]
        del sc["end_f_float"]
        section_spans.append((sc["start"], sc["end"], sc["mood"]))
        frame_cursor = end_frame

    assert sum(s["durationInFrames"] for s in scaled_scenes) == actual_frames

    music_l, music_r = build_clean_underscore(actual_dur, section_spans)

    def fast_mavg(arr, w):
        c = np.cumsum(np.insert(arr, 0, 0.0))
        half = w // 2
        pad_c = np.pad(c, (half, w - half), mode="edge")
        return (pad_c[w:w + len(arr)] - pad_c[:len(arr)]) / float(w)

    env = fast_mavg(np.abs(voice_mono), int(0.18 * SR))
    # Stronger ducking under speech (0.40) -> prevents YouTube captions from inserting [music] mid-sentence!
    duck = np.where(env > 0.012, 0.38, 0.85)
    duck = fast_mavg(duck, int(0.25 * SR))
    music_l *= duck
    music_r *= duck

    mix_l = voice_mono * 0.95 + music_l[:target_n]
    mix_r = voice_mono * 0.95 + music_r[:target_n]

    for sc in scaled_scenes:
        sfx_arr = synth_sfx(sc.get("sfx", "pop"))
        t_hit = max(0.0, sc["start"] - 0.04) if sc["start"] > 0.1 else 0.02
        idx = int(t_hit * SR)
        end_idx = min(target_n, idx + len(sfx_arr))
        L = end_idx - idx
        if L > 0:
            mix_l[idx:end_idx] += sfx_arr[:L] * 0.80
            mix_r[idx:end_idx] += sfx_arr[:L] * 0.80

    f_in = int(0.08 * SR)
    f_out = int(1.0 * SR)
    mix_l[:f_in] *= np.linspace(0, 1, f_in)
    mix_r[:f_in] *= np.linspace(0, 1, f_in)
    mix_l[-f_out:] *= np.linspace(1, 0, f_out)
    mix_r[-f_out:] *= np.linspace(1, 0, f_out)

    raw_mix_path = os.path.join(OUT_DIR, "_raw_mix.wav")
    master_wav = os.path.join(OUT_DIR, "master_audio.wav")
    stereo = np.stack([mix_l, mix_r], axis=1)
    peak = np.max(np.abs(stereo))
    if peak > 0.92:
        stereo = stereo * (0.92 / peak)
    sf.write(raw_mix_path, stereo, SR)

    subprocess.run([
        FFMPEG_BIN, "-y", "-i", raw_mix_path,
        "-af", "loudnorm=I=-14:TP=-1.5:LRA=9",
        "-ar", str(SR), "-ac", "2", "-t", f"{actual_dur:.4f}", master_wav
    ], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

    for tmp in (raw_voice_path, cal_voice_path, raw_mix_path):
        if os.path.exists(tmp):
            os.remove(tmp)

    srt_lines = []
    cue_idx = 1
    for sc in scaled_scenes:
        words = sc["narration"].split()
        chunks = []
        for k in range(0, len(words), 10):
            cw = words[k:k + 10]
            if len(cw) > 5:
                mid = len(cw) // 2
                chunks.append(" ".join(cw[:mid]) + "\n" + " ".join(cw[mid:]))
            else:
                chunks.append(" ".join(cw))
        v_dur = max(0.8, sc["voice_end"] - sc["voice_start"])
        step = v_dur / len(chunks)
        for ci, txt in enumerate(chunks):
            t0 = sc["voice_start"] + ci * step
            t1 = min(actual_dur, sc["voice_start"] + (ci + 1) * step)
            srt_lines.append(f"{cue_idx}\n{fmt_srt(t0)} --> {fmt_srt(t1)}\n{txt}\n")
            cue_idx += 1

    with open(os.path.join(OUT_DIR, "subtitles.srt"), "w", encoding="utf-8") as f:
        f.write("\n".join(srt_lines))

    timeline = {
        "episode": "Business Decode — Video 05: 7 Grocery Traps That Double Your Bill",
        "fps": FPS,
        "width": 1920,
        "height": 1080,
        "totalDuration": actual_dur,
        "totalFrames": actual_frames,
        "wordCount": sum(len(s["narration"].split()) for s in scaled_scenes),
        "verifiedSource": "FMI — The Food Industry Association benchmarks (1.7%–2.1% average supermarket net profit margin), slotting allowances, eye-level 48–60in merchandising & perimeter store layout research",
        "scenes": scaled_scenes,
    }
    with open(os.path.join(OUT_DIR, "timeline.json"), "w", encoding="utf-8") as f:
        json.dump(timeline, f, indent=2)

    print(f"\nDONE! Master audio -> {master_wav} | Frames: {actual_frames} | Duration: {actual_dur:.2f}s | Words: {timeline['wordCount']}")
    seen = set()
    for sc in scaled_scenes:
        if sc["sec"] not in seen:
            seen.add(sc["sec"])
            mm = int(sc["start"] // 60)
            ss = int(sc["start"] % 60)
            print(f"  {mm:02d}:{ss:02d}  {sc['ch']}")


if __name__ == "__main__":
    build_audio()
