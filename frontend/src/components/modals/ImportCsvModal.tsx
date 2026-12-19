import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  FileSpreadsheet,
  UploadCloud,
  X,
} from 'lucide-react';
import { api } from '../../services/api';
import { MARKET_META, MarketCode, TIMEFRAME_META, TimeframeCode, useAppContext } from '../../context/AppContext';

export const ImportCsvModal: React.FC = () => {
  const {
    isCsvModalOpen,
    setIsCsvModalOpen,
    market,
    timeframe,
    setDataMode,
    setMarket,
    bumpDataVersion,
  } = useAppContext();

  const [selectedMarket, setSelectedMarket] = useState<MarketCode>(market);
  const [selectedTimeframe, setSelectedTimeframe] = useState<TimeframeCode>(timeframe);
  const [csvType, setCsvType] = useState<string>('auto');
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [resultMsg, setResultMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isCsvModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsCsvModalOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isCsvModalOpen, setIsCsvModalOpen]);

  if (!isCsvModalOpen) return null;

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const picked = Array.from(fileList);
    setFiles(picked);
    setResultMsg(null);
    setErrorMsg(null);
    try {
      const res = await api.previewTrendsCsv(picked, csvType);
      setPreviews(res.files || []);
    } catch (err: any) {
      setErrorMsg(err.message || 'Không thể đọc xem trước tệp CSV.');
    }
  };

  const handleConfirmImport = async () => {
    if (files.length === 0) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await api.importTrendsCsv(
        files,
        selectedMarket,
        selectedTimeframe,
        csvType,
        true
      );
      setMarket(selectedMarket);
      setDataMode('live');
      bumpDataVersion();
      setResultMsg(
        `Đã nhập thành công ${res.imported_files} tệp vào không gian Dữ liệu thật (${MARKET_META[selectedMarket].name}).` +
          (res.duplicate_files > 0 ? ` Bỏ qua ${res.duplicate_files} tệp trùng lặp.` : '')
      );
      setFiles([]);
      setPreviews([]);
    } catch (err: any) {
      setErrorMsg(err.message || 'Lỗi khi nhập tệp CSV.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-csv-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-line bg-card p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-line pb-4">
          <h2 id="import-csv-title" className="text-lg font-semibold text-content">
            Nhập Google Trends CSV
          </h2>
          <button
            type="button"
            onClick={() => setIsCsvModalOpen(false)}
            className="cursor-pointer rounded-lg p-1.5 text-content-muted transition-colors hover:bg-elevated hover:text-content"
            aria-label="Đóng hộp thoại"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          {/* Step 1: Google Trends instruction box (PDF p.7) */}
          <div className="rounded-xl border border-line bg-elevated/70 p-3.5 text-xs text-content-muted">
            <p className="font-semibold text-content">1. Xuất từ Google Trends</p>
            <p className="mt-1 leading-relaxed">
              Chọn <strong>YouTube Search</strong>, quốc gia và thời gian. Tải CSV của{' '}
              <em>Top</em>, <em>Rising</em> hoặc <em>Mức độ quan tâm theo thời gian</em>.
            </p>
            <a
              href={`https://trends.google.com/trends/explore?geo=${selectedMarket}&gprop=youtube`}
              target="_blank"
              rel="noreferrer"
              className="mt-2 inline-flex items-center gap-1 font-semibold text-primary hover:underline"
            >
              Mở Google Trends <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>

          {/* Step 2: Scope selectors */}
          <div>
            <p className="mb-2 text-xs font-semibold text-content">2. Xác nhận phạm vi của tệp</p>
            <div className="grid grid-cols-3 gap-2.5">
              <label className="block">
                <span className="sr-only">Quốc gia</span>
                <select
                  value={selectedMarket}
                  onChange={(e) => setSelectedMarket(e.target.value as MarketCode)}
                  className="w-full rounded-lg border border-line bg-elevated px-2.5 py-2 text-xs font-medium text-content focus:border-primary focus:outline-none"
                >
                  <option value="VN">Việt Nam (VN)</option>
                  <option value="US">Hoa Kỳ (US)</option>
                  <option value="JP">Nhật Bản (JP)</option>
                </select>
              </label>

              <label className="block">
                <span className="sr-only">Khoảng thời gian</span>
                <select
                  value={selectedTimeframe}
                  onChange={(e) => setSelectedTimeframe(e.target.value as TimeframeCode)}
                  className="w-full rounded-lg border border-line bg-elevated px-2.5 py-2 text-xs font-medium text-content focus:border-primary focus:outline-none"
                >
                  {TIMEFRAME_META.map((tf) => (
                    <option key={tf.code} value={tf.code}>
                      {tf.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="sr-only">Loại tệp CSV</span>
                <select
                  value={csvType}
                  onChange={(e) => setCsvType(e.target.value)}
                  className="w-full rounded-lg border border-line bg-elevated px-2.5 py-2 text-xs font-medium text-content focus:border-primary focus:outline-none"
                >
                  <option value="auto">Tự nhận diện</option>
                  <option value="relatedQueries">Truy vấn (Top/Rising)</option>
                  <option value="multiTimeline">Chuỗi thời gian</option>
                  <option value="relatedTopics">Chủ đề liên quan</option>
                  <option value="geoMap">Theo khu vực</option>
                  <option value="custom_table">Bảng tùy chỉnh</option>
                </select>
              </label>
            </div>
          </div>

          {/* File dropzone */}
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-primary/50 bg-primary/5 px-4 py-6 text-center transition-colors hover:bg-primary/10">
            <UploadCloud className="h-7 w-7 text-primary" />
            <span className="mt-2 text-xs font-medium text-content">
              Chọn tệp CSV UTF-8 · tối đa 4 MB/tệp (có thể chọn nhiều tệp)
            </span>
            <input
              type="file"
              accept=".csv,text/csv"
              multiple
              onChange={(e) => handleFilesSelected(e.target.files)}
              className="mt-2 text-xs text-content-muted file:mr-3 file:cursor-pointer file:rounded-md file:border-0 file:bg-elevated file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-content"
            />
          </label>

          {/* Preview list */}
          {previews.length > 0 && (
            <div className="max-h-44 space-y-2 overflow-y-auto rounded-xl border border-line bg-elevated/60 p-3">
              {previews.map((p, idx) => (
                <div key={idx} className="flex items-start gap-2.5 text-xs">
                  <FileSpreadsheet className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-semibold text-content">{p.filename}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                          p.status === 'ready'
                            ? 'bg-emerald-500/15 text-positive'
                            : p.status === 'duplicate'
                            ? 'bg-amber-500/15 text-warning'
                            : 'bg-rose-500/15 text-negative'
                        }`}
                      >
                        {p.status === 'ready'
                          ? `${p.keywords_count} từ khóa · ${p.csv_type}`
                          : p.status === 'duplicate'
                          ? 'Tệp trùng'
                          : 'Lỗi định dạng'}
                      </span>
                    </div>
                    {p.keywords_preview && p.keywords_preview.length > 0 && (
                      <p className="mt-0.5 truncate text-content-muted">
                        {p.keywords_preview.join(' · ')}
                      </p>
                    )}
                    {p.status !== 'ready' && (
                      <p className="mt-0.5 text-warning">{p.message}</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {errorMsg && (
            <div className="flex items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-negative">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {resultMsg && (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-positive">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{resultMsg}</span>
            </div>
          )}

          <p className="text-[11px] text-content-muted">
            Dữ liệu được thêm vào không gian thật của{' '}
            <strong className="text-content">{MARKET_META[selectedMarket].name}</strong>, tách biệt
            với dữ liệu minh họa. Kiểm tra phạm vi trước khi nhập.
          </p>

          <button
            type="button"
            disabled={loading || files.length === 0}
            onClick={handleConfirmImport}
            className="w-full cursor-pointer rounded-xl bg-primary py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? 'Đang xử lý & nhập dữ liệu...' : 'Xác nhận nhập'}
          </button>
        </div>
      </div>
    </div>
  );
};
