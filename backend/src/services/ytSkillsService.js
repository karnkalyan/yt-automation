import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { prisma } from '../config/db.js';
import { AppError } from '../middlewares/errorHandler.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const HOOKS_PATH = path.resolve(__dirname, '../data/ytHooks.json');
const HOOKS_DATA = JSON.parse(fs.readFileSync(HOOKS_PATH, 'utf8'));
const HOOK_FORMULAS = Array.isArray(HOOKS_DATA.hooks) ? HOOKS_DATA.hooks : [];

// Pre-compile hook formula match regexes safely
const COMPILED_FORMULAS = HOOK_FORMULAS.map((f) => ({
  ...f,
  regexes: (f.match || [])
    .map((p) => {
      try {
        return new RegExp(p, 'i');
      } catch {
        return null;
      }
    })
    .filter(Boolean),
}));

// =============================================================================
// 1. CATALOG OF ALL 11 INSTALLED YT-* SKILLS
// =============================================================================
export const YT_SKILLS_CATALOG = [
  {
    id: 'yt-audit',
    name: 'Channel Audit',
    shortDesc: 'End-to-end audit ending in ONE biggest fix, 3 things working, and what NOT to do yet.',
    category: 'Channel',
    endpoint: '/api/yt-skills/audit/:accountId',
    rules: [
      'Inspects last 10 titles as a set for repetition & truncation',
      'Evaluates upload rhythm consistency (gaps, not raw frequency)',
      'Flags hook leaks when retention data is synced',
      'Ends in ONE fix — never a 20-item dump',
    ],
  },
  {
    id: 'yt-package',
    name: 'Title & Thumbnail Lab',
    shortDesc: 'Lint title + thumbnail text as ONE unit: desktop 60-char & mobile 40-char cuts, duplication & vagueness.',
    category: 'Packaging',
    endpoint: '/api/yt-skills/title-lint',
    rules: [
      '60-char desktop search cut, 40-char mobile feed cut',
      'Thumbnail must NOT repeat title words',
      '3 words max on thumbnail at feed size',
      '2 all-caps words ceiling; concrete number/name/date beats adjectives',
    ],
  },
  {
    id: 'yt-script',
    name: 'Hook Scorer & 21 Formulas',
    shortDesc: 'Score opening lines on Specificity, Address, Stakes, Curiosity & Brevity with weakest-link weighting.',
    category: 'Scripting',
    endpoint: '/api/yt-skills/hook-score',
    rules: [
      'Verdict = 60% mean + 40% weakest property',
      'STRONG >= 72 · WORKABLE >= 55 · WEAK < 55',
      'Matches against 21 proven YouTube hook formulas',
      '9–24 spoken words lands cleanly in ~10 seconds at 150 WPM',
    ],
  },
  {
    id: 'yt-seo',
    name: 'SEO Query Test',
    shortDesc: 'Test title + first 2 description lines against the exact 3 search queries a viewer actually types.',
    category: 'Discovery',
    endpoint: '/api/yt-skills/seo-test',
    rules: [
      'First 2 description lines carry the search snippet above "...more"',
      'Title + intro must contain the target query words',
      'Tags are for disambiguation only — 15 max, zero stuffing',
      'Checks chapter timestamps & hashtags',
    ],
  },
  {
    id: 'yt-retention',
    name: 'Retention Leak Lab',
    shortDesc: 'Find HOOK LEAK (<30s), CLIFFS (steep drops), and SLIDE (middle bleed) from CSV or synced video curves.',
    category: 'Retention',
    endpoint: '/api/yt-skills/retention-analyze',
    rules: [
      'Hook leak under 25% in opening 30s is healthy',
      'Cliffs (>0.8% drop) mark specific moments to fix or cut',
      'Flat slide = pacing problem — cut the middle, do not rewrite',
      'Pairs with SRT transcript to quote what was said at each drop',
    ],
  },
  {
    id: 'yt-viral',
    name: 'Viral Outliers (Median ×)',
    shortDesc: 'Rank videos by multiple over each channel’s OWN median — never raw views — and name the title formula.',
    category: 'Research',
    endpoint: '/api/yt-skills/viral-swipe',
    rules: [
      'Requires at least 4 videos per channel for a real median',
      'Multiple >= 1.5x flags a breakout idea',
      'Matches outlier titles against the 21 hook formulas',
      'Separates format/idea wins from channel size',
    ],
  },
  {
    id: 'yt-plan',
    name: 'Weekly Upload Planner',
    shortDesc: 'Realistic weekly plan: 1 anchor + 1 cheap follow-up + 3 Shorts cut from the anchor, sized to your hours.',
    category: 'Planning',
    endpoint: '/api/yt-skills/audit/:accountId',
    rules: [
      '3 uploads a week beats daily burnout schedules',
      'Anchor drops on your channel’s best-performing day',
      'Cheap video builds off a top comment or existing clip',
      'Shorts are cut from the anchor, not written from scratch',
    ],
  },
  {
    id: 'yt-comment',
    name: 'Comment Triage',
    shortDesc: 'Sort comments into Questions, Corrections, Praise, and Bait — pick ONE to pin and reply in <30 words.',
    category: 'Engagement',
    endpoint: '/api/yt-skills/comment-triage',
    rules: [
      'Questions become next week’s video topics',
      'Corrections: thank plainly if right, never argue',
      'Bait: do NOT reply — skip and move on',
      'Pin the question the most viewers also have',
    ],
  },
  {
    id: 'yt-chapters',
    name: 'Chapter Validator',
    shortDesc: 'Generate & strictly validate YouTube chapters (00:00 start, 3+ chapters, 10s minimum) from SRT/VTT.',
    category: 'Discovery',
    endpoint: '/api/yt-skills/chapters',
    rules: [
      'First chapter MUST be 00:00',
      'At least 3 chapters required',
      'Every chapter must be >= 10 seconds long',
      'Retitle draft topic keywords in your voice (3–5 words)',
    ],
  },
  {
    id: 'yt-shorts',
    name: 'Shorts Moment Finder',
    shortDesc: 'Extract self-contained 20–55s Short candidates from a long video transcript with scored new opening lines.',
    category: 'Repurposing',
    endpoint: '/api/yt-skills/shorts-finder',
    rules: [
      'Must open on a complete thought (no prior context needed)',
      'Needs a turn or payoff inside 20–55 seconds',
      'Ends cleanly on a line, not a trail-off',
      'Opening hook scored through hookscore engine',
    ],
  },
  {
    id: 'yt-edit',
    name: 'Dead-Air & Cut EDL',
    shortDesc: 'Detect pauses, dead air, and filler cues from SRT/VTT with timecodes and estimated runtime saved.',
    category: 'Editing',
    endpoint: '/api/yt-skills/dead-air',
    rules: [
      'Flags inter-cue pauses longer than threshold (default 0.9s)',
      'Detects spoken filler cues (um, uh, basically, like, guys)',
      'Outputs ready-to-apply timecoded cut list',
    ],
  },
];

// =============================================================================
// 2. TITLE & THUMBNAIL LINTER (Exact port of yt-package/title.py)
// =============================================================================
const TITLE_DESKTOP = 60;
const TITLE_MOBILE = 40;
const TITLE_HARD = 100;
const TITLE_VAGUE = new Set([
  'amazing', 'incredible', 'insane', 'crazy', 'huge', 'massive', 'ultimate', 'best',
  'powerful', 'secret', 'revolutionary', 'mindblowing', 'epic', 'perfect', 'complete', 'everything',
]);
const TITLE_STOP = new Set([
  'the', 'a', 'an', 'of', 'for', 'to', 'in', 'on', 'and', 'or', 'is', 'are',
  'with', 'your', 'you', 'my', 'i', 'this', 'that', 'it', 'how', 'what', 'why',
]);

