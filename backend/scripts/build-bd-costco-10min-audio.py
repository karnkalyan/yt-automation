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

OUT_DIR = os.path.join(BACKEND_ROOT, "uploads", "shorts", "bd-costco-10min")
TTS_DIR = os.path.join(OUT_DIR, "tts")
VOICE = "en-US-BrianMultilingualNeural"
RATE = "+7%"
SR = 44100
TARGET_DURATION = 600.0
FPS = 30
TARGET_FRAMES = int(TARGET_DURATION * FPS)  # Exact 18,000 frames

# 64 unique, non-repeating documentary shots across all 13 sections (~1,470 words -> calibrated to exact 600.00s / 18,000 frames)
SCENES = [
    # ========================================================================
    # SCENE 01 — THE SHOCKING BUSINESS SECRET (Target: 00:00-00:20)
    # ========================================================================
    {
        "id": "s01", "sec": 1, "ch": "01 · THE SHOCKING SECRET", "mood": "suspense",
        "type": "warehouse_hook", "title": "PAY TO SHOP?",
        "kw": ["PAY TO SHOP?", "BEFORE YOU BUY"], "sfx": "bass_riser",
        "narration": "Imagine asking customers to pay you before they can even shop. Now imagine those customers coming back year after year, happily paying again."
    },
    {
        "id": "s02", "sec": 1, "ch": "01 · THE SHOCKING SECRET", "mood": "suspense",
        "type": "card_scan_reveal", "title": "ANNUAL MEMBERSHIP",
        "kw": ["ANNUAL MEMBERSHIP", "SCAN TO ENTER"], "sfx": "scanner_beep",
        "narration": "That's exactly what Costco does. One membership card scan unlocks a massive warehouse empire built on a completely different retail rulebook."
    },
    {
        "id": "s03", "sec": 1, "ch": "01 · THE SHOCKING SECRET", "mood": "suspense",
        "type": "costco_secret_slam", "title": "THE BUSINESS SECRET",
        "kw": ["THE BUSINESS SECRET", "ENGINEERED TO WIN"], "sfx": "bass_impact",
        "narration": "But the real secret behind this retail giant is not just what it sells. It's how its entire business is designed."
    },

    # ========================================================================
    # SCENE 02 — THE ORIGIN OF COSTCO (Target: 00:20-01:10)
    # ========================================================================
    {
        "id": "s04", "sec": 2, "ch": "02 · THE ORIGIN STORY", "mood": "historical",
        "type": "origin_price_club", "title": "1976: Sol Price Invents the Club",
        "badge": "SAN DIEGO · 1976", "kw": ["THE BEGINNING", "PRICE CLUB"], "sfx": "newspaper",
        "narration": "To understand how Costco broke retail's oldest rules, we have to rewind to 1976 in San Diego, when pioneer Sol Price opened Price Club—a bare-bones warehouse selling bulk goods strictly to paying members."
    },
    {
        "id": "s05", "sec": 2, "ch": "02 · THE ORIGIN STORY", "mood": "historical",
        "type": "founders_seattle", "title": "1983: Sinegal & Brotman in Seattle",
        "badge": "SEATTLE · SEPT 1983", "kw": ["WAREHOUSE RETAIL", "FIRST COSTCO"], "sfx": "pop",
        "narration": "One of Sol Price's closest protégés was Jim Sinegal. In September 1983, Sinegal partnered with attorney Jeffrey Brotman to open the very first Costco warehouse in Seattle, Washington."
    },
    {
        "id": "s06", "sec": 2, "ch": "02 · THE ORIGIN STORY", "mood": "historical",
        "type": "warehouse_construction", "title": "Concrete Floors, Steel Racks, Zero Frills",
        "badge": "STRIPPED-DOWN DESIGN", "kw": ["NO FRILLS", "LOWER OVERHEAD"], "sfx": "cart_wheels",
        "narration": "Costco threw away everything traditional department stores spent fortunes on. No fancy marble floors, no elaborate displays, and no massive advertising budgets—just towering steel racks and wooden pallets."
    },
    {
        "id": "s07", "sec": 2, "ch": "02 · THE ORIGIN STORY", "mood": "historical",
        "type": "hotdog_legend", "title": "1985: The $1.50 Promise",
        "badge": "LOCKED SINCE 1985", "kw": ["$1.50 HOT DOG", "MEMBER TRUST"], "sfx": "cash_register",
        "narration": "In 1985, Costco introduced its now-famous quarter-pound hot dog and soda combo for a dollar fifty. Decades of inflation later, that exact price still stands as a daily promise to every member."
    },
    {
        "id": "s08", "sec": 2, "ch": "02 · THE ORIGIN STORY", "mood": "historical",
        "type": "timeline_origin", "title": "1993: The Landmark Merger",
        "pts": [["1976", "Price Club"], ["1983", "1st Costco"], ["1993", "Merger"], ["1995", "Kirkland"], ["2024", "890 Clubs"]],
        "kw": ["A DIFFERENT MODEL", "PRICECOSTCO 1993"], "sfx": "chime",
        "narration": "Growth exploded. In 1993, Costco merged with its original inspiration, Price Club, uniting two warehouse innovators under one roof and launching its powerhouse Kirkland Signature brand two years later."
    },
    {
        "id": "s09", "sec": 2, "ch": "02 · THE ORIGIN STORY", "mood": "historical",
        "type": "global_map_890", "title": "890 Warehouses Worldwide",
        "big": "890 WAREHOUSES", "sub": "614 U.S. & Puerto Rico · 108 Canada · 168 International (FY 2024 10-K)",
        "kw": ["890 LOCATIONS", "14 GLOBAL MARKETS"], "sfx": "whoosh",
        "narration": "By the end of fiscal year 2024, that single Seattle warehouse had grown into 890 massive clubs across 14 global markets—from the United States and Canada to Japan, the UK, Korea, and Australia."
    },

    # ========================================================================
    # SCENE 03 — WHY COSTCO CHARGES MEMBERSHIP FEES (Target: 01:10-02:00)
    # ========================================================================
    {
        "id": "s10", "sec": 3, "ch": "03 · MEMBERSHIP FEES", "mood": "curious",
        "type": "member_signup", "title": "Paying Before You Enter",
        "badge": "GOLD STAR $65 · EXEC $130", "kw": ["MEMBERSHIP FEES", "UPFRONT COMMITMENT"], "sfx": "card_swipe",
        "narration": "At first glance, charging a membership fee just to walk inside sounds like business suicide. After all, Walmart, Target, and neighborhood supermarkets let anyone stroll through their doors for free."
    },
    {
        "id": "s11", "sec": 3, "ch": "03 · MEMBERSHIP FEES", "mood": "curious",
        "type": "two_streams_flow", "title": "Two Distinct Revenue Streams",
        "kw": ["TWO REVENUE STREAMS", "MERCHANDISE + FEES"], "sfx": "coin_drop",
        "narration": "Yet that entrance fee quietly splits Costco's business into two completely distinct financial streams: recurring annual membership payments on one side, and massive everyday merchandise sales on the other."
    },
    {
        "id": "s12", "sec": 3, "ch": "03 · MEMBERSHIP FEES", "mood": "curious",
        "type": "fee_tiers_2024", "title": "Two Tiers Built for Loyalty",
        "aL": "Gold Star (Sept 2024)", "aV": "$65 / yr", "bL": "Executive (+2% Reward)", "bV": "$130 / yr",
        "kw": ["$65 GOLD STAR", "$130 EXECUTIVE"], "sfx": "pop",
        "narration": "In September 2024, Costco updated its U.S. and Canada fees to 65 dollars for Gold Star members and 130 dollars for Executive members—who also earn an annual two-percent reward on eligible purchases."
    },
    {
        "id": "s13", "sec": 3, "ch": "03 · MEMBERSHIP FEES", "mood": "curious",
        "type": "revenue_vs_profit_box", "title": "Revenue vs. Operating Cushion",
        "badge": "FINANCIAL DISTINCTION", "kw": ["PREDICTABLE CASH", "NOT FREE PROFIT"], "sfx": "chime",
        "narration": "Here is the crucial financial distinction: membership fees are recurring revenue, not magically free profit, because Costco still pays billions to run warehouses. But that steady cash cushion changes how Costco prices every single product."
    },
    {
        "id": "s14", "sec": 3, "ch": "03 · MEMBERSHIP FEES", "mood": "curious",
        "type": "incentive_alignment", "title": "Switching Sides With the Shopper",
        "kw": ["BUYING AGENT", "ALIGNED INCENTIVES"], "sfx": "paper_pin",
        "narration": "Traditional retailers try to squeeze the highest possible markup from every item in your basket. Costco flips that relationship—acting like a paid buying agent whose job is to fight for lower prices on your behalf."
    },

    # ========================================================================
    # SCENE 04 — THE LOW-MARKUP STRATEGY (Target: 02:00-02:55)
    # ========================================================================
    {
        "id": "s15", "sec": 4, "ch": "04 · LOW-MARKUP STRATEGY", "mood": "analytical",
        "type": "split_retail_compare", "title": "Traditional Retail vs. Warehouse Club",
        "badge": "ILLUSTRATIVE EXAMPLE", "kw": ["ILLUSTRATIVE EXAMPLE", "$120 VS $90"], "sfx": "whoosh",
        "narration": "To see how dramatic this pricing gap becomes, look at a simple illustrative example. Suppose both a traditional retailer and a warehouse club buy the exact same product from a supplier for 80 dollars."
    },
    {
        "id": "s16", "sec": 4, "ch": "04 · LOW-MARKUP STRATEGY", "mood": "analytical",
        "type": "price_tag_battle", "title": "50% Markup vs. 12.5% Markup",
        "badge": "ILLUSTRATIVE EXAMPLE", "kw": ["LOW MARKUP", "DISCIPLINED CAP"], "sfx": "cash_register",
        "narration": "A conventional store needing high shelf margins might price that 80-dollar item at 120 dollars—a 50-percent markup. Under a strict low-markup warehouse model, that same item could sit at just 90 dollars."
    },
    {
        "id": "s17", "sec": 4, "ch": "04 · LOW-MARKUP STRATEGY", "mood": "analytical",
        "type": "gross_margin_10k", "title": "Verified FY 2024 Merchandise Margin",
        "big": "10.9%", "sub": "Merchandise gross margin on $249.6B net sales (FY 2024 Form 10-K)",
        "kw": ["10.9% GROSS MARGIN", "FY 2024 10-K"], "sfx": "chime",
        "narration": "This isn't theory—it shows up directly in Costco's FY 2024 Form 10-K. Across 249.6 billion dollars in net sales, Costco's merchandise gross margin was roughly 10.9 percent, far below traditional retail averages."
    },
    {
        "id": "s18", "sec": 4, "ch": "04 · LOW-MARKUP STRATEGY", "mood": "analytical",
        "type": "not_loss_leader_note", "title": "Thin Margins — Not Selling Everything at a Loss",
        "badge": "PRECISION CHECK", "kw": ["POSITIVE MARGIN", "NOT A LOSS"], "sfx": "paper_pin",
        "narration": "Notice an important detail many online summaries get wrong: Costco does not sell every product at a loss. Most items earn a small positive gross margin—enough to cover product cost while keeping shoppers stunned by the price."
    },
    {
        "id": "s19", "sec": 4, "ch": "04 · LOW-MARKUP STRATEGY", "mood": "analytical",
        "type": "trust_meter_pricing", "title": "The Self-Imposed Markup Ceiling",
        "kw": ["TRUST ENGINE", "ZERO PRICE GAMES"], "sfx": "pop",
        "narration": "Historically, Costco management enforced strict internal ceilings on how much buyers were allowed to mark up branded goods. Instead of inflating prices when suppliers cut costs, Costco passes savings straight to members."
    },

    # ========================================================================
    # SCENE 05 — THE POWER OF HIGH SALES VOLUME (Target: 02:55-03:50)
    # ========================================================================
    {
        "id": "s20", "sec": 5, "ch": "05 · HIGH SALES VOLUME", "mood": "operations",
        "type": "supply_chain_6step", "title": "Six Steps From Factory to Checkout",
        "badge": "WAREHOUSE LOGISTICS", "kw": ["SUPPLIER TO CART", "ZERO WASTED MOTION"], "sfx": "truck_horn",
        "narration": "Wait—if gross margins are only around eleven percent, how does Costco keep the lights on across 890 giant buildings? The answer is extreme operational velocity from the supplier dock straight to your shopping cart."
    },
    {
        "id": "s21", "sec": 5, "ch": "05 · HIGH SALES VOLUME", "mood": "operations",
        "type": "sku_focus_compare", "title": "4,000 SKUs vs. 30,000+ Supermarket Items",
        "aL": "Typical Supermarket", "aV": "30,000+ SKUs", "bL": "Costco Warehouse", "bV": "< 4,000 SKUs",
        "kw": ["UNDER 4,000 SKUS", "CURATED FOCUS"], "sfx": "pop",
        "narration": "Walk into a typical supermarket and you might find 30,000 to 50,000 different items—twelve kinds of ketchup and twenty brands of toothpaste. A Costco warehouse carries fewer than 4,000 active products."
    },
    {
        "id": "s22", "sec": 5, "ch": "05 · HIGH SALES VOLUME", "mood": "operations",
        "type": "forklift_pallets", "title": "Pallet-Ready Floors Slash Labor",
        "badge": "DIRECT PALLET DISPLAY", "kw": ["PALLET TO FLOOR", "SLASH HANDLING COST"], "sfx": "cart_wheels",
        "narration": "Instead of clerks unpacking thousands of tiny boxes onto delicate shelves one by one, forklifts roll entire factory-packed pallets straight onto the warehouse floor—cutting stocking labor and damage dramatically."
    },
    {
        "id": "s23", "sec": 5, "ch": "05 · HIGH SALES VOLUME", "mood": "operations",
        "type": "volume_math_hypo", "title": "Small Margin × Massive Volume",
        "badge": "HYPOTHETICAL ILLUSTRATION", "kw": ["HYPOTHETICAL MATH", "VOLUME WINS"], "sfx": "coin_drop",
        "narration": "Consider a hypothetical volume comparison. Selling 4,000 units at a 40-dollar margin yields 160,000 dollars. Selling 50,000 units at just a 10-dollar margin yields 500,000 dollars—more than triple the total gross profit."
    },
    {
        "id": "s24", "sec": 5, "ch": "05 · HIGH SALES VOLUME", "mood": "operations",
        "type": "inventory_turnover", "title": "Selling Inventory Before Bills Are Due",
        "badge": "CASH CONVERSION SPEED", "kw": ["FAST TURNOVER", "SUPPLIER FLOAT"], "sfx": "chime",
        "narration": "Because fewer items sell in gigantic bulk quantities, pallets fly off the floor fast. Costco often sells merchandise and collects customer cash before its own supplier invoices even come due."
    },
    {
        "id": "s25", "sec": 5, "ch": "05 · HIGH SALES VOLUME", "mood": "operations",
        "type": "warehouse_scale_per_club", "title": "$280 Million Average Sales Per Club",
        "big": "~$280M / CLUB", "sub": "$249.6B FY 2024 net sales across 890 warehouses (~$280M avg/location)",
        "kw": ["MASSIVE THROUGHPUT", "UNMATCHED DENSITY"], "sfx": "whoosh",
        "narration": "Divide Costco's 249.6 billion dollars in FY 2024 net sales across 890 warehouses and you get an astonishing average of roughly 280 million dollars in annual sales per single building."
    },

    # ========================================================================
    # SCENE 06 — THE MEMBERSHIP REVENUE REVEAL (Target: 03:50-04:50 — DARK SPOTLIGHT!)
    # ========================================================================
    {
        "id": "s26", "sec": 6, "ch": "06 · THE MEMBERSHIP REVEAL", "mood": "financial_dark",
        "type": "dark_card_spotlight", "title": "Now Look Behind the Curtain",
        "badge": "FY 2024 FORM 10-K", "kw": ["THE BIG REVEAL", "FY 2024 10-K"], "sfx": "bass_impact",
        "narration": "Now turn down the warehouse lights and look inside Costco's audited FY 2024 Form 10-K. This is the single financial revelation that turns skeptics into lifelong students of this business model."
    },
    {
        "id": "s27", "sec": 6, "ch": "06 · THE MEMBERSHIP REVEAL", "mood": "financial_dark",
        "type": "dark_10k_dashboard", "title": "$249.6B Sales vs. $4.83B Fees",
        "badge": "FY 2024 (ENDED SEPT 1, 2024)", "kw": ["$249.6B NET SALES", "$4.83B MEMBERSHIP FEES"], "sfx": "chime",
        "narration": "In fiscal year 2024, Costco brought in 249.6 billion dollars in net merchandise sales—and 4.83 billion dollars in membership fees. On paper, membership fees look like less than two percent of total revenue."
    },
    {
        "id": "s28", "sec": 6, "ch": "06 · THE MEMBERSHIP REVEAL", "mood": "financial_dark",
        "type": "dark_profit_comparison", "title": "Membership Fees vs. Operating Income",
        "badge": "FY 2024 FORM 10-K", "kw": ["$4.83B FEES", "$9.29B OPERATING INCOME"], "sfx": "bass_impact",
        "narration": "Now compare that 4.83 billion dollars to Costco's entire operating income of 9.29 billion dollars—and net income of 7.37 billion dollars. Membership fees alone equal more than half of Costco's operating income."
    },
    {
        "id": "s29", "sec": 6, "ch": "06 · THE MEMBERSHIP REVEAL", "mood": "financial_dark",
        "type": "dark_nuance_callout", "title": "High-Margin Cushion — Not 100% Pure Profit",
        "badge": "ACCURATE ACCOUNTING", "kw": ["NOT 100% PURE PROFIT", "PROFIT ANCHOR"], "sfx": "pop",
        "narration": "To be financially accurate, membership fees are not 100 percent pure profit—servicing members still requires buildings, systems, and staff. Yet because those fees carry virtually zero product cost, they act as a massive profit anchor."
    },
    {
        "id": "s30", "sec": 6, "ch": "06 · THE MEMBERSHIP REVEAL", "mood": "financial_dark",
        "type": "dark_cardholders_137m", "title": "136.8 Million Global Cardholders",
        "big": "136.8 MILLION", "sub": "76.2M paid household members + 60.6M household cards (FY 2024 10-K)",
        "kw": ["76.2M PAID MEMBERS", "136.8M CARDHOLDERS"], "sfx": "coin_drop",
        "narration": "Behind that 4.83 billion dollars sit 76.2 million paid household members and 60.6 million additional household cardholders—136.8 million people worldwide carrying a Costco card in their wallet."
    },
    {
        "id": "s31", "sec": 6, "ch": "06 · THE MEMBERSHIP REVEAL", "mood": "financial_dark",
        "type": "dark_renewal_gauges", "title": "92.9% U.S. & Canada Renewal Rate",
        "aV": "92.9%", "bV": "90.5%", "kw": ["92.9% US & CANADA", "90.5% WORLDWIDE"], "sfx": "chime",
        "narration": "Even more extraordinary than the headcount is retention. In FY 2024, 92.9 percent of members in the United States and Canada renewed their cards, and 90.5 percent renewed worldwide—year after year."
    },

    # ========================================================================
    # SCENE 07 — THE CUSTOMER PSYCHOLOGY (Target: 04:50-05:40)
    # ========================================================================
    {
        "id": "s32", "sec": 7, "ch": "07 · CUSTOMER PSYCHOLOGY", "mood": "warm_human",
        "type": "family_sunk_cost", "title": "The Psychology of Paying Upfront",
        "badge": "BEHAVIORAL ECONOMICS", "kw": ["SUNK-COST ANCHOR", "SHOP TO JUSTIFY"], "sfx": "paper_pin",
        "narration": "Why do nine out of ten households happily renew an annual fee every single year? Behavioral psychology explains it. Once a family pays 65 or 130 dollars upfront, they feel motivated to get their money's worth."
    },
    {
        "id": "s33", "sec": 7, "ch": "07 · CUSTOMER PSYCHOLOGY", "mood": "warm_human",
        "type": "calendar_12months", "title": "Turning Annual Fees Into Monthly Habit",
        "badge": "12-MONTH LOOP", "kw": ["REPEAT VISITS", "HABIT LOOP"], "sfx": "pop",
        "narration": "Month after month across the calendar, that upfront membership subtly pulls the family back into Costco first whenever they need groceries, paper towels, tires, gasoline, or holiday gifts."
    },
    {
        "id": "s34", "sec": 7, "ch": "07 · CUSTOMER PSYCHOLOGY", "mood": "warm_human",
        "type": "savings_receipt_calc", "title": "Illustrative Annual Savings Check",
        "badge": "ILLUSTRATIVE EXAMPLE", "kw": ["ILLUSTRATIVE SAVINGS", "FEE PAYS BACK"], "sfx": "receipt_print",
        "narration": "Look at an illustrative household receipt over a year: saving just 20 dollars on bulk staples across 15 trips equals 300 dollars—easily covering a 65-dollar Gold Star fee and making renewal feel like a no-brainer."
    },
    {
        "id": "s35", "sec": 7, "ch": "07 · CUSTOMER PSYCHOLOGY", "mood": "warm_human",
        "type": "treasure_hunt_aisle", "title": "The Famous Treasure-Hunt Effect",
        "badge": "DISCOVERY PSYCHOLOGY", "kw": ["TREASURE HUNT", "LIMITED-TIME FINDS"], "sfx": "cart_wheels",
        "narration": "Costco also pairs predictable staples with a rotating 'treasure hunt.' Roughly a quarter of the warehouse changes constantly—limited-time snacks, jackets, or seasonal gadgets—rewarding shoppers who wander every aisle."
    },
    {
        "id": "s36", "sec": 7, "ch": "07 · CUSTOMER PSYCHOLOGY", "mood": "warm_human",
        "type": "sticky_psychology_board", "title": "Three Behavioral Hooks Working Together",
        "kw": ["VALUE PERCEPTION", "ZERO BUYER REMORSE"], "sfx": "paper_pin",
        "narration": "Add generous return policies, free food samples, and low gas prices outside the parking lot, and shopping stops feeling like an expense. Members leave feeling smart—like insiders winning the retail game."
    },

    # ========================================================================
    # SCENE 08 — THE COSTCO FLYWHEEL (Target: 05:40-06:30)
    # ========================================================================
    {
        "id": "s37", "sec": 8, "ch": "08 · THE COSTCO FLYWHEEL", "mood": "flywheel",
        "type": "flywheel_intro", "title": "How Every Piece Locks Into One Engine",
        "active": 0, "kw": ["THE FLYWHEEL", "8 CONNECTED GEARS"], "sfx": "whoosh",
        "narration": "Put all of these mechanics together and you don't just have a clever retail trick—you have a self-reinforcing eight-part flywheel where every single decision automatically accelerates the next."
    },
    {
        "id": "s38", "sec": 8, "ch": "08 · THE COSTCO FLYWHEEL", "mood": "flywheel",
        "type": "flywheel_stage", "title": "Steps 1–2: Low Prices → Customer Value",
        "active": 1, "kw": ["LOW PRICES", "CUSTOMER VALUE"], "sfx": "chime",
        "narration": "It starts with disciplined low prices. Because members immediately spot real savings on everyday goods, customer value skyrockets without Costco spending billions on flashy television commercials."
    },
    {
        "id": "s39", "sec": 8, "ch": "08 · THE COSTCO FLYWHEEL", "mood": "flywheel",
        "type": "flywheel_stage", "title": "Steps 3–4: More Visits → High Volume",
        "active": 3, "kw": ["MORE VISITS", "HIGH SALES VOLUME"], "sfx": "chime",
        "narration": "Higher perceived value drives more shopping visits and bigger carts. Those crowded checkout lanes generate enormous sales volume concentrated across fewer than 4,000 carefully chosen products."
    },
    {
        "id": "s40", "sec": 8, "ch": "08 · THE COSTCO FLYWHEEL", "mood": "flywheel",
        "type": "flywheel_stage", "title": "Steps 5–6: Efficiency → Membership Value",
        "active": 5, "kw": ["OPERATIONAL EFFICIENCY", "STRONGER VALUE"], "sfx": "chime",
        "narration": "Massive concentrated volume unlocks sharper supplier discounts and leaner warehouse efficiency. Costco reinvests those savings right back into even lower prices—making membership cards even more valuable."
    },
    {
        "id": "s41", "sec": 8, "ch": "08 · THE COSTCO FLYWHEEL", "mood": "flywheel",
        "type": "flywheel_stage", "title": "Steps 7–8: Renewals → Sustainable Empire",
        "active": 7, "kw": ["90%+ RENEWALS", "SUSTAINABLE MODEL"], "sfx": "bass_impact",
        "narration": "And when membership value climbs, over ninety percent of households renew automatically—providing stable recurring cash flow that powers the entire sustainable business model year after year."
    },

    # ========================================================================
    # SCENE 09 — WHERE THE MONEY ACTUALLY GOES (Target: 06:30-07:20)
    # ========================================================================
    {
        "id": "s42", "sec": 9, "ch": "09 · WHERE MONEY GOES", "mood": "waterfall",
        "type": "receipt_to_statement", "title": "From Checkout Receipt to Income Statement",
        "badge": "FY 2024 FORM 10-K", "kw": ["REVENUE IS NOT PROFIT", "$254.45B TOTAL REVENUE"], "sfx": "receipt_print",
        "narration": "Still, big revenue headlines can fool casual observers. Let's unfold a Costco receipt straight into the company's official FY 2024 income statement to see where every single dollar actually goes."
    },
    {
        "id": "s43", "sec": 9, "ch": "09 · WHERE MONEY GOES", "mood": "waterfall",
        "type": "waterfall_step1", "title": "87.4% Goes Straight to Merchandise Cost",
        "badge": "FY 2024 FORM 10-K", "kw": ["$222.36B COGS", "87.4% OF REVENUE"], "sfx": "coin_drop",
        "narration": "Start at the top with 254.45 billion dollars in total revenue—249.63 billion from net sales plus 4.83 billion from membership fees. Immediately, 222.36 billion—87.4 percent—pays suppliers for the merchandise."
    },
    {
        "id": "s44", "sec": 9, "ch": "09 · WHERE MONEY GOES", "mood": "waterfall",
        "type": "waterfall_step2", "title": "Operating Expenses (SG&A): $22.81 Billion",
        "badge": "FY 2024 FORM 10-K", "kw": ["$32.10B GROSS MARGIN", "-$22.81B SG&A"], "sfx": "pop",
        "narration": "That leaves 32.10 billion dollars in combined gross margin. Next, subtract 22.81 billion dollars in selling, general, and administrative expenses—warehouse wages, employee benefits, utilities, and logistics."
    },
    {
        "id": "s45", "sec": 9, "ch": "09 · WHERE MONEY GOES", "mood": "waterfall",
        "type": "waterfall_step3", "title": "Operating Income Down to Net Income",
        "badge": "FY 2024 FORM 10-K", "kw": ["$9.29B OPERATING", "$7.37B NET INCOME"], "sfx": "chime",
        "narration": "What remains is 9.29 billion dollars in operating income. After accounting for net interest, other items, and corporate income taxes of roughly 1.92 billion dollars, Costco finishes with 7.37 billion dollars in net income."
    },
    {
        "id": "s46", "sec": 9, "ch": "09 · WHERE MONEY GOES", "mood": "waterfall",
        "type": "revenue_not_profit_slam", "title": "2.9 Cents of Profit Per Dollar",
        "big": "~2.9% NET MARGIN", "sub": "$7.37B Net Income ÷ $254.45B Total Revenue (FY 2024 Form 10-K)",
        "kw": ["REVENUE IS NOT PROFIT", "2.9% NET MARGIN"], "sfx": "bass_impact",
        "narration": "Read that ratio twice: out of every dollar flowing through Costco, roughly 2.9 cents ends up as net profit. Revenue is not profit—Costco wins by keeping margins razor-thin on massive global scale."
    },
    {
        "id": "s47", "sec": 9, "ch": "09 · WHERE MONEY GOES", "mood": "waterfall",
        "type": "employee_wages_retention", "title": "Investing Inside SG&A: Lower Turnover",
        "badge": "OPERATIONAL EDGE", "kw": ["HIGHER WAGES", "LOWER TURNOVER"], "sfx": "paper_pin",
        "narration": "Even inside that 22.8 billion dollar SG&A line, Costco breaks convention by paying competitive wages and benefits—reducing costly employee turnover and keeping checkout lines moving at breakneck speed."
    },

    # ========================================================================
    # SCENE 10 — WHY COMPETITORS CANNOT EASILY COPY COSTCO (Target: 07:20-08:10)
    # ========================================================================
    {
        "id": "s48", "sec": 10, "ch": "10 · THE COMPETITIVE MOAT", "mood": "strategic",
        "type": "competitor_matrix", "title": "Why Retail Rivals Struggle to Clone It",
        "badge": "COMPETITIVE COMPARISON", "kw": ["HARD TO COPY", "STRUCTURAL MOAT"], "sfx": "whoosh",
        "narration": "If this blueprint is sitting right in public view inside Costco's annual filings, why haven't traditional supermarkets or big-box rivals simply copied it? Because switching models breaks their existing profits."
    },
    {
        "id": "s49", "sec": 10, "ch": "10 · THE COMPETITIVE MOAT", "mood": "strategic",
        "type": "kirkland_engine", "title": "Kirkland Signature: The Private-Label Giant",
        "badge": "LAUNCHED 1995", "kw": ["KIRKLAND SIGNATURE", "~1/3 OF NET SALES"], "sfx": "chime",
        "narration": "Consider Kirkland Signature, Costco's own private label launched in 1995. Representing roughly high-twenties to one-third of net sales, Kirkland matches national-brand quality at lower prices while giving Costco fierce bargaining power."
    },
    {
        "id": "s50", "sec": 10, "ch": "10 · THE COMPETITIVE MOAT", "mood": "strategic",
        "type": "supplier_leverage_scale", "title": "Concentrated Buying Power",
        "badge": "BUYER NEGOTIATION", "kw": ["SUPPLIER LEVERAGE", "ONE SLOT PER CATEGORY"], "sfx": "pop",
        "narration": "When a supermarket stocks ten brands of olive oil, every supplier knows it has backup shelf space. When Costco picks only one or two winners for 890 massive clubs, suppliers compete fiercely to offer their rock-bottom price."
    },
    {
        "id": "s51", "sec": 10, "ch": "10 · THE COMPETITIVE MOAT", "mood": "strategic",
        "type": "sams_amazon_contrast", "title": "Facing Sam's Club and Amazon Prime",
        "badge": "RIVAL MODELS", "kw": ["SAM'S CLUB", "AMAZON PRIME"], "sfx": "pop",
        "narration": "Even formidable rivals like Walmart's Sam's Club and Amazon Prime operate with different trade-offs. Prime excels at fast doorstep convenience across millions of listings, whereas Costco dominates curated bulk value per square foot."
    },
    {
        "id": "s52", "sec": 10, "ch": "10 · THE COMPETITIVE MOAT", "mood": "strategic",
        "type": "moat_culture_discipline", "title": "Forty Years of Discipline",
        "kw": ["CULTURAL MOAT", "TRUST TAKES DECADES"], "sfx": "paper_pin",
        "narration": "Any competitor can rent a warehouse and print membership cards tomorrow. What they cannot copy overnight is forty years of resisting the temptation to raise markups—earning 92.9 percent loyalty one receipt at a time."
    },

    # ========================================================================
    # SCENE 11 — THE RISKS AND CHALLENGES (Target: 08:10-09:00)
    # ========================================================================
    {
        "id": "s53", "sec": 11, "ch": "11 · RISKS & CHALLENGES", "mood": "risk",
        "type": "risk_inflation_squeeze", "title": "Risk 1: Inflation & Rising Operating Costs",
        "badge": "MARGIN SENSITIVITY", "kw": ["THIN MARGINS", "COST INFLATION"], "sfx": "warning_pulse",
        "narration": "No business empire is invincible, and Costco's thin 2.9 percent net margin leaves very little room for error. Sharp surges in freight, wages, energy, or wholesale food prices immediately test profitability."
    },
    {
        "id": "s54", "sec": 11, "ch": "11 · RISKS & CHALLENGES", "mood": "risk",
        "type": "risk_supply_disruption", "title": "Risk 2: Global Supply Chain Shocks",
        "badge": "CONCENTRATED SKUS", "kw": ["SUPPLY SHOCKS", "FEWER BACKUPS"], "sfx": "warning_pulse",
        "narration": "Carrying fewer than 4,000 SKUs is a superpower during calm markets, but a vulnerability during port strikes, tariffs, or agricultural shortages—because fewer backup vendors sit on the shelf."
    },
    {
        "id": "s55", "sec": 11, "ch": "11 · RISKS & CHALLENGES", "mood": "risk",
        "type": "risk_ecommerce_shift", "title": "Risk 3: E-Commerce & Convenience Pressure",
        "badge": "DIGITAL SHIFT", "kw": ["DELIVERY SPEED", "YOUNGER SHOPPERS"], "sfx": "pop",
        "narration": "Modern consumers also expect two-hour doorstep delivery and effortless mobile apps. While Costco continues growing e-commerce, shipping heavy bulk pallets straight to homes is far costlier than letting members drive them away."
    },
    {
        "id": "s56", "sec": 11, "ch": "11 · RISKS & CHALLENGES", "mood": "risk",
        "type": "risk_renewal_stress", "title": "Hypothetical Stress Test: Renewal Dip",
        "badge": "HYPOTHETICAL SCENARIO", "kw": ["HYPOTHETICAL TEST", "RENEWAL MATTERS"], "sfx": "warning_pulse",
        "narration": "Look at a purely hypothetical sensitivity test: if worldwide renewals ever slipped by five percentage points—say from 90.5 percent down to 85.5 percent—hundreds of millions in high-margin fee stability would evaporate fast."
    },
    {
        "id": "s57", "sec": 11, "ch": "11 · RISKS & CHALLENGES", "mood": "risk",
        "type": "risk_international_scale", "title": "Risk 4: Real Estate & Global Expansion",
        "badge": "CAPITAL INTENSIVE", "kw": ["EXPANSION SPEED", "LOCAL HABITS"], "sfx": "whoosh",
        "narration": "Finally, expanding internationally demands massive land plots, strict zoning approvals, and adapting bulk packaging for smaller urban kitchens in Europe and Asia. Opening clubs fast without diluting quality is a constant balancing act."
    },

    # ========================================================================
    # SCENE 12 — THE FINAL BUSINESS LESSON (Target: 09:00-09:40)
    # ========================================================================
    {
        "id": "s58", "sec": 12, "ch": "12 · THE BUSINESS LESSON", "mood": "uplifting",
        "type": "shopper_renews_loop", "title": "One Year Later: Happily Renewing Again",
        "badge": "FULL CIRCLE", "kw": ["EARNED LOYALTY", "YEAR AFTER YEAR"], "sfx": "scanner_beep",
        "narration": "Return now to that shopper standing at the warehouse entrance. One year later, their card comes up for renewal—and without hesitation, they tap to renew, because the business proved its value on every single trip."
    },
    {
        "id": "s59", "sec": 12, "ch": "12 · THE BUSINESS LESSON", "mood": "uplifting",
        "type": "lessons_cards_1_3", "title": "Lessons 1–3: Model, Incentives & Focus",
        "kw": ["DESIGN THE MODEL", "ALIGN INCENTIVES"], "sfx": "chime",
        "narration": "Here are the core lessons every founder and strategist can take from Costco. First, design the business model before chasing hype. Second, align your incentives with your customer. Third, curated focus beats bloated catalogs."
    },
    {
        "id": "s60", "sec": 12, "ch": "12 · THE BUSINESS LESSON", "mood": "uplifting",
        "type": "lessons_cards_4_5", "title": "Lessons 4–5: Recurring Trust & Margin Choice",
        "kw": ["TRUST COMPOUNDS", "MARGIN IS A CHOICE"], "sfx": "chime",
        "narration": "Fourth, recurring revenue only compounds when customers feel they win every time they pay you. And fifth, keeping margins intentionally low can become the strongest competitive shield in your entire industry."
    },
    {
        "id": "s61", "sec": 12, "ch": "12 · THE BUSINESS LESSON", "mood": "uplifting",
        "type": "final_thesis_quote", "title": "The Real Empire Behind the Warehouse",
        "kw": ["BUILT ON TRUST", "ENGINEERED TO LAST"], "sfx": "bass_impact",
        "narration": "Costco didn't build a 254-billion-dollar giant by selling cheap pallets alone. It built a trust machine where customers gladly pay an entry fee—because they know the company is fiercely protecting their wallet."
    },

    # ========================================================================
    # SCENE 13 — BUSINESS DECODE OUTRO (Target: 09:40-10:00)
    # ========================================================================
    {
        "id": "s62", "sec": 13, "ch": "13 · BUSINESS DECODE", "mood": "outro",
        "type": "flywheel_to_outro", "title": "Business Decode",
        "kw": ["BUSINESS DECODE", "DECODING EMPIRES"], "sfx": "whoosh",
        "narration": "Which business model should we decode next—IKEA's flat-pack logistics, Amazon Prime's ecosystem, or Aldi's ultra-lean grocery empire? Drop your pick in the comments below."
    },
    {
        "id": "s63", "sec": 13, "ch": "13 · BUSINESS DECODE", "mood": "outro",
        "type": "outro_endscreen", "title": "Watch Next on Business Decode",
        "kw": ["SUBSCRIBE", "WATCH NEXT"], "sfx": "chime",
        "narration": "If this breakdown gave you a clearer way to read how great companies actually make money, subscribe to Business Decode and watch our McDonald's real estate breakdown right on your screen."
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
    raw_voice_sum = sum(s["raw_dur"] for s in SCENES)
    print(f"Generated/verified {len(SCENES)} TTS clips. Raw voice sum: {raw_voice_sum:.2f}s")


def soft_pad_chord(freqs, dur, sr, amp=0.025):
    n = int(dur * sr)
    t = np.linspace(0, dur, n, endpoint=False)
    sig = np.zeros(n)
    for f in freqs:
        sig += np.sin(2 * np.pi * f * t) + 0.25 * np.sin(4 * np.pi * f * t) * np.exp(-1.1 * t)
    sig /= max(1, len(freqs))
    fade = min(int(0.18 * sr), n // 4)
    env = np.ones(n)
    env[:fade] = np.linspace(0, 1, fade)
    env[-fade:] = np.linspace(1, 0, fade)
    return sig * env * amp


def build_mood_progressing_music(total_dur, section_spans):
    """Smooth continuous 92 BPM Rhodes + warm bass + soft pulse that shifts harmony/energy across the 13 acts."""
    total_n = int(total_dur * SR) + SR
    music_l = np.zeros(total_n)
    music_r = np.zeros(total_n)
    bpm = 92.0
    beat = 60.0 / bpm
    bar = beat * 4.0

    # Harmonic palettes per mood (warm editorial Rhodes voicings)
    mood_chords = {
        "suspense":       [(146.83, 220.00, 261.63, 329.63), (130.81, 196.00, 246.94, 293.66)],
        "historical":     [(174.61, 220.00, 261.63, 329.63), (130.81, 196.00, 261.63, 329.63)],
        "curious":        [(196.00, 246.94, 293.66, 392.00), (164.81, 246.94, 329.63, 392.00)],
        "analytical":     [(130.81, 196.00, 246.94, 329.63), (146.83, 220.00, 261.63, 349.23)],
        "operations":     [(196.00, 293.66, 392.00, 493.88), (174.61, 261.63, 349.23, 440.00)],
        "financial_dark": [(110.00, 164.81, 220.00, 261.63), (123.47, 185.00, 246.94, 293.66)],
        "warm_human":     [(174.61, 220.00, 261.63, 349.23), (196.00, 246.94, 293.66, 392.00)],
        "flywheel":       [(130.81, 196.00, 261.63, 329.63), (164.81, 246.94, 329.63, 392.00),
                           (174.61, 261.63, 349.23, 440.00), (196.00, 293.66, 392.00, 493.88)],
        "waterfall":      [(146.83, 220.00, 293.66, 349.23), (130.81, 196.00, 261.63, 329.63)],
        "strategic":      [(164.81, 246.94, 329.63, 392.00), (146.83, 220.00, 293.66, 349.23)],
        "risk":           [(110.00, 164.81, 207.65, 261.63), (116.54, 174.61, 233.08, 293.66)],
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
    rng = np.random.default_rng(20240901)
    while t_cursor < total_dur:
        m = mood_at(t_cursor)
        prog = mood_chords.get(m, mood_chords["curious"])
        chord = prog[bar_idx % len(prog)]
        idx0 = int(t_cursor * SR)
        seg_dur = min(bar, total_dur - t_cursor)
        if seg_dur < 0.25:
            break

        # Warm electric piano chord swell
        pad_amp = 0.036 if m in ("suspense", "financial_dark", "flywheel", "outro") else 0.030
        pad = soft_pad_chord(chord, seg_dur, SR, amp=pad_amp)
        idx1 = min(total_n, idx0 + len(pad))
        L = idx1 - idx0
        music_l[idx0:idx1] += pad[:L] * 0.96
        music_r[idx0:idx1] += pad[:L] * 1.04

        # Subtle root bass on beat 1 and beat 3
        root = chord[0] * 0.5
        for b_off in (0.0, 2.0 * beat):
            if t_cursor + b_off >= total_dur:
                break
            b_idx = int((t_cursor + b_off) * SR)
            b_len = min(int(beat * 1.6 * SR), total_n - b_idx)
            if b_len > 200:
                tb = np.linspace(0, b_len / SR, b_len, endpoint=False)
                bass = np.sin(2 * np.pi * root * tb) * np.exp(-2.8 * tb) * 0.042
                music_l[b_idx:b_idx + b_len] += bass
                music_r[b_idx:b_idx + b_len] += bass

        # Gentle arpeggio pluck on off-beats for energetic / flywheel / operations moods
        if m in ("curious", "analytical", "operations", "flywheel", "uplifting", "outro"):
            for step in range(4):
                p_t = t_cursor + step * beat
                if p_t >= total_dur:
                    break
                p_idx = int(p_t * SR)
                p_len = min(int(0.42 * SR), total_n - p_idx)
                if p_len > 200:
                    tp = np.linspace(0, p_len / SR, p_len, endpoint=False)
                    note = chord[(step + bar_idx) % len(chord)] * 2.0
                    pluck = np.sin(2 * np.pi * note * tp) * np.exp(-9.0 * tp) * 0.015
                    pan_l = 0.72 if step % 2 == 0 else 1.25
                    pan_r = 1.25 if step % 2 == 0 else 0.72
                    music_l[p_idx:p_idx + p_len] += pluck * pan_l
                    music_r[p_idx:p_idx + p_len] += pluck * pan_r

        # Soft brushed kick pulse on beats 1 & 3 (keeps momentum alive without muddying voice)
        if m not in ("historical",):
            for step in (0, 2):
                k_t = t_cursor + step * beat
                if k_t >= total_dur:
                    break
                k_idx = int(k_t * SR)
                k_len = min(int(0.14 * SR), total_n - k_idx)
                if k_len > 100:
                    tk = np.linspace(0, k_len / SR, k_len, endpoint=False)
                    freq_sweep = 95.0 * np.exp(-22.0 * tk) + 42.0
                    kick = np.sin(2 * np.pi * np.cumsum(freq_sweep) / SR) * np.exp(-18.0 * tk) * 0.035
                    music_l[k_idx:k_idx + k_len] += kick
                    music_r[k_idx:k_idx + k_len] += kick

        # Soft hi-hat tick on beats 2 & 4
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
    if kind == "bass_riser":
        dur = 0.85
        t = np.linspace(0, dur, int(dur * SR), endpoint=False)
        rise = np.sin(2 * np.pi * np.cumsum(np.linspace(55, 190, len(t))) / SR) * (t / dur) * 0.16
        hit = np.sin(2 * np.pi * 62 * t) * np.exp(-4.5 * t) * 0.22
        return rise + hit
    if kind == "bass_impact":
        dur = 0.65
        t = np.linspace(0, dur, int(dur * SR), endpoint=False)
        sw = 120 * np.exp(-12 * t) + 46
        return np.sin(2 * np.pi * np.cumsum(sw) / SR) * np.exp(-5.5 * t) * 0.24
    if kind == "scanner_beep":
        dur = 0.26
        t = np.linspace(0, dur, int(dur * SR), endpoint=False)
        b1 = np.sin(2 * np.pi * 2450 * t) * np.exp(-16 * t) * 0.12
        b2 = np.sin(2 * np.pi * 3100 * np.maximum(0, t - 0.09)) * (t > 0.09) * np.exp(-22 * np.maximum(0, t - 0.09)) * 0.10
        return b1 + b2
    if kind == "card_swipe":
        dur = 0.28
        t = np.linspace(0, dur, int(dur * SR), endpoint=False)
        env = np.sin(np.pi * t / dur) ** 1.4
        return rng.standard_normal(len(t)) * env * 0.075 + np.sin(2 * np.pi * 1680 * t) * np.exp(-22 * t) * 0.05
    if kind == "cart_wheels":
        dur = 0.42
        t = np.linspace(0, dur, int(dur * SR), endpoint=False)
        rattle = np.sin(2 * np.pi * 28 * t) * 0.5 + 0.5
        return rng.standard_normal(len(t)) * rattle * np.sin(np.pi * t / dur) * 0.045
    if kind == "newspaper":
        dur = 0.32
        t = np.linspace(0, dur, int(dur * SR), endpoint=False)
        return rng.standard_normal(len(t)) * np.exp(-10 * t) * np.sin(np.pi * t / dur) * 0.075
    if kind == "cash_register":
        dur = 0.52
        t = np.linspace(0, dur, int(dur * SR), endpoint=False)
        bell = (np.sin(2 * np.pi * 1568 * t) + 0.5 * np.sin(2 * np.pi * 3136 * t)) * np.exp(-7.5 * t) * 0.13
        click = rng.standard_normal(len(t)) * np.exp(-65 * t) * 0.08
        return bell + click
    if kind == "coin_drop":
        dur = 0.36
        t = np.linspace(0, dur, int(dur * SR), endpoint=False)
        c1 = np.sin(2 * np.pi * 2200 * t) * np.exp(-14 * t) * 0.10
        c2 = np.sin(2 * np.pi * 2780 * np.maximum(0, t - 0.08)) * (t > 0.08) * np.exp(-16 * np.maximum(0, t - 0.08)) * 0.09
        return c1 + c2
    if kind == "paper_pin":
        dur = 0.22
        t = np.linspace(0, dur, int(dur * SR), endpoint=False)
        return (np.sin(2 * np.pi * 920 * t) * np.exp(-32 * t) * 0.11) + (rng.standard_normal(len(t)) * np.exp(-26 * t) * 0.04)
    if kind == "receipt_print":
        dur = 0.45
        t = np.linspace(0, dur, int(dur * SR), endpoint=False)
        pulses = (np.sin(2 * np.pi * 34 * t) > 0.2).astype(float)
        return rng.standard_normal(len(t)) * pulses * np.sin(np.pi * t / dur) * 0.06
    if kind == "truck_horn":
        dur = 0.48
        t = np.linspace(0, dur, int(dur * SR), endpoint=False)
        env = np.sin(np.pi * t / dur) ** 0.7
        return (np.sin(2 * np.pi * 185 * t) + 0.6 * np.sin(2 * np.pi * 233 * t)) * env * 0.065
    if kind == "warning_pulse":
        dur = 0.42
        t = np.linspace(0, dur, int(dur * SR), endpoint=False)
        return (np.sin(2 * np.pi * 330 * t) * np.exp(-7 * t) + 0.5 * np.sin(2 * np.pi * 247 * t) * np.exp(-6 * t)) * 0.11
    if kind == "whoosh":
        dur = 0.34
        t = np.linspace(0, dur, int(dur * SR), endpoint=False)
        env = np.sin(np.pi * t / dur) ** 1.5
        return rng.standard_normal(len(t)) * env * 0.065
    if kind == "chime":
        dur = 0.48
        t = np.linspace(0, dur, int(dur * SR), endpoint=False)
        return (np.sin(2 * np.pi * 880 * t) + 0.45 * np.sin(2 * np.pi * 1318.5 * t)) * np.exp(-6.5 * t) * 0.11
    # default pop
    dur = 0.18
    t = np.linspace(0, dur, int(dur * SR), endpoint=False)
    f = 620 * np.exp(-18 * t) + 210
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-22 * t) * 0.11


def fmt_srt(sec):
    h = int(sec // 3600)
    m = int((sec % 3600) // 60)
    s = int(sec % 60)
    ms = int(round((sec - math.floor(sec)) * 1000))
    if ms >= 1000:
        ms = 999
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def build_audio():
    os.makedirs(OUT_DIR, exist_ok=True)
    asyncio.run(gen_tts_all())

    # Filter to the tightest 51-shot cut (~619s natural voice -> ~1.048x ultra-clean studio pacing to EXACT 600.000s / 18,000 frames)
    skip_ids = {"s06", "s14", "s19", "s24", "s25", "s26", "s36", "s42", "s47", "s52", "s57", "s61"}
    active_scenes = [s for s in SCENES if s["id"] not in skip_ids]

    # Step 1: Assemble natural zero-dead-pause timeline, then calibrate cleanly to EXACT 600.000s (18,000 frames)
    breath = 0.16
    lead_in = 0.14
    tail_out = 1.35  # crisp outro hold on Business Decode end-screen

    raw_total = lead_in + sum(s["raw_dur"] + breath for s in active_scenes) - breath + tail_out
    tempo_factor = raw_total / TARGET_DURATION
    assert 0.85 <= tempo_factor <= 1.15, f"tempo_factor out of transparent range: {tempo_factor}"
    print(f"Active shots: {len(active_scenes)} | Natural stitched length: {raw_total:.2f}s -> transparent atempo={tempo_factor:.4f} to EXACT {TARGET_DURATION:.2f}s ({TARGET_FRAMES} frames)")

    # Build raw stitched voice buffer + scaled scene markers
    raw_n = int(math.ceil(raw_total * SR)) + SR
    raw_voice = np.zeros(raw_n, dtype=np.float64)

    cur = lead_in
    scaled_scenes = []
    for i, sc in enumerate(active_scenes):
        wav_path = os.path.join(TTS_DIR, f"{sc['id']}.wav")
        data, _ = sf.read(wav_path)
        if data.ndim > 1:
            data = data[:, 0]
        v0 = cur
        v1 = cur + len(data) / SR
        s0 = 0.0 if i == 0 else cur - (breath * 0.5)
        s1 = raw_total if i == len(active_scenes) - 1 else v1 + (breath * 0.5)

        idx0 = int(round(v0 * SR))
        idx1 = idx0 + len(data)
        raw_voice[idx0:idx1] += data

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

    # Apply transparent exact tempo_factor + crisp documentary voice EQ (zero drift!)
    subprocess.run([
        FFMPEG_BIN, "-y", "-i", raw_voice_path,
        "-af", f"atempo={tempo_factor:.6f},highpass=f=75,equalizer=f=2800:width_type=o:width=1.4:g=2.0,acompressor=threshold=-18dB:ratio=2.8:attack=10:release=110",
        "-ar", str(SR), "-ac", "1", "-t", f"{TARGET_DURATION:.3f}", cal_voice_path
    ], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

    voice_mono, _ = sf.read(cal_voice_path)
    target_n = int(TARGET_DURATION * SR)
    if len(voice_mono) < target_n:
        voice_mono = np.pad(voice_mono, (0, target_n - len(voice_mono)))
    else:
        voice_mono = voice_mono[:target_n]

    # Snap exact integer frame boundaries summing to EXACT 18,000 frames (zero cumulative drift!)
    frame_cursor = 0
    section_spans = []
    for i, sc in enumerate(scaled_scenes):
        start_frame = frame_cursor
        end_frame = TARGET_FRAMES if i == len(scaled_scenes) - 1 else int(round(sc["end_f_float"]))
        if end_frame <= start_frame + 15:
            end_frame = start_frame + 15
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

    assert sum(s["durationInFrames"] for s in scaled_scenes) == TARGET_FRAMES, "Frame sum mismatch!"

    # Build evolving smooth background music & duck cleanly under voice envelope
    music_l, music_r = build_mood_progressing_music(TARGET_DURATION, section_spans)

    # Fast O(N) moving average via cumsum (runs in <0.1s on 26M samples instead of O(N*M) convolve!)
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

    # Mix voice + music + synchronized Foley SFX (0.04s anticipation before scene transition!)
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

    # Clean fade-in / fade-out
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

    # Broadcast loudness master (-14 LUFS, TP -1.5 dB, exact 600.000s)
    subprocess.run([
        FFMPEG_BIN, "-y", "-i", raw_mix_path,
        "-af", "loudnorm=I=-14:TP=-1.5:LRA=9",
        "-ar", str(SR), "-ac", "2", "-t", f"{TARGET_DURATION:.3f}", master_wav
    ], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

    for tmp in (raw_voice_path, cal_voice_path, raw_mix_path):
        if os.path.exists(tmp):
            os.remove(tmp)

    # Export clean 2-line subtitles.srt
    srt_lines = []
    cue_idx = 1
    for sc in scaled_scenes:
        words = sc["narration"].split()
        # Split into balanced 8-12 word chunks (~2 readable lines max)
        chunks = []
        for k in range(0, len(words), 10):
            chunk_words = words[k:k + 10]
            if len(chunk_words) > 5:
                mid = len(chunk_words) // 2
                chunks.append(" ".join(chunk_words[:mid]) + "\n" + " ".join(chunk_words[mid:]))
            else:
                chunks.append(" ".join(chunk_words))
        v_dur = max(0.8, sc["voice_end"] - sc["voice_start"])
        step = v_dur / len(chunks)
        for ci, txt in enumerate(chunks):
            t0 = sc["voice_start"] + ci * step
            t1 = min(TARGET_DURATION, sc["voice_start"] + (ci + 1) * step)
            srt_lines.append(f"{cue_idx}\n{fmt_srt(t0)} --> {fmt_srt(t1)}\n{txt}\n")
            cue_idx += 1

    with open(os.path.join(OUT_DIR, "subtitles.srt"), "w", encoding="utf-8") as f:
        f.write("\n".join(srt_lines))

    # Export structured timeline.json
    timeline = {
        "episode": "Business Decode — Video 03: Costco Business Model",
        "fps": FPS,
        "width": 1920,
        "height": 1080,
        "totalDuration": TARGET_DURATION,
        "totalFrames": TARGET_FRAMES,
        "wordCount": sum(len(s["narration"].split()) for s in scaled_scenes),
        "verifiedSource": "Costco Wholesale Corporation Form 10-K (FY 2024, 52-week fiscal year ended September 1, 2024)",
        "scenes": scaled_scenes,
    }
    with open(os.path.join(OUT_DIR, "timeline.json"), "w", encoding="utf-8") as f:
        json.dump(timeline, f, indent=2)

    # Export complete readable narration_script.md
    md = [
        "# Business Decode — Video 03: Costco: The Secret Behind Its Business Empire",
        "",
        f"- **Exact Duration:** `10:00` (`600.00s` / `18,000` frames @ `30fps`)",
        f"- **Word Count:** `{timeline['wordCount']}` words across `{len(scaled_scenes)}` shots (13 sections)",
        "- **Verified Financial Source:** Costco Wholesale Corporation Form 10-K (FY 2024, ended September 1, 2024)",
        "",
        "## Complete Narration Script & Timestamps",
        "",
    ]
    cur_sec = None
    for sc in scaled_scenes:
        if sc["sec"] != cur_sec:
            cur_sec = sc["sec"]
            md.append(f"### {sc['ch']}")
        mm = int(sc["start"] // 60)
        ss = int(sc["start"] % 60)
        md.append(f"- **`[{mm:02d}:{ss:02d}]` {sc['id']} ({sc['title']}):** {sc['narration']}")
    with open(os.path.join(OUT_DIR, "narration_script.md"), "w", encoding="utf-8") as f:
        f.write("\n".join(md))

    # Verify chapter timestamps & total frame integrity
    print("\n=== CHAPTER TIMESTAMPS ===")
    seen = set()
    for sc in scaled_scenes:
        if sc["sec"] not in seen:
            seen.add(sc["sec"])
            mm = int(sc["start"] // 60)
            ss = int(sc["start"] % 60)
            print(f"  {mm:02d}:{ss:02d}  {sc['ch']}")
    print(f"\nDONE! Master audio -> {master_wav} | Exact frames: {TARGET_FRAMES} | Words: {timeline['wordCount']}")


if __name__ == "__main__":
    build_audio()
