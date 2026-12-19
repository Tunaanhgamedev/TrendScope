import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Download,
  Edit3,
  FileSpreadsheet,
  FileText,
  Plus,
  Printer,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { api, SavedRecord } from '../services/api';
import { MARKET_META, useAppContext } from '../context/AppContext';

const TYPE_LABELS: Record<string, string> = {
  channel: 'Kênh',
  niche: 'Ngách',
  keyword: 'Từ khóa',
  video: 'Video',
};

const STATUS_LABELS: Record<string, string> = {
  new: 'Mới',
  reviewing: 'Đang xem',
  potential: 'Tiềm năng',
  verified: 'Đã xác minh',
  dropped: 'Loại bỏ',
};

export const SavedWorkspacePage: React.FC = () => {
  const { market, dataVersion, bumpDataVersion } = useAppContext();
  const [items, setItems] = useState<SavedRecord[]>([]);
  const [collections, setCollections] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [collectionFilter, setCollectionFilter] = useState('all');
  const [showPrintableSheet, setShowPrintableSheet] = useState(false);

  // Edit modal
  const [editing, setEditing] = useState<SavedRecord | null>(null);
  const [editLabel, setEditLabel] = useState('');
  const [editSubtitle, setEditSubtitle] = useState('');
  const [editStatus, setEditStatus] = useState('reviewing');
  const [editDecision, setEditDecision] = useState('');

  const navigate = useNavigate();

  useEffect(() => {
    if (!editing) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setEditing(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [editing]);

  useEffect(() => {
    api
      .getSavedItems({
        market,
        item_type: typeFilter,
        collection: collectionFilter,
        q: query,
      })
      .then((res) => {
        setItems(res.items || []);
        setCollections(res.collections || []);
      })
      .catch(() => undefined);
  }, [market, typeFilter, collectionFilter, query, dataVersion]);

  const handleOpenItem = (item: SavedRecord) => {
    if (item.item_type === 'channel') {
      navigate(`/channels/${encodeURIComponent(item.item_id)}`);
    } else if (item.item_type === 'niche') {
      navigate(`/niches/${item.item_id}`);
    } else if (item.item_type === 'video') {
      navigate(`/videos?q=${encodeURIComponent(item.label)}`);
    } else {
      navigate(`/keywords?q=${encodeURIComponent(item.label)}`);
    }
  };

  const handleDelete = async (id: number) => {
    await api.deleteSavedItem(id);
    bumpDataVersion();
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    await api.updateSavedItem(editing.id, {
      label: editLabel,
      subtitle: editSubtitle,
      research_status: editStatus,
      decision_label: editDecision,
      metadata: { ...editing.metadata, collection: editSubtitle },
    });
    setEditing(null);
    bumpDataVersion();
  };

  return (
    <div className="space-y-5">
      {/* Header (PDF p.20) */}
      <div className="no-print flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-content">Đã lưu</h1>
          <p className="mt-0.5 text-xs text-content-muted">
            {MARKET_META[market].name} · {items.length} mục nghiên cứu trong bộ sưu tập cá nhân
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowPrintableSheet((s) => !s)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-line bg-card px-3.5 py-2 text-xs font-semibold text-content hover:border-primary/40"
          >
            <FileText className="h-3.5 w-3.5 text-primary" />
            {showPrintableSheet ? 'Ẩn phiếu chọn ngách' : 'Phiếu chọn ngách (In)'}
          </button>

          <button
            type="button"
            onClick={() => navigate('/niches')}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-primary-hover"
          >
            <Plus className="h-3.5 w-3.5" /> Tạo ngách
          </button>
        </div>
      </div>

      {/* Filter & Export Toolbar (PDF p.20: CSV, Excel toàn bộ, In / PDF) */}
      <div className="no-print rounded-2xl border border-line bg-card p-4 space-y-3">
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-12">
          <div className="relative md:col-span-6">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-content-muted" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm theo tên, ghi chú, bộ sưu tập..."
              className="w-full rounded-xl border border-line bg-elevated py-2 pl-9 pr-3 text-xs text-content focus:border-primary focus:outline-none"
            />
          </div>

          <select
            aria-label="Lọc theo loại mục"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="cursor-pointer rounded-xl border border-line bg-elevated px-3 py-2 text-xs font-medium text-content md:col-span-3"
          >
            <option value="all">Mọi loại</option>
            <option value="channel">Kênh</option>
            <option value="niche">Ngách</option>
            <option value="keyword">Từ khóa</option>
            <option value="video">Video</option>
          </select>

          <select
            aria-label="Lọc theo bộ sưu tập"
            value={collectionFilter}
            onChange={(e) => setCollectionFilter(e.target.value)}
            className="cursor-pointer rounded-xl border border-line bg-elevated px-3 py-2 text-xs font-medium text-content md:col-span-3"
          >
            <option value="all">Mọi bộ sưu tập</option>
            {collections.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <a
            href={`/api/saved-items/export.csv?market=${market}&item_type=${typeFilter}`}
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

      {/* Printable Niche Selection Worksheet (PDF p.34 exact layout!) */}
      {showPrintableSheet && (
        <section className="print-card rounded-2xl border border-line bg-card p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-line pb-3">
            <div>
              <h2 className="text-lg font-bold text-content">
                Phiếu chọn ngách · Có thể in để điền
              </h2>
              <p className="text-xs text-content-muted">
                Dùng một phiếu cho mỗi tổ hợp ngách, thị trường ({MARKET_META[market].name}) và định
                dạng. Ghi rõ chỗ chưa đủ dữ liệu.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
            <div className="rounded-xl border border-line p-3 min-h-[68px]">
              <p className="font-semibold text-content">Ngách và người xem dự kiến</p>
            </div>
            <div className="rounded-xl border border-line p-3 min-h-[68px]">
              <p className="font-semibold text-content">
                Quốc gia ({MARKET_META[market].name}) · Ngôn ngữ · Định dạng · Kỳ
              </p>
            </div>
            <div className="rounded-xl border border-line p-3 min-h-[68px]">
              <p className="font-semibold text-content">Ba từ khóa đại diện và nguồn tìm thấy</p>
            </div>
            <div className="rounded-xl border border-line p-3 min-h-[68px]">
              <p className="font-semibold text-content">Tín hiệu 7 ngày · 90 ngày · 12 tháng</p>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-line text-xs">
            <table className="w-full text-left">
              <thead className="bg-elevated font-semibold text-content">
                <tr>
                  <th className="p-3">Kênh tham chiếu</th>
                  <th className="p-3">Video nổi bật, liên kết và ngày đăng</th>
                  <th className="p-3">Điều quan sát được</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {['01', '02', '03'].map((num) => (
                  <tr key={num}>
                    <td className="p-4 font-mono text-content-muted">{num} ____________</td>
                    <td className="p-4">&nbsp;</td>
                    <td className="p-4">&nbsp;</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
            <div className="rounded-xl border border-line p-3 min-h-[68px]">
              <p className="font-semibold text-content">Ba ý tưởng khác biệt cần thử</p>
            </div>
            <div className="rounded-xl border border-line p-3 min-h-[68px]">
              <p className="font-semibold text-content">Chi phí và thời gian mỗi tập · Điểm cá nhân</p>
            </div>
          </div>

          <div className="rounded-xl bg-primary/10 px-4 py-3 text-xs font-semibold text-content">
            Quyết định: &nbsp; ○ Thử ba tập &nbsp;&nbsp; ○ Tiếp tục theo dõi &nbsp;&nbsp; ○ Tạm dừng
            &nbsp;&nbsp;&nbsp;&nbsp; Ngày xem lại: ____ / ____ / ______
          </div>
        </section>
      )}

      {/* Saved Items Cards Grid (PDF p.20) */}
      {items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-card p-10 text-center text-xs text-content-muted">
          Chưa có mục nào được lưu ở thị trường {MARKET_META[market].name}. Hãy bấm biểu tượng đánh
          dấu tại bảng Từ khóa, Ngách, Video hoặc Hồ sơ kênh.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => {
            const checklist = item.metadata?.checklist;
            return (
              <article
                key={item.id}
                className="print-card flex flex-col justify-between rounded-2xl border border-line bg-card p-5"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="rounded-md bg-elevated px-2 py-0.5 font-semibold text-content-muted">
                      {TYPE_LABELS[item.item_type] || item.item_type}
                    </span>
                    <span className="rounded-full bg-primary/15 px-2.5 py-0.5 font-semibold text-primary">
                      {STATUS_LABELS[item.research_status] || item.research_status}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleOpenItem(item)}
                    className="inline-flex cursor-pointer items-center gap-1 text-left text-sm font-bold text-primary hover:underline"
                  >
                    {item.label} <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                  </button>

                  {item.subtitle && (
                    <p className="text-xs text-content-muted">• {item.subtitle}</p>
                  )}

                  {item.decision_label && (
                    <p className="text-xs font-medium text-positive">
                      Quyết định: {item.decision_label}
                    </p>
                  )}

                  {checklist && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {checklist.same_niche_recent_month && (
                        <span className="rounded bg-elevated px-2 py-0.5 text-[10px] text-content-muted">
                          Nhiều video cùng ngách
                        </span>
                      )}
                      {checklist.three_breakout_videos && (
                        <span className="rounded bg-elevated px-2 py-0.5 text-[10px] text-content-muted">
                          ≥ 3 video nổi bật
                        </span>
                      )}
                      {checklist.multi_week_consistency && (
                        <span className="rounded bg-elevated px-2 py-0.5 text-[10px] text-content-muted">
                          ≥ 2 tuần liên tiếp
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div className="no-print mt-4 flex items-center gap-2 border-t border-line/60 pt-3 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(item);
                      setEditLabel(item.label);
                      setEditSubtitle(item.subtitle);
                      setEditStatus(item.research_status);
                      setEditDecision(item.decision_label);
                    }}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-line bg-elevated px-2.5 py-1 font-medium text-content hover:border-primary/40"
                  >
                    <Edit3 className="h-3 w-3" /> Sửa
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDelete(item.id)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-line bg-elevated px-2.5 py-1 font-medium text-content-muted hover:text-negative"
                  >
                    <Trash2 className="h-3 w-3" /> Xóa
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Edit Saved Item Modal */}
      {editing && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-md rounded-2xl border border-line bg-card p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h2 className="text-base font-bold text-content">Chỉnh sửa mục đã lưu</h2>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="cursor-pointer rounded-lg p-1 text-content-muted hover:bg-elevated"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-content">Tên gợi nhớ</label>
              <input
                type="text"
                value={editLabel}
                onChange={(e) => setEditLabel(e.target.value)}
                className="mt-1 w-full rounded-xl border border-line bg-elevated px-3 py-2 text-xs text-content"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-content">
                Bộ sưu tập / Ghi chú ngắn
              </label>
              <input
                type="text"
                value={editSubtitle}
                onChange={(e) => setEditSubtitle(e.target.value)}
                placeholder="Ví dụ: Mỹ · Chuyện mèo · Shorts"
                className="mt-1 w-full rounded-xl border border-line bg-elevated px-3 py-2 text-xs text-content"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-content">Trạng thái</label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-line bg-elevated px-3 py-2 text-xs text-content"
                >
                  <option value="new">Mới</option>
                  <option value="reviewing">Đang xem</option>
                  <option value="potential">Tiềm năng</option>
                  <option value="verified">Đã xác minh</option>
                  <option value="dropped">Loại bỏ</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-content">Quyết định</label>
                <input
                  type="text"
                  value={editDecision}
                  onChange={(e) => setEditDecision(e.target.value)}
                  placeholder="Thử nghiệm / Theo dõi"
                  className="mt-1 w-full rounded-xl border border-line bg-elevated px-3 py-2 text-xs text-content"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="cursor-pointer rounded-xl border border-line bg-elevated px-4 py-2 text-xs font-medium text-content"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="cursor-pointer rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white"
              >
                Lưu thay đổi
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
