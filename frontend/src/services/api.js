const API_BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');

export function getAuthToken() {
  return localStorage.getItem('yt_growth_token') || '';
}

export function setAuthToken(token) {
  if (token) {
    localStorage.setItem('yt_growth_token', token);
  } else {
    localStorage.removeItem('yt_growth_token');
  }
}

export function getGoogleLoginUrl(linkToCurrentUser = false) {
  const base = `${API_BASE}/auth/google`;

  if (linkToCurrentUser) {
    const token = getAuthToken();
    if (token) return `${base}?linkToken=${encodeURIComponent(token)}`;
  }
  return base;
}

async function request(path, options = {}) {
  const token = getAuthToken();
  const isFormData = options.body instanceof FormData;

  const headers = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    body: isFormData
      ? options.body
      : options.body !== undefined
        ? JSON.stringify(options.body)
        : undefined,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || data.details || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  // Auth
  getAuthSetupStatus: () => request('/auth/setup-status'),
  loginWithEmail: (payload) => request('/auth/login', { method: 'POST', body: payload }),
  registerWithEmail: (payload) => request('/auth/register', { method: 'POST', body: payload }),
  changePassword: (payload) => request('/auth/change-password', { method: 'POST', body: payload }),
  getMe: () => request('/auth/me'),
  rotateMcpKey: () => request('/auth/mcp-key/rotate', { method: 'POST' }),

  // Admin Panel & Dynamic Platform Integrations
  getAdminIntegrations: () => request('/admin/integrations'),
  saveAdminIntegration: (provider, payload) =>
    request(`/admin/integrations/${encodeURIComponent(provider)}`, { method: 'PUT', body: payload }),
  resetAdminIntegration: (provider) =>
    request(`/admin/integrations/${encodeURIComponent(provider)}`, { method: 'DELETE' }),
  listAdminUsers: () => request('/admin/users'),
  createAdminUser: (payload) =>
    request('/admin/users', { method: 'POST', body: payload }),
  verifyAdminUser: (id, isVerified = true) =>
    request(`/admin/users/${id}/verify`, { method: 'PATCH', body: { isVerified } }),
  updateAdminUserRole: (id, role) =>
    request(`/admin/users/${id}/role`, { method: 'PATCH', body: { role } }),

  // Channels
  listChannels: () => request('/channels'),
  getChannelOverview: (accountId) => request(`/channels/${accountId}/overview`),
  syncChannel: (accountId, maxVideos = 150) =>
    request(`/channels/${accountId}/sync`, { method: 'POST', body: { maxVideos } }),
  enableReportingJob: (accountId) =>
    request(`/channels/${accountId}/reporting-job`, { method: 'POST' }),
  getChannelBranding: (accountId) => request(`/channels/${accountId}/branding`),
  optimizeChannelBranding: (accountId) =>
    request(`/channels/${accountId}/branding/ai-optimize`, { method: 'POST' }),
  updateChannelBranding: (accountId, payload) =>
    request(`/channels/${accountId}/branding`, { method: 'PUT', body: payload }),
  generateChannelBanner: (accountId, payload) =>
    request(`/channels/${accountId}/banner/generate`, { method: 'POST', body: payload }),
  applyChannelBanner: (accountId, publicUrl) =>
    request(`/channels/${accountId}/banner/apply`, {
      method: 'POST',
      body: { publicUrl },
    }),
  uploadCustomBanner: (accountId, file) => {
    const fd = new FormData();
    fd.append('thumbnail', file);
    return request(`/channels/${accountId}/banner/upload`, { method: 'POST', body: fd });
  },
  suggestChannelTopics: (accountId, payload = {}) =>
    request(`/channels/${accountId}/topic-suggestions`, { method: 'POST', body: payload }),
  generateScript: (accountId, payload) =>
    request(`/channels/${accountId}/script-generator`, { method: 'POST', body: payload }),

  // Videos
  listVideos: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    ).toString();
    return request(`/videos${qs ? `?${qs}` : ''}`);
  },
  getVideoDetail: (id) => request(`/videos/${id}`),
  updateVideo: (id, payload) => request(`/videos/${id}`, { method: 'PUT', body: payload }),
  swapThumbnail: (id, file) => {
    const fd = new FormData();
    fd.append('thumbnail', file);
    return request(`/videos/${id}/thumbnail`, { method: 'POST', body: fd });
  },
  overrideMetrics: (id, payload) =>
    request(`/videos/${id}/metrics`, { method: 'PATCH', body: payload }),
  deleteVideo: (id) => request(`/videos/${id}`, { method: 'DELETE' }),

  // Diagnostics & AI Optimizer
  getDiagnostics: (accountId) => request(`/diagnostics/${accountId}`),
  runDiagnostics: (accountId) => request(`/diagnostics/${accountId}/run`, { method: 'POST' }),
  runChannelRevival: (accountId) =>
    request(`/diagnostics/${accountId}/channel-revival`, { method: 'POST' }),
  applyRevivalPlan: (accountId, actions) =>
    request(`/diagnostics/${accountId}/apply-revival`, {
      method: 'POST',
      body: { actions },
    }),
  fixAllStuckVideos: (accountId) =>
    request(`/diagnostics/${accountId}/fix-all-stuck`, { method: 'POST' }),
  importStudioCsv: (accountId, file) => {
    const fd = new FormData();
    fd.append('file', file);
    return request(`/diagnostics/${accountId}/import-csv`, { method: 'POST', body: fd });
  },
  generateAiOptimization: (videoId) =>
    request(`/diagnostics/videos/${videoId}/optimize`, { method: 'POST' }),
  applyAiOptimization: (videoId, payload) =>
    request(`/diagnostics/videos/${videoId}/apply`, { method: 'POST', body: payload }),
  oneClickFixVideo: (videoId) =>
    request(`/diagnostics/videos/${videoId}/one-click-fix`, {
      method: 'POST',
    }),
  runKeywordAudit: (videoId) =>
    request(`/diagnostics/videos/${videoId}/keyword-audit`, {
      method: 'POST',
    }),
  fixChecklistItem: (videoId, checkId) =>
    request(`/diagnostics/videos/${videoId}/fix-check`, {
      method: 'POST',
      body: { checkId },
    }),
  generateThumbnail: (videoId, payload = {}) =>
    request(`/diagnostics/videos/${videoId}/generate-thumbnail`, {
      method: 'POST',
      body: { ...payload, applyToYouTube: false },
    }),
  applyGeneratedThumbnail: (videoId, publicUrl) =>
    request(`/diagnostics/videos/${videoId}/apply-generated-thumbnail`, {
      method: 'POST',
      body: { publicUrl },
    }),

  // Comments
  listComments: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    ).toString();
    return request(`/comments${qs ? `?${qs}` : ''}`);
  },
  replyToComment: (id, text) =>
    request(`/comments/${id}/reply`, { method: 'POST', body: { text } }),
  draftAiReply: (id, tone) =>
    request(`/comments/${id}/ai-draft`, { method: 'POST', body: { tone } }),
  syncVideoComments: (videoId) =>
    request(`/comments/sync/${videoId}`, { method: 'POST' }),

  // Automation & Scheduled Uploads
  listRules: (accountId) =>
    request(`/automation/rules${accountId ? `?accountId=${accountId}` : ''}`),
  createRule: (payload) => request('/automation/rules', { method: 'POST', body: payload }),
  updateRule: (id, payload) => request(`/automation/rules/${id}`, { method: 'PUT', body: payload }),
  deleteRule: (id) => request(`/automation/rules/${id}`, { method: 'DELETE' }),
  runRuleNow: (id) => request(`/automation/rules/${id}/run`, { method: 'POST' }),

  listUploadJobs: (accountId) =>
    request(`/automation/uploads${accountId ? `?accountId=${accountId}` : ''}`),
  createUploadJob: (formData) =>
    request('/automation/uploads', { method: 'POST', body: formData }),
  deleteUploadJob: (id) => request(`/automation/uploads/${id}`, { method: 'DELETE' }),
  processUploadQueue: (accountId) =>
    request('/automation/uploads/process', { method: 'POST', body: { accountId } }),

  // FFmpeg Auto-Shorts Studio & Dynamic Motion Skills + Background Render Queue
  listMotionSkills: () => request('/shorts/skills'),
  getSkillMasterPrompt: (skillId) =>
    request(`/shorts/skills/${encodeURIComponent(skillId)}/master-prompt`),
  enhanceSkillPrompt: (payload) =>
    request('/shorts/enhance-prompt', { method: 'POST', body: payload }),
  detectMotionSkill: (payload) =>
    request('/shorts/detect-skill', { method: 'POST', body: payload }),
  listMotionJobs: () => request('/shorts/motion-jobs'),
  getMotionJob: (jobId) => request(`/shorts/motion-jobs/${jobId}`),
  retryMotionJob: (jobId) =>
    request(`/shorts/motion-jobs/${jobId}/retry`, { method: 'POST' }),
  deleteMotionJob: (jobId) => request(`/shorts/motion-jobs/${jobId}`, { method: 'DELETE' }),
  renderShortWithFfmpeg: (formData) =>
    request('/shorts/render', { method: 'POST', body: formData }),
  clipYouTubeUrlMultiShorts: (payload) =>
    request('/shorts/clip-url', { method: 'POST', body: payload }),
  renderMotionGraphics: (payload) =>
    request('/shorts/motion-graphics', { method: 'POST', body: payload }),
  approveAndUploadShort: (payload) =>
    request('/shorts/upload', { method: 'POST', body: payload }),
  getShortProcessingStatus: (accountId, youtubeVideoId) =>
    request(`/shorts/status/${accountId}/${youtubeVideoId}`),

  // Unified Multi-Platform Social Hub (Facebook, Instagram, TikTok)
  getSocialOverview: () => request('/social/overview'),
  getPlatformOverview: (platform, accountId) =>
    request(`/social/platform/${platform}/overview${accountId ? `?accountId=${accountId}` : ''}`),
  getSocialPostDetail: (id) => request(`/social/posts/${id}`),
  optimizeSocialPost: (id) => request(`/social/posts/${id}/optimize`, { method: 'POST' }),
  replySocialComment: (id, text) =>
    request(`/social/comments/${id}/reply`, { method: 'POST', body: { text } }),
  draftSocialCommentReply: (id) =>
    request(`/social/comments/${id}/ai-draft`, { method: 'POST' }),
  listSocialConversations: (platform, accountId) => {
    const qs = new URLSearchParams(
      Object.entries({ platform, accountId }).filter(([, v]) => v)
    ).toString();
    return request(`/social/conversations${qs ? `?${qs}` : ''}`);
  },
  getConversationMessages: (id) => request(`/social/conversations/${id}/messages`),
  sendSocialChatReply: (id, text) =>
    request(`/social/conversations/${id}/send`, { method: 'POST', body: { text } }),
  draftSocialChatReply: (id) =>
    request(`/social/conversations/${id}/ai-draft`, { method: 'POST' }),
  syncSocialAccountChats: (id) =>
    request(`/social/accounts/${id}/sync-chats`, { method: 'POST' }),
  getMetaAuthUrl: () => request('/social/auth/meta'),
  getTikTokAuthUrl: () => request('/social/auth/tiktok'),
  connectManualSocial: (payload) =>
    request('/social/accounts/manual', { method: 'POST', body: payload }),
  disconnectSocial: (id) => request(`/social/accounts/${id}`, { method: 'DELETE' }),
  syncSocialAccount: (id) => request(`/social/accounts/${id}/sync`, { method: 'POST' }),
  auditSocialAccount: (id) => request(`/social/accounts/${id}/audit`, { method: 'POST' }),
  bulkOptimizeSocialAccount: (id, payload = {}) =>
    request(`/social/accounts/${id}/bulk-optimize`, { method: 'POST', body: payload }),
  suggestSocialTopics: (id, payload = {}) =>
    request(`/social/accounts/${id}/topic-suggestions`, { method: 'POST', body: payload }),
  generateSocialScript: (id, payload) =>
    request(`/social/accounts/${id}/script`, { method: 'POST', body: payload }),
  createCrossPost: (payload) => request('/social/posts', { method: 'POST', body: payload }),
  updateSocialPost: (id, payload) =>
    request(`/social/posts/${id}`, { method: 'PUT', body: payload }),
  aiAdaptCrossPlatform: (payload) =>
    request('/social/ai-adapt', { method: 'POST', body: payload }),

  // Executive Reports & Cross-Platform Change Tracker (Date Range + Multi-Platform + Channel Filter!)
  getReportsOverview: (params = {}) => {
    if (typeof params === 'string') {
      return request(`/reports/overview?platform=${encodeURIComponent(params)}`);
    }
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    ).toString();
    return request(`/reports/overview${qs ? `?${qs}` : ''}`);
  },

  // Script Lab CRUD
  listScripts: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    ).toString();
    return request(`/scripts${qs ? `?${qs}` : ''}`);
  },
  getScript: (id) => request(`/scripts/${id}`),
  createScript: (payload) => request('/scripts', { method: 'POST', body: payload }),
  updateScript: (id, payload) => request(`/scripts/${id}`, { method: 'PATCH', body: payload }),
  duplicateScript: (id) => request(`/scripts/${id}/duplicate`, { method: 'POST' }),
  deleteScript: (id) => request(`/scripts/${id}`, { method: 'DELETE' }),

  // Live MCP Catalog
  getMcpCatalog: () => request('/mcp/catalog'),

  // Media Gallery (All generated videos, shorts, thumbnails, banners & uploaded images)
  listMedia: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    ).toString();
    return request(`/media${qs ? `?${qs}` : ''}`);
  },
  deleteMedia: (relPath) =>
    request('/media', { method: 'DELETE', body: { relPath } }),
  generateMediaSeo: (payload) =>
    request('/media/seo-suggestions', { method: 'POST', body: payload }),

  // Full-Featured Video Editor Studio (/editor)
  listEditorProjects: () => request('/editor/projects'),
  createEditorProject: (payload) => request('/editor/projects', { method: 'POST', body: payload }),
  createSampleEditorProject: (templateId = 'kinetic_typography_ae') =>
    request('/editor/projects/sample-motion', { method: 'POST', body: { templateId } }),
  getEditorProject: (id) => request(`/editor/projects/${id}`),
  updateEditorProject: (id, payload) =>
    request(`/editor/projects/${id}`, { method: 'PATCH', body: payload }),
  duplicateEditorProject: (id) =>
    request(`/editor/projects/${id}/duplicate`, { method: 'POST' }),
  deleteEditorProject: (id) => request(`/editor/projects/${id}`, { method: 'DELETE' }),
  uploadEditorMedia: (projectId, formData) =>
    request(`/editor/projects/${projectId}/media`, { method: 'POST', body: formData, isFormData: true }),
  listEditorMedia: (projectId) =>
    request(`/editor/media${projectId ? `?projectId=${encodeURIComponent(projectId)}` : ''}`),
  listEditorLibraryMedia: (projectId) =>
    request(`/editor/library-media${projectId ? `?projectId=${encodeURIComponent(projectId)}` : ''}`),
  importEditorLibraryMedia: (projectId, payload) =>
    request(`/editor/projects/${projectId}/import-library`, { method: 'POST', body: payload }),
  deleteEditorMedia: (assetId) => request(`/editor/media/${assetId}`, { method: 'DELETE' }),
  analyzeEditorMedia: (assetId) => request(`/editor/media/${assetId}/analyze`, { method: 'POST' }),
  listEditorSfx: () => request('/editor/sfx'),
  listEditorStylePresets: () => request('/editor/style-presets'),
  enhanceEditorPrompt: (projectId, prompt, stylePresetId = '') =>
    request(`/editor/projects/${projectId}/enhance-prompt`, { method: 'POST', body: { prompt, stylePresetId } }),
  runAiAutoEdit: (projectId, prompt, stylePresetId = '') =>
    request(`/editor/projects/${projectId}/ai-edit`, { method: 'POST', body: { prompt, stylePresetId } }),
  generateEditorAutoCaptions: (projectId) =>
    request(`/editor/projects/${projectId}/auto-captions`, { method: 'POST' }),
  startEditorRender: (projectId, opts = {}) =>
    request(`/editor/projects/${projectId}/render`, { method: 'POST', body: opts }),
  getEditorRenderStatus: (jobId) => request(`/editor/renders/${jobId}`),

  // Smart Scheduled Uploader & AI Metadata Auto-Fill (/upload)
  autoFillUploadMetadata: (payloadOrFormData, isFormData = false) =>
    request('/uploads/auto-fill', { method: 'POST', body: payloadOrFormData, isFormData }),
  createScheduledUploads: (payloadOrFormData, isFormData = false) =>
    request('/uploads/schedule', { method: 'POST', body: payloadOrFormData, isFormData }),
  listScheduledUploads: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    ).toString();
    return request(`/uploads/scheduled${qs ? `?${qs}` : ''}`);
  },
  updateScheduledUpload: (id, payload) =>
    request(`/uploads/scheduled/${id}`, { method: 'PATCH', body: payload }),
  publishScheduledUploadNow: (id) =>
    request(`/uploads/scheduled/${id}/publish-now`, { method: 'POST' }),
  cancelScheduledUpload: (id) =>
    request(`/uploads/scheduled/${id}/cancel`, { method: 'POST' }),
  deleteScheduledUpload: (id) => request(`/uploads/scheduled/${id}`, { method: 'DELETE' }),
  processDueScheduledUploads: () =>
    request('/uploads/scheduled/process-due', { method: 'POST' }),

  // YT Skills Suite (11 installed yt-* skills: audit, package, script, seo, retention, viral, plan, comment, chapters, shorts, edit)
  getYtSkillsCatalog: () => request('/yt-skills/catalog'),
  runYtChannelAudit: (accountId) => request(`/yt-skills/audit/${accountId}`),
  lintYtTitle: (payload) => request('/yt-skills/title-lint', { method: 'POST', body: payload }),
  scoreYtHook: (payload) => request('/yt-skills/hook-score', { method: 'POST', body: payload }),
  runYtSeoTest: (payload) => request('/yt-skills/seo-test', { method: 'POST', body: payload }),
  analyzeYtRetention: (payload) =>
    request('/yt-skills/retention-analyze', { method: 'POST', body: payload }),
  generateYtChapters: (payload) =>
    request('/yt-skills/chapters', { method: 'POST', body: payload }),
  triageYtComments: (payload) =>
    request('/yt-skills/comment-triage', { method: 'POST', body: payload }),
  analyzeYtViralOutliers: (payload) =>
    request('/yt-skills/viral-swipe', { method: 'POST', body: payload }),
  findYtShortsMoments: (payload) =>
    request('/yt-skills/shorts-finder', { method: 'POST', body: payload }),
  detectYtDeadAir: (payload) =>
    request('/yt-skills/dead-air', { method: 'POST', body: payload }),
};
