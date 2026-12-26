import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { motion } from 'framer-motion';
import {
  CheckCircle2,
  XCircle,
  Search,
  Sparkles,
  Trash2,
  TrendingUp,
  AlertTriangle,
  Wand2,
  Zap,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
} from 'recharts';
import { api } from '../services/api';
import { useTheme } from '../context/ThemeContext';
import { MotionSection } from './ui/MotionSection';

const PILLAR_COLORS = {
  GOOD: '#10b981',
  WARN: '#f59e0b',
  CRITICAL: '#f43f5e',
};

const KW_BADGE = {
  RANKING: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  OPPORTUNITY: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  DEAD: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
};

export default function VideoSeoScorecard({
  videoId,
  scorecard,
  onApplyPart,
  onLoadSuggestion,
  onRefreshVideo,
  onAutoFixAll,
  autoFixingAll,
}) {
  const { theme } = useTheme();
  const isLight = theme === 'light';
  const [auditing, setAuditing] = useState(false);
  const [aiAudit, setAiAudit] = useState(null);
  const [auditErr, setAuditErr] = useState('');
  const [auditNotice, setAuditNotice] = useState('');
  const [cleaningDead, setCleaningDead] = useState(false);
  const [fixingCheckId, setFixingCheckId] = useState(null);

  const ringRef = useRef(null);
  const scoreNumRef = useRef(null);

  const overallScore = scorecard?.overallScore ?? 0;
  const circumference = 2 * Math.PI * 44;

  // GSAP smooth animated score ring & counter
  useEffect(() => {
    if (!scorecard) return;
    const targetOffset = circumference - (overallScore / 100) * circumference;

    if (ringRef.current) {
      gsap.to(ringRef.current, {
        strokeDashoffset: targetOffset,
        duration: 0.9,
        ease: 'power3.out',
      });
    }

    if (scoreNumRef.current) {
      const counter = { val: Number(scoreNumRef.current.textContent) || 0 };
      gsap.to(counter, {
        val: overallScore,
        duration: 0.9,
        ease: 'power3.out',
        onUpdate: () => {
          if (scoreNumRef.current) {
            scoreNumRef.current.textContent = String(Math.round(counter.val));
          }
        },
      });
    }
  }, [overallScore, circumference, scorecard]);

  if (!scorecard) return null;

  const {
    performanceScore,
    grade,
    pillars,
    checklist,
    keywordSummary,
    keywordAnalysis,
    failingSeoChecks = [],
  } = scorecard;

  const displayedKeywords =
    aiAudit?.auditedExistingKeywords?.length > 0
      ? aiAudit.auditedExistingKeywords
      : keywordAnalysis || [];

  const rankingCount = displayedKeywords.filter((k) => k.status === 'RANKING').length;
  const opportunityCount = displayedKeywords.filter((k) => k.status === 'OPPORTUNITY').length;
  const deadCount = displayedKeywords.filter((k) => k.status === 'DEAD').length;

  const ringColor =
    overallScore >= 85
      ? '#10b981'
      : overallScore >= 60
        ? '#f59e0b'
        : '#f43f5e';

  const handleRunDeepKeywordAudit = async () => {
    setAuditing(true);
    setAuditErr('');
    setAuditNotice('');
    try {
      const res = await api.runKeywordAudit(videoId);
      setAiAudit(res.aiKeywordAudit);
      setAuditNotice('Kashtrix Deep Keyword & Dead-Tag Audit completed.');
    } catch (err) {
      setAuditErr(err.message);
    } finally {
      setAuditing(false);
    }
  };

  const handleReplaceDeadKeywordsLive = async () => {
    setCleaningDead(true);
    setAuditErr('');
    setAuditNotice('');
    try {
      let nextTags = [];
      if (aiAudit?.winningTagsSet?.length > 0) {
        nextTags = aiAudit.winningTagsSet;
      } else {
        nextTags = displayedKeywords
          .filter((k) => k.status !== 'DEAD')
          .map((k) => k.keyword);
      }
      await onApplyPart('tags', nextTags);
      setAuditNotice('Dead keywords replaced and updated live on YouTube!');
    } catch (err) {
      setAuditErr(err.message);
    } finally {
      setCleaningDead(false);
    }
  };

  const handleAutoFixSingleCheck = async (checkId) => {
    setFixingCheckId(checkId);
    setAuditErr('');
    setAuditNotice('');
    try {
      const res = await api.fixChecklistItem(videoId, checkId);
      setAuditNotice(res.message);
      if (onRefreshVideo) await onRefreshVideo();
    } catch (err) {
      setAuditErr(err.message);
    } finally {
      setFixingCheckId(null);
    }
  };

  return (
    <MotionSection className="bg-zinc-900 border border-zinc-800 rounded-xl p-5 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-widest font-bold text-red-400 mb-1">
            <Sparkles className="w-3 h-3" />
            Kashtrix - YT Automation Intelligence
          </div>
          <h3 className="text-base font-bold flex items-center gap-2 text-white">
            <TrendingUp className="w-5 h-5 text-emerald-400" />
            Real-Time SEO Scorecard & Keyword Engine
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Live per-part health detection, ranking vs dead keywords analysis & 1-click auto-repair
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {failingSeoChecks.length > 0 && onAutoFixAll && (
            <button
              type="button"
              onClick={onAutoFixAll}
              disabled={autoFixingAll || fixingCheckId !== null}
              className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold px-3.5 py-2 rounded-lg transition-colors"
            >
              <Zap className={`w-3.5 h-3.5 ${autoFixingAll ? 'animate-pulse' : ''}`} />
              {autoFixingAll
                ? 'Fixing Checks...'
                : `Fix ${failingSeoChecks.length} Issue${failingSeoChecks.length > 1 ? 's' : ''}`}
            </button>
          )}

          <button
            type="button"
            onClick={handleRunDeepKeywordAudit}
            disabled={auditing}
            className="btn-primary-ink inline-flex items-center gap-1.5 disabled:opacity-50 text-xs font-semibold px-3.5 py-2 rounded-lg transition-colors"
          >
            <Search className={`w-3.5 h-3.5 ${auditing ? 'animate-spin' : ''}`} />
            {auditing ? 'Auditing Keywords...' : 'Keyword Audit'}
          </button>
        </div>
      </div>

      {auditNotice && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {auditNotice}
        </div>
      )}

      {auditErr && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
          {auditErr}
        </div>
      )}

      {/* GSAP Score Ring + 6-Pillar BarChart */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-center">
        <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-5 flex items-center gap-5">
          <div className="relative w-28 h-28 shrink-0">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
              <circle
                cx="50"
                cy="50"
                r="44"
                stroke={isLight ? '#e2e8f0' : '#1e293b'}
                strokeWidth="9"
                fill="none"
              />
              <circle
                ref={ringRef}
                cx="50"
                cy="50"
                r="44"
                stroke={ringColor}
                strokeWidth="9"
                fill="none"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={circumference}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span ref={scoreNumRef} className="text-2xl font-extrabold text-white">
                0
              </span>
              <span className="text-[10px] text-slate-400 uppercase">/ 100 · {grade}</span>
            </div>
          </div>

          <div className="space-y-2 text-xs flex-1">
            <div className="flex items-center justify-between pb-1.5 border-b border-slate-800">
              <span className="text-sky-300 font-semibold">Audience Traction</span>
              <span className="font-bold text-sky-400">
                {performanceScore !== undefined ? `${performanceScore}/100` : '—'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-emerald-300 font-semibold">Ranking Keywords</span>
              <span className="font-bold text-emerald-400">{rankingCount}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-amber-300 font-semibold">Opportunities</span>
              <span className="font-bold text-amber-400">{opportunityCount}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-rose-300 font-semibold">Dead Keywords</span>
              <span className="font-bold text-rose-400">{deadCount}</span>
            </div>
            <p className="text-[11px] text-slate-400 pt-1 border-t border-slate-800">
              {keywordSummary.total} total tags ({keywordSummary.totalTagChars}/500 chars)
            </p>
          </div>
        </div>

        <div className="lg:col-span-2 bg-slate-950/70 border border-slate-800 rounded-2xl p-4">
          <p className="text-xs font-semibold text-slate-300 mb-2">
            6-Pillar Health Breakdown (% of Target)
          </p>
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={pillars} layout="vertical" margin={{ left: 10, right: 20 }}>
                <XAxis
                  type="number"
                  domain={[0, 100]}
                  unit="%"
                  tick={{ fill: isLight ? '#475569' : '#94a3b8', fontSize: 11 }}
                />
                <YAxis
                  type="category"
                  dataKey="label"
                  width={115}
                  tick={{ fill: isLight ? '#1e293b' : '#e2e8f0', fontSize: 11 }}
                />
                <Tooltip
                  formatter={(val, _name, props) => [
                    `${props.payload.score}/${props.payload.maxScore} (${val}%) — ${props.payload.detail}`,
                    props.payload.label,
                  ]}
                  contentStyle={{
                    backgroundColor: isLight ? '#ffffff' : '#0f172a',
                    borderColor: isLight ? '#cbd5e1' : '#334155',
                    color: isLight ? '#0f172a' : '#f8fafc',
                    borderRadius: 10,
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="pct" radius={[0, 6, 6, 0]}>
                  {pillars.map((p) => (
                    <Cell key={p.key} fill={PILLAR_COLORS[p.status] || '#64748b'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Auto-Detect & Per-Item Auto-Fix Optimization Checklist */}
      <div>
        <div className="flex items-center justify-between mb-2.5">
          <h4 className="text-xs font-bold uppercase text-slate-400">
            Kashtrix Video Optimization Checklist (Auto-Detect & Fix)
          </h4>
          <span className="text-[11px] text-slate-400">
            {checklist.filter((c) => c.passed).length}/{checklist.length} Healthy
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
          {checklist.map((item, idx) => {
            const canAutoFix = !item.passed && ['title', 'description', 'tags'].includes(item.part);
            return (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: idx * 0.03 }}
                className={`p-3 rounded-xl border flex items-center justify-between gap-2 transition-colors ${
                  item.passed
                    ? 'bg-emerald-500/5 border-emerald-500/20 text-slate-200'
                    : 'bg-rose-500/10 border-rose-500/30 text-rose-100'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  {item.passed ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : (
                    <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                  )}
                  <span className="leading-snug">{item.label}</span>
                </div>

                {canAutoFix && (
                  <button
                    type="button"
                    onClick={() => handleAutoFixSingleCheck(item.id)}
                    disabled={fixingCheckId !== null || autoFixingAll}
                    className="inline-flex items-center gap-1 text-[10px] font-bold bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white px-2.5 py-1 rounded-lg shrink-0"
                  >
                    <Wand2
                      className={`w-3 h-3 ${fixingCheckId === item.id ? 'animate-spin' : ''}`}
                    />
                    {fixingCheckId === item.id ? 'Fixing...' : 'Auto-Fix'}
                  </button>
                )}
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* Keyword Ranking & Dead Keywords Table */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h4 className="text-xs font-bold uppercase text-slate-300 flex items-center gap-2">
            Keyword Intelligence Breakdown ({displayedKeywords.length})
            {deadCount > 0 && (
              <span className="inline-flex items-center gap-1 text-[11px] bg-rose-500/15 text-rose-300 border border-rose-500/30 px-2 py-0.5 rounded-full">
                <AlertTriangle className="w-3 h-3" /> {deadCount} Dead Keyword(s)
              </span>
            )}
          </h4>

          {(deadCount > 0 || aiAudit?.winningTagsSet?.length > 0) && (
            <button
              type="button"
              onClick={handleReplaceDeadKeywordsLive}
              disabled={cleaningDead}
              className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold px-3.5 py-2 rounded-xl"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {cleaningDead
                ? 'Updating Tags on YouTube...'
                : aiAudit?.winningTagsSet?.length > 0
                  ? 'Replace Dead Keywords with 15 Winning Tags'
                  : `Remove ${deadCount} Dead Keywords Live`}
            </button>
          )}
        </div>

        {displayedKeywords.length === 0 ? (
          <p className="text-xs text-slate-400 bg-slate-950/60 p-4 rounded-xl border border-slate-800">
            No tags configured yet. Click "Auto-Fix" or "Deep Keyword & Dead-Tag Audit" to generate
            15 ranking keywords.
          </p>
        ) : (
          <div className="overflow-x-auto border border-slate-800 rounded-xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950 text-slate-400 uppercase border-b border-slate-800">
                <tr>
                  <th className="py-2.5 px-3">Keyword / Tag</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">Score</th>
                  <th className="py-2.5 px-3">Vol / Comp</th>
                  <th className="py-2.5 px-3">Diagnostic Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 bg-slate-950/40">
                {displayedKeywords.map((kw, idx) => (
                  <tr key={idx} className="hover:bg-slate-800/30 transition-colors">
                    <td className="py-2.5 px-3 font-semibold text-slate-100">{kw.keyword}</td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                          KW_BADGE[kw.status] || KW_BADGE.OPPORTUNITY
                        }`}
                      >
                        {kw.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-2">
                        <div className="w-16 h-2 bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-500"
                            style={{
                              width: `${kw.score}%`,
                              backgroundColor:
                                kw.score >= 70
                                  ? '#10b981'
                                  : kw.score >= 45
                                    ? '#f59e0b'
                                    : '#f43f5e',
                            }}
                          />
                        </div>
                        <span className="font-bold">{kw.score}</span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-slate-300">
                      {kw.searchVolume} / {kw.competition}
                    </td>
                    <td className="py-2.5 px-3 text-slate-400">{kw.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* AI Replacement Keywords + Per-Part Live Apply */}
      {aiAudit && (
        <div className="space-y-4 pt-3 border-t border-slate-800">
          {aiAudit.replacementKeywords?.length > 0 && (
            <div>
              <h4 className="text-xs font-bold uppercase text-emerald-300 mb-2 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                Top 10 High-Volume, Low-Competition Replacement Keywords
              </h4>
              <div className="flex flex-wrap gap-2">
                {aiAudit.replacementKeywords.map((rk, i) => (
                  <div
                    key={i}
                    title={rk.reason}
                    className="px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-xs flex items-center gap-2"
                  >
                    <span className="font-semibold text-emerald-200">{rk.keyword}</span>
                    <span className="text-[10px] font-bold bg-emerald-500/20 text-emerald-300 px-1.5 py-0.5 rounded">
                      {rk.score}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            {aiAudit.recommendedTitle && (
              <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 flex flex-col justify-between gap-2">
                <div>
                  <p className="font-bold text-purple-300 mb-1">Recommended Title</p>
                  <p className="text-slate-200">{aiAudit.recommendedTitle}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onLoadSuggestion('title', aiAudit.recommendedTitle);
                    onApplyPart('title', aiAudit.recommendedTitle);
                  }}
                  className="w-full bg-purple-600 hover:bg-purple-500 text-white font-semibold py-1.5 rounded-lg"
                >
                  Update Title Only on YouTube
                </button>
              </div>
            )}

            {aiAudit.recommendedDescription && (
              <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 flex flex-col justify-between gap-2">
                <div>
                  <p className="font-bold text-sky-300 mb-1">Recommended SEO Description</p>
                  <p className="text-slate-400 line-clamp-3">{aiAudit.recommendedDescription}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onLoadSuggestion('description', aiAudit.recommendedDescription);
                    onApplyPart('description', aiAudit.recommendedDescription);
                  }}
                  className="w-full bg-sky-600 hover:bg-sky-500 text-white font-semibold py-1.5 rounded-lg"
                >
                  Update Description Only on YouTube
                </button>
              </div>
            )}

            {aiAudit.winningTagsSet?.length > 0 && (
              <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 flex flex-col justify-between gap-2">
                <div>
                  <p className="font-bold text-emerald-300 mb-1">
                    15 Winning Tags (Zero Dead Keywords)
                  </p>
                  <p className="text-slate-400 line-clamp-3">
                    {aiAudit.winningTagsSet.join(', ')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onLoadSuggestion('tags', aiAudit.winningTagsSet.join(', '));
                    onApplyPart('tags', aiAudit.winningTagsSet);
                  }}
                  className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-semibold py-1.5 rounded-lg"
                >
                  Update Tags Only on YouTube
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </MotionSection>
  );
}
