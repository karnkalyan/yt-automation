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

OUT_DIR = os.path.join(BACKEND_ROOT, "uploads", "shorts", "bd-blockbuster-10min-pro")
TTS_DIR = os.path.join(OUT_DIR, "tts")
VOICE = "en-US-BrianMultilingualNeural"
RATE = "+7%"
SR = 44100

# 56 unique, non-repeating scenes (Intro Slam + 55 rich documentary story beats = ~585-605s = ~10 minutes)
SCENES = [
    # ACT 0: FAST BOLD INTRO
    {"id": "s00", "ch": "00 · INTRO", "type": "bold_intro", "title": "THE $50M MISTAKE", "sfx": "intro_boom",
     "narration": "Fifty million dollars. One room in Dallas. And the single most expensive rejection in modern business history."},
    # ACT 1: THE HOOK & YEAR 2000
    {"id": "s01", "ch": "01 · THE $50M OFFER", "type": "spotlight_office", "title": "Dallas, Autumn 2000", "sfx": "chime",
     "narration": "If you walked into a Blockbuster store in the year 2000, you would have seen packed aisles, glowing neon signs, and a retail giant that seemed completely invincible."},
    {"id": "s02", "ch": "01 · THE $50M OFFER", "type": "netflix_vs_bb", "title": "David Meets Goliath", "sfx": "pop",
     "narration": "Yet inside Blockbuster's Dallas headquarters that autumn, two founders of a tiny, cash-burning startup sat across the table and offered to sell their entire company."},
    {"id": "s03", "ch": "01 · THE $50M OFFER", "type": "metric_card", "title": "The Price Tag", "big": "$50M", "sub": "Reed Hastings & Marc Randolph's buyout offer for Netflix", "sfx": "chime",
     "narration": "Their company was Netflix. Their asking price was 50 million dollars. And Blockbuster CEO John Antioco didn't just say no—his executives struggled not to laugh."},
    {"id": "s04", "ch": "01 · THE $50M OFFER", "type": "crash_preview", "title": "Ten Years Later", "big": "SEPT 2010", "sub": "Blockbuster files Chapter 11 while Netflix becomes a global powerhouse", "sfx": "thud",
     "narration": "Exactly ten years later, Blockbuster filed for Chapter 11 bankruptcy. But the real story isn't just about stubborn executives—it's about a hidden business trap that destroys empires."},
    # ACT 2: BLOCKBUSTER'S RISE (1985-2000)
    {"id": "s05", "ch": "02 · THE EMPIRE", "type": "storefront_bright", "title": "1985: The First Store", "badge": "DALLAS, TEXAS", "sfx": "pop",
     "narration": "To understand why Blockbuster made that fatal choice, we have to rewind to October 1985, when software entrepreneur David Cook opened the very first Blockbuster Video in Dallas."},
    {"id": "s06", "ch": "02 · THE EMPIRE", "type": "clipboard_gears", "title": "The Secret Sauce: Software", "badge": "INVENTORY TECH", "sfx": "chime",
     "narration": "Before Blockbuster, video rental stores were cramped mom-and-pop shops carrying a few hundred tapes behind the counter. Cook flipped the script using computerized inventory tracking."},
    {"id": "s07", "ch": "02 · THE EMPIRE", "type": "storefront_bright", "title": "8,000 Tapes On Open Shelves", "badge": "SUPERSTORE", "sfx": "pop",
     "narration": "Blockbuster stores were brightly lit, family-friendly superstores displaying thousands of VHS cases right on open shelves, backed by barcodes that tracked every single rental in seconds."},
    {"id": "s08", "ch": "02 · THE EMPIRE", "type": "timeline_bright", "title": "Hyper-Growth Era", "pts": [["1985", "First Store"], ["1987", "Huizenga Buys"], ["1994", "Viacom $8.4B"], ["2000", "Global Peak"]], "sfx": "chime",
     "narration": "In 1987, billionaire waste-management mogul Wayne Huizenga bought control and turned Blockbuster into a franchising rocket ship—opening a new store nearly every single day."},
    {"id": "s09", "ch": "02 · THE EMPIRE", "type": "metric_card", "title": "1994: The Viacom Mega-Deal", "big": "$8.4 BILLION", "sub": "Viacom acquires Blockbuster at the peak of VHS dominance", "sfx": "chime",
     "narration": "By 1994, media giant Viacom acquired Blockbuster for 8.4 billion dollars. For millions of families, walking through those blue-and-yellow doors on Friday night became a weekly ritual."},
    {"id": "s10", "ch": "02 · THE EMPIRE", "type": "world_map_bright", "title": "Over 9,000 Stores Worldwide", "big": "9,000+ STORES", "sub": "Suburban strip malls across America, Europe, and beyond", "sfx": "pop",
     "narration": "At its zenith, Blockbuster commanded over 9,000 locations globally and tens of millions of member accounts. From the outside, it looked like the strongest retail moat in entertainment."},
    {"id": "s11", "ch": "02 · THE EMPIRE", "type": "supply_chain", "title": "Studio Revenue Sharing", "badge": "HOLLYWOOD DEAL", "sfx": "pop",
     "narration": "Blockbuster even reshaped Hollywood's economics. Instead of paying 65 dollars upfront per VHS copy, Blockbuster struck revenue-sharing deals with studios to stock huge walls of new releases."},
    {"id": "s12", "ch": "02 · THE EMPIRE", "type": "office_team", "title": "The Illusion of Safety", "badge": "BILLIONS IN CASH", "sfx": "pop",
     "narration": "Every metric on Blockbuster's executive dashboard looked glorious. Revenue was measured in billions, brand awareness was nearly universal, and foot traffic packed parking lots every weekend."},
    # ACT 3: THE $800M LATE-FEE TRAP
    {"id": "s13", "ch": "03 · THE LATE-FEE TRAP", "type": "donut_bright", "title": "The Hidden Profit Engine", "pct": 70, "big": "~$800M / YR", "label": "High-Margin Late Fees", "sfx": "chime",
     "narration": "Yet buried inside Blockbuster's financial statements was a dangerous addiction. In the year 2000 alone, late fees generated roughly 800 million dollars in high-margin revenue."},
    {"id": "s14", "ch": "03 · THE LATE-FEE TRAP", "type": "cash_pipes_bright", "title": "How Late Fees Funded Rent", "top": "RENTAL FEES + LATE PENALTIES", "bot": "9,000 RETAIL STORE LEASES", "sfx": "chime",
     "narration": "Think about the unit economics of a physical video store. Once a tape was paid for, every extra day a customer forgot to return it dropped almost pure profit straight to the bottom line."},
    {"id": "s15", "ch": "03 · THE LATE-FEE TRAP", "type": "compare_bars_bright", "title": "Rental vs. Late-Fee Margin", "aL": "Standard Rental", "aV": "Shared w/ Studios", "bL": "Late Fee Penalty", "bV": "Near 100% Margin", "sfx": "pop",
     "narration": "Standard rentals required paying rent, electricity, store clerks, and studio splits. Late fees required zero extra inventory—they were essentially free cash flow propping up the whole chain."},
    {"id": "s16", "ch": "03 · THE LATE-FEE TRAP", "type": "character_dialogue", "title": "The Customer Resentment Problem", "left": "CUSTOMER", "right": "CLERK", "quote": "You owe $14 in late fees!", "sfx": "thud",
     "narration": "There was just one massive flaw: customers despised late fees. Walking up to the register for a three-dollar movie only to get hit with a fourteen-dollar penalty felt like a trap."},
    {"id": "s17", "ch": "03 · THE LATE-FEE TRAP", "type": "margin_squeeze_bright", "title": "Why Management Couldn't Quit", "a": "9,000 LEASES", "mid": "CASH TRAP", "b": "$800M LATE FEES", "sfx": "thud",
     "narration": "Blockbuster executives knew customers hated late fees. Even lawsuits targeted them. Yet eliminating 800 million dollars in pure profit would immediately crush corporate earnings."},
    {"id": "s18", "ch": "03 · THE LATE-FEE TRAP", "type": "clipboard_gears", "title": "Locked Into Yesterday's Model", "badge": "INNOVATOR'S DILEMMA", "sfx": "pop",
     "narration": "This is the classic innovator's dilemma in its purest form: when your most profitable revenue stream is also the exact thing your customers hate most, you are wide open to disruption."},
    # ACT 4: NETFLIX'S ORIGIN (1997-2000)
    {"id": "s19", "ch": "04 · NETFLIX IS BORN", "type": "spotlight_office", "title": "1997: Scotts Valley, California", "sfx": "pop",
     "narration": "Meanwhile, in 1997 in Scotts Valley, California, software veteran Reed Hastings and marketing entrepreneur Marc Randolph teamed up to build an online commerce company."},
    {"id": "s20", "ch": "04 · NETFLIX IS BORN", "type": "dvd_conveyor", "title": "The Secret Weapon: DVDs", "badge": "1997 DVD TEST", "sfx": "chime",
     "narration": "VHS tapes were bulky, fragile, and expensive to mail. Then DVDs arrived—wafer-thin discs weighing less than an ounce. Randolph mailed a music CD to Hastings' house in a pink greeting card."},
    {"id": "s21", "ch": "04 · NETFLIX IS BORN", "type": "netflix_showcase", "title": "First-Class Postage: 32 Cents", "big": "1 OUNCE", "sub": "Thin enough to travel anywhere in America in a red envelope", "sfx": "chime",
     "narration": "The disc arrived unbroken in less than 24 hours for the price of a first-class stamp. That single afternoon experiment unlocked the entire logistics model of Netflix."},
    {"id": "s22", "ch": "04 · NETFLIX IS BORN", "type": "office_team", "title": "April 1998: Netflix.com Launches", "badge": "925 TITLES", "sfx": "pop",
     "narration": "When Netflix.com went live in April 1998 with just 30 employees and 925 DVD titles, it actually copied Blockbuster's pay-per-rental model—complete with due dates and late fees."},
    {"id": "s23", "ch": "04 · NETFLIX IS BORN", "type": "flywheel_bright", "title": "The 1999 Subscription Breakthrough", "nodes": ["FLAT MONTHLY", "NO DUE DATES", "ZERO LATE FEES", "AUTO QUEUE"], "sfx": "chime",
     "narration": "Pay-per-rental struggled. Then in late 1999, Netflix discovered magic: combine a flat monthly subscription, an online movie queue, and zero late fees. Keep a disc as long as you want."},
    {"id": "s24", "ch": "04 · NETFLIX IS BORN", "type": "growth_chart_bright", "title": "Subscriptions Sparked Demand", "big": "ZERO LATE FEES", "sub": "Customers immediately abandoned pay-per-rental for flat monthly queues", "sfx": "chime",
     "narration": "Overnight, customers stopped using pay-per-rental and flooded into the monthly subscription. Yet rapid growth came at a brutal cost: Netflix had to buy millions of dollars of DVDs upfront."},
    {"id": "s25", "ch": "04 · NETFLIX IS BORN", "type": "crash_preview", "title": "2000: The Dot-Com Crash Hits", "big": "CASH BURN", "sub": "Tech funding vanished overnight as Netflix lost millions", "sfx": "thud",
     "narration": "Then the spring of 2000 hit. The dot-com bubble burst, venture capital dried up overnight, and Netflix was bleeding millions of dollars with no easy way to raise fresh cash."},
    # ACT 5: INSIDE THE DALLAS BOARDROOM
    {"id": "s26", "ch": "05 · THE DALLAS MEETING", "type": "world_map_bright", "title": "A Desperate Flight To Texas", "big": "FALL 2000", "sub": "Hastings & Randolph charter a flight to Blockbuster HQ in Dallas", "sfx": "pop",
     "narration": "Facing a real risk of running out of money, Reed Hastings and Marc Randolph secured a meeting with Blockbuster CEO John Antioco and chartered a plane straight to Dallas."},
    {"id": "s27", "ch": "05 · THE DALLAS MEETING", "type": "character_dialogue", "title": "The Pitch Inside Headquarters", "left": "HASTINGS", "right": "ANTIOCO", "quote": "We run online. You run stores.", "sfx": "pop",
     "narration": "Their proposal was remarkably practical: Blockbuster would buy Netflix for 50 million dollars, Netflix would run Blockbuster's online division, and Blockbuster would promote it inside every store."},
    {"id": "s28", "ch": "05 · THE DALLAS MEETING", "type": "netflix_vs_bb", "title": "The Hybrid Dream That Never Happened", "sfx": "pop",
     "narration": "Imagine that combination in the year 2000: Netflix's software and zero-late-fee subscription paired with Blockbuster's 9,000 storefronts and Hollywood buying power. Nobody could have touched them."},
    {"id": "s29", "ch": "05 · THE DALLAS MEETING", "type": "clipboard_gears", "title": "Why Antioco Said No", "badge": "DOT-COM HYSTERIA", "sfx": "thud",
     "narration": "Inside the room, however, Antioco saw a tiny money-losing startup asking for 50 million dollars in the middle of a tech crash—for a mail-order business serving less than one percent of the market."},
    {"id": "s30", "ch": "05 · THE DALLAS MEETING", "type": "stamp_decision", "title": "The Moment Everything Changed", "stamp": "REJECTED", "line1": "Offer: $50 Million", "line2": "Blockbuster Verdict: Too Small & Unprofitable", "sfx": "thud",
     "narration": "Blockbuster's team politely declined. On the flight home, Hastings and Randolph realized nobody was coming to rescue them. Their only option left was to out-execute the giant themselves."},
    # ACT 6: NETFLIX SCALES & IPO (2001-2004)
    {"id": "s31", "ch": "06 · THE FLYWHEEL", "type": "dvd_conveyor", "title": "DVD Players Explode In 2001", "badge": "HOLIDAY BOOM", "sfx": "chime",
     "narration": "A year later, fate intervened. DVD player prices fell below 100 dollars for Christmas 2001, turning DVDs into the fastest-adopted consumer electronics format in history."},
    {"id": "s32", "ch": "06 · THE FLYWHEEL", "type": "supply_chain", "title": "Centralized Mail Hubs vs. 9,000 Stores", "badge": "ASSET LIGHT", "sfx": "pop",
     "narration": "While Blockbuster paid prime retail rent on thousands of street corners, Netflix built cheap automated distribution hubs next to U.S. Postal Service sorting centers for one-day delivery."},
    {"id": "s33", "ch": "06 · THE FLYWHEEL", "type": "metric_card", "title": "May 2002: Netflix Goes Public", "big": "NASDAQ: NFLX", "sub": "IPO raises capital to scale nationwide distribution", "sfx": "chime",
     "narration": "In May 2002, less than two years after being turned away in Dallas, Netflix completed its IPO on the Nasdaq. Suddenly the startup had a war chest and public credibility."},
    {"id": "s34", "ch": "06 · THE FLYWHEEL", "type": "clipboard_gears", "title": "Cinematch: Data Beats Shelf Space", "badge": "RECOMMENDATIONS", "sfx": "pop",
     "narration": "Blockbuster stores pushed whatever new releases sat on the front wall. Netflix built Cinematch—a recommendation engine that directed viewers to older back-catalog films with higher margins."},
    {"id": "s35", "ch": "06 · THE FLYWHEEL", "type": "compare_bars_bright", "title": "Inventory Economics", "aL": "Blockbuster Wall", "aV": "Hit-Driven", "bL": "Netflix Catalog", "bV": "Long-Tail Profit", "sfx": "chime",
     "narration": "This long-tail discovery was brilliant: subscribers felt delighted discovering hidden gems, while Netflix earned far better margins renting older DVDs instead of pricey brand-new hits."},
    {"id": "s36", "ch": "06 · THE FLYWHEEL", "type": "growth_chart_bright", "title": "Subscribers Cross Millions", "big": "MILLIONS", "sub": "Recurring monthly billing creates predictable compounding cash flow", "sfx": "chime",
     "narration": "Month after month, recurring subscription payments stacked up. Every time a Blockbuster customer got slapped with a late fee, Netflix gained another lifelong evangelist."},
    # ACT 7: TOTAL ACCESS & THE 2007 BOARD REVOLT
    {"id": "s37", "ch": "07 · COUNTERATTACK", "type": "netflix_vs_bb", "title": "2004: Antioco Wakes Up", "sfx": "pop",
     "narration": "Here is the twist most people forget: Blockbuster CEO John Antioco actually recognized the danger in 2004 and launched a bold counterattack that genuinely terrified Netflix."},
    {"id": "s38", "ch": "07 · COUNTERATTACK", "type": "storefront_bright", "title": "Blockbuster Total Access", "badge": "HYBRID WEAPON", "sfx": "chime",
     "narration": "Antioco eliminated traditional late fees and rolled out Blockbuster Total Access—letting online subscribers mail back DVDs or walk straight into any store for an instant free exchange."},
    {"id": "s39", "ch": "07 · COUNTERATTACK", "type": "growth_chart_bright", "title": "Total Access Actually Worked", "big": "REAL THREAT", "sub": "Consumers loved combining online convenience with instant store swaps", "sfx": "chime",
     "narration": "Customers loved it. Total Access signed up millions of online subscribers rapidly, forcing Netflix to slash prices and defend its turf. Blockbuster finally had a winning hybrid strategy."},
    {"id": "s40", "ch": "07 · COUNTERATTACK", "type": "cash_pipes_bright", "title": "The Short-Term Profit Pain", "top": "TOTAL ACCESS INVESTMENT", "bot": "LOST $800M LATE-FEE CUSHION", "sfx": "thud",
     "narration": "But transformation wasn't free. Dropping late fees and funding Total Access cost hundreds of millions of dollars in short-term profits—and Wall Street shareholders grew furious."},
    {"id": "s41", "ch": "07 · COUNTERATTACK", "type": "character_dialogue", "title": "Enter Activist Investor Carl Icahn", "left": "ANTIOCO", "right": "ICAHN", "quote": "Cut spending and restore store profits!", "sfx": "thud",
     "narration": "Activist investor Carl Icahn bought a major stake, won board seats, and clashed head-on with Antioco over spending. The board demanded immediate profitability instead of long-term survival."},
    {"id": "s42", "ch": "07 · COUNTERATTACK", "type": "stamp_decision", "title": "2007: The Fatal Executive Exit", "stamp": "CEO OUSTED", "line1": "John Antioco pushed out in 2007", "line2": "New leadership slashes Total Access", "sfx": "thud",
     "narration": "In 2007, John Antioco was pushed out. New CEO Jim Keyes immediately scaled back Total Access, raised online prices, and refocused on physical stores right at the worst moment in history."},
    # ACT 8: STREAMING & COLLAPSE (2007-2010)
    {"id": "s43", "ch": "08 · STREAMING & COLLAPSE", "type": "netflix_showcase", "title": "2007: Netflix Launches Streaming", "big": "WATCH NOW", "sub": "Broadband turns physical movie trips into instant clicks", "sfx": "chime",
     "narration": "Because in that exact same year—2007—Netflix launched Watch Now, its internet streaming service. Suddenly, even mailing a red envelope was just a bridge to instant digital video."},
    {"id": "s44", "ch": "08 · STREAMING & COLLAPSE", "type": "world_map_bright", "title": "Zero Postage, Infinite Scale", "big": "STREAMING", "sub": "Smart TVs, consoles, laptops, and phones become instant storefronts", "sfx": "pop",
     "narration": "Netflix cut deals to embed its app directly inside Xbox consoles, PlayStation, Roku boxes, and smart TVs. Every screen in every living room became a store with zero retail rent."},
    {"id": "s45", "ch": "08 · STREAMING & COLLAPSE", "type": "compare_bars_bright", "title": "Fixed Rent vs. Cloud Scale", "aL": "Blockbuster Debt", "aV": "Crushing Leases", "bL": "Netflix Cloud", "bV": "Global Scale", "sfx": "thud",
     "narration": "Meanwhile, Blockbuster was trapped under nearly a billion dollars of debt and thousands of multi-year store leases. As foot traffic collapsed during the 2008 recession, stores bled cash daily."},
    {"id": "s46", "ch": "08 · STREAMING & COLLAPSE", "type": "margin_squeeze_bright", "title": "Squeezed From Both Sides", "a": "REDBOX $1 KIOSKS", "mid": "BANKRUPTCY", "b": "NETFLIX STREAMING", "sfx": "thud",
     "narration": "Blockbuster got crushed in a vise: Redbox stole budget DVD renters with one-dollar grocery kiosks, while Netflix captured convenience-focused households with streaming and mail queues."},
    {"id": "s47", "ch": "08 · STREAMING & COLLAPSE", "type": "crash_preview", "title": "2010: Delisted From NYSE", "big": "-91% DROP", "sub": "Stock collapses over 90% from peak as debt comes due", "sfx": "thud",
     "narration": "By early 2010, Blockbuster's stock had plunged more than 91 percent from its highs and was delisted from the New York Stock Exchange. Suppliers began demanding cash upfront."},
    {"id": "s48", "ch": "08 · STREAMING & COLLAPSE", "type": "stamp_decision", "title": "September 23, 2010", "stamp": "CHAPTER 11", "line1": "Blockbuster files for bankruptcy", "line2": "10 years after rejecting $50M Netflix deal", "sfx": "thud",
     "narration": "On September 23, 2010, Blockbuster officially filed for Chapter 11 bankruptcy. Dish Network later acquired its remaining assets at auction, shuttering corporate stores nationwide."},
    {"id": "s49", "ch": "08 · STREAMING & COLLAPSE", "type": "storefront_bright", "title": "The Last Blockbuster On Earth", "badge": "BEND, OREGON", "sfx": "pop",
     "narration": "Today, out of more than 9,000 stores at its peak, just one independently franchised Blockbuster remains open in Bend, Oregon—preserved as a pop-culture museum of a bygone era."},
    {"id": "s50", "ch": "08 · STREAMING & COLLAPSE", "type": "flywheel_bright", "title": "How Netflix Compounded", "nodes": ["STREAMING", "ORIGINALS", "GLOBAL SUBS", "BUDGET POWER"], "sfx": "chime",
     "narration": "Netflix didn't stop at licensing old movies. It reinvested subscription cash into original shows, global expansion across nearly every country, and a multi-hundred-billion-dollar brand."},
    # ACT 9: 3 TIMELESS BUSINESS LESSONS & OUTRO
    {"id": "s51", "ch": "09 · KEY LESSONS", "type": "lesson_bright", "num": "01", "title": "Never Monetize Customer Pain", "body": "Blockbuster's ~$800M late-fee stream worked only until a competitor removed the pain.", "sfx": "chime",
     "narration": "Lesson one: never build your profit engine on customer frustration. Any company funded by penalties customers resent is one bold competitor away from losing its entire base."},
    {"id": "s52", "ch": "09 · KEY LESSONS", "type": "lesson_bright", "num": "02", "title": "Cannibalize Before You Are Replaced", "body": "Antioco's 2004 Total Access pivot worked—stopping it to save short-term profit was fatal.", "sfx": "chime",
     "narration": "Lesson two: cannibalize your own cash cow before a startup does it for you. Antioco proved Blockbuster could pivot in 2004, but short-term board pressure killed the rescue."},
    {"id": "s53", "ch": "09 · KEY LESSONS", "type": "lesson_bright", "num": "03", "title": "Moats Become Anchors During Tech Shifts", "body": "9,000 retail leases protected Blockbuster in 1995—and bankrupted it by 2010.", "sfx": "chime",
     "narration": "Lesson three: yesterday's moat can become tomorrow's anchor. Nine thousand physical stores made Blockbuster unbeatable in the VHS era, yet impossible to pivot in the broadband era."},
    {"id": "s54", "ch": "09 · KEY LESSONS", "type": "clipboard_gears", "title": "The Real Verdict", "badge": "STRATEGY > SIZE", "sfx": "pop",
     "narration": "Blockbuster didn't die because people stopped watching movies. It died because management thought they were in the rental-store business instead of the home-entertainment business."},
    {"id": "s55", "ch": "10 · OUTRO", "type": "outro_bright", "title": "BUSINESS DECODE", "sub": "Decoding the business behind everything.", "sfx": "chime",
     "narration": "That is how a 50-million-dollar pass reshaped global entertainment forever. Subscribe to Business Decode—and drop a comment with which company we should decode next."},
]


