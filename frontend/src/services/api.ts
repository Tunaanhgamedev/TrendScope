export interface SparkPoint {
  date: string;
  value: number;
}

export interface TrendBreakdown {
  components: {
    G: number | null;
    I: number | null;
    P: number | null;
    M: number | null;
  };
  score: number | null;
  rating_code?: string;
  rating_label: string;
  rating_action: string;
  missing_components: string[];
  partial_data: boolean;
}

export interface KeywordTrendItem {
  keyword_id: number;
  keyword: string;
  category: string;
  language: string;
  market_code: string;
  growth_percent: number | null;
  is_breakout: boolean;
  raw_growth_label: string | null;
  top_index: number | null;
  sparkline: SparkPoint[];
  series_comparison_group: string | null;
  trend: TrendBreakdown;
  niches: { id: number; name: string; slug: string }[];
  is_saved?: boolean;
  related_keywords?: { keyword_id: number; keyword: string; language: string }[];
}

export interface QuotaSummary {
  quota_day_pt: string;
  search: {
    used: number;
    limit: number;
    remaining: number;
    ratio: number;
    level: 'ok' | 'warn70' | 'warn90' | 'exhausted';
    reserve_buffer: number;
    background_jobs_paused: boolean;
  };
  general: {
    used: number;
    limit: number;
    remaining: number;
    ratio: number;
    level: string;
  };
  markets: {
    market_code: string;
    name: string;
    allocation: number;
    used: number;
  }[];
  reset_at_pt: string;
  reset_at_local: string;
  local_timezone: string;
}

export interface VideoItem {
  video_id: string;
  channel_id: string;
  channel_title: string;
  title: string;
  description: string;
  thumbnail_url: string;
  published_at: string;
  duration_iso: string;
  duration_seconds: number;
  duration_label: string;
  aspect_hint: string;
  confirmed_format: 'unconfirmed' | 'confirmed_shorts' | 'confirmed_long';
  view_count: number | null;
  like_count: number | null;
  comment_count: number | null;
  market_code: string;
  source_mode: string;
  youtube_url: string;
}

export interface ChannelItem {
  channel_id: string;
  title: string;
  handle: string;
  description: string;
  thumbnail_url: string;
  banner_url: string;
  subscriber_count: number | null;
  hidden_subscriber_count: boolean;
  subscriber_label: string;
  view_count: number | null;
  video_count: number | null;
  country: string | null;
  evaluation_checklist: Record<string, any>;
  is_verified_leader: boolean;
  source_mode: string;
  youtube_url: string;
  featured_video?: VideoItem | null;
}

export interface NicheItem {
  id: number;
  name: string;
  slug: string;
  level: number;
  level_label: string;
  description: string;
  market_code: string;
  source_type: string;
  feasibility_scores: Record<string, number>;
  feasibility_total: number;
  search_attraction?: number | null;
  position_x: number;
  position_y: number;
  is_collapsed: boolean;
  keywords: {
    keyword_id: number;
    keyword: string;
    market_code: string;
    localized_query?: string;
    is_breakout?: boolean;
    growth_percent?: number | null;
    top_index?: number | null;
    sparkline?: SparkPoint[];
    trend?: TrendBreakdown | null;
  }[];
  breadcrumb?: { id: number; name: string; slug: string; level: number }[];
  children?: NicheItem[];
  quadrant?: { code: string; label: string; hint: string };
  ideas?: VideoIdeaItem[];
  is_saved?: boolean;
}

export interface SavedRecord {
  id: number;
  item_type: 'channel' | 'keyword' | 'niche' | 'video';
  item_id: string;
  label: string;
  subtitle: string;
  market_code: string;
  research_status: string;
  decision_label: string;
  collection: string;
  metadata: Record<string, any>;
  created_at: string | null;
}

export interface VideoIdeaItem {
  id: number;
  niche_id: number | null;
  niche_name?: string | null;
  title: string;
  format_type: 'long' | 'shorts';
  target_market: string;
  hook_angle: string;
  outline: string;
  source_inspiration: string;
  priority: number;
  status: 'draft' | 'scripted' | 'producing' | 'published';
  created_at?: string | null;
}

