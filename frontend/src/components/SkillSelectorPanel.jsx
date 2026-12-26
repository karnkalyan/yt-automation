import { useState, useMemo, useRef, useEffect } from 'react';
import { Search, Check, ChevronsUpDown, X, Wand2, Play } from 'lucide-react';

const SKILL_CATEGORIES = [
  { id: 'ALL', label: 'All' },
  { id: 'ae_typography', label: 'After Effects Type' },
  { id: 'motion_graphics', label: 'Motion Graphics' },
  { id: 'stick_animation', label: 'Stick Animation' },
  { id: '2d_animation', label: '2D Animation' },
  { id: '3d_cartoon', label: '3D Cartoon' },
  { id: '3d_graphics', label: '3D Graphics' },
  { id: 'docs_data', label: 'Docs & Data' },
];

function inferCategory(sk) {
  if (sk.uiCategory) return sk.uiCategory;
  const id = String(sk.id || '').toLowerCase();
  if (/stick_figure|stick_story/.test(id)) return 'stick_animation';
  if (/ae_kinetic_ad|split_horizon_kinetic|tactile_paper_craft|chrome_eclipse|opuscar_swiss|swiss_editorial|claude_dan_koe|kinetic_3d_type|hf_camera_3d_captions/.test(id)) return 'ae_typography';
  if (/clay_3d_storyteller|cartoon_kit_3d|claude_zach_3d|claude_low_poly|claude_minecraft|claude_roblox|claude_sims|claude_ps2/.test(id)) return '3d_cartoon';
  if (/teardown_3d|factory_3d_sim|apple_light_3d|threejs_3d|faceless_deep_dive|faceless_night_file|what_if_animation|spotlight_noir_3d/.test(id)) return '3d_graphics';
  if (/modern_2d_character|mascot_explainer_2d|indian_mythology_puppet|opuscar_watercolor|opuscar_impasto|opuscar_ukiyoe|hf_p5_paint|inside_out|paper_atlas|viral_india_hindi|claude_kurzgesagt|flat_cartoon|tall_tale|noir_2d/.test(id)) return '2d_animation';
  if (/claude_vox|hf_vox_explainer|opuscar_satellite_briefing|tinycharts|seecode|anima_science|anatomy_isometric|newspaper|map_route|chalkboard|whiteboard|editorial_pastel|editorial_data_story|claude_graph|remotion_maps/.test(id)) return 'docs_data';
  return 'motion_graphics';
}

const CAT_BADGE_LABELS = {
  ae_typography: 'After Effects Type',
  motion_graphics: 'Motion Graphics',
  stick_animation: 'Stick Animation',
  '2d_animation': '2D Animation',
  '3d_cartoon': '3D Cartoon',
  '3d_graphics': '3D Graphics',
  docs_data: 'Docs & Data',
};

const API_ORIGIN = (import.meta.env.VITE_API_URL || '').replace(/\/api\/?$/, '');

function resolvePreviewSrc(sk) {
  if (!sk) return '';
  const rel = sk.previewUrl || `/uploads/skill-previews/${sk.id}.gif`;
  const url = /^https?:\/\//i.test(rel)
    ? rel
    : `${API_ORIGIN}${rel.startsWith('/') ? '' : '/'}${rel}`;
  return url.includes('?') ? `${url}&v=4` : `${url}?v=4`;
}