def synth_intro_boom(dur=1.4):
    """Bold cinematic riser + sub-bass impact boom for fast opening intro."""
    n = int(dur * SR)
    t = np.linspace(0, dur, n, endpoint=False)
    sig = np.zeros(n, dtype=np.float32)
    # 0.0 -> 0.55s riser sweep
    r_n = int(0.55 * SR)
    tr = t[:r_n]
    noise = np.random.default_rng(11).normal(0, 1, r_n)
    env_r = (tr / 0.55) ** 2.2
    prev = 0.0
    for i in range(r_n):
        prev = prev + 0.18 * (noise[i] - prev)
        sig[i] += prev * env_r[i] * 0.25
    # 0.55s bold bass impact boom
    b_t = t[r_n:] - 0.55
    freq = 120.0 * np.exp(-b_t * 6.5) + 38.0
    boom = (np.sin(2 * np.pi * np.cumsum(freq) / SR) * np.exp(-b_t * 3.8) * 0.62)
    punch = np.sin(2 * np.pi * 240.0 * b_t) * np.exp(-b_t * 28.0) * 0.25
    sig[r_n:] += (boom + punch).astype(np.float32)
    return np.stack([sig, sig * 0.96], axis=1)


def synth_whoosh(dur=0.24):
    n = int(dur * SR)
    t = np.linspace(0, dur, n, endpoint=False)
    noise = np.random.default_rng(7).normal(0, 1, n)
    env = np.sin(np.pi * t / dur) ** 1.6
    out = np.zeros(n, dtype=np.float32)
    prev = 0.0
    for i in range(n):
        prev = prev + 0.15 * (noise[i] - prev)
        out[i] = prev * env[i] * 0.16
    return np.stack([out, out * 0.93], axis=1)