export interface AppSettingsData {
  youtube_api_key_masked: string;
  youtube_api_key_configured: boolean;
  youtube_api_key_source: string;
  youtube_terms_accepted: boolean;
  data_mode: 'demo' | 'live';
  demo_fallback_enabled: boolean;
  approved_analytics_mode: boolean;
  ai_assistant_enabled: boolean;
  ollama_base_url: string;
  ollama_model: string;
  active_market: string;
  active_timeframe: string;
  us_display_timezone: string;
  search_quota_daily_limit: number;
  general_quota_daily_limit: number;
  youtube_cache_ttl_days: number;
  theme: 'dark' | 'light';
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const resp = await fetch(url, {
    headers:
      init?.body instanceof FormData
        ? undefined
        : { 'Content-Type': 'application/json', ...(init?.headers || {}) },
    ...init,
  });
  if (!resp.ok) {
    let message = `Lỗi HTTP ${resp.status}`;
    try {
      const err = await resp.json();
      message = err.detail || err.message || message;
    } catch {
      // ignore json parse error
    }
    throw new Error(message);
  }
  return resp.json() as Promise<T>;
}

export const api = {
  getDashboard: (market: string, timeframe: string, dataMode: string) =>
    request<any>(`/api/dashboard?market=${market}&timeframe=${timeframe}&data_mode=${dataMode}`),

  getTrends: (params: Record<string, string>) => {
    const qs = new URLSearchParams(params).toString();
    return request<{
      market_code: string;
      data_mode: string;
      categories: string[];
      total: number;
      items: KeywordTrendItem[];
    }>(`/api/trends?${qs}`);
  },

  previewTrendsCsv: (files: File[], csvType: string) => {
    const fd = new FormData();
    files.forEach((f) => fd.append('files', f));
    if (csvType && csvType !== 'auto') fd.append('csv_type', csvType);
    return request<{ files: any[] }>('/api/trends/preview', { method: 'POST', body: fd });
  },

  importTrendsCsv: (
    files: File[],
    marketCode: string,
    timeframe: string,
    csvType: string,
    switchToLive = true
  ) => {
    const fd = new FormData();
    files.forEach((f) => fd.append('files', f));
    fd.append('market_code', marketCode);
    fd.append('timeframe', timeframe);
    if (csvType && csvType !== 'auto') fd.append('csv_type', csvType);
    fd.append('switch_to_live', String(switchToLive));
    return request<any>('/api/trends/import', { method: 'POST', body: fd });
  },

  listTrendImports: (market: string, dataMode: string) =>
    request<{ imports: any[] }>(`/api/trends/imports?market=${market}&data_mode=${dataMode}`),

  deleteTrendImport: (id: number) =>
    request<any>(`/api/trends/imports/${id}`, { method: 'DELETE' }),

  getKeywords: (market: string, q: string, dataMode: string) =>
    request<{
      items: KeywordTrendItem[];
      categories: string[];
      saved_filters: any[];
      recent_history: { keyword_id: number; keyword: string; market_code: string }[];
    }>(`/api/keywords?market=${market}&q=${encodeURIComponent(q)}&data_mode=${dataMode}`),

  saveKeywordFilter: (payload: any) =>
    request<{ saved_filters: any[] }>('/api/keywords/saved-filters', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  clearKeywordHistory: (market: string) =>
    request<any>(`/api/keywords/history?market=${market}`, { method: 'DELETE' }),

  getKeywordDetail: (id: number, market: string, dataMode: string) =>
    request<KeywordTrendItem>(`/api/keywords/${id}?market=${market}&data_mode=${dataMode}`),

  compareKeywords: (keywordIds: number[], marketCode: string, dataMode: string) =>
    request<any>('/api/keywords/compare', {
      method: 'POST',
      body: JSON.stringify({
        keyword_ids: keywordIds,
        market_code: marketCode,
        data_mode: dataMode,
      }),
    }),

  compareMarkets: (params: Record<string, string>) =>
    request<any>(`/api/markets/compare?${new URLSearchParams(params).toString()}`),

  getNiches: (market?: string) =>
    request<{ domains: NicheItem[]; items: NicheItem[]; criteria: any[] }>(
      `/api/niches${market ? `?market=${market}` : ''}`
    ),

  getNicheTree: (market: string, domainSlug?: string) =>
    request<{
      market_code: string;
      domains: { id: number; name: string; slug: string }[];
      nodes: NicheItem[];
      edges: { id: number; source: number; target: number; relation_type: string }[];
    }>(
      `/api/niches/tree?market=${market}${domainSlug ? `&domain_slug=${encodeURIComponent(domainSlug)}` : ''}`
    ),

  getNicheDetail: (id: number, market: string, dataMode: string) =>
    request<NicheItem>(`/api/niches/${id}?market=${market}&data_mode=${dataMode}`),

  createNiche: (payload: any) =>
    request<NicheItem>('/api/niches', { method: 'POST', body: JSON.stringify(payload) }),

  updateNiche: (id: number, payload: any) =>
    request<NicheItem>(`/api/niches/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),

  deleteNiche: (id: number) => request<any>(`/api/niches/${id}`, { method: 'DELETE' }),

  createNicheEdge: (parentId: number, childId: number, relationType = 'hierarchy') =>
    request<any>('/api/niches/edges', {
      method: 'POST',
      body: JSON.stringify({
        parent_niche_id: parentId,
        child_niche_id: childId,
        relation_type: relationType,
      }),
    }),

  deleteNicheEdge: (edgeId: number) =>
    request<any>(`/api/niches/edges/${edgeId}`, { method: 'DELETE' }),

  linkKeywordToNiche: (nicheId: number, keywordText: string, marketCode: string) =>
    request<any>(`/api/niches/${nicheId}/keywords`, {
      method: 'POST',
      body: JSON.stringify({ keyword_text: keywordText, market_code: marketCode }),
    }),

  saveFeasibility: (nicheId: number, payload: any) =>
    request<any>(`/api/niches/${nicheId}/feasibility`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  getFeasibilityMatrix: (market: string, dataMode: string) =>
    request<any>(`/api/niches/feasibility-matrix?market=${market}&data_mode=${dataMode}`),

  searchYouTube: (params: Record<string, string>) =>
    request<{
      query: string;
      market_code: string;
      source_mode: string;
      cached: boolean;
      warning?: string;
      message: string;
      videos: VideoItem[];
      channels: ChannelItem[];
    }>(`/api/youtube/search?${new URLSearchParams(params).toString()}`),

  setVideoFormat: (videoId: string, confirmedFormat: string) =>
    request<VideoItem>(`/api/youtube/videos/${videoId}/format`, {
      method: 'PATCH',
      body: JSON.stringify({ confirmed_format: confirmedFormat }),
    }),

  listChannels: (params: Record<string, string>) =>
    request<{ items: ChannelItem[] }>(`/api/youtube/channels?${new URLSearchParams(params).toString()}`),

  resolveChannel: (q: string, dataMode: string) =>
    request<{ channel: ChannelItem; uploads: VideoItem[] }>(
      `/api/youtube/channels/resolve?q=${encodeURIComponent(q)}&data_mode=${dataMode}`
    ),

  getChannelDetail: (channelId: string, dataMode: string) =>
    request<{
      channel: ChannelItem;
      uploads: VideoItem[];
      is_saved: boolean;
      notes: any[];
    }>(`/api/youtube/channels/${encodeURIComponent(channelId)}?data_mode=${dataMode}`),

  saveChannelEvaluation: (channelId: string, payload: any) =>
    request<any>(`/api/youtube/channels/${encodeURIComponent(channelId)}/evaluation`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  getSavedItems: (params: Record<string, string>) =>
    request<{ items: SavedRecord[]; collections: string[]; total: number }>(
      `/api/saved-items?${new URLSearchParams(params).toString()}`
    ),

  saveItem: (payload: any) =>
    request<{ item: SavedRecord; created: boolean }>('/api/saved-items', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateSavedItem: (id: number, payload: any) =>
    request<SavedRecord>(`/api/saved-items/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteSavedItem: (id: number) =>
    request<any>(`/api/saved-items/${id}`, { method: 'DELETE' }),

  saveNote: (payload: any) =>
    request<any>('/api/notes', { method: 'POST', body: JSON.stringify(payload) }),

  getIdeas: (params: Record<string, string>) =>
    request<{ items: VideoIdeaItem[]; total: number }>(
      `/api/ideas?${new URLSearchParams(params).toString()}`
    ),

  createIdea: (payload: any) =>
    request<VideoIdeaItem>('/api/ideas', { method: 'POST', body: JSON.stringify(payload) }),

  updateIdea: (id: number, payload: any) =>
    request<VideoIdeaItem>(`/api/ideas/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteIdea: (id: number) =>
    request<any>(`/api/ideas/${id}`, { method: 'DELETE' }),

  suggestWithOllama: (payload: any) =>
    request<any>('/api/ai/suggest-ideas', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getQuota: () => request<QuotaSummary>('/api/quota'),

  getSettings: () => request<AppSettingsData>('/api/settings'),

  updateSettings: (payload: Partial<AppSettingsData>) =>
    request<AppSettingsData>('/api/settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  connectYouTubeKey: (apiKey: string, consent: boolean) =>
    request<AppSettingsData>('/api/settings/youtube-key', {
      method: 'POST',
      body: JSON.stringify({ api_key: apiKey, consent }),
    }),

  disconnectYouTubeKey: () =>
    request<{ cleared: any; settings: AppSettingsData }>('/api/settings/youtube-disconnect', {
      method: 'POST',
    }),

  purgeExpiredCache: () => request<any>('/api/cache/purge', { method: 'POST' }),

  restoreBackupJson: (file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    return request<any>('/api/backup/import', { method: 'POST', body: fd });
  },
};