export default function SkillSelectorPanel({
  value,
  onChange,
  externalSkills = [],
  builtInSkills = [],
  liveDetection = null,
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('ALL');
  const [hoveredId, setHoveredId] = useState(null);
  const rootRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    setTimeout(() => inputRef.current?.focus(), 20);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const allSkills = useMemo(() => {
    const ext = (externalSkills || []).map((s) => ({
      ...s,
      source: 'external',
      uiCategory: inferCategory(s),
    }));
    const bi = (builtInSkills || []).map((s) => ({
      ...s,
      source: 'builtin',
      uiCategory: inferCategory(s),
    }));
    return [...ext, ...bi];
  }, [externalSkills, builtInSkills]);

  const activeSkillObj = useMemo(
    () => allSkills.find((s) => s.id === value) || null,
    [allSkills, value]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allSkills.filter((sk) => {
      if (category !== 'ALL' && sk.uiCategory !== category) return false;
      if (!q) return true;
      return (
        sk.name.toLowerCase().includes(q) ||
        (sk.shortName || '').toLowerCase().includes(q) ||
        (sk.id || '').toLowerCase().includes(q) ||
        (sk.description || '').toLowerCase().includes(q)
      );
    });
  }, [allSkills, search, category]);

  const grouped = useMemo(() => {
    if (category !== 'ALL' || search.trim()) {
      return [{ id: category, label: CAT_BADGE_LABELS[category] || 'Results', items: filtered }];
    }
    return SKILL_CATEGORIES.filter((c) => c.id !== 'ALL')
      .map((c) => ({
        id: c.id,
        label: c.label,
        items: filtered.filter((sk) => sk.uiCategory === c.id),
      }))
      .filter((g) => g.items.length > 0);
  }, [category, search, filtered]);

  const previewSkill = useMemo(() => {
    if (hoveredId) {
      const h = allSkills.find((s) => s.id === hoveredId);
      if (h) return h;
    }
    if (activeSkillObj) return activeSkillObj;
    return filtered[0] || allSkills[0] || null;
  }, [hoveredId, activeSkillObj, filtered, allSkills]);

  const isAuto = value === 'auto';

  return (
    <div ref={rootRef} className="relative">
      {/* Clean shadcn/ui Combobox Trigger */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="surface-card w-full h-10 px-3 rounded-lg bg-zinc-900 border border-zinc-700 hover:border-indigo-500/60 text-left flex items-center justify-between gap-2 transition-all focus:outline-none focus:ring-2 focus:ring-indigo-500/30 cursor-pointer"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {isAuto ? (
            <Wand2 className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
          ) : (
            <img
              src={resolvePreviewSrc(activeSkillObj)}
              alt=""
              className="w-8 h-5 rounded object-cover border border-zinc-700 shrink-0 bg-zinc-900"
              onError={(e) => { e.currentTarget.style.display = 'none'; }}
            />
          )}
          <span className="text-xs font-semibold text-zinc-100 truncate">
            {isAuto
              ? liveDetection?.skillShortName
                ? `Auto-Detect (${liveDetection.skillShortName})`
                : `Auto-Detect (${allSkills.length} skills)`
              : activeSkillObj?.name || value}
          </span>
          {!isAuto && activeSkillObj?.uiCategory && (
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-400 border border-indigo-500/30 shrink-0">
              {CAT_BADGE_LABELS[activeSkillObj.uiCategory] || 'Skill'}
            </span>
          )}
        </div>
        <ChevronsUpDown className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
      </button>

      {/* Clean shadcn/ui Command Popover with Wide Live Animated Sample Preview */}
      {open && (
        <div className="surface-popover absolute left-0 mt-1.5 z-50 w-full md:w-[660px] max-w-[92vw] rounded-xl bg-zinc-900 border border-zinc-700 shadow-2xl overflow-hidden">
          {/* Command Search Input */}
          <div className="flex items-center border-b border-zinc-800 px-3 py-1 bg-zinc-900">
            <Search className="w-3.5 h-3.5 text-indigo-400 shrink-0 mr-2" />
            <input
              ref={inputRef}
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Search ${allSkills.length} styles (e.g. After Effects, Puppet, Stick, 3D Cartoon, Hindi)...`}
              className="w-full h-8 !border-0 !shadow-none !bg-transparent text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:!ring-0"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="text-zinc-400 hover:text-zinc-200 ml-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* 8 Clear Category Tabs */}
          <div className="flex flex-wrap gap-1 px-2.5 py-2 border-b border-zinc-800/80 bg-zinc-900/40">
            {SKILL_CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategory(c.id)}
                className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors cursor-pointer ${
                  category === c.id
                    ? 'btn-primary-ink'
                    : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/70'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>

          {/* 2-Column Split: Searchable List (Left) + Live Animated Sample Preview (Right) */}
          <div className="grid grid-cols-1 md:grid-cols-12">
            {/* Scrollable List */}
            <div className="md:col-span-7 max-h-80 overflow-y-auto p-1 border-b md:border-b-0 md:border-r border-zinc-800/80">
              {/* Auto-Detect Option */}
              <button
                type="button"
                onClick={() => {
                  onChange('auto');
                  setOpen(false);
                }}
                className={`w-full px-2 py-1.5 rounded-sm text-left flex items-center justify-between gap-2 text-xs transition-colors ${
                  isAuto
                    ? 'bg-zinc-800 text-zinc-50 font-medium'
                    : 'text-zinc-300 hover:bg-zinc-900 hover:text-zinc-50'
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <Check className={`w-3.5 h-3.5 shrink-0 ${isAuto ? 'opacity-100 text-zinc-100' : 'opacity-0'}`} />
                  <span className="truncate">Auto-Detect Best Skill from Prompt</span>
                </span>
                <span className="text-[10px] text-zinc-500 shrink-0">Auto</span>
              </button>

              {grouped.map((sec) => (
                <div key={sec.id} className="mt-1 pt-1 border-t border-zinc-800/70">
                  <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                    {sec.label} ({sec.items.length})
                  </div>
                  {sec.items.map((sk) => {
                    const selected = value === sk.id;
                    const isHovered = hoveredId === sk.id;
                    return (
                      <button
                        key={sk.id}
                        type="button"
                        onMouseEnter={() => setHoveredId(sk.id)}
                        onFocus={() => setHoveredId(sk.id)}
                        onClick={() => {
                          onChange(sk.id, sk);
                          setOpen(false);
                        }}
                        className={`w-full px-2 py-1.5 rounded-sm text-left flex items-center justify-between gap-2 text-xs transition-colors ${
                          selected
                            ? 'bg-zinc-800 text-zinc-50 font-medium'
                            : isHovered
                              ? 'bg-zinc-900 text-zinc-100'
                              : 'text-zinc-300 hover:bg-zinc-900 hover:text-zinc-50'
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <Check
                            className={`w-3.5 h-3.5 shrink-0 ${
                              selected ? 'opacity-100 text-zinc-100' : 'opacity-0'
                            }`}
                          />
                          <img
                            src={resolvePreviewSrc(sk)}
                            alt=""
                            loading="lazy"
                            className="w-7 h-4 rounded-sm object-cover border border-zinc-800 shrink-0 bg-zinc-900"
                            onError={(e) => { e.currentTarget.style.display = 'none'; }}
                          />
                          <span className="truncate">{sk.name}</span>
                        </span>
                        <span className="text-[10px] text-zinc-500 shrink-0">
                          {sk.defaultAspectRatio || '16:9'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ))}

              {filtered.length === 0 && (
                <p className="px-3 py-6 text-center text-xs text-zinc-500">
                  No matching skills found.
                </p>
              )}
            </div>

            {/* Live Animated Sample Preview Pane */}
            <div className="surface-inset md:col-span-5 p-3 bg-zinc-950/60 flex flex-col justify-between gap-2.5">
              {previewSkill ? (
                <>
                  <div className="space-y-2">
                    <div className="relative rounded-lg overflow-hidden border border-zinc-800 bg-black aspect-video">
                      <img
                        key={previewSkill.id}
                        src={resolvePreviewSrc(previewSkill)}
                        alt={previewSkill.name}
                        className="w-full h-full object-cover"
                      />
                      <span className="badge-on-media absolute top-1.5 right-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[9px] font-semibold text-white">
                        <Play className="w-2.5 h-2.5 fill-current" /> Live Sample
                      </span>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-zinc-100 leading-snug">
                        {previewSkill.name}
                      </p>
                      <p className="text-[11px] text-zinc-400 mt-1 leading-relaxed line-clamp-3">
                        {previewSkill.description}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-400 border border-indigo-500/30 font-semibold">
                        {CAT_BADGE_LABELS[previewSkill.uiCategory] || 'Style'}
                      </span>
                      {(previewSkill.styleTags || []).slice(0, 3).map((t, idx) => (
                        <span
                          key={idx}
                          className="text-[10px] px-2 py-0.5 rounded-full bg-zinc-800 border border-zinc-700 text-zinc-300 font-medium"
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onChange(previewSkill.id, previewSkill);
                      setOpen(false);
                    }}
                    className="btn-primary-ink w-full h-8 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                  >
                    Use {previewSkill.shortName || previewSkill.name}
                  </button>
                </>
              ) : (
                <div className="h-full flex items-center justify-center text-xs text-zinc-500">
                  Hover any skill to preview its animation sample.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
