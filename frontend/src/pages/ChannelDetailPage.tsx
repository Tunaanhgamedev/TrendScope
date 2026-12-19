import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  Lightbulb,
  Save,
  X,
} from 'lucide-react';
import { api, ChannelItem, VideoItem } from '../services/api';
import { useAppContext } from '../context/AppContext';

export const ChannelDetailPage: React.FC = () => {
  const { channelId } = useParams<{ channelId: string }>();
  const { market, dataMode, dataVersion, bumpDataVersion } = useAppContext();

  const [channel, setChannel] = useState<ChannelItem | null>(null);
  const [uploads, setUploads] = useState<VideoItem[]>([]);
  const [isSaved, setIsSaved] = useState(false);
  const [formatFilter, setFormatFilter] = useState<'all' | 'confirmed_shorts' | 'confirmed_long'>(
    'all'
  );

  // 6-field Research Notes (PLAN.md §5.7 — editable on same screen!)
  const [noteForm, setNoteForm] = useState({
    audience_note: '',
    storytelling_note: '',
    hook_note: '',
    visual_style_note: '',
    learnable_points: '',
    differentiation_idea: '',
    freeform_body: '',
  });
  const [noteSavedMsg, setNoteSavedMsg] = useState<string | null>(null);

  // 30-day Channel Evaluation Modal (PDF p.18)
  const [evalOpen, setEvalOpen] = useState(false);
  const [evalForm, setEvalForm] = useState({
    same_niche_recent_month: true,
    three_breakout_videos: true,
    multi_week_consistency: true,
    repeatable_series: true,
    learnable_with_current_resources: false,
    differentiation_potential: false,
    one_off_event_dependency: 'low',
    evidence_note: '',
    collection_name: 'Kể chuyện bằng hình ảnh',
    research_status: 'reviewing',
    review_date: '',
  });

  const navigate = useNavigate();

  useEffect(() => {
    if (!evalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setEvalOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [evalOpen]);

  useEffect(() => {
    if (!channelId) return;
    api
      .getChannelDetail(channelId, dataMode)
      .then((res) => {
        setChannel(res.channel);
        setUploads(res.uploads || []);
        setIsSaved(res.is_saved);
        if (res.notes && res.notes.length > 0) {
          const n = res.notes[0];
          setNoteForm({
            audience_note: n.audience_note || '',
            storytelling_note: n.storytelling_note || '',
            hook_note: n.hook_note || '',
            visual_style_note: n.visual_style_note || '',
            learnable_points: n.learnable_points || '',
            differentiation_idea: n.differentiation_idea || '',
            freeform_body: n.freeform_body || '',
          });
        }
        if (
          res.channel.evaluation_checklist &&
          Object.keys(res.channel.evaluation_checklist).length > 0
        ) {
          setEvalForm((prev) => ({ ...prev, ...res.channel.evaluation_checklist }));
        }
      })
      .catch(() => undefined);
  }, [channelId, dataMode, dataVersion]);

  if (!channel) {
    return (
      <div className="rounded-2xl border border-line bg-card p-8 text-center text-xs text-content-muted">
        Đang tải hồ sơ kênh...
      </div>
    );
  }

  const filteredUploads =
    formatFilter === 'all'
      ? uploads
      : uploads.filter((u) => u.confirmed_format === formatFilter);

  const handleSaveChannelBookmark = async () => {
    await api.saveItem({
      item_type: 'channel',
      item_id: channel.channel_id,
      label: channel.title,
      subtitle: `${channel.handle || channel.channel_id} · ${channel.subscriber_label}`,
      market_code: channel.country || market,
      research_status: channel.is_verified_leader ? 'verified' : 'reviewing',
      decision_label: channel.is_verified_leader ? 'Đã xác minh' : 'Đang xem',
    });
    setIsSaved(true);
    bumpDataVersion();
  };

  const handleSaveNotes = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.saveNote({
      target_type: 'channel',
      target_id: channel.channel_id,
      title: `Ghi chú nghiên cứu · ${channel.title}`,
      ...noteForm,
    });
    await handleSaveChannelBookmark();
    setNoteSavedMsg('Đã lưu kênh và ghi chú nghiên cứu 6 mục vào Không gian cá nhân.');
    setTimeout(() => setNoteSavedMsg(null), 3500);
  };

  const handleSaveEvaluation = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.saveChannelEvaluation(channel.channel_id, evalForm);
    setEvalOpen(false);
    bumpDataVersion();
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => navigate('/channels')}
          className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-content-muted hover:text-primary"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Danh sách kênh
        </button>

        <a
          href="https://studio.youtube.com"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-card px-3 py-1.5 text-xs font-semibold text-content hover:border-primary/40"
        >
          Studio Research <ExternalLink className="h-3.5 w-3.5 text-primary" />
        </a>
      </div>

      {/* Channel Profile Hero Card (PDF p.17 & PLAN.md §5.7) */}
      <section className="overflow-hidden rounded-2xl border border-line bg-card">
        {channel.banner_url && (
          <div className="h-32 w-full overflow-hidden bg-elevated">
            <img
              src={channel.banner_url}
              alt={`Banner ${channel.title}`}
              className="h-full w-full object-cover opacity-85"
            />
          </div>
        )}

        <div className="p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full border border-line bg-primary/20 text-base font-bold text-primary">
                {channel.thumbnail_url ? (
                  <img
                    src={channel.thumbnail_url}
                    alt={channel.title}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  channel.title.slice(0, 2).toUpperCase()
                )}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-xl font-bold text-content">{channel.title}</h1>
                  {channel.is_verified_leader && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-positive">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Đã xác minh lặp lại
                    </span>
                  )}
                </div>
                <p className="text-xs text-content-muted">
                  {channel.handle || channel.channel_id}
                  {channel.country ? ` · Quốc gia khai báo: ${channel.country}` : ''}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleSaveChannelBookmark}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold ${
                  isSaved
                    ? 'border-primary/50 bg-primary/15 text-primary'
                    : 'border-line bg-elevated text-content hover:border-primary/40'
                }`}
              >
                <Bookmark className="h-3.5 w-3.5" />
                {isSaved ? 'Đã theo dõi' : 'Lưu kênh'}
              </button>

              <button
                type="button"
                onClick={() => setEvalOpen(true)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-primary-hover"
              >
                <ClipboardCheck className="h-4 w-4" />
                Đánh giá 30 ngày
              </button>

              <a
                href={channel.youtube_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-elevated px-3.5 py-2 text-xs font-medium text-content-muted hover:text-content"
              >
                Mở trên YouTube <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>

          {/* 3 Public Metrics (Handles hiddenSubscriberCount safely for T08!) */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl bg-elevated/70 p-3.5">
              <span className="text-[11px] text-content-muted">Người đăng ký</span>
              <p className="mt-1 text-lg font-bold text-content">{channel.subscriber_label}</p>
            </div>
            <div className="rounded-xl bg-elevated/70 p-3.5">
              <span className="text-[11px] text-content-muted">Lượt xem công khai</span>
              <p className="mt-1 text-lg font-bold text-content">
                {channel.view_count !== null
                  ? channel.view_count.toLocaleString('vi-VN')
                  : '—'}
              </p>
            </div>
            <div className="rounded-xl bg-elevated/70 p-3.5">
              <span className="text-[11px] text-content-muted">Video công khai</span>
              <p className="mt-1 text-lg font-bold text-content">
                {channel.video_count !== null
                  ? channel.video_count.toLocaleString('vi-VN')
                  : uploads.length}
              </p>
            </div>
          </div>

          {/* Research Loop shortcuts (PDF p.17) */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => navigate('/ideas')}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-primary/15 px-3.5 py-2 text-xs font-semibold text-primary hover:bg-primary hover:text-white transition-colors"
            >
              <Lightbulb className="h-3.5 w-3.5" /> + Thêm ý tưởng từ kênh này
            </button>

            <button
              type="button"
              onClick={() => navigate('/channels')}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-line bg-elevated px-3.5 py-2 text-xs font-semibold text-content hover:border-primary/40"
            >
              Kênh khác trong ngách <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* Recent Uploads Grid (playlistItems.list + batched videos.list) */}
      <section className="rounded-2xl border border-line bg-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-content">
              Video gần đây ({filteredUploads.length})
            </h2>
            <p className="text-[11px] text-content-muted">
              Tìm dấu hiệu ít nhất 3 video nổi bật lặp lại ở tối thiểu 2 tuần khác nhau
            </p>
          </div>

          <div className="inline-flex rounded-xl border border-line bg-elevated p-1 text-xs">
            {(
              [
                ['all', 'Tất cả'],
                ['confirmed_shorts', 'Shorts'],
                ['confirmed_long', 'Video dài'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setFormatFilter(k)}
                className={`cursor-pointer rounded-lg px-2.5 py-1 font-semibold ${
                  formatFilter === k ? 'bg-primary text-white' : 'text-content-muted'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {filteredUploads.map((u) => (
            <div
              key={u.video_id}
              className="overflow-hidden rounded-xl border border-line bg-elevated/50"
            >
              <div className="relative aspect-video bg-elevated">
                <img
                  src={u.thumbnail_url}
                  alt={u.title}
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
                <span className="absolute bottom-1.5 right-1.5 rounded bg-black/80 px-1.5 py-0.5 font-mono text-[10px] text-white">
                  {u.duration_label}
                </span>
              </div>
              <div className="p-3 space-y-1.5 text-xs">
                <p className="line-clamp-2 font-semibold text-content">{u.title}</p>
                <p className="text-[11px] text-content-muted">
                  {u.view_count?.toLocaleString('vi-VN') ?? '—'} lượt xem ·{' '}
                  {u.published_at ? u.published_at.slice(0, 10) : '—'}
                </p>
                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={() =>
                      navigate(`/channels?q=${encodeURIComponent(u.title.split(' ').slice(0, 3).join(' '))}`)
                    }
                    className="cursor-pointer text-[11px] font-semibold text-primary hover:underline"
                  >
                    Tìm kênh cùng chủ đề →
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 6-Field Channel Research Notes on the SAME Screen (PLAN.md §5.7 & §19.2) */}
      <form
        onSubmit={handleSaveNotes}
        className="rounded-2xl border border-line bg-card p-6 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-content">Ghi chú nghiên cứu kênh chuyên sâu</h2>
            <p className="text-xs text-content-muted">
              Lưu kênh và phân tích công thức sản xuất ngay trên cùng màn hình
            </p>
          </div>
          <button
            type="submit"
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-primary-hover"
          >
            <Save className="h-3.5 w-3.5" /> Lưu kênh & ghi chú
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {[
            ['audience_note', '1. Đối tượng khán giả dự kiến'],
            ['storytelling_note', '2. Cấu trúc & cách kể chuyện'],
            ['hook_note', '3. Cách mở đầu video (3–15 giây đầu)'],
            ['visual_style_note', '4. Phong cách hình ảnh & âm thanh'],
            ['learnable_points', '5. Điểm có thể học hỏi bằng nguồn lực hiện có'],
            ['differentiation_idea', '6. Ý tưởng tạo hướng đi khác biệt'],
          ].map(([field, label]) => (
            <div key={field}>
              <label className="block text-xs font-semibold text-content">{label}</label>
              <textarea
                rows={2}
                value={(noteForm as any)[field]}
                onChange={(e) =>
                  setNoteForm((prev) => ({ ...prev, [field]: e.target.value }))
                }
                className="mt-1 w-full rounded-xl border border-line bg-elevated px-3 py-2 text-xs text-content focus:border-primary focus:outline-none"
              />
            </div>
          ))}
        </div>

        <div>
          <label className="block text-xs font-semibold text-content">
            Ghi chú tổng hợp & liên kết video bằng chứng
          </label>
          <textarea
            rows={2}
            value={noteForm.freeform_body}
            onChange={(e) => setNoteForm((prev) => ({ ...prev, freeform_body: e.target.value }))}
            placeholder="Ghi nhận Outlier Score quan sát được trên YouTube Studio và ít nhất 3 tập nổi bật..."
            className="mt-1 w-full rounded-xl border border-line bg-elevated px-3 py-2 text-xs text-content focus:border-primary focus:outline-none"
          />
        </div>

        {noteSavedMsg && (
          <p className="text-xs font-semibold text-positive">{noteSavedMsg}</p>
        )}
      </form>

      {/* 30-Day Channel Evaluation Modal (PDF p.18 exact checklist) */}
      {evalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveEvaluation}
            className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-line bg-card p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-line pb-3">
              <div>
                <h2 className="text-base font-bold text-content">Đánh giá kênh 30 ngày</h2>
                <p className="text-[11px] text-content-muted">{channel.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setEvalOpen(false)}
                className="cursor-pointer rounded-lg p-1 text-content-muted hover:bg-elevated"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="text-[11px] text-content-muted">
              Đối chiếu các video cùng định dạng trong 30 ngày (hoặc 90 ngày với kênh phim tài liệu
              đăng thưa).
            </p>

            <div className="space-y-2.5 text-xs">
              {(
                [
                  ['same_niche_recent_month', 'Có nhiều video cùng ngách'],
                  ['three_breakout_videos', 'Có ít nhất 3 video nổi bật'],
                  ['multi_week_consistency', 'Thành công ở ít nhất 2 tuần'],
                  ['repeatable_series', 'Có thể làm thành chuỗi'],
                  ['learnable_with_current_resources', 'Nguồn lực phù hợp'],
                  ['differentiation_potential', 'Có hướng đi khác biệt'],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="flex cursor-pointer items-center gap-2.5 text-content">
                  <input
                    type="checkbox"
                    checked={Boolean((evalForm as any)[key])}
                    onChange={(e) =>
                      setEvalForm((prev) => ({ ...prev, [key]: e.target.checked }))
                    }
                    className="h-4 w-4 rounded accent-primary"
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>

            <div>
              <label className="block text-xs font-semibold text-content">
                Mức phụ thuộc vào một sự kiện nhất thời
              </label>
              <select
                value={evalForm.one_off_event_dependency}
                onChange={(e) =>
                  setEvalForm((prev) => ({ ...prev, one_off_event_dependency: e.target.value }))
                }
                className="mt-1 w-full rounded-xl border border-line bg-elevated px-3 py-2 text-xs text-content"
              >
                <option value="low">Thấp (Nhu cầu bền vững)</option>
                <option value="medium">Vừa</option>
                <option value="high">Cao (Cần theo dõi sau sự kiện 1 tuần)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-content">Ghi chú bằng chứng</label>
              <textarea
                rows={3}
                value={evalForm.evidence_note}
                onChange={(e) =>
                  setEvalForm((prev) => ({ ...prev, evidence_note: e.target.value }))
                }
                placeholder="Ghi rõ 3 tập nổi bật, tuần đăng, định dạng và Outlier Score trên Studio..."
                className="mt-1 w-full rounded-xl border border-line bg-elevated px-3 py-2 text-xs text-content"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-content">Bộ sưu tập</label>
                <input
                  type="text"
                  value={evalForm.collection_name}
                  onChange={(e) =>
                    setEvalForm((prev) => ({ ...prev, collection_name: e.target.value }))
                  }
                  className="mt-1 w-full rounded-xl border border-line bg-elevated px-3 py-2 text-xs text-content"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-content">Trạng thái</label>
                <select
                  value={evalForm.research_status}
                  onChange={(e) =>
                    setEvalForm((prev) => ({ ...prev, research_status: e.target.value }))
                  }
                  className="mt-1 w-full rounded-xl border border-line bg-elevated px-3 py-2 text-xs text-content"
                >
                  <option value="reviewing">Đang xem</option>
                  <option value="verified">Đã xác minh</option>
                  <option value="potential">Tiềm năng</option>
                  <option value="dropped">Loại bỏ</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEvalOpen(false)}
                className="cursor-pointer rounded-xl border border-line bg-elevated px-4 py-2 text-xs font-medium text-content"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-primary-hover"
              >
                <Save className="h-3.5 w-3.5" /> Lưu lại
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
