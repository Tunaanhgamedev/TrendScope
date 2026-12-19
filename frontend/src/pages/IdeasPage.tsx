import React, { useEffect, useState } from 'react';
import {
  Download,
  Edit3,
  FileSpreadsheet,
  Plus,
  Printer,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { api, VideoIdeaItem } from '../services/api';
import { MARKET_META, useAppContext } from '../context/AppContext';

const STAGE_META: Record<string, { label: string; badgeClass: string }> = {
  draft: { label: 'Đề xuất', badgeClass: 'bg-elevated text-content-muted' },
  scripted: { label: 'Kịch bản', badgeClass: 'bg-sky-500/15 text-info' },
  producing: { label: 'Đang làm', badgeClass: 'bg-amber-500/15 text-warning' },
  published: { label: 'Đã đăng', badgeClass: 'bg-emerald-500/15 text-positive' },
};

export const IdeasPage: React.FC = () => {
  const { market, settings, dataVersion, bumpDataVersion } = useAppContext();
  const [ideas, setIdeas] = useState<VideoIdeaItem[]>([]);
  const [niches, setNiches] = useState<any[]>([]);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // Create / Edit Idea Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [title, setTitle] = useState('');
  const [formatType, setFormatType] = useState<'long' | 'shorts'>('shorts');
  const [nicheId, setNicheId] = useState<number | ''>('');
  const [hookAngle, setHookAngle] = useState('');
  const [outline, setOutline] = useState('');
  const [stage, setStage] = useState('draft');

  // Optional Ollama Local Modal (PDF p.22)
  const [ollamaOpen, setOllamaOpen] = useState(false);
  const [ollamaModel, setOllamaModel] = useState(settings?.ollama_model || 'qwen2.5:7b');
  const [ollamaNotes, setOllamaNotes] = useState('');
  const [ollamaLoading, setOllamaLoading] = useState(false);
  const [ollamaResult, setOllamaResult] = useState<any | null>(null);

  useEffect(() => {
    if (!formOpen && !ollamaOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setFormOpen(false);
        setOllamaOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [formOpen, ollamaOpen]);

  useEffect(() => {
    api
      .getIdeas({ market, status: statusFilter, q: query })
      .then((res) => setIdeas(res.items || []))
      .catch(() => undefined);

    api
      .getNiches()
      .then((res) => setNiches(res.items || []))
      .catch(() => undefined);
  }, [market, statusFilter, query, dataVersion]);

  const openNewForm = () => {
    setEditingId(null);
    setTitle('');
    setFormatType('shorts');
    setNicheId('');
    setHookAngle('');
    setOutline('');
    setStage('draft');
    setFormOpen(true);
  };

  const openEditForm = (idea: VideoIdeaItem) => {
    setEditingId(idea.id);
    setTitle(idea.title);
    setFormatType(idea.format_type);
    setNicheId(idea.niche_id ?? '');
    setHookAngle(idea.hook_angle);
    setOutline(idea.outline);
    setStage(idea.status);
    setFormOpen(true);
  };

  const handleSaveIdea = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const payload = {
      title: title.trim(),
      format_type: formatType,
      target_market: market,
      niche_id: nicheId === '' ? null : Number(nicheId),
      hook_angle: hookAngle.trim(),
      outline: outline.trim(),
      status: stage,
    };
    if (editingId) {
      await api.updateIdea(editingId, payload);
    } else {
      await api.createIdea(payload);
    }
    setFormOpen(false);
    bumpDataVersion();
  };

  const handleAdvanceStage = async (idea: VideoIdeaItem, nextStage: string) => {
    await api.updateIdea(idea.id, { status: nextStage });
    bumpDataVersion();
  };

  const handleDeleteIdea = async (id: number) => {
    await api.deleteIdea(id);
    bumpDataVersion();
  };

  const handleRunOllama = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ollamaNotes.trim()) return;
    setOllamaLoading(true);
    setOllamaResult(null);
    try {
      const res = await api.suggestWithOllama({
        notes: ollamaNotes,
        model_name: ollamaModel,
        base_url: settings?.ollama_base_url || 'http://127.0.0.1:11434',
        count: 5,
      });
      setOllamaResult(res);
    } catch (err: any) {
      setOllamaResult({ status: 'error', message: err.message, suggestions: [] });
    } finally {
      setOllamaLoading(false);
    }
  };

  const handleAcceptSuggestion = async (s: { title: string; hook_angle: string; outline: string }) => {
    await api.createIdea({
      title: s.title,
      hook_angle: s.hook_angle,
      outline: s.outline,
      format_type: 'shorts',
      target_market: market,
      source_inspiration: `Ollama (${ollamaModel})`,
      status: 'draft',
    });
    bumpDataVersion();
  };

  return (
    <div className="space-y-5">
      {/* Header (PDF p.21) */}
      <div className="no-print flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-content">Ý tưởng video</h1>
          <p className="mt-0.5 text-xs text-content-muted">
            {MARKET_META[market].name} · {ideas.length} đề bài sản xuất · Chuyển quan sát đối thủ
            thành chuỗi video thử nghiệm
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setOllamaOpen(true)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-line bg-card px-3.5 py-2 text-xs font-semibold text-content hover:border-primary/40"
          >
            <Sparkles className="h-3.5 w-3.5 text-primary" /> Ollama
          </button>

          <button
            type="button"
            onClick={openNewForm}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-primary-hover"
          >
            <Plus className="h-3.5 w-3.5" /> Thêm ý tưởng
          </button>
        </div>
      </div>

      {/* Filter & Export Bar */}
      <div className="no-print rounded-2xl border border-line bg-card p-4 space-y-3">
        <div className="flex flex-wrap gap-2.5">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-content-muted" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm theo tiêu đề, tình huống mở màn, dàn ý..."
              className="w-full rounded-xl border border-line bg-elevated py-2 pl-9 pr-3 text-xs text-content focus:border-primary focus:outline-none"
            />
          </div>

          <select
            aria-label="Lọc tiến độ sản xuất"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="cursor-pointer rounded-xl border border-line bg-elevated px-3 py-2 text-xs font-medium text-content"
          >
            <option value="all">Mọi giai đoạn</option>
            <option value="draft">Đề xuất</option>
            <option value="scripted">Kịch bản</option>
            <option value="producing">Đang làm</option>
            <option value="published">Đã đăng</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={`/api/saved-items/export.csv?market=${market}`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-elevated px-3 py-1.5 text-xs font-semibold text-content hover:border-primary/40"
          >
            <Download className="h-3.5 w-3.5 text-primary" /> CSV
          </a>
          <a
            href={`/api/saved-items/export.xlsx?market=${market}`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-elevated px-3 py-1.5 text-xs font-semibold text-content hover:border-primary/40"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-positive" /> Excel toàn bộ
          </a>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-elevated px-3 py-1.5 text-xs font-semibold text-content hover:border-primary/40"
          >
            <Printer className="h-3.5 w-3.5 text-info" /> In / PDF
          </button>
        </div>
      </div>

      {/* Idea Cards Grid (PDF p.21) */}
      {ideas.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-card p-10 text-center text-xs text-content-muted">
          Chưa có ý tưởng nào ở thị trường {MARKET_META[market].name}. Hãy bấm{' '}
          <strong>+ Thêm ý tưởng</strong> để tạo 3 đề bài thử nghiệm đầu tiên.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {ideas.map((idea) => {
            const st = STAGE_META[idea.status] || STAGE_META.draft;
            return (
              <article
                key={idea.id}
                className="print-card flex flex-col justify-between rounded-2xl border border-line bg-card p-5"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="rounded-md bg-primary/15 px-2 py-0.5 font-semibold text-primary">
                      {idea.format_type === 'shorts' ? 'Shorts' : 'Video dài'} ·{' '}
                      {idea.target_market}
                    </span>
                    <span className={`rounded-full px-2.5 py-0.5 font-semibold ${st.badgeClass}`}>
                      {st.label}
                    </span>
                  </div>

                  <h2 className="text-sm font-bold text-content">{idea.title}</h2>

                  {idea.niche_name && (
                    <p className="text-[11px] font-medium text-primary">• {idea.niche_name}</p>
                  )}

                  {idea.hook_angle && (
                    <p className="text-xs leading-relaxed text-content-muted">
                      <strong className="text-content">Mở màn:</strong> {idea.hook_angle}
                    </p>
                  )}

                  {idea.outline && (
                    <p className="text-xs leading-relaxed text-content-muted">{idea.outline}</p>
                  )}
                </div>

                <div className="no-print mt-4 space-y-2.5 border-t border-line/60 pt-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-content-muted">Chuyển tiến độ:</span>
                    <select
                      aria-label="Cập nhật giai đoạn ý tưởng"
                      value={idea.status}
                      onChange={(e) => handleAdvanceStage(idea, e.target.value)}
                      className="cursor-pointer rounded-lg border border-line bg-elevated px-2 py-1 text-[11px] font-semibold text-content"
                    >
                      <option value="draft">Đề xuất</option>
                      <option value="scripted">Kịch bản</option>
                      <option value="producing">Đang làm</option>
                      <option value="published">Đã đăng</option>
                    </select>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEditForm(idea)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-line bg-elevated px-2.5 py-1 font-medium text-content hover:border-primary/40"
                    >
                      <Edit3 className="h-3 w-3" /> Sửa
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteIdea(idea.id)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-line bg-elevated px-2.5 py-1 font-medium text-content-muted hover:text-negative"
                    >
                      <Trash2 className="h-3 w-3" /> Xóa
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Add / Edit Idea Modal */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveIdea}
            className="w-full max-w-lg rounded-2xl border border-line bg-card p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h2 className="text-base font-bold text-content">
                {editingId ? 'Chỉnh sửa ý tưởng video' : 'Thêm ý tưởng video thử nghiệm'}
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="cursor-pointer rounded-lg p-1 text-content-muted hover:bg-elevated"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-content">Tiêu đề / Đề bài *</label>
              <input
                required
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ví dụ: Bức thư trong mưa — Chú mèo lần theo dấu chân trả lại thư"
                className="mt-1 w-full rounded-xl border border-line bg-elevated px-3 py-2 text-xs text-content"
              />
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-content">Định dạng</label>
                <select
                  value={formatType}
                  onChange={(e) => setFormatType(e.target.value as 'long' | 'shorts')}
                  className="mt-1 w-full rounded-xl border border-line bg-elevated px-2.5 py-2 text-xs text-content"
                >
                  <option value="shorts">Shorts</option>
                  <option value="long">Video dài</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-content">Ngách</label>
                <select
                  value={nicheId}
                  onChange={(e) => setNicheId(e.target.value === '' ? '' : Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-line bg-elevated px-2.5 py-2 text-xs text-content"
                >
                  <option value="">-- Chung --</option>
                  {niches.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-content">Tiến độ</label>
                <select
                  value={stage}
                  onChange={(e) => setStage(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-line bg-elevated px-2.5 py-2 text-xs text-content"
                >
                  <option value="draft">Đề xuất</option>
                  <option value="scripted">Kịch bản</option>
                  <option value="producing">Đang làm</option>
                  <option value="published">Đã đăng</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-content">
                Tình huống mở màn / Điều muốn kiểm chứng
              </label>
              <textarea
                rows={2}
                value={hookAngle}
                onChange={(e) => setHookAngle(e.target.value)}
                placeholder="Tập 1 thử câu hỏi gây tò mò; Tập 2 thử kể chuyện không lời..."
                className="mt-1 w-full rounded-xl border border-line bg-elevated px-3 py-2 text-xs text-content"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-content">
                Dàn ý & Chuẩn bị tư liệu
              </label>
              <textarea
                rows={3}
                value={outline}
                onChange={(e) => setOutline(e.target.value)}
                className="mt-1 w-full rounded-xl border border-line bg-elevated px-3 py-2 text-xs text-content"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="cursor-pointer rounded-xl border border-line bg-elevated px-4 py-2 text-xs font-medium text-content"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="cursor-pointer rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white"
              >
                Lưu ý tưởng
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Optional Local Ollama Modal (PDF p.22 exact box!) */}
      {ollamaOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-line bg-card p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h2 className="text-base font-bold text-content">Gợi ý bằng Ollama</h2>
              <button
                type="button"
                onClick={() => setOllamaOpen(false)}
                className="cursor-pointer rounded-lg p-1 text-content-muted hover:bg-elevated"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="text-xs leading-relaxed text-content-muted">
              Chỉ gửi nội dung bạn nhập tới Ollama đang chạy trên máy cá nhân (cổng 11434). Cần cài
              mô hình cục bộ trước. Không đưa API key hoặc yêu cầu dự đoán số liệu thị trường vào
              hộp này.
            </p>

            <form onSubmit={handleRunOllama} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-content">Tên mô hình</label>
                <input
                  type="text"
                  value={ollamaModel}
                  onChange={(e) => setOllamaModel(e.target.value)}
                  placeholder="Tên từ ollama list (vd: qwen2.5:7b, llama3.2)"
                  className="mt-1 w-full rounded-xl border border-line bg-elevated px-3 py-2 text-xs text-content"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-content">
                  Ý tưởng hoặc ghi chú quan sát của bạn
                </label>
                <textarea
                  rows={4}
                  value={ollamaNotes}
                  onChange={(e) => setOllamaNotes(e.target.value)}
                  placeholder="Ví dụ: Tôi muốn làm Shorts không lời về một chú mèo sống trong khu phố. Mỗi tập làm trong 4 giờ. Hãy đề xuất 5 tình huống khác nhau, mỗi tình huống có một nút thắt."
                  className="mt-1 w-full rounded-xl border border-line bg-elevated px-3 py-2 text-xs text-content"
                />
              </div>

              <button
                type="submit"
                disabled={ollamaLoading || !ollamaNotes.trim()}
                className="w-full cursor-pointer rounded-xl bg-primary py-2.5 text-xs font-semibold text-white hover:bg-primary-hover disabled:opacity-50"
              >
                {ollamaLoading ? 'Đang gọi Ollama cục bộ...' : 'Gợi ý 5 ý tưởng'}
              </button>
            </form>

            {ollamaResult && (
              <div className="space-y-2.5 pt-2 text-xs">
                <p
                  className={
                    ollamaResult.status === 'ok' ? 'text-positive' : 'text-warning'
                  }
                >
                  {ollamaResult.message}
                </p>

                {(ollamaResult.suggestions || []).map((s: any, idx: number) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-line bg-elevated/70 p-3 space-y-1.5"
                  >
                    <p className="font-bold text-content">{s.title}</p>
                    {s.hook_angle && <p className="text-content-muted">{s.hook_angle}</p>}
                    <button
                      type="button"
                      onClick={() => handleAcceptSuggestion(s)}
                      className="cursor-pointer rounded-lg bg-primary/20 px-2.5 py-1 text-[11px] font-semibold text-primary hover:bg-primary hover:text-white"
                    >
                      + Xem lại và lưu vào Ý tưởng
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
