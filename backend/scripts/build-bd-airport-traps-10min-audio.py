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

OUT_DIR = os.path.join(BACKEND_ROOT, "uploads", "shorts", "bd-airport-traps-10min")
TTS_DIR = os.path.join(OUT_DIR, "tts")
VOICE = "en-US-BrianMultilingualNeural"
RATE = "+7%"
SR = 44100
TARGET_DURATION = 510.0
FPS = 30
TARGET_FRAMES = int(TARGET_DURATION * FPS)  # Exact 15,300 frames (8m 30s crisp mid-roll eligible pace)

# 50 atmospheric, fast-paced scenes across 10 acts (personalized consumer psychology + verified ACI economics)
SCENES = [
    # ========================================================================
    # ACT 01 — THE $47 TERMINAL TRAP HOOK (00:00-00:34)
    # ========================================================================
    {
        "id": "a01", "sec": 1, "ch": "01 · THE GATE TRAP", "mood": "noir_tension",
        "type": "dawn_terminal_hook", "title": "THE $47 COFFEE TRAP",
        "sfx": "pa_chime",
        "narration": "Before you stop buying coffee at Terminal 4, see why airports cost you 47 dollars more—unless you skip this trap."
    },
    {
        "id": "a02", "sec": 1, "ch": "01 · THE GATE TRAP", "mood": "noir_tension",
        "type": "rainy_tarmac_scene", "title": "5:30 AM Behind the Glass",
        "sfx": "luggage_roll",
        "narration": "Picture 5:30 AM inside a glowing airport terminal. Your shoulders are tight, your tray just cleared security, and three minutes later you're holding a nine-dollar bottle of water nobody forced you to buy."
    },
    {
        "id": "a03", "sec": 1, "ch": "01 · THE GATE TRAP", "mood": "noir_tension",
        "type": "terminal_blueprint_reveal", "title": "Psychological Casinos With Runways",
        "sfx": "bass_impact",
        "narration": "Why do smart shoppers who compare grocery prices down to fifty cents suddenly burn forty-seven dollars before boarding? Because modern terminals aren't designed as transit stations—they're engineered like psychological casinos."
    },

    # ========================================================================
    # ACT 02 — VERIFIED ECONOMICS: HOW AIRPORTS ACTUALLY MAKE MONEY (00:34-01:25)
    # ========================================================================
    {
        "id": "a04", "sec": 2, "ch": "02 · THE HIDDEN BILLIONS", "mood": "analytical",
        "type": "aci_revenue_split", "title": "Nearly 40% Comes From Non-Flying Revenue",
        "sfx": "chime",
        "narration": "According to Airports Council International data, roughly 36 to 40 percent of global airport revenue doesn't come from airplanes or landing fees at all—at major hubs, nearly half comes straight from non-aeronautical spending."
    },
    {
        "id": "a05", "sec": 2, "ch": "02 · THE HIDDEN BILLIONS", "mood": "analytical",
        "type": "aci_breakdown_bars", "title": "Where Non-Aeronautical Dollars Come From",
        "sfx": "coin_drop",
        "narration": "Break open that ACI dataset and the blueprint jumps off the page: roughly 24.1 percent comes from car parking, 23.1 percent from retail and duty-free, 15.8 percent from property rent, and 6.3 percent from fast-growing food and beverage."
    },
    {
        "id": "a06", "sec": 2, "ch": "02 · THE HIDDEN BILLIONS", "mood": "analytical",
        "type": "mag_contract_vault", "title": "The Hidden Lease Weapon: M.A.G.",
        "sfx": "scanner_beep",
        "narration": "And behind every terminal coffee shop sits a contract called a Minimum Annual Guarantee—or MAG. Store operators must pay the airport a massive fixed minimum plus a cut of gross sales, forcing retail markups sky-high."
    },
    {
        "id": "a07", "sec": 2, "ch": "02 · THE HIDDEN BILLIONS", "mood": "analytical",
        "type": "loop_4step_overview", "title": "Seven Engineered Traps From Curb to Gate",
        "sfx": "whoosh",
        "narration": "Once you understand how hungry airports are for every retail dollar inside the building, seven carefully engineered consumer traps become impossible to unsee—starting the exact second you step into security."
    },

    # ========================================================================
    # ACT 03 — TRAP 1: STRESS-TO-DOPAMINE LIGHTING FLIP (01:25-02:30)
    # ========================================================================
    {
        "id": "a08", "sec": 3, "ch": "03 · TRAP 1: DOPAMINE FLIP", "mood": "security_stress",
        "type": "tsa_harsh_lights", "title": "Phase 1: Engineered Micro-Stress",
        "sfx": "scanner_beep",
        "narration": "Trap number one begins at the checkpoint. Security lanes are deliberately loud, utilitarian, and flooded with harsh overhead light—unpack your laptop, take off your belt, dump your water bottle, wait in line."
    },
    {
        "id": "a09", "sec": 3, "ch": "03 · TRAP 1: DOPAMINE FLIP", "mood": "security_stress",
        "type": "autonomy_drain_meter", "title": "Loss of Autonomy Drops Mental Guards",
        "sfx": "warning_pulse",
        "narration": "Environmental psychologists note that clearing security creates a sharp spike in stress and loss of control. Your brain spends twenty minutes guarding your bins, anxious not to slow down the stranger behind you."
    },
    {
        "id": "a10", "sec": 3, "ch": "03 · TRAP 1: DOPAMINE FLIP", "mood": "warm_reward",
        "type": "warm_2700k_transition", "title": "Phase 2: Warm 2700K Lighting Rebound",
        "sfx": "chime",
        "narration": "Then you cross the white line, grab your bag, and step straight into warm 2,700-kelvin lighting with polished wood, espresso aromas, and soft acoustics. Instant relief triggers a sudden dopamine rebound."
    },
    {
        "id": "a11", "sec": 3, "ch": "03 · TRAP 1: DOPAMINE FLIP", "mood": "warm_reward",
        "type": "treat_mindset_coffee", "title": "The 'I Survived Security' Treat Impulse",
        "sfx": "cash_register",
        "narration": "Researchers call this shift the Mehrabian-Russell response: moving from high anxiety into calm warmth flips you into an approach mindset. Suddenly buying an eight-dollar latte feels like an earned reward for surviving security."
    },
    {
        "id": "a12", "sec": 3, "ch": "03 · TRAP 1: DOPAMINE FLIP", "mood": "warm_reward",
        "type": "budget_guard_drop", "title": "Why Financial Discipline Vanishes First",
        "sfx": "pop",
        "narration": "Look at our traveler now: five minutes ago they carefully packed headphones to avoid fees. Now, bathed in amber spotlights, their internal price alarm drops completely—right before they hit Trap number two."
    },

    # ========================================================================
    # ACT 04 — TRAP 2: WALK-THROUGH CHUTE & THE GRUEN TRANSFER (02:30-03:35)
    # ========================================================================
    {
        "id": "a13", "sec": 4, "ch": "04 · TRAP 2: FORCED MAZE", "mood": "curious",
        "type": "straight_vs_curved_hall", "title": "Why Airport Hallways Refuse Straight Lines",
        "sfx": "whoosh",
        "narration": "Ever notice why modern airports almost never give you a straight hallway from security to your boarding gate? Straight corridors invite brisk, goal-focused walking—people stare ahead and ignore storefronts completely."
    },
    {
        "id": "a14", "sec": 4, "ch": "04 · TRAP 2: FORCED MAZE", "mood": "curious",
        "type": "duty_free_chute", "title": "The Mandatory Walk-Through Duty-Free Chute",
        "sfx": "luggage_roll",
        "narration": "Instead, major international terminals funnel every single departing passenger straight through a single curved duty-free aisle—no alternate shortcut, no bypass corridor, weaving right past glowing perfume and liquor towers."
    },
    {
        "id": "a15", "sec": 4, "ch": "04 · TRAP 2: FORCED MAZE", "mood": "curious",
        "type": "gruen_transfer_diagram", "title": "The Gruen Transfer Effect",
        "sfx": "paper_pin",
        "narration": "Architects call this the Gruen Transfer: interrupting sightlines with gentle curves subtly disorients navigation, snapping your brain out of 'walk to Gate B14' mode and into aimless, curious browsing."
    },
    {
        "id": "a16", "sec": 4, "ch": "04 · TRAP 2: FORCED MAZE", "mood": "curious",
        "type": "retail_exposure_40pct", "title": "Up to 40% Higher Storefront Exposure",
        "sfx": "chime",
        "narration": "Retail design research cited across aviation studies indicates curved labyrinth layouts boost passenger storefront exposure by up to forty percent compared to straight grids—every curve hides another glowing temptation."
    },
    {
        "id": "a17", "sec": 4, "ch": "04 · TRAP 2: FORCED MAZE", "mood": "curious",
        "type": "right_hand_bias_aisle", "title": "The Right-Turn Path & End-Cap Magnets",
        "sfx": "pop",
        "narration": "Notice which way those curves drift too: because most travelers scan ahead and veer right naturally, high-margin chocolates, travel adapters, and limited-edition gifts sit directly at eye level along the outer bend."
    },

    # ========================================================================
    # ACT 05 — TRAP 3: DELETED CLOCKS & THE GOLDEN HOUR (03:35-04:40)
    # ========================================================================
    {
        "id": "a18", "sec": 5, "ch": "05 · TRAP 3: TIME DISTORTION", "mood": "hypnotic",
        "type": "missing_clocks_wall", "title": "Notice What You Never See Inside Shopping Zones",
        "sfx": "warning_pulse",
        "narration": "Stop and look around the next time you wander a terminal food court. Notice what is almost completely absent from the walls: analog clocks, clear countdowns, and sometimes even windows to the tarmac outside."
    },
    {
        "id": "a19", "sec": 5, "ch": "05 · TIME DISTORTION", "mood": "hypnotic",
        "type": "non_place_psychology", "title": "Engineered As Liminal 'Non-Places'",
        "sfx": "pop",
        "narration": "Urban designers describe airports as liminal 'non-places'—detached from normal schedules and daily routines. Strip away time markers and passengers lose their sharp awareness of minutes slipping past."
    },
    {
        "id": "a20", "sec": 5, "ch": "05 · TRAP 3: TIME DISTORTION", "mood": "hypnotic",
        "type": "golden_hour_window", "title": "Maximizing Your 'Golden Hour' Dwell Time",
        "sfx": "pa_chime",
        "narration": "Because airlines warn everyone to arrive two hours early, you land post-security with roughly sixty to ninety minutes of surplus time—what retail strategists literally call the 'golden hour' before boarding begins."
    },
    {
        "id": "a21", "sec": 5, "ch": "05 · TRAP 3: TIME DISTORTION", "mood": "hypnotic",
        "type": "dwell_spend_correlation", "title": "Delaying Gate Screens Boosts Retail Spend",
        "sfx": "coin_drop",
        "narration": "Look closely at departure boards too. Many hubs intentionally hold gate numbers until forty-five minutes before takeoff—keeping travelers lingering in central retail plazas, where industry benchmarks show every 10 percent jump in dwell time lifts spend roughly 5 percent."
    },

    # ========================================================================
    # ACT 06 — TRAP 4: CAPTIVE HYDRATION & M.A.G. MARKUPS (04:40-05:45)
    # ========================================================================
    {
        "id": "a22", "sec": 6, "ch": "06 · TRAP 4: CAPTIVE PRICING", "mood": "financial_dark",
        "type": "liquid_ban_monopoly", "title": "You Legally Dumped Your $1 Water Outside",
        "sfx": "bass_impact",
        "narration": "Trap number four hits pure microeconomics. Outside security, water costs a dollar. Because liquid limits force you to pour out or toss outside drinks before screening, every thirsty flyer enters a walled retail island."
    },
    {
        "id": "a23", "sec": 6, "ch": "06 · TRAP 4: CAPTIVE PRICING", "mood": "financial_dark",
        "type": "illustrative_47_receipt", "title": "Illustrative Terminal Receipt: $47 Fast",
        "sfx": "receipt_print",
        "narration": "Take a realistic illustrative example on any morning trip: a nine-dollar bottle of smart water, an eighteen-dollar pre-packed sandwich, a seven-dollar iced coffee, and a thirteen-dollar snack bag. Boom—forty-seven dollars gone before Group 1 even boards."
    },
    {
        "id": "a24", "sec": 6, "ch": "06 · TRAP 4: CAPTIVE PRICING", "mood": "financial_dark",
        "type": "mag_squeeze_breakdown", "title": "Why Concessions Actually Charge Triple",
        "sfx": "coin_drop",
        "narration": "To be fair to shop workers inside, those markups aren't pure greed alone. Operators must clear strict background checks for every delivery truck, pay overnight airside staff premiums, and cover punishing Minimum Annual Guarantee leases."
    },
    {
        "id": "a25", "sec": 6, "ch": "06 · TRAP 4: CAPTIVE PRICING", "mood": "financial_dark",
        "type": "fountain_hidden_trick", "title": "Hidden Refill Stations vs. Chilled End-Caps",
        "sfx": "pop",
        "narration": "Even when airports install free water refill stations, compare their visibility: bright frosted fridges glow right at every corner exit, while free bottle fillers are often tucked quietly beside restrooms down side corridors."
    },

    # ========================================================================
    # ACT 07 — TRAP 5: EXPENSE-ACCOUNT & LUXURY ANCHORING (05:45-06:50)
    # ========================================================================
    {
        "id": "a26", "sec": 7, "ch": "07 · TRAP 5: PRICE ANCHORING", "mood": "analytical",
        "type": "business_vs_leisure_flyer", "title": "Designed Around Corporate Expense Cards",
        "sfx": "card_swipe",
        "narration": "Trap number five hides inside the crowd sitting next to you. Morning and Thursday evening terminals are packed with corporate travelers swiping company credit cards—people who barely flinch at a twenty-five-dollar breakfast."
    },
    {
        "id": "a27", "sec": 7, "ch": "07 · TRAP 5: PRICE ANCHORING", "mood": "analytical",
        "type": "anchor_decoy_menu", "title": "Why Luxury Boutiques Sit Beside Snack Kiosks",
        "sfx": "paper_pin",
        "narration": "Meanwhile, towering luxury watch stores and three-hundred-dollar cologne displays anchor your eyes right next to convenience shops. Next to a four-hundred-dollar suitcase, a twenty-two-dollar travel pillow suddenly looks cheap."
    },
    {
        "id": "a28", "sec": 7, "ch": "07 · TRAP 5: PRICE ANCHORING", "mood": "analytical",
        "type": "duty_free_illusion", "title": "The 'Tax-Free Duty-Free' Bargain Illusion",
        "sfx": "warning_pulse",
        "narration": "And watch out for giant red 'Duty-Free' banners. Skipping local alcohol or perfume tax sounds like an automatic bargain—until you check online retail prices and discover the airport base markup quietly ate half the discount."
    },
    {
        "id": "a29", "sec": 7, "ch": "07 · TRAP 5: PRICE ANCHORING", "mood": "analytical",
        "type": "vacation_mode_wallet", "title": "Vacation Mode Rewrites Mental Accounting",
        "sfx": "chime",
        "narration": "Behavioral economists call it 'mental accounting.' Once your brain labels a day 'vacation,' normal grocery math shuts off—a fifteen-dollar pretzel feels like part of the trip instead of a terrible deal."
    },

    # ========================================================================
    # ACT 08 — TRAP 6: PARKING & GATE-SPILL BOTTLE-NECKS (06:50-07:55)
    # ========================================================================
    {
        "id": "a30", "sec": 8, "ch": "08 · TRAP 6: CURB & WALKWAYS", "mood": "operations",
        "type": "parking_24pct_giant", "title": "The Largest Slice Outside Flying: 24.1% Parking",
        "sfx": "bass_impact",
        "narration": "Trap number six hits before you even enter the terminal—and right before you reach your gate. According to ACI global figures, car parking and ground transport represent the single largest non-aeronautical slice at roughly 24.1 percent."
    },
    {
        "id": "a31", "sec": 8, "ch": "08 · TRAP 6: CURB & WALKWAYS", "mood": "operations",
        "type": "curb_drop_economics", "title": "When Terminal Garage Parking Beats Ticket Cost",
        "sfx": "coin_drop",
        "narration": "Ever find a ninety-nine-dollar round-trip flight only to pay one hundred forty dollars for four days in the terminal garage? Airlines sell the cheap seat to fill the plane; the airport collects monopoly margin on your parked car."
    },
    {
        "id": "a32", "sec": 8, "ch": "08 · TRAP 6: CURB & WALKWAYS", "mood": "operations",
        "type": "walkway_cafe_spill", "title": "Why Moving Walkways Dump Into Cafes",
        "sfx": "whoosh",
        "narration": "Inside the concourse, look where moving walkways end. Long flat escalators speed passengers away from empty gate rows and decelerate them right in front of illuminated bakeries, wine bars, and grab-and-go coolers."
    },
    {
        "id": "a33", "sec": 8, "ch": "08 · TRAP 6: CURB & WALKWAYS", "mood": "operations",
        "type": "sparse_seating_trick", "title": "Crowded Gate Seats Nudge Travelers Into Bars",
        "sfx": "pop",
        "narration": "And notice gate seating density too: when tight rows of armrests fill up with zero power outlets left, tired travelers happily buy a fourteen-dollar snack just to rent a comfortable booth with a working wall plug."
    },

    # ========================================================================
    # ACT 09 — TRAP 7: CONVERSION KIOSKS & FOMO UPSELLS (07:55-08:50)
    # ========================================================================
    {
        "id": "a34", "sec": 9, "ch": "09 · TRAP 7: FEES & FOMO", "mood": "risk",
        "type": "fx_kiosk_spread", "title": "Currency Exchange & Dynamic Conversion Traps",
        "sfx": "warning_pulse",
        "narration": "Trap number seven targets international flyers at baggage claim and concourses. Airport currency exchange kiosks advertise 'zero commission' while burying steep seven to twelve percent exchange spreads inside unfavorable rates."
    },
    {
        "id": "a35", "sec": 9, "ch": "09 · TRAP 7: FEES & FOMO", "mood": "risk",
        "type": "lounge_pass_fomo", "title": "Day-Pass Lounges & Gate-Check Panic",
        "sfx": "card_swipe",
        "narration": "Right nearby, crowded boarding zones push FOMO upsells: fifty-nine-dollar single-visit lounge passes when you only have forty minutes left, or last-second baggage sizing anxiety at the gate podium."
    },
    {
        "id": "a36", "sec": 9, "ch": "09 · TRAP 7: FEES & FOMO", "mood": "risk",
        "type": "seven_traps_summary_grid", "title": "How All Seven Traps Lock Together",
        "sfx": "chime",
        "narration": "Step back and admire the machine: stressful checkpoints trigger relief, warm lighting softens discipline, curved chutes force exposure, hidden clocks stretch dwell time, and captive markups turn spare minutes into record airport revenue."
    },

    # ========================================================================
    # ACT 10 — YOUR COUNTER-PLAYBOOK & OUTRO (08:50-10:00)
    # ========================================================================
    {
        "id": "a37", "sec": 10, "ch": "10 · BEAT THE SYSTEM", "mood": "uplifting",
        "type": "counter_playbook_1_3", "title": "Counter-Moves 1–3: Keep Your $47",
        "sfx": "chime",
        "narration": "So how do you keep that illustrative forty-seven dollars on your very next flight without feeling deprived? Three tiny habits break the airport's entire playbook immediately."
    },
    {
        "id": "a38", "sec": 10, "ch": "10 · BEAT THE SYSTEM", "mood": "uplifting",
        "type": "empty_bottle_and_snacks", "title": "Empty Bottle, Solid Snacks & Shortcut Lookahead",
        "sfx": "pop",
        "narration": "First, walk an empty insulated bottle through security and fill it at airside fountains. Second, pack solid trail mix or sandwiches from home—TSA allows solid food right in your carry-on. Third, use airline apps for gate numbers, never terminal screens."
    },
    {
        "id": "a39", "sec": 10, "ch": "10 · BEAT THE SYSTEM", "mood": "uplifting",
        "type": "offsite_transit_and_lounge", "title": "Check Airport Rail & Bank Card FX Before Buying",
        "sfx": "coin_drop",
        "narration": "Fourth, price off-site park-and-ride lots or airport rail before touching terminal garages—slashing that 24 percent airport parking profit center. And fifth, always pay abroad in local currency at ATMs, never terminal exchange counters."
    },
    {
        "id": "a40", "sec": 10, "ch": "10 · BEAT THE SYSTEM", "mood": "uplifting",
        "type": "happy_traveler_boarding", "title": "Beat the Casino With Five Minutes of Prep",
        "sfx": "pa_chime",
        "narration": "Now rewind back to 5:30 AM at Terminal 4. Same flight, same long security line, same glowing duty-free maze—only this time, you walk straight to the window with cold water, calm focus, and forty-seven extra dollars still in your account."
    },
    {
        "id": "a41", "sec": 10, "ch": "10 · BUSINESS DECODE", "mood": "outro",
        "type": "bd_comment_question_outro", "title": "What Was Your Worst Airport Receipt?",
        "sfx": "whoosh",
        "narration": "What's the most absurd price you ever paid inside an airport terminal? Drop your worst receipt in the comments—and subscribe to Business Decode to watch why 92.9 percent of Costco members happily pay before they even shop."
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


def soft_pad_chord(freqs, dur, sr, amp=0.025):
    n = int(dur * sr)
    t = np.linspace(0, dur, n, endpoint=False)
    sig = np.zeros(n)
    for f in freqs:
        sig += np.sin(2 * np.pi * f * t) + 0.22 * np.sin(4 * np.pi * f * t) * np.exp(-1.1 * t)
    sig /= max(1, len(freqs))
    fade = min(int(0.18 * sr), n // 4)
    env = np.ones(n)
    env[:fade] = np.linspace(0, 1, fade)
    env[-fade:] = np.linspace(1, 0, fade)
    return sig * env * amp


def build_mood_progressing_music(total_dur, section_spans):
    total_n = int(total_dur * SR) + SR
    music_l = np.zeros(total_n)
    music_r = np.zeros(total_n)
    bpm = 94.0
    beat = 60.0 / bpm
    bar = beat * 4.0

    mood_chords = {
        "noir_tension":   [(146.83, 220.00, 261.63, 329.63), (123.47, 196.00, 246.94, 293.66)],
        "analytical":     [(130.81, 196.00, 246.94, 329.63), (146.83, 220.00, 261.63, 349.23)],
        "security_stress":[(110.00, 164.81, 207.65, 261.63), (116.54, 174.61, 233.08, 293.66)],
        "warm_reward":    [(174.61, 220.00, 261.63, 349.23), (196.00, 246.94, 293.66, 392.00)],
        "curious":        [(196.00, 246.94, 293.66, 392.00), (164.81, 246.94, 329.63, 392.00)],
        "hypnotic":       [(130.81, 196.00, 261.63, 329.63), (146.83, 220.00, 293.66, 349.23)],
        "financial_dark": [(110.00, 164.81, 220.00, 261.63), (123.47, 185.00, 246.94, 293.66)],
        "operations":     [(196.00, 293.66, 392.00, 493.88), (174.61, 261.63, 349.23, 440.00)],
        "risk":           [(110.00, 164.81, 207.65, 261.63), (130.81, 196.00, 246.94, 293.66)],
        "uplifting":      [(130.81, 196.00, 261.63, 329.63), (174.61, 220.00, 261.63, 349.23),
                           (196.00, 246.94, 293.66, 392.00), (220.00, 261.63, 329.63, 392.00)],
        "outro":          [(130.81, 196.00, 261.63, 329.63), (196.00, 246.94, 293.66, 392.00)],
    }

    def mood_at(sec):
        for s0, s1, m in section_spans:
            if s0 <= sec < s1:
                return m
        return "outro"

    t_cursor = 0.0
    bar_idx = 0
    rng = np.random.default_rng(20261226)
    while t_cursor < total_dur:
        m = mood_at(t_cursor)
        prog = mood_chords.get(m, mood_chords["curious"])
        chord = prog[bar_idx % len(prog)]
        idx0 = int(t_cursor * SR)
        seg_dur = min(bar, total_dur - t_cursor)
        if seg_dur < 0.25:
            break

        pad_amp = 0.035 if m in ("noir_tension", "financial_dark", "uplifting", "outro") else 0.030
        pad = soft_pad_chord(chord, seg_dur, SR, amp=pad_amp)
        idx1 = min(total_n, idx0 + len(pad))
        L = idx1 - idx0
        music_l[idx0:idx1] += pad[:L] * 0.96
        music_r[idx0:idx1] += pad[:L] * 1.04

        root = chord[0] * 0.5
        for b_off in (0.0, 2.0 * beat):
            if t_cursor + b_off >= total_dur:
                break
            b_idx = int((t_cursor + b_off) * SR)
            b_len = min(int(beat * 1.55 * SR), total_n - b_idx)
            if b_len > 200:
                tb = np.linspace(0, b_len / SR, b_len, endpoint=False)
                bass = np.sin(2 * np.pi * root * tb) * np.exp(-2.8 * tb) * 0.042
                music_l[b_idx:b_idx + b_len] += bass
                music_r[b_idx:b_idx + b_len] += bass

        if m in ("curious", "analytical", "warm_reward", "operations", "uplifting", "outro"):
            for step in range(4):
                p_t = t_cursor + step * beat
                if p_t >= total_dur:
                    break
                p_idx = int(p_t * SR)
                p_len = min(int(0.40 * SR), total_n - p_idx)
                if p_len > 200:
                    tp = np.linspace(0, p_len / SR, p_len, endpoint=False)
                    note = chord[(step + bar_idx) % len(chord)] * 2.0
                    pluck = np.sin(2 * np.pi * note * tp) * np.exp(-9.0 * tp) * 0.015
                    music_l[p_idx:p_idx + p_len] += pluck * (0.72 if step % 2 == 0 else 1.25)
                    music_r[p_idx:p_idx + p_len] += pluck * (1.25 if step % 2 == 0 else 0.72)

        for step in (0, 2):
            k_t = t_cursor + step * beat
            if k_t >= total_dur:
                break
            k_idx = int(k_t * SR)
            k_len = min(int(0.14 * SR), total_n - k_idx)
            if k_len > 100:
                tk = np.linspace(0, k_len / SR, k_len, endpoint=False)
                freq_sweep = 95.0 * np.exp(-22.0 * tk) + 42.0
                kick = np.sin(2 * np.pi * np.cumsum(freq_sweep) / SR) * np.exp(-18.0 * tk) * 0.032
                music_l[k_idx:k_idx + k_len] += kick
                music_r[k_idx:k_idx + k_len] += kick

        for step in (1, 3):
            h_t = t_cursor + step * beat
            if h_t >= total_dur:
                break
            h_idx = int(h_t * SR)
            h_len = min(int(0.045 * SR), total_n - h_idx)
            if h_len > 50:
                th = np.linspace(0, h_len / SR, h_len, endpoint=False)
                hat = rng.standard_normal(h_len) * np.exp(-75.0 * th) * 0.008
                music_l[h_idx:h_idx + h_len] += hat
                music_r[h_idx:h_idx + h_len] += hat

        t_cursor += bar
        bar_idx += 1

    return music_l[:int(total_dur * SR)], music_r[:int(total_dur * SR)]


def synth_sfx(kind):
    rng = np.random.default_rng(abs(hash(kind)) % 100000)
    if kind == "pa_chime":
        # Airport 3-note boarding PA ding-dong-ding
        dur = 0.72
        t = np.linspace(0, dur, int(dur * SR), endpoint=False)
        n1 = np.sin(2 * np.pi * 659.25 * t) * np.exp(-7.0 * t) * 0.11
        n2 = np.sin(2 * np.pi * 554.37 * np.maximum(0, t - 0.18)) * (t > 0.18) * np.exp(-7.0 * np.maximum(0, t - 0.18)) * 0.10
        n3 = np.sin(2 * np.pi * 880.00 * np.maximum(0, t - 0.36)) * (t > 0.36) * np.exp(-6.0 * np.maximum(0, t - 0.36)) * 0.11
        return n1 + n2 + n3
    if kind == "luggage_roll":
        dur = 0.45
        t = np.linspace(0, dur, int(dur * SR), endpoint=False)
        pulse = np.sin(2 * np.pi * 32 * t) * 0.45 + 0.55
        return rng.standard_normal(len(t)) * pulse * np.sin(np.pi * t / dur) * 0.05
    if kind == "bass_impact":
        dur = 0.65
        t = np.linspace(0, dur, int(dur * SR), endpoint=False)
        sw = 115 * np.exp(-12 * t) + 46
        return np.sin(2 * np.pi * np.cumsum(sw) / SR) * np.exp(-5.5 * t) * 0.24
    if kind == "scanner_beep":
        dur = 0.28
        t = np.linspace(0, dur, int(dur * SR), endpoint=False)
        return np.sin(2 * np.pi * 2450 * t) * np.exp(-16 * t) * 0.12
    if kind == "cash_register":
        dur = 0.52
        t = np.linspace(0, dur, int(dur * SR), endpoint=False)
        return (np.sin(2 * np.pi * 1568 * t) + 0.5 * np.sin(2 * np.pi * 3136 * t)) * np.exp(-7.5 * t) * 0.13
    if kind == "coin_drop":
        dur = 0.36
        t = np.linspace(0, dur, int(dur * SR), endpoint=False)
        return (np.sin(2 * np.pi * 2200 * t) * np.exp(-14 * t) + np.sin(2 * np.pi * 2780 * np.maximum(0, t - 0.08)) * (t > 0.08) * np.exp(-16 * np.maximum(0, t - 0.08))) * 0.095
    if kind == "card_swipe":
        dur = 0.28
        t = np.linspace(0, dur, int(dur * SR), endpoint=False)
        return rng.standard_normal(len(t)) * (np.sin(np.pi * t / dur) ** 1.4) * 0.07 + np.sin(2 * np.pi * 1680 * t) * np.exp(-22 * t) * 0.05
    if kind == "paper_pin":
        dur = 0.22
        t = np.linspace(0, dur, int(dur * SR), endpoint=False)
        return np.sin(2 * np.pi * 920 * t) * np.exp(-30 * t) * 0.11 + rng.standard_normal(len(t)) * np.exp(-26 * t) * 0.04
    if kind == "receipt_print":
        dur = 0.45
        t = np.linspace(0, dur, int(dur * SR), endpoint=False)
        pulses = (np.sin(2 * np.pi * 34 * t) > 0.2).astype(float)
        return rng.standard_normal(len(t)) * pulses * np.sin(np.pi * t / dur) * 0.06
    if kind == "warning_pulse":
        dur = 0.42
        t = np.linspace(0, dur, int(dur * SR), endpoint=False)
        return (np.sin(2 * np.pi * 330 * t) * np.exp(-7 * t) + 0.5 * np.sin(2 * np.pi * 247 * t) * np.exp(-6 * t)) * 0.11
    if kind == "whoosh":
        dur = 0.34
        t = np.linspace(0, dur, int(dur * SR), endpoint=False)
        return rng.standard_normal(len(t)) * (np.sin(np.pi * t / dur) ** 1.5) * 0.065
    if kind == "chime":
        dur = 0.48
        t = np.linspace(0, dur, int(dur * SR), endpoint=False)
        return (np.sin(2 * np.pi * 880 * t) + 0.45 * np.sin(2 * np.pi * 1318.5 * t)) * np.exp(-6.5 * t) * 0.11
    dur = 0.18
    t = np.linspace(0, dur, int(dur * SR), endpoint=False)
    f = 620 * np.exp(-18 * t) + 210
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-22 * t) * 0.11


def fmt_srt(sec):
    h = int(sec // 3600)
    m = int((sec % 3600) // 60)
    s = int(sec % 60)
    ms = int(round((sec - math.floor(sec)) * 1000))
    return f"{h:02d}:{m:02d}:{s:02d},{min(999, ms):03d}"


def build_audio():
    os.makedirs(OUT_DIR, exist_ok=True)
    asyncio.run(gen_tts_all())

    breath = 0.18
    lead_in = 0.14
    tail_out = 1.40

    raw_total = lead_in + sum(s["raw_dur"] + breath for s in SCENES) - breath + tail_out
    tempo_factor = raw_total / TARGET_DURATION
    print(f"Scenes: {len(SCENES)} | Natural length: {raw_total:.2f}s -> calibrating via transparent atempo={tempo_factor:.4f} to {TARGET_DURATION:.2f}s ({TARGET_FRAMES} frames)")

    # Build clean stitched voice buffer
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
        "-af", f"atempo={tempo_factor:.6f},highpass=f=75,equalizer=f=2800:width_type=o:width=1.4:g=2.0,acompressor=threshold=-18dB:ratio=2.8:attack=10:release=110",
        "-ar", str(SR), "-ac", "1", "-t", f"{TARGET_DURATION:.3f}", cal_voice_path
    ], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

    voice_mono, _ = sf.read(cal_voice_path)
    target_n = int(TARGET_DURATION * SR)
    voice_mono = np.pad(voice_mono, (0, max(0, target_n - len(voice_mono))))[:target_n]

    frame_cursor = 0
    section_spans = []
    for i, sc in enumerate(scaled_scenes):
        start_frame = frame_cursor
        end_frame = TARGET_FRAMES if i == len(scaled_scenes) - 1 else int(round(sc["end_f_float"]))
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

    assert sum(s["durationInFrames"] for s in scaled_scenes) == TARGET_FRAMES

    music_l, music_r = build_mood_progressing_music(TARGET_DURATION, section_spans)

    def fast_mavg(arr, w):
        c = np.cumsum(np.insert(arr, 0, 0.0))
        half = w // 2
        pad_c = np.pad(c, (half, w - half), mode="edge")
        return (pad_c[w:w + len(arr)] - pad_c[:len(arr)]) / float(w)

    env = fast_mavg(np.abs(voice_mono), int(0.18 * SR))
    duck = np.where(env > 0.015, 0.56, 0.95)
    duck = fast_mavg(duck, int(0.25 * SR))
    music_l *= duck
    music_r *= duck

    mix_l = voice_mono * 0.92 + music_l
    mix_r = voice_mono * 0.92 + music_r

    for sc in scaled_scenes:
        sfx_arr = synth_sfx(sc.get("sfx", "pop"))
        t_hit = max(0.0, sc["start"] - 0.04) if sc["start"] > 0.1 else 0.02
        idx = int(t_hit * SR)
        end_idx = min(target_n, idx + len(sfx_arr))
        L = end_idx - idx
        if L > 0:
            mix_l[idx:end_idx] += sfx_arr[:L] * 0.85
            mix_r[idx:end_idx] += sfx_arr[:L] * 0.85

    f_in = int(0.08 * SR)
    f_out = int(1.2 * SR)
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
        "-ar", str(SR), "-ac", "2", "-t", f"{TARGET_DURATION:.3f}", master_wav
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
            t1 = min(TARGET_DURATION, sc["voice_start"] + (ci + 1) * step)
            srt_lines.append(f"{cue_idx}\n{fmt_srt(t0)} --> {fmt_srt(t1)}\n{txt}\n")
            cue_idx += 1

    with open(os.path.join(OUT_DIR, "subtitles.srt"), "w", encoding="utf-8") as f:
        f.write("\n".join(srt_lines))

    timeline = {
        "episode": "Business Decode — Video 04: 7 Traps Airports Use To Drain Your Wallet",
        "fps": FPS,
        "width": 1920,
        "height": 1080,
        "totalDuration": TARGET_DURATION,
        "totalFrames": TARGET_FRAMES,
        "wordCount": sum(len(s["narration"].split()) for s in scaled_scenes),
        "verifiedSource": "Airports Council International (ACI World) Airport Economics Data & Environmental Psychology Literature (Gruen Transfer, Mehrabian-Russell Model)",
        "scenes": scaled_scenes,
    }
    with open(os.path.join(OUT_DIR, "timeline.json"), "w", encoding="utf-8") as f:
        json.dump(timeline, f, indent=2)

    print(f"\nDONE! Master audio -> {master_wav} | Exact frames: {TARGET_FRAMES} | Words: {timeline['wordCount']}")
    seen = set()
    for sc in scaled_scenes:
        if sc["sec"] not in seen:
            seen.add(sc["sec"])
            mm = int(sc["start"] // 60)
            ss = int(sc["start"] % 60)
            print(f"  {mm:02d}:{ss:02d}  {sc['ch']}")


if __name__ == "__main__":
    build_audio()