def synth_chime(freq=880.0, dur=0.38):
    n = int(dur * SR)
    t = np.linspace(0, dur, n, endpoint=False)
    sig = (0.55 * np.sin(2 * np.pi * freq * t) + 0.35 * np.sin(2 * np.pi * freq * 1.5 * t) + 0.15 * np.sin(2 * np.pi * freq * 2.0 * t)) * np.exp(-t * 8.5)
    sig = (sig * 0.14).astype(np.float32)
    return np.stack([sig, sig], axis=1)


def synth_pop(dur=0.12):
    n = int(dur * SR)
    t = np.linspace(0, dur, n, endpoint=False)
    f = 320.0 + 480.0 * np.exp(-t * 45.0)
    sig = (np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 32.0) * 0.18).astype(np.float32)
    return np.stack([sig, sig], axis=1)


def synth_thud(dur=0.26):
    n = int(dur * SR)
    t = np.linspace(0, dur, n, endpoint=False)
    f = 140.0 * np.exp(-t * 14.0) + 40.0
    sig = (np.sin(2 * np.pi * f * t) * np.exp(-t * 11.0) * 0.30).astype(np.float32)
    return np.stack([sig, sig], axis=1)


def synth_smooth_doc_music(dur_sec: float) -> np.ndarray:
    """
    Continuous, smooth, warm Rhodes-piano + mellow bass + subtle lo-fi pulse
    documentary soundtrack at 88 BPM (Am9 -> Fmaj7 -> Cmaj7 -> G6).
    """
    n = int(math.ceil(dur_sec * SR))
    t = np.linspace(0, n / SR, n, endpoint=False)
    bpm = 88.0
    beat_sec = 60.0 / bpm
    bar_sec = beat_sec * 4.0

    # 4-bar chord progression frequencies (Hz)
    chords = [
        [220.00, 261.63, 329.63, 392.00, 493.88],  # Am9
        [174.61, 220.00, 261.63, 329.63, 392.00],  # Fmaj7
        [261.63, 329.63, 392.00, 493.88, 523.25],  # Cmaj7
        [196.00, 246.94, 293.66, 329.63, 392.00],  # G6
    ]
    bass_notes = [110.00, 87.31, 130.81, 98.00]

    left = np.zeros(n, dtype=np.float32)
    right = np.zeros(n, dtype=np.float32)

    num_bars = int(math.ceil(dur_sec / bar_sec))
    rng = np.random.default_rng(108)

    for b in range(num_bars):
        c_idx = b % 4
        chord = chords[c_idx]
        b_start = int(b * bar_sec * SR)
        b_end = min(n, int((b + 1) * bar_sec * SR))
        if b_end <= b_start:
            continue
        seg_n = b_end - b_start
        tb = np.linspace(0, seg_n / SR, seg_n, endpoint=False)

        # Warm electric piano chord swell (smooth attack + gentle decay across bar)
        env_pad = (1.0 - np.exp(-tb * 10.0)) * np.exp(-tb * 0.42)
        pad_l = np.zeros(seg_n, dtype=np.float32)
        pad_r = np.zeros(seg_n, dtype=np.float32)
        for k, freq in enumerate(chord):
            tone = (0.75 * np.sin(2 * np.pi * freq * tb) + 0.18 * np.sin(2 * np.pi * freq * 2.0 * tb) * np.exp(-tb * 3.5))
            pan = 0.35 + 0.30 * (k / max(1, len(chord) - 1))
            pad_l += (tone * env_pad * (1.0 - pan) * 0.015).astype(np.float32)
            pad_r += (tone * env_pad * pan * 0.015).astype(np.float32)

        # Gentle Rhodes arpeggio pluck on each half-beat
        for step in range(8):
            st_t = step * (beat_sec * 0.5)
            st_i = int(st_t * SR)
            if st_i >= seg_n:
                break
            rem = seg_n - st_i
            ta = np.linspace(0, rem / SR, rem, endpoint=False)
            note_f = chord[step % len(chord)] * (2.0 if step % 4 == 3 else 1.0)
            pluck = (np.sin(2 * np.pi * note_f * ta) * np.exp(-ta * 5.2) * 0.014).astype(np.float32)
            if step % 2 == 0:
                pad_l[st_i:] += pluck * 0.85
                pad_r[st_i:] += pluck * 0.55
            else:
                pad_l[st_i:] += pluck * 0.55
                pad_r[st_i:] += pluck * 0.85

        # Warm mellow bass note on beat 1 and beat 3
        bf = bass_notes[c_idx]
        for bpos in (0.0, beat_sec * 2.0):
            bi = int(bpos * SR)
            if bi >= seg_n:
                break
            rem = seg_n - bi
            tbas = np.linspace(0, rem / SR, rem, endpoint=False)
            bass = (np.sin(2 * np.pi * bf * tbas) * (1.0 - np.exp(-tbas * 24.0)) * np.exp(-tbas * 1.4) * 0.036).astype(np.float32)
            pad_l[bi:] += bass
            pad_r[bi:] += bass

        # Soft brushed shaker pulse on beats 2 & 4
        for hpos in (beat_sec, beat_sec * 3.0):
            hi = int(hpos * SR)
            hlen = min(int(0.055 * SR), seg_n - hi)
            if hlen > 10:
                th = np.linspace(0, hlen / SR, hlen, endpoint=False)
                shk = (rng.normal(0, 1, hlen) * np.exp(-th * 65.0) * 0.008).astype(np.float32)
                pad_l[hi:hi + hlen] += shk
                pad_r[hi:hi + hlen] += shk

        left[b_start:b_end] += pad_l
        right[b_start:b_end] += pad_r

    # Smooth fade in/out
    fi = min(n // 8, int(1.2 * SR))
    left[:fi] *= np.linspace(0, 1, fi)
    right[:fi] *= np.linspace(0, 1, fi)
    left[-fi:] *= np.linspace(1, 0, fi)
    right[-fi:] *= np.linspace(1, 0, fi)
    return np.stack([left, right], axis=1)


def add_sfx(mix, sfx, at_sec):
    idx = max(0, int(at_sec * SR))
    end = min(len(mix), idx + len(sfx))
    if end > idx:
        mix[idx:end] += sfx[: end - idx]


def fmt_srt_ts(sec: float) -> str:
    ms = int(round(sec * 1000))
    return f"{ms // 3600000:02d}:{(ms % 3600000) // 60000:02d}:{(ms % 60000) // 1000:02d},{ms % 1000:03d}"


async def main():
    os.makedirs(TTS_DIR, exist_ok=True)
    clips = []
    cur = 0.0

    for idx, sc in enumerate(SCENES):
        mp3_p = os.path.join(TTS_DIR, f"{sc['id']}.mp3")
        wav_p = os.path.join(TTS_DIR, f"{sc['id']}.wav")
        if not os.path.exists(wav_p):
            for attempt in range(4):
                try:
                    comm = edge_tts.Communicate(sc["narration"], VOICE, rate=RATE)
                    await comm.save(mp3_p)
                    break
                except Exception as e:
                    if attempt == 3:
                        raise
                    print(f"Retry {attempt + 1} for {sc['id']}: {e}")
                    await asyncio.sleep(2.0 * (attempt + 1))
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

        # Intro has 0.65s bold slam before voice enters; story scenes have tight 0.10s lead + 0.22s breath!
        lead = 0.65 if sc["id"] == "s00" else 0.10
        gap = 0.45 if sc["id"] == "s55" else (0.30 if sc["id"] == "s00" else 0.22)
        slot_dur = round(math.ceil((lead + sp_dur + gap) * 30.0) / 30.0, 3)

        item = dict(sc)
        item["startTime"] = round(cur, 3)
        item["duration"] = slot_dur
        item["endTime"] = round(cur + slot_dur, 3)
        item["voiceStart"] = round(cur + lead, 3)
        item["voiceEnd"] = round(cur + lead + sp_dur, 3)
        clips.append((item, data))
        cur += slot_dur

    total_dur = round(cur, 3)
    total_samples = int(math.ceil(total_dur * SR))

    print(f"Synthesizing smooth documentary music bed ({total_dur:.2f}s)...")
    mix = synth_smooth_doc_music(total_dur + 0.5)[:total_samples]

    intro_boom = synth_intro_boom()
    whoosh = synth_whoosh()
    chime = synth_chime()
    pop = synth_pop()
    thud = synth_thud()

    srt_lines = []
    for i, (sc, data) in enumerate(clips):
        s_idx = int(sc["voiceStart"] * SR)
        e_idx = min(total_samples, s_idx + len(data))
        # Smooth duck under speech (music stays audible and warm, never overpowering voice)
        mix[s_idx:e_idx] *= 0.48
        mix[s_idx:e_idx] += data[: e_idx - s_idx] * 0.94

        if i == 0:
            add_sfx(mix, intro_boom, 0.0)
        else:
            add_sfx(mix, whoosh, max(0.0, sc["startTime"] - 0.05))
            sfx_kind = sc.get("sfx", "pop")
            if sfx_kind == "chime":
                add_sfx(mix, chime, sc["startTime"] + 0.30)
            elif sfx_kind == "thud":
                add_sfx(mix, thud, sc["startTime"] + 0.65)
            else:
                add_sfx(mix, pop, sc["startTime"] + 0.25)

        srt_lines.append(f"{i + 1}\n{fmt_srt_ts(sc['voiceStart'])} --> {fmt_srt_ts(sc['voiceEnd'])}\n{sc['narration']}\n")

    raw = os.path.join(OUT_DIR, "raw.wav")
    master = os.path.join(OUT_DIR, "master_audio.wav")
    sf.write(raw, mix, SR)
    subprocess.run([FFMPEG_BIN, "-y", "-v", "error", "-i", raw, "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", master], check=True)
    os.remove(raw)

    with open(os.path.join(OUT_DIR, "subtitles.srt"), "w", encoding="utf-8") as f:
        f.write("\n".join(srt_lines))
    with open(os.path.join(OUT_DIR, "timeline.json"), "w", encoding="utf-8") as f:
        json.dump({"totalDuration": total_dur, "scenes": [c[0] for c in clips]}, f, indent=2)

    print(f"BUILT_10MIN_PRO_AUDIO: {total_dur:.2f}s ({len(clips)} unique zero-gap scenes + smooth Rhodes score + intro boom + SFX)")


if __name__ == "__main__":
    asyncio.run(main())