function titleWords(t) {
  return String(t || '').toLowerCase().match(/[a-z0-9']+/g) || [];
}

export function lintTitleAndThumb(title, thumb = null) {
  const t = String(title || '').trim();
  const n = t.length;
  const issues = [];
  const good = [];

  if (!t) {
    return {
      title: '',
      thumb: thumb ? String(thumb).trim() : '',
      chars: 0,
      desktopPreview: '',
      mobilePreview: '',
      score: 0,
      formula: 'Unclassified',
      issues: [{ key: 'empty', message: 'Enter a title to lint.' }],
      good: [],
    };
  }

  if (n > TITLE_HARD) {
    issues.push({ key: 'length', message: `${n} characters — YouTube's hard limit is ${TITLE_HARD}.` });
  } else if (n > TITLE_DESKTOP) {
    issues.push({ key: 'length', message: `${n} characters — desktop search cuts near ${TITLE_DESKTOP}.` });
  } else {
    good.push(`${n} characters, inside the ${TITLE_DESKTOP}-character desktop cut.`);
  }

  let mobilePreview = t;
  if (n > TITLE_MOBILE) {
    const sliced = t.slice(0, TITLE_MOBILE);
    const lastSpace = sliced.lastIndexOf(' ');
    const head = lastSpace > 10 ? sliced.slice(0, lastSpace) : sliced;
    mobilePreview = `${head}...`;
    issues.push({
      key: 'mobile',
      message: `Mobile feed shows about "${head}..." — verify the subject survives.`,
    });
  }

  const desktopPreview = n > TITLE_DESKTOP ? `${t.slice(0, TITLE_DESKTOP).trimEnd()}...` : t;

  const caps = t.split(/\s+/).filter((w) => w.length > 2 && /^[A-Z0-9]+$/.test(w) && /[A-Z]/.test(w));
  if (caps.length > 2) {
    issues.push({
      key: 'shouting',
      message: `${caps.length} all-caps words — two is the ceiling before it reads as spam.`,
    });
  } else if (caps.length > 0) {
    good.push(`${caps.length} all-caps word${caps.length > 1 ? 's' : ''} for emphasis.`);
  }

  const twAll = titleWords(t);
  const vagueFound = [...new Set(twAll.filter((w) => TITLE_VAGUE.has(w)))].sort();
  if (vagueFound.length > 0) {
    issues.push({
      key: 'vague',
      message: `${vagueFound.join(', ')} — swap for a number, a name, or a date.`,
    });
  }

  const nums = t.match(/\d[\d,.]*%?/g) || [];
  if (nums.length > 0) {
    good.push(`Carries a concrete figure (${nums.slice(0, 3).join(', ')}).`);
  } else {
    issues.push({
      key: 'no-number',
      message: 'No number, date, or name — the most reliable single fix.',
    });
  }

  if (t.endsWith('?')) {
    good.push('Open question in the title.');
  }

  const front = twAll.slice(0, 3).filter((w) => !TITLE_STOP.has(w));
  if (front.length === 0) {
    issues.push({
      key: 'front-load',
      message: 'First three words are all filler — move the subject forward.',
    });
  }

  const thumbClean = thumb ? String(thumb).trim() : '';
  if (thumbClean) {
    const tw = new Set(twAll.filter((w) => !TITLE_STOP.has(w)));
    const hwAll = titleWords(thumbClean);
    const hw = new Set(hwAll.filter((w) => !TITLE_STOP.has(w)));
    const shared = [...tw].filter((w) => hw.has(w)).sort();
    if (shared.length > 0) {
      issues.push({
        key: 'duplicate',
        message: `Thumbnail repeats the title on "${shared.join(', ')}" — say what the title does not.`,
      });
    } else {
      good.push('Thumbnail and title carry different words (full click surface used).');
    }
    if (hwAll.length > 3) {
      issues.push({
        key: 'thumb-length',
        message: `${hwAll.length} words on thumbnail — 3 words is the ceiling at feed size.`,
      });
    } else if (hwAll.length > 0) {
      good.push(`${hwAll.length}-word thumbnail stays readable at feed size.`);
    }
  }

  const score = Math.max(0, Math.min(100, 100 - 14 * issues.length + 4 * good.length));
  const { name: formula } = classifyFormula(t);

  return {
    title: t,
    thumb: thumbClean,
    chars: n,
    desktopLimit: TITLE_DESKTOP,
    mobileLimit: TITLE_MOBILE,
    desktopPreview,
    mobilePreview,
    score,
    band: score >= 78 ? 'STRONG' : score >= 56 ? 'WORKABLE' : 'NEEDS FIX',
    formula,
    issues,
    good,
  };
}

// =============================================================================
// 3. HOOK SCORER & 21 FORMULAS (Exact port of yt-script/hookscore.py)
// =============================================================================
const HOOK_FILLER = new Set([
  'basically', 'actually', 'literally', 'just', 'really', 'very', 'so', 'kind',
  'sort', 'like', 'guys', 'hey', 'welcome', 'today', 'video', 'subscribe', 'channel',
]);
const HOOK_VAGUE = new Set([
  'amazing', 'incredible', 'insane', 'crazy', 'huge', 'massive', 'game', 'changer',
  'secret', 'powerful', 'ultimate', 'best', 'revolutionary', 'mind', 'blowing', 'unbelievable',
]);
const CONCRETE_RE = /\b(\d[\d,.]*\s?(%|k|m|x|s|h)?|\$\d|\d+\s?(second|minute|hour|day|week|month|year)s?)\b/gi;
const YOU_RE = /\b(you|your|you're|youre|yourself)\b/gi;
const STAKE_RE = /\b(lose|lost|wasting|waste|quit|fail|broke|cost|risk|before|stop|never|die|dying|dead)\b/gi;
const CURIOSITY_RE = /\b(why|how|what|which|until|before|but|nobody|almost|except|reason|actually)\b/gi;

const HOOK_FIX = {
  SPECIFICITY: 'Swap one adjective for a number, a name, or a date.',
  ADDRESS: "Say 'you' in the first six words.",
  STAKES: 'Name what it costs them to keep doing it the current way.',
  CURIOSITY: 'Cut the half of the sentence that answers itself.',
  BREVITY: 'Aim for 9 to 24 words. Read it out loud and cut where you run out of breath.',
};

function hookWords(t) {
  return String(t || '').toLowerCase().match(/[a-z0-9'%$.]+/g) || [];
}

export function classifyFormula(text) {
  const s = String(text || '');
  let best = null;
  let hits = 0;
  for (const f of COMPILED_FORMULAS) {
    const n = f.regexes.reduce((acc, rx) => acc + (rx.test(s) ? 1 : 0), 0);
    if (n > hits) {
      best = f;
      hits = n;
    }
  }
  return { name: best ? best.name : 'Unclassified', id: best?.id || null, hits };
}

export function scoreHook(hookText) {
  const t = String(hookText || '').trim();
  const w = hookWords(t);
  if (w.length === 0) {
    return {
      hook: '',
      properties: { SPECIFICITY: 0, ADDRESS: 0, STAKES: 0, CURIOSITY: 0, BREVITY: 0 },
      verdict: 0,
      band: 'WEAK',
      formula: 'Unclassified',
      matched: 0,
      weakest: 'BREVITY',
      fix: HOOK_FIX.BREVITY,
      wordCount: 0,
      estimatedSec: 0,
    };
  }

  const nums = (t.match(CONCRETE_RE) || []).length;
  const vague = w.filter((x) => HOOK_VAGUE.has(x)).length;
  const filler = w.filter((x) => HOOK_FILLER.has(x)).length;
  const properNouns = t
    .split(/\s+/)
    .slice(1)
    .filter((x) => x.length > 1 && /^[A-Z]/.test(x)).length;
  const specificity = Math.max(0, Math.min(100, 34 + nums * 22 - vague * 16 - filler * 5 + Math.min(18, 6 * properNouns)));

  const youMatches = (t.match(YOU_RE) || []).length;
  const firstSix = t.split(/\s+/).slice(0, 6).join(' ');
  const firstYou = /\b(you|your|you're|youre|yourself)\b/i.test(firstSix) ? 30 : 0;
  const address = Math.max(0, Math.min(100, 26 + youMatches * 20 + firstYou));

  const stakeMatches = (t.match(STAKE_RE) || []).length;
  const hasConcrete = /\b(\d[\d,.]*\s?(%|k|m|x|s|h)?|\$\d|\d+\s?(second|minute|hour|day|week|month|year)s?)\b/i.test(t);
  const stakes = Math.max(0, Math.min(100, 22 + stakeMatches * 26 + (hasConcrete ? 14 : 0)));

  const curMatches = (t.match(CURIOSITY_RE) || []).length;
  const qBonus = t.endsWith('?') ? 18 : 0;
  const closedPenalty = /\b(because|so that|which means)\b/i.test(t) ? -18 : 0;
  const curiosity = Math.max(0, Math.min(100, 24 + curMatches * 17 + qBonus + closedPenalty));

  let brevity = 100;
  if (w.length < 9) brevity = Math.max(30, 100 - (9 - w.length) * 11);
  else if (w.length > 24) brevity = Math.max(10, 100 - (w.length - 24) * 7);

  const properties = { SPECIFICITY: specificity, ADDRESS: address, STAKES: stakes, CURIOSITY: curiosity, BREVITY: brevity };
  const vals = Object.values(properties);
  const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
  const minVal = Math.min(...vals);
  const verdict = Math.round(0.6 * mean + 0.4 * minVal);
  const band = verdict >= 72 ? 'STRONG' : verdict >= 55 ? 'WORKABLE' : 'WEAK';
  const weakest = Object.entries(properties).sort((a, b) => a[1] - b[1])[0][0];
  const { name: formula, hits: matched } = classifyFormula(t);

  return {
    hook: t,
    properties,
    verdict,
    band,
    formula,
    matched,
    weakest,
    fix: HOOK_FIX[weakest],
    wordCount: w.length,
    estimatedSec: Math.round((w.length / 150) * 60 * 10) / 10,
  };
}

// =============================================================================
// 4. SRT / VTT / TIMESTAMP PARSER (Shared by chapters, retention, shorts, deadair)
// =============================================================================
function parseTimestampSec(str) {
  const clean = String(str || '').trim().replace(',', '.');
  const parts = clean.split(':').map((p) => Number(p));
  if (parts.some((n) => !Number.isFinite(n))) return 0;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return parts[0] || 0;
}

function formatMMSS(sec) {
  const t = Math.max(0, Math.floor(sec));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = t % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function parseTranscriptCues(rawText) {
  const text = String(rawText || '').trim();
  if (!text) return [];

  // Try JSON (Whisper-style segments)
  if (text.startsWith('{') || text.startsWith('[')) {
    try {
      const parsed = JSON.parse(text);
      const segs = Array.isArray(parsed) ? parsed : parsed.segments || parsed.cues || [];
      return segs
        .map((s) => ({
          start: Number(s.start ?? s.from ?? 0),
          end: Number(s.end ?? s.to ?? (Number(s.start ?? 0) + 3)),
          text: String(s.text || s.content || '').replace(/<[^>]+>/g, '').trim(),
        }))
        .filter((c) => c.text && Number.isFinite(c.start));
    } catch {
      // fall through to SRT/VTT parser
    }
  }

  // SRT / VTT block parser
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const cues = [];
  const arrowRe = /(\d{1,2}:\d{2}(?::\d{2})?[.,]?\d*)\s*-->\s*(\d{1,2}:\d{2}(?::\d{2})?[.,]?\d*)/;
  let i = 0;
  while (i < lines.length) {
    const m = lines[i].match(arrowRe);
    if (m) {
      const start = parseTimestampSec(m[1]);
      const end = parseTimestampSec(m[2]);
      const buf = [];
      i += 1;
      while (i < lines.length && lines[i].trim() !== '' && !arrowRe.test(lines[i])) {
        if (!/^\d+$/.test(lines[i].trim())) {
          buf.push(lines[i].replace(/<[^>]+>/g, '').trim());
        }
        i += 1;
      }
      const txt = buf.join(' ').trim();
      if (txt) cues.push({ start, end: Math.max(end, start + 0.2), text: txt });
    } else {
      i += 1;
    }
  }
  return cues;
}

const CHAPTER_STOP = new Set([
  'the', 'a', 'an', 'of', 'for', 'to', 'in', 'on', 'and', 'or', 'is', 'are', 'was', 'were',
  'be', 'been', 'with', 'this', 'that', 'it', 'as', 'at', 'by', 'from', 'you', 'your', 'i',
  'my', 'we', 'our', 'they', 'them', 'he', 'she', 'but', 'so', 'if', 'then', 'than', 'there',
  'here', 'what', 'which', 'who', 'how', 'when', 'where', 'why', 'not', 'no', 'yes', 'do',
  'does', 'did', 'just', 'really', 'very', 'like', 'about', 'into', 'over', 'out', 'up',
  'down', 'can', 'could', 'will', 'would', 'should', 'have', 'has', 'had', 'get', 'got',
  'make', 'made', 'go', 'going', 'went', 'one', 'two',
]);

function extractKeywords(text) {
  const words = String(text || '').toLowerCase().match(/[a-z']{4,}/g) || [];
  return new Set(words.filter((w) => !CHAPTER_STOP.has(w)));
}

export function generateValidatedChapters(transcriptText, target = 7) {
  const cues = parseTranscriptCues(transcriptText);
  if (cues.length < 6) {
    return {
      valid: false,
      error: 'Need at least 6 timestamped SRT/VTT cues to detect chapter boundaries.',
      chapters: [],
      copyBlock: '',
    };
  }
  const dur = cues[cues.length - 1].end;
  const cand = [];
  for (let i = 1; i < cues.length; i += 1) {
    const gap = Math.max(0, cues[i].start - cues[i - 1].end);
    const before = cues.slice(Math.max(0, i - 12), i).map((c) => c.text).join(' ');
    const after = cues.slice(i, i + 12).map((c) => c.text).join(' ');
    const kb = extractKeywords(before);
    const ka = extractKeywords(after);
    const unionSize = new Set([...kb, ...ka]).size;
    const interSize = [...kb].filter((w) => ka.has(w)).length;
    const shift = unionSize > 0 ? 1 - interSize / unionSize : 0;
    cand.push({ score: gap * 1.6 + shift * 3.2, time: cues[i].start });
  }
  cand.sort((a, b) => b.score - a.score);

  const MIN = 10;
  const picked = [0];
  const clampedTarget = Math.max(3, Math.min(15, Number(target) || 7));
  for (const c of cand) {
    if (picked.length >= clampedTarget) break;
    if (picked.every((p) => Math.abs(c.time - p) >= MIN) && dur - c.time >= MIN) {
      picked.push(c.time);
    }
  }
  picked.sort((a, b) => a - b);

  const chapters = picked.map((t, idx) => {
    const end = idx + 1 < picked.length ? picked[idx + 1] : dur;
    const text = cues.filter((c) => c.start >= t && c.end <= end).map((c) => c.text).join(' ');
    const counts = {};
    for (const w of extractKeywords(text)) counts[w] = (counts[w] || 0) + 1;
    const top = Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([w]) => w.charAt(0).toUpperCase() + w.slice(1));
    return {
      start: Math.round(t * 100) / 100,
      label: formatMMSS(t),
      draftTitle: top.join(' ') || `Section ${idx + 1}`,
      seconds: Math.round((end - t) * 100) / 100,
    };
  });

  const valid =
    chapters.length >= 3 &&
    chapters[0].start === 0 &&
    chapters.every((c) => c.seconds >= MIN);

  return {
    valid,
    durationSec: Math.round(dur),
    checks: {
      startsAtZero: chapters[0]?.start === 0,
      atLeastThree: chapters.length >= 3,
      allTenSecondsOrMore: chapters.every((c) => c.seconds >= MIN),
    },
    chapters,
    copyBlock: chapters.map((c) => `${c.label} ${c.draftTitle}`).join('\n'),
    note: 'Retitle every draft line in your own voice (3–5 words promising what that section delivers).',
  };
}

// =============================================================================
// 5. RETENTION LEAK ANALYZER (Exact port of yt-retention/retention.py)
// =============================================================================
function parseIsoDurationSec(iso) {
  if (!iso || typeof iso !== 'string') return 0;
  const m = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!m) return 0;
  return Number(m[1] || 0) * 3600 + Number(m[2] || 0) * 60 + Number(m[3] || 0);
}

export function analyzeRetentionSeries({ rows, durationSec = null, transcriptText = '' }) {
  if (!Array.isArray(rows) || rows.length < 6) {
    return {
      ok: false,
      error: 'Need at least 6 retention data points (position, % still watching).',
    };
  }
  const clean = rows
    .map(([x, y]) => [Number(x), Number(y)])
    .filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y))
    .sort((a, b) => a[0] - b[0]);

  if (clean.length < 6) {
    return { ok: false, error: 'Could not parse at least 6 numeric rows.' };
  }

  const maxX = Math.max(...clean.map((r) => r[0]));
  const pctAxis = maxX <= 100.5;
  const dur = durationSec && Number(durationSec) > 0 ? Number(durationSec) : null;
  const atSec = (x) => (pctAxis && dur ? (x / 100) * dur : !pctAxis ? x : null);

  const startY = clean[0][1] || 100;
  const endY = clean[clean.length - 1][1];
  const cutoff = !pctAxis ? 30 : dur ? (30 / dur) * 100 : 10;
  const openingPoints = clean.filter(([x]) => x <= cutoff);
  const hookEnd = openingPoints.length > 0 ? Math.min(...openingPoints.map(([, y]) => y)) : startY;
  const hookLeak = Math.round((startY - hookEnd) * 100) / 100;
  const hookVerdict = hookLeak < 25 ? 'healthy' : hookLeak < 40 ? 'leaking' : 'severe';

  const drops = [];
  for (let i = 1; i < clean.length; i += 1) {
    const d = clean[i - 1][1] - clean[i][1];
    const span = clean[i][0] - clean[i - 1][0] || 1;
    drops.push({ slope: d / span, from: clean[i - 1][0], to: clean[i][0], lost: d });
  }
  drops.sort((a, b) => b.slope - a.slope);

  const cues = transcriptText ? parseTranscriptCues(transcriptText) : [];
  const cliffs = drops
    .filter((d) => d.lost > 0.8)
    .slice(0, 5)
    .map((d) => {
      const sec = atSec(d.from);
      let spoken = '';
      if (sec !== null && cues.length > 0) {
        spoken = cues
          .filter((q) => q.start <= sec + 4 && q.end >= sec - 4)
          .map((q) => q.text)
          .join(' ')
          .slice(0, 140);
      }
      return {
        from: Math.round(d.from * 100) / 100,
        to: Math.round(d.to * 100) / 100,
        lost: Math.round(d.lost * 100) / 100,
        atSeconds: sec !== null ? Math.round(sec * 10) / 10 : null,
        label: sec !== null ? formatMMSS(sec) : `${Math.round(d.from)}%`,
        spoken,
      };
    });

  const midSlopes = drops.filter((d) => d.from > cutoff).map((d) => d.slope);
  const slidePerUnit =
    midSlopes.length > 0
      ? Math.round((midSlopes.reduce((a, b) => a + b, 0) / midSlopes.length) * 1000) / 1000
      : 0;

  // Single biggest leak recommendation (per yt-retention SKILL.md)
  let primaryLeak;
  if (hookLeak >= 25) {
    primaryLeak = {
      type: 'HOOK LEAK',
      severity: hookVerdict,
      headline: `You lost ${hookLeak.toFixed(1)}% in the opening (~first 30s).`,
      fix: 'Fix the first 15 seconds of the script — confirm the title promise immediately, open one curiosity loop, and remove channel intros.',
    };
  } else if (cliffs.length > 0 && cliffs[0].lost >= 3) {
    primaryLeak = {
      type: 'CLIFF',
      severity: 'leaking',
      headline: `Steepest drop: -${cliffs[0].lost.toFixed(1)}% at ${cliffs[0].label}.`,
      fix: cliffs[0].spoken
        ? `Check what happened around "${cliffs[0].spoken}". Cut dead setup, sponsor overhang, or abrupt topic switch.`
        : 'Inspect this exact timestamp — usually an un-signposted topic change, long setup, or sponsor read.',
    };
  } else if (slidePerUnit > 0.6) {
    primaryLeak = {
      type: 'SLIDE',
      severity: 'leaking',
      headline: `Steady bleed across the middle (${slidePerUnit} per unit).`,
      fix: 'Flat slide is pacing, not content. Cut filler beats in the middle instead of rewriting the whole script.',
    };
  } else {
    primaryLeak = {
      type: 'HEALTHY',
      severity: 'healthy',
      headline: `Opening loss is ${hookLeak.toFixed(1)}% and middle curve holds steady.`,
      fix: 'Retention looks solid — if views are low, the problem is packaging (title + thumbnail). Open the Title & Thumb Lab.',
    };
  }

  return {
    ok: true,
    points: clean.length,
    pctAxis,
    start: Math.round(startY * 10) / 10,
    end: Math.round(endY * 10) / 10,
    hookLeak,
    hookVerdict,
    slidePerUnit,
    cliffs,
    primaryLeak,
    series: clean.map(([x, y]) => {
      const sec = atSec(x);
      return {
        x: Math.round(x * 10) / 10,
        label: sec !== null ? formatMMSS(sec) : `${Math.round(x)}%`,
        retention: Math.round(y * 10) / 10,
        isHookZone: x <= cutoff,
      };
    }),
  };
}

export function parseRetentionCsvText(csvText) {
  const rows = [];
  const lines = String(csvText || '').replace(/\r\n/g, '\n').split('\n');
  for (const line of lines) {
    if (!line.trim()) continue;
    const parts = line.split(/[\t,;]/);
    const nums = [];
    for (const c of parts) {
      const cleaned = c.trim().replace(/%/g, '').replace(/,/g, '');
      const val = Number(cleaned);
      if (cleaned !== '' && Number.isFinite(val)) nums.push(val);
    }
    if (nums.length >= 2) rows.push([nums[0], nums[1]]);
  }
  return rows;
}

// =============================================================================
// 6. SEO QUERY TEST (Exact logic from yt-seo/SKILL.md)
// =============================================================================
export function runSeoQueryTest({ title = '', description = '', tags = [], queries = [] }) {
  const t = String(title || '').trim();
  const d = String(description || '').trim();
  const tagList = Array.isArray(tags)
    ? tags.map((x) => String(x).trim()).filter(Boolean)
    : String(tags || '')
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean);

  const lines = d.split(/\r?\n/).filter((l) => l.trim());
  const firstTwoLines = lines.slice(0, 2).join(' ');
  const tLow = t.toLowerCase();
  const introLow = firstTwoLines.toLowerCase();

  const queryList = (Array.isArray(queries) ? queries : String(queries || '').split(/\r?\n/))
    .map((q) => String(q).trim())
    .filter(Boolean)
    .slice(0, 5);

  const queryResults = queryList.map((q) => {
    const words = (q.toLowerCase().match(/[a-z0-9]{2,}/g) || []).filter((w) => !TITLE_STOP.has(w));
    const inTitle = words.filter((w) => tLow.includes(w));
    const inIntro = words.filter((w) => introLow.includes(w));
    const missingFromBoth = words.filter((w) => !tLow.includes(w) && !introLow.includes(w));
    const coverage = words.length > 0 ? Math.round(((words.length - missingFromBoth.length) / words.length) * 100) : 100;
    return {
      query: q,
      words,
      inTitle,
      inIntro,
      missingFromBoth,
      coverage,
      passed: missingFromBoth.length === 0,
    };
  });

  const hasChapters = /\b\d{1,2}:\d{2}\b/.test(d);
  const hasHashtags = /#\w+/.test(d);
  const tagOk = tagList.length <= 15;

  const issues = [];
  if (firstTwoLines.length < 45) {
    issues.push('First 2 description lines are too thin — they are the only text shown above "...more" and in search snippets.');
  }
  if (tagList.length > 15) {
    issues.push(`${tagList.length} tags configured — stop at 15 disambiguation tags (no tag walls).`);
  }
  if (!hasChapters) {
    issues.push('No timestamp chapters detected — run the Chapters Validator to add valid 00:00 chapters.');
  }
  if (!hasHashtags) {
    issues.push('No hashtags (#topic) found in description.');
  }
  const failedQueries = queryResults.filter((r) => !r.passed);
  if (failedQueries.length > 0) {
    issues.push(`${failedQueries.length} target query/queries missing words in title + first 2 lines.`);
  }

  const avgCoverage =
    queryResults.length > 0
      ? Math.round(queryResults.reduce((a, b) => a + b.coverage, 0) / queryResults.length)
      : 70;
  const score = Math.max(0, Math.min(100, avgCoverage - Math.max(0, issues.length - failedQueries.length) * 8));

  return {
    score,
    firstTwoLines,
    firstTwoChars: firstTwoLines.length,
    tagCount: tagList.length,
    tagOk,
    hasChapters,
    hasHashtags,
    queryResults,
    issues,
  };
}

// =============================================================================
// 7. VIRAL OUTLIERS (Exact port of yt-viral/swipe.py)
// =============================================================================
function median(values) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

export function analyzeViralOutliers(videos, minMultiple = 1.5) {
  const byChannel = new Map();
  for (const v of videos || []) {
    const ch = String(v.channel || 'My Channel').trim() || 'My Channel';
    if (!byChannel.has(ch)) byChannel.set(ch, []);
    byChannel.get(ch).push(v);
  }

  const outliers = [];
  const skippedThinChannels = [];
  const formulaCounts = {};

  for (const [ch, vids] of byChannel.entries()) {
    if (vids.length < 4) {
      skippedThinChannels.push({ channel: ch, count: vids.length });
      continue;
    }
    const views = vids.map((v) => Number(v.views || 0));
    const med = median(views);
    for (const v of vids) {
      const vw = Number(v.views || 0);
      const multiple = med > 0 ? Math.round((vw / med) * 100) / 100 : 0;
      const { name: formula } = classifyFormula(v.title || '');
      if (multiple >= minMultiple) {
        outliers.push({
          id: v.id || null,
          channel: ch,
          title: v.title || '',
          views: vw,
          median: Math.round(med),
          multiple,
          formula,
          url: v.url || '',
        });
        formulaCounts[formula] = (formulaCounts[formula] || 0) + 1;
      }
    }
  }

  outliers.sort((a, b) => b.multiple - a.multiple);
  const topFormulas = Object.entries(formulaCounts)
    .map(([formula, count]) => ({ formula, count }))
    .sort((a, b) => b.count - a.count);

  return {
    totalVideos: (videos || []).length,
    minMultiple,
    outliers,
    skippedThinChannels,
    topFormulas,
  };
}

// =============================================================================
// 8. COMMENT TRIAGE (Exact rules from yt-comment/SKILL.md)
// =============================================================================
const BAIT_RE = /\b(sub4sub|sub for sub|check my channel|scam|trash|garbage|stupid|idiot|clickbait|fake|worst video|hate you|bot|crypto|whatsapp|telegram)\b/i;
const CORRECTION_RE = /\b(actually|wrong|correction|mistake|typo|inaccurate|not true|you forgot|it's actually|should be|mispronounced|fact check)\b/i;
const QUESTION_RE = /(\?|\b(how do|how to|what is|what about|can you|could you|why did|why does|where can|which one|tutorial|link|part 2|next video|when will)\b)/i;

export function triageComments(comments) {
  const buckets = { questions: [], corrections: [], praise: [], bait: [] };

  for (const c of comments || []) {
    const text = String(c.text || '').trim();
    if (!text) continue;
    const item = {
      id: c.id || null,
      authorName: c.authorName || 'Viewer',
      text,
      likeCount: Number(c.likeCount || 0),
      videoTitle: c.videoTitle || '',
      isReplied: Boolean(c.isReplied),
    };
    if (BAIT_RE.test(text)) {
      buckets.bait.push({ ...item, action: 'Skip — do not reply or argue.' });
    } else if (CORRECTION_RE.test(text)) {
      buckets.corrections.push({ ...item, action: 'Verify fact; thank plainly if right.' });
    } else if (QUESTION_RE.test(text)) {
      buckets.questions.push({ ...item, action: 'Answer in first sentence (<30 words). Potential next topic.' });
    } else {
      buckets.praise.push({ ...item, action: 'Reply briefly with something specific from their note.' });
    }
  }

  // Pick ONE comment to pin: highest-liked question, else first question, else top correction
  const pinCandidate =
    [...buckets.questions].sort((a, b) => b.likeCount - a.likeCount)[0] ||
    [...buckets.corrections].sort((a, b) => b.likeCount - a.likeCount)[0] ||
    null;

  return {
    counts: {
      total: buckets.questions.length + buckets.corrections.length + buckets.praise.length + buckets.bait.length,
      questions: buckets.questions.length,
      corrections: buckets.corrections.length,
      praise: buckets.praise.length,
      bait: buckets.bait.length,
    },
    pinCandidate,
    buckets,
    replyRules: [
      'Under 30 words — answer the question in sentence one.',
      'One real question back only when genuine.',
      'Never reply to bait, however deserved.',
      'Pin the question most other viewers also have.',
    ],
  };
}

// =============================================================================
// 9. SHORTS MOMENT FINDER (yt-shorts) & DEAD-AIR EDL (yt-edit)
// =============================================================================
export function findShortsMoments(transcriptText) {
  const cues = parseTranscriptCues(transcriptText);
  if (cues.length < 4) {
    return { moments: [], error: 'Need at least 4 timestamped SRT/VTT cues to extract Short candidates.' };
  }

  const candidates = [];
  for (let i = 0; i < cues.length; i += 1) {
    const startCue = cues[i];
    // Starts cleanly (capital letter or sentence start)
    const startsClean = i === 0 || /[.!?]$/.test(cues[i - 1].text.trim()) || startCue.start - cues[i - 1].end >= 0.7;
    if (!startsClean) continue;

    for (let j = i + 2; j < cues.length; j += 1) {
      const span = cues[j].end - startCue.start;
      if (span < 20) continue;
      if (span > 55) break;

      const endsClean = /[.!?]$/.test(cues[j].text.trim());
      if (!endsClean) continue;

      const text = cues.slice(i, j + 1).map((c) => c.text).join(' ');
      const hasTurn = /\b(but|however|except|until|actually|here's why|the twist|instead|turns out|because|result)\b/i.test(text);
      const hookCheck = scoreHook(startCue.text);
      const score = Math.round(hookCheck.verdict * 0.65 + (hasTurn ? 22 : 0) + (span >= 28 && span <= 48 ? 13 : 5));

      candidates.push({
        start: Math.round(startCue.start * 10) / 10,
        end: Math.round(cues[j].end * 10) / 10,
        startLabel: formatMMSS(startCue.start),
        endLabel: formatMMSS(cues[j].end),
        durationSec: Math.round(span),
        firstLine: startCue.text,
        lastLine: cues[j].text,
        hasTurn,
        hookScore: hookCheck.verdict,
        hookBand: hookCheck.band,
        hookFormula: hookCheck.formula,
        score: Math.min(100, score),
      });
      break;
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  return {
    totalFound: candidates.length,
    moments: candidates.slice(0, 5),
    checklist: [
      'Write a NEW standalone opening line (test it in Hook Scorer).',
      'On-screen text for the first 2 seconds using different words than spoken.',
      'End on a line that loops back into the opening claim.',
    ],
  };
}

export function detectDeadAir(transcriptText, minGapSec = 0.9) {
  const cues = parseTranscriptCues(transcriptText);
  if (cues.length < 2) {
    return { cuts: [], fillers: [], error: 'Need at least 2 timestamped SRT/VTT cues.' };
  }

  const gapThreshold = Math.max(0.3, Number(minGapSec) || 0.9);
  const pauses = [];
  let savedSec = 0;

  for (let i = 1; i < cues.length; i += 1) {
    const gap = cues[i].start - cues[i - 1].end;
    if (gap >= gapThreshold) {
      pauses.push({
        type: 'DEAD_AIR',
        start: Math.round(cues[i - 1].end * 100) / 100,
        end: Math.round(cues[i].start * 100) / 100,
        label: `${formatMMSS(cues[i - 1].end)} → ${formatMMSS(cues[i].start)}`,
        durationSec: Math.round(gap * 100) / 100,
        context: `Before: "${cues[i].text.slice(0, 60)}"`,
      });
      savedSec += Math.max(0, gap - 0.25);
    }
  }

  const fillerRe = /\b(um+|uh+|er+|ah+|you know|basically|literally|sort of|kind of|i mean)\b/gi;
  const fillers = [];
  for (const c of cues) {
    const hits = c.text.match(fillerRe);
    if (hits && hits.length > 0) {
      fillers.push({
        type: 'FILLER',
        start: Math.round(c.start * 100) / 100,
        label: formatMMSS(c.start),
        hits: [...new Set(hits.map((h) => h.toLowerCase()))],
        text: c.text.slice(0, 120),
      });
    }
  }

  return {
    cueCount: cues.length,
    gapThreshold,
    totalDurationSec: Math.round(cues[cues.length - 1].end),
    pauseCount: pauses.length,
    fillerCount: fillers.length,
    estimatedSavedSec: Math.round(savedSec * 10) / 10,
    pauses: pauses.slice(0, 40),
    fillers: fillers.slice(0, 40),
  };
}

// =============================================================================
// 10. FULL CHANNEL AUDIT + WEEKLY PLAN (yt-audit + yt-plan + yt-package + yt-viral)
// =============================================================================
export async function runFullYtChannelAudit(userId, accountId) {
  const account = await prisma.youTubeAccount.findFirst({
    where: { id: accountId, userId },
  });
  if (!account) throw new AppError('YouTube account not found.', 404);

  const videos = await prisma.video.findMany({
    where: { youtubeAccountId: account.id, isDeleted: false },
    orderBy: { publishedAt: 'desc' },
    take: 100,
  });

  const comments = await prisma.comment.findMany({
    where: { video: { youtubeAccountId: account.id, isDeleted: false } },
    orderBy: { publishedAt: 'desc' },
    take: 80,
    include: { video: { select: { title: true } } },
  });

  const commentTriage = triageComments(
    comments.map((c) => ({
      id: c.id,
      authorName: c.authorName,
      text: c.text,
      likeCount: c.likeCount,
      videoTitle: c.video?.title || '',
      isReplied: c.isReplied,
    }))
  );

  // Fresh 0-video channel (be 100% honest, ZERO invented numbers)
  if (videos.length === 0) {
    return {
      account: {
        id: account.id,
        channelTitle: account.channelTitle,
        customUrl: account.customUrl,
        thumbnailUrl: account.thumbnailUrl,
        subscriberCount: Number(account.subscriberCount || 0),
        totalViews: Number(account.totalViews || 0),
        videoCount: 0,
      },
      isEmpty: true,
      biggestFix: {
        area: 'First Upload',
        headline: 'Zero synced videos — publish your first 3 anchor videos before tweaking SEO or thumbnails.',
        thisWeekAction: 'Draft 10 titles in Title & Thumb Lab, keep the top 2, score the opening 15s in Hook Scorer (>= 72), and publish your anchor video.',
        skillId: 'yt-script',
      },
      working: [
        'Clean slate: zero algorithmic drag or mixed-topic audience split.',
        'YouTube account is connected and synced — ready for automated diagnostics once uploaded.',
        'All 11 yt-skills tools are active for pre-publish title, hook, and chapter checks.',
      ],
      doNotDoYet: [
        'Do not obsess over tags, channel keywords, or daily upload streaks before you have 3 live videos with real retention data.',
        'Do not mix unrelated languages or niches on the same channel.',
      ],
      consistency: {
        status: 'NO_DATA',
        avgGapDays: null,
        maxGapDays: null,
        rhythmNote: 'No published timestamps yet.',
        timeline: [],
      },
      lastTenTitles: [],
      avgTitleScore: null,
      titleShapeWarning: null,
      outliers: analyzeViralOutliers([], 1.5),
      retentionVideos: [],
      commentTriage,
      weeklyPlan: buildWeeklyPlan({ bestDay: 'Ask analytics after 3 uploads', topVideo: null, questionTopic: null }),
    };
  }

  // Last 10 titles linted as a set (yt-audit step 1)
  const lastTen = videos.slice(0, 10);
  const lastTenTitles = lastTen.map((v) => {
    const lint = lintTitleAndThumb(v.title || '');
    return {
      id: v.id,
      videoId: v.videoId,
      title: v.title || '',
      thumbnailUrl: v.thumbnailUrl || '',
      publishedAt: v.publishedAt,
      views: Number(v.viewCount || 0),
      apv: Number(v.averageViewPercentage || 0),
      ctr: v.ctr !== null && v.ctr !== undefined ? Number(v.ctr) : null,
      durationSec: parseIsoDurationSec(v.duration),
      ...lint,
    };
  });

  const avgTitleScore = Math.round(
    lastTenTitles.reduce((acc, t) => acc + t.score, 0) / lastTenTitles.length
  );

  // Detect format repetition across last 10 titles
  const formulaFreq = {};
  for (const t of lastTenTitles) {
    formulaFreq[t.formula] = (formulaFreq[t.formula] || 0) + 1;
  }
  const topRepeatedFormula = Object.entries(formulaFreq).sort((a, b) => b[1] - a[1])[0];
  const titleShapeWarning =
    topRepeatedFormula && topRepeatedFormula[0] !== 'Unclassified' && topRepeatedFormula[1] >= 4
      ? `${topRepeatedFormula[1]} of your last ${lastTenTitles.length} titles use "${topRepeatedFormula[0]}" — format fatigue risk.`
      : topRepeatedFormula && topRepeatedFormula[0] === 'Unclassified' && topRepeatedFormula[1] >= 6
        ? `${topRepeatedFormula[1]} of your last ${lastTenTitles.length} titles match no clear hook formula — titles may read like summaries.`
        : null;

  // Upload rhythm & consistency (yt-audit step 4)
  const dated = videos
    .filter((v) => v.publishedAt)
    .map((v) => ({
      title: v.title,
      date: new Date(v.publishedAt),
      views: Number(v.viewCount || 0),
    }))
    .sort((a, b) => a.date - b.date);

  const gaps = [];
  for (let i = 1; i < dated.length; i += 1) {
    const days = Math.round(((dated[i].date - dated[i - 1].date) / 86400000) * 10) / 10;
    gaps.push(days);
  }
  const avgGapDays = gaps.length ? Math.round((gaps.reduce((a, b) => a + b, 0) / gaps.length) * 10) / 10 : null;
  const maxGapDays = gaps.length ? Math.round(Math.max(...gaps) * 10) / 10 : null;
  const daysSinceLast = dated.length
    ? Math.round(((Date.now() - dated[dated.length - 1].date.getTime()) / 86400000) * 10) / 10
    : null;

  const consistencyStatus =
    gaps.length < 2
      ? 'EARLY'
      : maxGapDays > Math.max(14, (avgGapDays || 7) * 2.5)
        ? 'SPORADIC'
        : 'STEADY';

  // Best day of week by median views
  const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const byDay = {};
  for (const d of dated) {
    const dn = dayNames[d.date.getDay()];
    if (!byDay[dn]) byDay[dn] = [];
    byDay[dn].push(d.views);
  }
  const bestDayEntry = Object.entries(byDay)
    .map(([day, arr]) => ({ day, med: median(arr), count: arr.length }))
    .sort((a, b) => b.med - a.med)[0];

  // Viral outlier scoring on own channel (yt-viral)
  const outlierResult = analyzeViralOutliers(
    videos.map((v) => ({
      id: v.id,
      channel: account.channelTitle,
      title: v.title,
      views: Number(v.viewCount || 0),
      url: `https://www.youtube.com/watch?v=${v.videoId}`,
    })),
    1.5
  );

  // Synced retention curves check (yt-retention)
  const retentionVideos = videos
    .filter((v) => Array.isArray(v.audienceWatchRatio) && v.audienceWatchRatio.length >= 6)
    .map((v) => {
      const dur = parseIsoDurationSec(v.duration);
      const rows = v.audienceWatchRatio.map((pt) => [
        Number(pt.elapsedVideoTimeRatio || 0) * 100,
        Number(pt.audienceWatchRatio || 0) * 100,
      ]);
      const analyzed = analyzeRetentionSeries({ rows, durationSec: dur || null });
      return {
        id: v.id,
        title: v.title,
        views: Number(v.viewCount || 0),
        durationSec: dur,
        hookLeak: analyzed.hookLeak,
        hookVerdict: analyzed.hookVerdict,
        primaryLeak: analyzed.primaryLeak,
      };
    })
    .sort((a, b) => (b.hookLeak || 0) - (a.hookLeak || 0));

  // Decide the ONE biggest fix (never a 20-item dump — strict yt-audit rule!)
  const worstHookVideo = retentionVideos.find((r) => r.hookLeak >= 25);
  const weakTitleCount = lastTenTitles.filter((t) => t.score < 65).length;
  // Human-First YouTube 2026 Algorithm Guardrails: detect burst flooding, deletion cooldown, & low-retention flat-slide bounce
  const recent7dUploads = dated.filter((d) => Date.now() - d.date.getTime() <= 7 * 86400000).length;
  const sameDayFlood = (() => {
    const byDay = {};
    for (const d of dated) {
      const k = d.date.toISOString().slice(0, 10);
      byDay[k] = (byDay[k] || 0) + 1;
    }
    return Math.max(0, ...Object.values(byDay));
  })();
  const lowRetentionRecent = videos.filter((v) => v.viewCount >= 5 && v.averageViewPercentage > 0 && v.averageViewPercentage < 25);

  let biggestFix;
  if (sameDayFlood >= 3) {
    biggestFix = {
      area: 'Upload Burst / Anti-Spam Throttle',
      headline: `Uploaded ${sameDayFlood} videos on a single day — YouTube throttles sibling uploads & freezes shelf tests.`,
      thisWeekAction: 'Pause uploads 48–72 hours, NEVER delete videos, then upload manually via YouTube Studio at max 1 video every 24–48 hours.',
      skillId: 'yt-plan',
    };
  } else if (lowRetentionRecent.length >= 1) {
    const worstLow = [...lowRetentionRecent].sort((a, b) => a.averageViewPercentage - b.averageViewPercentage)[0];
    biggestFix = {
      area: 'Visual & Voice Retention Collapse (<25% AVP)',
      headline: `"${worstLow.title.slice(0, 52)}" held only ${Number(worstLow.averageViewPercentage).toFixed(1)}% retention — viewers bounced early.`,
      thisWeekAction: 'Stop flat code-drawn slide graphics + robotic free TTS. Switch to rich hand-illustrated / AI-cinematic artwork (Nano Banana / Veo / Flow) + natural human voiceover and match channel country to audience.',
      skillId: 'yt-retention',
      videoId: worstLow.id,
    };
  } else if (worstHookVideo) {
    biggestFix = {
      area: 'Opening 30 Seconds (Hook Leak)',
      headline: `"${worstHookVideo.title.slice(0, 56)}" loses ${worstHookVideo.hookLeak.toFixed(1)}% in the opening.`,
      thisWeekAction: 'Open Retention Leak Lab on this video, inspect the drop point, and rewrite your next 3 video openings in Hook Scorer (>= 72 before recording).',
      skillId: 'yt-retention',
      videoId: worstHookVideo.id,
    };
  } else if (avgTitleScore < 68 || weakTitleCount >= 4) {
    biggestFix = {
      area: 'Packaging (Title + Thumbnail)',
      headline: `${weakTitleCount} of your last ${lastTenTitles.length} titles score under 65/100 (avg ${avgTitleScore}/100).`,
      thisWeekAction: 'Before uploading next, write 10 title options in Title & Thumb Lab, keep the top 2, and pair each with a 3-word non-duplicate thumbnail.',
      skillId: 'yt-package',
    };
  } else if (titleShapeWarning) {
    biggestFix = {
      area: 'Title Format Repetition',
      headline: titleShapeWarning,
      thisWeekAction: 'Pick 2 fresh formulas from the 21 Hook Formulas library for your next 3 uploads so the channel page feels varied.',
      skillId: 'yt-script',
    };
  } else if (consistencyStatus === 'SPORADIC') {
    biggestFix = {
      area: 'Upload Rhythm',
      headline: `Irregular schedule — longest gap is ${maxGapDays} days (average ${avgGapDays} days).`,
      thisWeekAction: 'Lock a sustainable 2 high-craft videos/week cadence (manual Studio upload) instead of burst-uploading.',
      skillId: 'yt-plan',
    };
  } else {
    biggestFix = {
      area: 'Double Down on Outlier Format',
      headline: outlierResult.outliers[0]
        ? `"${outlierResult.outliers[0].title.slice(0, 52)}" beat your channel median by ${outlierResult.outliers[0].multiple}x.`
        : 'Channel fundamentals look healthy — next lever is testing higher-curiosity illustrated storytelling.',
      thisWeekAction: 'Build a sequel to your top outlier with authentic voice + atmospheric visuals, uploaded manually in YouTube Studio.',
      skillId: 'yt-viral',
    };
  }

  // 3 specific things already working
  const working = [];
  if (outlierResult.outliers.length > 0) {
    const top = outlierResult.outliers[0];
    working.push(`"${top.title.slice(0, 48)}" hit ${top.multiple}× your median (${top.views.toLocaleString()} vs ${top.median.toLocaleString()} median).`);
  }
  const topApv = [...videos].filter((v) => v.averageViewPercentage > 0).sort((a, b) => b.averageViewPercentage - a.averageViewPercentage)[0];
  if (topApv) {
    working.push(`"${topApv.title.slice(0, 48)}" holds ${Number(topApv.averageViewPercentage).toFixed(1)}% average view percentage — your strongest retention template.`);
  }
  const strongTitles = lastTenTitles.filter((t) => t.score >= 78).length;
  if (strongTitles > 0) {
    working.push(`${strongTitles} of your last ${lastTenTitles.length} titles already clear 78/100 on the yt-package linter.`);
  }
  if (commentTriage.counts.questions > 0) {
    working.push(`${commentTriage.counts.questions} viewer question(s) sitting in comments — free validated topics for future videos.`);
  }
  while (working.length < 3) {
    if (consistencyStatus === 'STEADY') {
      working.push(`Steady upload cadence averaging every ${avgGapDays} days keeps the algorithm returning.`);
    } else if (videos.length >= 4) {
      working.push(`${videos.length} live videos provide enough data for median-multiple outlier analysis.`);
    } else {
      working.push('Account sync is live — every upload is tracked for retention, anti-spam pacing, and audience signals.');
    }
  }

  // What NOT to do yet (Real YouTube 2026 anti-throttle rules)
  const doNotDoYet = [
    'NEVER delete underperforming YouTube videos — deleting triggers spam cooldowns and wipes channel watch-history signals (set to Unlisted/Private only if needed).',
    'Do not bulk-upload via API or drop 2+ videos in one day on a small channel — upload manually via YouTube Studio max 2–3×/week while building trust.',
    'Do not use muted reused gameplay + free robotic TTS or flat slide decks — keep authentic game audio / natural human voice and rich illustrated/cinematic visuals.',
    'Do not repeatedly edit titles within 72 hours of publish — wait for YouTube’s initial test cycle to complete.',
  ];
  if (recent7dUploads >= 6) {
    doNotDoYet.unshift(`Cooldown alert: ${recent7dUploads} uploads in 7 days is too fast for a small channel — pause 48–72h before your next manual Studio upload.`);
  }

  const weeklyPlan = buildWeeklyPlan({
    bestDay: bestDayEntry ? `${bestDayEntry.day} (${bestDayEntry.count} upload${bestDayEntry.count > 1 ? 's' : ''}, ${Math.round(bestDayEntry.med).toLocaleString()} med. views)` : 'Your best day from Studio',
    topVideo: outlierResult.outliers[0] || videos[0],
    questionTopic: commentTriage.pinCandidate?.text || null,
  });

  return {
    account: {
      id: account.id,
      channelTitle: account.channelTitle,
      customUrl: account.customUrl,
      thumbnailUrl: account.thumbnailUrl,
      subscriberCount: Number(account.subscriberCount || 0),
      totalViews: Number(account.totalViews || 0),
      videoCount: videos.length,
    },
    isEmpty: false,
    biggestFix,
    working: working.slice(0, 3),
    doNotDoYet,
    consistency: {
      status: consistencyStatus,
      avgGapDays,
      maxGapDays,
      daysSinceLast,
      bestDay: bestDayEntry?.day || null,
      rhythmNote:
        avgGapDays === null
          ? 'Upload 2+ videos to measure rhythm.'
          : consistencyStatus === 'STEADY'
            ? `Consistent: average ${avgGapDays} days between uploads (longest gap ${maxGapDays}d).`
            : `Uneven rhythm: average ${avgGapDays} days, longest drought ${maxGapDays} days.`,
      timeline: dated.slice(-12).map((d, i) => ({
        index: i + 1,
        label: d.date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        title: d.title,
        views: d.views,
        gapDays: i === 0 ? 0 : Math.round(((d.date - dated[Math.max(0, dated.length - 12) + i - 1].date) / 86400000) * 10) / 10,
      })),
    },
    lastTenTitles,
    avgTitleScore,
    titleShapeWarning,
    outliers: outlierResult,
    retentionVideos,
    commentTriage,
    weeklyPlan,
  };
}

function buildWeeklyPlan({ bestDay, topVideo, questionTopic }) {
  const anchorTitle = topVideo?.title
    ? `Follow-up to "${topVideo.title.slice(0, 42)}..."`
    : 'Core Flagship Breakdown (Anchor Video)';
  const cheapTitle = questionTopic
    ? `Answering: "${questionTopic.slice(0, 48)}..."`
    : 'Quick Teardown / Comment Q&A Follow-Up';

  return {
    recommendedDay: bestDay,
    estimatedHours: '8–12 hrs/week',
    dropFirstRule: 'If the week goes sideways, drop the Shorts first, then the cheap follow-up. Never skip the Anchor.',
    slots: [
      {
        day: 'Anchor Day (Best Day)',
        format: 'Long-Form Anchor',
        workingTitle: anchorTitle,
        promise: 'Your highest-leverage video of the week using a scored hook (>= 72) and non-duplicate thumbnail.',
        source: topVideo ? 'Built from your top outlier format' : 'Flagship topic',
      },
      {
        day: 'Mid-Week (+3 days)',
        format: 'Cheap Follow-Up',
        workingTitle: cheapTitle,
        promise: 'Fast low-lift video answering a real viewer comment or extending an existing clip.',
        source: questionTopic ? 'Live unanswered question from comments' : 'Comment inbox / existing footage',
      },
      {
        day: 'Short 1 (+1 day)',
        format: '9:16 Short (from Anchor)',
        workingTitle: 'Anchor Hook Cut (20–55s)',
        promise: 'Self-contained opening claim + twist cut straight from the Anchor with a NEW first line.',
        source: 'Cut via Shorts Moment Finder',
      },
      {
        day: 'Short 2 (+2 days)',
        format: '9:16 Short (from Anchor)',
        workingTitle: 'Anchor Payoff / Proof Cut',
        promise: 'The strongest visual moment or stat from the Anchor ending on a loop line.',
        source: 'Cut via Shorts Moment Finder',
      },
      {
        day: 'Short 3 (+5 days)',
        format: '9:16 Short (from Anchor)',
        workingTitle: 'Anchor Mistake / Warning Cut',
        promise: 'One sharp mistake viewers make so it stands alone without watching the full video.',
        source: 'Cut via Shorts Moment Finder',
      },
    ],
  };
}

export function getHookFormulasCatalog() {
  return {
    note: HOOKS_DATA.note,
    rules: HOOKS_DATA.rules || [],
    formulas: HOOK_FORMULAS.map((f) => ({
      id: f.id,
      name: f.name,
      shape: f.shape,
      example: f.example,
      failsWhen: f.fails_when,
    })),
  };
}
