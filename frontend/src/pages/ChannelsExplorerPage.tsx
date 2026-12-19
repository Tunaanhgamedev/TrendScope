import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Search,
  User,
} from 'lucide-react';
import { api, ChannelItem, VideoItem } from '../services/api';
import { MARKET_META, useAppContext } from '../context/AppContext';

export const ChannelsExplorerPage: React.FC = () => {
  const { market, dataMode } = useAppContext();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQ = searchParams.get('q') || '';

  const [queryInput, setQueryInput] = useState(initialQ);
  const [tab, setTab] = useState<'candidates' | 'verified'>('candidates');
  const [candidates, setCandidates] = useState<
    { channel: ChannelItem; video: VideoItem | null }[]
  >([]);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const navigate = useNavigate();

  const loadChannels = async (q: string, onlyVerified: boolean) => {
    setLoading(true);
    try {
      // Direct @handle / URL lookup (PLAN.md §6.1 Cách 3 & PDF p.16)
      if (
        q.startsWith('@') ||
        q.includes('youtube.com/') ||
        (q.startsWith('UC') && q.length >= 16)
      ) {
        const resolved = await api.resolveChannel(q, dataMode);
        navigate(`/channels/${encodeURIComponent(resolved.channel.channel_id)}`);
        return;
      }

      if (q.trim() && !onlyVerified) {
        const res = await api.searchYouTube({
          q: q.trim(),
          market,
          published_range: '30d',
          data_mode: dataMode,
        });
        const chanMap = new Map((res.channels || []).map((c) => [c.channel_id, c]));
        const pairs = (res.videos || []).map((v) => ({
          channel:
            chanMap.get(v.channel_id) ||
            ({
              channel_id: v.channel_id,
              title: v.channel_title,
              handle: '',
              subscriber_label: '—',
              hidden_subscriber_count: false,
              is_verified_leader: false,
            } as ChannelItem),
          video: v,
        }));
        setCandidates(pairs);
        setMessage(res.message || '');
      } else {
        const res = await api.listChannels({
          data_mode: dataMode,
          ...(onlyVerified ? { verified_only: 'true' } : {}),
        });
        setCandidates(
          (res.items || []).map((c) => ({
            channel: c,
            video: c.featured_video || null,
          }))
        );
        setMessage(
          onlyVerified
            ? 'Danh sách kênh bạn đã tự xác minh có dấu hiệu thành công lặp lại.'
            : `Danh sách kênh ứng viên trong không gian ${
                dataMode === 'demo' ? 'Dữ liệu mẫu' : MARKET_META[market].name
              }.`
        );
      }
    } catch (err: any) {
      setMessage(err.message || 'Không tìm thấy kênh phù hợp.');
      setCandidates([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadChannels(searchParams.get('q') || '', tab === 'verified');
  }, [market, dataMode, searchParams, tab]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = queryInput.trim();
    setSearchParams(q ? { q } : {});
    loadChannels(q, tab === 'verified');
  };

  return (
    <div className="space-y-5">
      {/* Header (PDF p.16) */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-content">Khám phá kênh</h1>
          <p className="mt-0.5 text-xs text-content-muted">
            Tìm kênh từ video nổi bật trong ngách hoặc dán trực tiếp @handle / URL kênh YouTube
          </p>
        </div>

        <a
          href="https://studio.youtube.com"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-card px-3.5 py-2 text-xs font-semibold text-content hover:border-primary/40"
        >
          Studio Research <ExternalLink className="h-3.5 w-3.5 text-primary" />
        </a>
      </div>

      {/* Search & Filter Card */}
      <div className="rounded-2xl border border-line bg-card p-4 space-y-3">
        <form onSubmit={handleSubmit} className="flex flex-wrap gap-2">
          <div className="relative flex-1 min-w-[240px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-content-muted" />
            <input
              type="text"
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder="Nhập chủ đề (vd: AI Cat Story) hoặc dán @whiskertalesai / URL kênh..."
              className="w-full rounded-xl border border-line bg-elevated py-2 pl-9 pr-3 text-xs text-content placeholder:text-content-muted focus:border-primary focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="cursor-pointer rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-primary-hover"
          >
            {loading ? 'Đang tải...' : 'Tìm kênh'}
          </button>
        </form>

        <div className="flex items-center justify-between gap-3 text-xs">
          <div className="inline-flex rounded-xl border border-line bg-elevated p-1">
            <button
              type="button"
              onClick={() => setTab('candidates')}
              className={`cursor-pointer rounded-lg px-3 py-1 font-semibold ${
                tab === 'candidates' ? 'bg-primary text-white' : 'text-content-muted'
              }`}
            >
              Chọn kênh từ video
            </button>
            <button
              type="button"
              onClick={() => setTab('verified')}
              className={`cursor-pointer rounded-lg px-3 py-1 font-semibold ${
                tab === 'verified' ? 'bg-primary text-white' : 'text-content-muted'
              }`}
            >
              Kênh đã xác minh
            </button>
          </div>
          <span className="text-content-muted">{message}</span>
        </div>
      </div>

      {/* Candidate Channel Cards paired with Featured Video (PDF p.16) */}
      {candidates.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-card p-10 text-center text-xs text-content-muted">
          Chưa có kênh nào khớp truy vấn hiện tại.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {candidates.map(({ channel, video }, idx) => (
            <article
              key={`${channel.channel_id}-${video?.video_id || idx}`}
              className="flex flex-col justify-between rounded-2xl border border-line bg-card p-4 transition-colors hover:border-primary/45"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => navigate(`/channels/${encodeURIComponent(channel.channel_id)}`)}
                    className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold text-primary hover:underline truncate"
                  >
                    <User className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{channel.title}</span>
                    <ArrowRight className="h-3 w-3 shrink-0" />
                  </button>
                  {channel.is_verified_leader && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-positive">
                      <CheckCircle2 className="h-3 w-3" /> Đã xác minh
                    </span>
                  )}
                </div>

                {video && (
                  <div className="space-y-2">
                    <div className="relative aspect-video overflow-hidden rounded-xl bg-elevated">
                      <img
                        src={video.thumbnail_url}
                        alt={video.title}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                      <span className="absolute bottom-2 right-2 rounded bg-black/80 px-1.5 py-0.5 font-mono text-[10px] text-white">
                        {video.duration_label}
                      </span>
                    </div>
                    <p className="line-clamp-2 text-xs font-semibold text-content">{video.title}</p>
                    <p className="text-[11px] text-content-muted">
                      {video.view_count?.toLocaleString('vi-VN') ?? '—'} lượt xem ·{' '}
                      {video.published_at ? video.published_at.slice(0, 10) : '—'}
                    </p>
                  </div>
                )}

                <p className="text-[11px] text-content-muted">
                  Người đăng ký: <strong className="text-content">{channel.subscriber_label}</strong>
                  {channel.country ? ` · Quốc gia: ${channel.country}` : ''}
                </p>
              </div>

              <button
                type="button"
                onClick={() => navigate(`/channels/${encodeURIComponent(channel.channel_id)}`)}
                className="mt-4 w-full cursor-pointer rounded-xl border border-line bg-elevated py-2 text-xs font-semibold text-content transition-colors hover:border-primary hover:bg-primary hover:text-white"
              >
                Xem hồ sơ kênh
              </button>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
