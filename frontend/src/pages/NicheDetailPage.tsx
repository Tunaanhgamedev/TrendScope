import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  Bookmark,
  CheckCircle2,
  ChevronRight,
  ExternalLink,
  Lightbulb,
  PlaySquare,
  Plus,
  Save,
  Users,
} from 'lucide-react';
import { api, NicheItem } from '../services/api';
import { MARKET_META, useAppContext } from '../context/AppContext';
import { InterestLineChart } from '../charts/InterestLineChart';
import { FeasibilityRadarChart } from '../charts/FeasibilityCharts';
import { GrowthBadge } from '../components/common/GrowthBadge';

const CRITERIA_SPEC = [
  { key: 'cost', label: 'Chi phí phù hợp', weightLabel: '20%' },
  { key: 'skill', label: 'Kỹ năng hiện có', weightLabel: '20%' },
  { key: 'differentiation', label: 'Khả năng khác biệt', weightLabel: '20%' },
  { key: 'volume_30', label: 'Có thể làm 30 video', weightLabel: '20%' },
  { key: 'production_time', label: 'Thời gian phù hợp', weightLabel: '10%' },
  { key: 'rights_control', label: 'Chủ động bản quyền', weightLabel: '10%' },
];

export const NicheDetailPage: React.FC = () => {
  const { nicheId } = useParams<{ nicheId: string }>();
  const [searchParams] = useSearchParams();
  const { market, dataMode, dataVersion, bumpDataVersion } = useAppContext();

  const [niche, setNiche] = useState<NicheItem | null>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'keywords' | 'feasibility' | 'ideas'>(
    (searchParams.get('tab') as any) || 'overview'
  );

  // Feasibility self-assessment state (PDF p.19: 4*(c1..c4) + 2*(c5..c6))
  const [scores, setScores] = useState<Record<string, number>>({
    cost: 3,
    skill: 4,
    differentiation: 3,
    volume_30: 4,
    production_time: 3,
    rights_control: 3,
  });
  const [feasNote, setFeasNote] = useState('');
  const [collectionName, setCollectionName] = useState('Kể chuyện bằng hình ảnh');
  const [status, setStatus] = useState('reviewing');
  const [savedBanner, setSavedBanner] = useState<string | null>(null);

  // Link keyword & add idea forms
  const [newKw, setNewKw] = useState('');
  const [newIdeaTitle, setNewIdeaTitle] = useState('');
  const [newIdeaHook, setNewIdeaHook] = useState('');

  const navigate = useNavigate();

  useEffect(() => {
    if (!nicheId) return;
    api
      .getNicheDetail(Number(nicheId), market, dataMode)
      .then((res) => {
        setNiche(res);
        if (res.feasibility_scores && Object.keys(res.feasibility_scores).length > 0) {
          setScores((prev) => ({ ...prev, ...res.feasibility_scores }));
        }
      })
      .catch(() => undefined);
  }, [nicheId, market, dataMode, dataVersion]);

  const liveScore = useMemo(() => {
    return (
      4 *
        ((scores.cost || 1) +
          (scores.skill || 1) +
          (scores.differentiation || 1) +
          (scores.volume_30 || 1)) +
      2 * ((scores.production_time || 1) + (scores.rights_control || 1))
    );
  }, [scores]);

  if (!niche) {
    return (
      <div className="rounded-2xl border border-line bg-card p-8 text-center text-xs text-content-muted">
        Đang tải chi tiết ngách...
      </div>
    );
  }

  const primaryQuery =
    niche.keywords.find((k) => k.market_code === market)?.keyword ||
    niche.keywords[0]?.keyword ||
    niche.name;

  const chartSeries = niche.keywords
    .filter((k) => k.sparkline && k.sparkline.length > 0)
    .slice(0, 3)
    .map((k) => ({ name: k.keyword, points: k.sparkline || [] }));

  const handleSaveNicheBookmark = async () => {
    const breadcrumbLabel = (niche.breadcrumb || []).map((b) => b.name).join(' > ');
    await api.saveItem({
      item_type: 'niche',
      item_id: String(niche.id),
      label: niche.name,
      subtitle: breadcrumbLabel || niche.level_label,
      market_code: market,
      research_status: 'potential',
      decision_label: liveScore >= 65 ? 'Thử nghiệm' : 'Theo dõi',
      metadata: { feasibility_total: liveScore },
    });
    bumpDataVersion();
  };

  const handleSaveFeasibility = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.saveFeasibility(niche.id, {
      scores,
      note: feasNote,
      collection_name: collectionName,
      research_status: status,
    });
    bumpDataVersion();
    setSavedBanner(`Đã lưu phiếu khả năng sản xuất (${liveScore}/100) vào bộ sưu tập.`);
    setTimeout(() => setSavedBanner(null), 3500);
  };

  const handleLinkKeyword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKw.trim()) return;
    await api.linkKeywordToNiche(niche.id, newKw.trim(), market);
    setNewKw('');
    bumpDataVersion();
  };

  const handleCreateIdea = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newIdeaTitle.trim()) return;
    await api.createIdea({
      niche_id: niche.id,
      title: newIdeaTitle.trim(),
      hook_angle: newIdeaHook.trim(),
      format_type: 'shorts',
      target_market: market,
      source_inspiration: `Ngách: ${niche.name}`,
      status: 'draft',
    });
    setNewIdeaTitle('');
    setNewIdeaHook('');
    bumpDataVersion();
  };

  return (
    <div className="space-y-5">
      {/* Hierarchical Breadcrumb (PLAN.md §5.4) */}
      <nav aria-label="Đường dẫn phân cấp ngách" className="flex flex-wrap items-center gap-1 text-xs text-content-muted">
        <button
          type="button"
          onClick={() => navigate('/niches')}
          className="cursor-pointer hover:text-primary"
        >
          Bản đồ ngách
        </button>
        {(niche.breadcrumb || []).map((b) => (
          <React.Fragment key={b.id}>
            <ChevronRight className="h-3.5 w-3.5" />
            <button
              type="button"
              onClick={() => navigate(`/niches/${b.id}`)}
              className={`cursor-pointer hover:text-primary ${
                b.id === niche.id ? 'font-semibold text-content' : ''
              }`}
            >
              {b.name}
            </button>
          </React.Fragment>
        ))}
      </nav>

      {/* Niche Title & Actions */}
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-line bg-card p-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded-md bg-primary/15 px-2.5 py-0.5 text-xs font-semibold text-primary">
              {niche.level_label}
            </span>
            {niche.quadrant && (
              <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-positive">
                {niche.quadrant.label}
              </span>
            )}
          </div>
          <h1 className="mt-2 text-2xl font-bold text-content">{niche.name}</h1>
          <p className="mt-1 text-xs text-content-muted">
            {niche.description || 'Phân tích nhu cầu tìm kiếm, kênh tham chiếu và khả năng tự sản xuất.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleSaveNicheBookmark}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold ${
              niche.is_saved
                ? 'border-primary/50 bg-primary/15 text-primary'
                : 'border-line bg-elevated text-content hover:border-primary/40'
            }`}
          >
            <Bookmark className="h-3.5 w-3.5" />
            {niche.is_saved ? 'Đã lưu ngách' : 'Lưu ngách'}
          </button>

          <button
            type="button"
            onClick={() => navigate(`/videos?q=${encodeURIComponent(primaryQuery)}`)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-primary-hover"
          >
            <PlaySquare className="h-3.5 w-3.5" />
            Tìm video công khai
          </button>

          <button
            type="button"
            onClick={() => navigate(`/channels?q=${encodeURIComponent(primaryQuery)}`)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-line bg-elevated px-3.5 py-2 text-xs font-semibold text-content hover:border-primary/40"
          >
            <Users className="h-3.5 w-3.5" />
            Khám phá kênh
          </button>

          <a
            href="https://studio.youtube.com"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-elevated px-3 py-2 text-xs font-medium text-content-muted hover:text-content"
          >
            Kiểm tra trong Studio <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { key: 'overview', label: 'Tổng quan ngách' },
          { key: 'keywords', label: `Từ khóa (${niche.keywords.length})` },
          { key: 'feasibility', label: `Khả năng sản xuất (${liveScore}/100)` },
          { key: 'ideas', label: `Ý tưởng video (${niche.ideas?.length || 0})` },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key as any)}
            className={`cursor-pointer rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
              activeTab === tab.key
                ? 'bg-primary text-white'
                : 'border border-line bg-card text-content-muted hover:text-content'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: Overview */}
      {activeTab === 'overview' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <section className="rounded-2xl border border-line bg-card p-5 lg:col-span-8">
              <h2 className="mb-3 text-sm font-semibold text-content">
                Mức độ quan tâm theo thời gian ({MARKET_META[market].name})
              </h2>
              <InterestLineChart series={chartSeries} height={250} />
            </section>

            <section className="rounded-2xl border border-line bg-card p-5 lg:col-span-4 space-y-3">
              <h2 className="text-sm font-semibold text-content">Tóm tắt sức hút & nguồn lực</h2>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl bg-elevated p-3">
                  <span className="text-content-muted">Sức hút tìm kiếm</span>
                  <p className="mt-1 text-xl font-bold text-primary">
                    {niche.search_attraction ?? '—'}
                  </p>
                </div>
                <div className="rounded-xl bg-elevated p-3">
                  <span className="text-content-muted">Khả năng sản xuất</span>
                  <p className="mt-1 text-xl font-bold text-positive">{liveScore}/100</p>
                </div>
              </div>
              <FeasibilityRadarChart scores={scores} />
            </section>
          </div>

          {/* Child sub-niches */}
          {niche.children && niche.children.length > 0 && (
            <section className="rounded-2xl border border-line bg-card p-5">
              <h2 className="mb-3 text-sm font-semibold text-content">Ngách nhỏ có thể khám phá tiếp</h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {niche.children.map((ch) => (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => navigate(`/niches/${ch.id}`)}
                    className="flex cursor-pointer items-center justify-between rounded-xl border border-line bg-elevated/70 p-4 text-left hover:border-primary/50"
                  >
                    <div>
                      <p className="text-xs font-bold text-content">{ch.name}</p>
                      <p className="mt-0.5 text-[11px] text-content-muted">{ch.level_label}</p>
                    </div>
                    <ArrowRight className="h-4 w-4 text-primary" />
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* TAB 2: Linked Keywords (Many-to-many) */}
      {activeTab === 'keywords' && (
        <section className="rounded-2xl border border-line bg-card p-5 space-y-4">
          <form onSubmit={handleLinkKeyword} className="flex gap-2">
            <input
              type="text"
              value={newKw}
              onChange={(e) => setNewKw(e.target.value)}
              placeholder={`Gắn thêm từ khóa cho "${niche.name}" tại ${MARKET_META[market].name}...`}
              className="flex-1 rounded-xl border border-line bg-elevated px-3 py-2 text-xs text-content focus:border-primary focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white"
            >
              <Plus className="h-3.5 w-3.5" /> Gắn từ khóa
            </button>
          </form>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {niche.keywords.map((kw) => (
              <div
                key={`${kw.keyword_id}-${kw.market_code}`}
                className="flex items-center justify-between rounded-xl border border-line bg-elevated/60 p-3.5 text-xs"
              >
                <div>
                  <button
                    type="button"
                    onClick={() => navigate(`/keywords/${kw.keyword_id}`)}
                    className="cursor-pointer font-bold text-content hover:text-primary"
                  >
                    {kw.keyword}
                  </button>
                  <p className="mt-0.5 text-[11px] text-content-muted">
                    Thị trường: {kw.market_code} · Top: {kw.top_index ?? '—'}
                  </p>
                </div>
                <GrowthBadge
                  isBreakout={kw.is_breakout}
                  growthPercent={kw.growth_percent}
                />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* TAB 3: Self-Production Feasibility Scorecard (PDF p.19 exact design) */}
      {activeTab === 'feasibility' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <form
            onSubmit={handleSaveFeasibility}
            className="rounded-2xl border border-line bg-card p-6 space-y-4 lg:col-span-7"
          >
            <div>
              <h2 className="text-base font-bold text-content">
                Chấm khả năng sản xuất của chính bạn
              </h2>
              <p className="mt-0.5 text-xs text-content-muted">
                Chấm từ 1 đến 5 (5 là thuận lợi nhất). Quy đổi: 4 × (4 mục đầu) + 2 × (2 mục cuối) ={' '}
                <strong className="text-positive">{liveScore}/100</strong>
              </p>
            </div>

            <div className="divide-y divide-line/60">
              {CRITERIA_SPEC.map((c) => (
                <div key={c.key} className="flex items-center justify-between py-2.5 text-xs">
                  <label htmlFor={`crit-${c.key}`} className="font-medium text-content">
                    {c.label}{' '}
                    <span className="text-[11px] text-content-muted">({c.weightLabel})</span>
                  </label>
                  <select
                    id={`crit-${c.key}`}
                    value={scores[c.key] ?? 3}
                    onChange={(e) =>
                      setScores((prev) => ({ ...prev, [c.key]: Number(e.target.value) }))
                    }
                    className="cursor-pointer rounded-lg border border-line bg-elevated px-3 py-1.5 text-xs font-bold text-content"
                  >
                    {[1, 2, 3, 4, 5].map((n) => (
                      <option key={n} value={n}>
                        {n} / 5
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>

            <div className="rounded-xl bg-primary/10 px-4 py-3 text-xs font-bold text-primary">
              Khả năng sản xuất · {liveScore}/100
            </div>

            <div>
              <label className="block text-xs font-semibold text-content">Ghi chú kế hoạch thử</label>
              <textarea
                rows={2}
                value={feasNote}
                onChange={(e) => setFeasNote(e.target.value)}
                placeholder="Ví dụ: Thử 3 tập ngắn, cùng nhân vật và 3 tình huống mở đầu khác nhau."
                className="mt-1 w-full rounded-xl border border-line bg-elevated px-3 py-2 text-xs text-content focus:border-primary focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-content">Bộ sưu tập</label>
                <input
                  type="text"
                  value={collectionName}
                  onChange={(e) => setCollectionName(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-line bg-elevated px-3 py-2 text-xs text-content"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-content">Trạng thái</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-line bg-elevated px-3 py-2 text-xs text-content"
                >
                  <option value="reviewing">Đang xem</option>
                  <option value="potential">Tiềm năng</option>
                  <option value="new">Mới</option>
                  <option value="dropped">Tạm bỏ</option>
                </select>
              </div>
            </div>

            {savedBanner && (
              <div className="flex items-center gap-2 rounded-xl bg-emerald-500/15 px-3 py-2 text-xs font-medium text-positive">
                <CheckCircle2 className="h-4 w-4" />
                {savedBanner}
              </div>
            )}

            <button
              type="submit"
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-xs font-semibold text-white hover:bg-primary-hover"
            >
              <Save className="h-4 w-4" /> Lưu lại phiếu đánh giá
            </button>
          </form>

          <div className="rounded-2xl border border-line bg-card p-6 lg:col-span-5">
            <h3 className="text-sm font-semibold text-content">Biểu đồ cân bằng 6 nguồn lực</h3>
            <p className="mt-0.5 text-[11px] text-content-muted">
              Nếu một trục dưới 3/5 (ví dụ thời gian hoặc bản quyền), hãy đo thử trên 3 tập đầu trước
              khi đầu tư dài hạn.
            </p>
            <div className="mt-4">
              <FeasibilityRadarChart scores={scores} />
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: Video Ideas for this Niche */}
      {activeTab === 'ideas' && (
        <section className="rounded-2xl border border-line bg-card p-5 space-y-4">
          <form onSubmit={handleCreateIdea} className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
            <input
              type="text"
              value={newIdeaTitle}
              onChange={(e) => setNewIdeaTitle(e.target.value)}
              placeholder="Tiêu đề / Đề bài video thử nghiệm..."
              className="rounded-xl border border-line bg-elevated px-3 py-2 text-xs text-content sm:col-span-5"
            />
            <input
              type="text"
              value={newIdeaHook}
              onChange={(e) => setNewIdeaHook(e.target.value)}
              placeholder="Tình huống mở màn 3 giây đầu (Hook)..."
              className="rounded-xl border border-line bg-elevated px-3 py-2 text-xs text-content sm:col-span-5"
            />
            <button
              type="submit"
              className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white sm:col-span-2"
            >
              <Lightbulb className="h-3.5 w-3.5" /> Thêm
            </button>
          </form>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {(niche.ideas || []).map((idea) => (
              <div key={idea.id} className="rounded-xl border border-line bg-elevated/60 p-4 text-xs">
                <span className="rounded-md bg-primary/15 px-2 py-0.5 text-[10px] font-semibold text-primary">
                  {idea.format_type === 'shorts' ? 'Shorts' : 'Video dài'} · {idea.target_market}
                </span>
                <p className="mt-2 font-bold text-content">{idea.title}</p>
                {idea.hook_angle && (
                  <p className="mt-1 text-content-muted">{idea.hook_angle}</p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
