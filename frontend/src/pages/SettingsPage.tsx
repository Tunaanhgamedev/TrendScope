import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  ExternalLink,
  KeyRound,
  RefreshCw,
  Shield,
  Trash2,
  Upload,
} from 'lucide-react';
import { api } from '../services/api';
import {
  MARKET_META,
  MarketCode,
  TIMEFRAME_META,
  TimeframeCode,
  useAppContext,
} from '../context/AppContext';

export const SettingsPage: React.FC = () => {
  const {
    market,
    setMarket,
    timeframe,
    setTimeframe,
    dataMode,
    setDataMode,
    quota,
    settings,
    refreshGlobal,
    setIsCsvModalOpen,
    setIsPrivacyModalOpen,
    bumpDataVersion,
  } = useAppContext();

  const [apiKeyInput, setApiKeyInput] = useState('');
  const [consentChecked, setConsentChecked] = useState(false);
  const [usTimezone, setUsTimezone] = useState('America/New_York');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (settings?.us_display_timezone) {
      setUsTimezone(settings.us_display_timezone);
    }
    if (settings?.youtube_terms_accepted) {
      setConsentChecked(true);
    }
  }, [settings]);

  const handleConnectKey = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await api.connectYouTubeKey(apiKeyInput, consentChecked);
      setApiKeyInput('');
      await refreshGlobal();
      setStatusMsg('Đã nạp khóa YouTube Data API v3 vào bộ nhớ phiên dịch vụ.');
    } catch (err: any) {
      setErrorMsg(err.message || 'Không thể lưu khóa API.');
    }
  };

  const handleDisconnectKey = async () => {
    const res = await api.disconnectYouTubeKey();
    await refreshGlobal();
    setStatusMsg(
      `Đã xóa khóa phiên và dọn bộ nhớ đệm YouTube (${res.cleared.videos_cleared} video, ${res.cleared.channels_cleared} kênh).`
    );
  };

  const handlePurgeExpired = async () => {
    const res = await api.purgeExpiredCache();
    setStatusMsg(
      `Đã kiểm tra chính sách 29–30 ngày: dọn ${res.searches_removed} tìm kiếm, ${res.videos_removed} video quá hạn.`
    );
  };

  const handleRestoreJson = async (file: File | null) => {
    if (!file) return;
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await api.restoreBackupJson(file);
      bumpDataVersion();
      setStatusMsg(res.message);
    } catch (err: any) {
      setErrorMsg(err.message || 'Lỗi khi khôi phục tệp JSON.');
    }
  };

  const searchUsed = quota?.search.used ?? 0;
  const searchLimit = quota?.search.limit ?? 100;
  const generalUsed = quota?.general.used ?? 0;
  const generalLimit = quota?.general.limit ?? 10000;

  return (
    <div className="space-y-6">
      {/* Header (PDF p.6 Hình 06) */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-content">Cài đặt</h1>
        <p className="mt-0.5 text-xs text-content-muted">
          Quản lý dữ liệu cục bộ, hạn mức YouTube Data API v3 và bản sao lưu cá nhân
        </p>
      </div>

      {statusMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-positive">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-negative">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* 2x2 Cards Grid matching PDF p.6 exact structure */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Card 1: YouTube Data API v3 */}
        <section className="rounded-2xl border border-line bg-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-bold text-content">
              <KeyRound className="h-4 w-4 text-primary" /> YouTube Data API v3
            </h2>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                settings?.youtube_api_key_configured
                  ? 'bg-emerald-500/15 text-positive'
                  : 'bg-elevated text-content-muted'
              }`}
            >
              {settings?.youtube_api_key_configured
                ? `Đã kết nối (${settings.youtube_api_key_masked})`
                : 'Chưa có khóa'}
            </span>
          </div>

          <p className="text-xs leading-relaxed text-content-muted">
            Nhập khóa từ Google Cloud Console (đã giới hạn cho YouTube Data API v3). Khóa nhập tại
            đây chỉ nằm trong bộ nhớ dịch vụ cho đến lúc tắt máy chủ hoặc nhấn Ngắt kết nối.
          </p>

          <form onSubmit={handleConnectKey} className="space-y-3">
            <div>
              <label htmlFor="yt-api-key" className="block text-xs font-semibold text-content">
                API key
              </label>
              <input
                id="yt-api-key"
                type="password"
                value={apiKeyInput}
                onChange={(e) => setApiKeyInput(e.target.value)}
                placeholder="Dán khóa tại đây (AIza...)"
                className="mt-1 w-full rounded-xl border border-line bg-elevated px-3 py-2 text-xs text-content focus:border-primary focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={() => setIsPrivacyModalOpen(true)}
              className="cursor-pointer text-xs font-semibold text-primary hover:underline"
            >
              Đọc quyền riêng tư & điều khoản
            </button>

            <label className="flex cursor-pointer items-center gap-2.5 text-xs text-content">
              <input
                type="checkbox"
                checked={consentChecked}
                onChange={(e) => setConsentChecked(e.target.checked)}
                className="h-4 w-4 rounded accent-primary"
              />
              <span>Tôi đồng ý với chính sách quyền riêng tư và điều khoản YouTube.</span>
            </label>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="submit"
                disabled={!apiKeyInput.trim() || !consentChecked}
                className="cursor-pointer rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-45"
              >
                Dùng khóa
              </button>

              {settings?.youtube_api_key_configured && (
                <button
                  type="button"
                  onClick={handleDisconnectKey}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-negative"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Ngắt kết nối & Xóa cache
                </button>
              )}

              <a
                href="https://console.cloud.google.com/apis/credentials"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-content-muted hover:text-primary"
              >
                Google Cloud <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </form>
        </section>

        {/* Card 2: Today's Quota */}
        <section className="rounded-2xl border border-line bg-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-content">Hạn mức hôm nay</h2>
            <button
              type="button"
              onClick={handlePurgeExpired}
              className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Dọn cache &gt; 29 ngày
            </button>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <div className="flex justify-between font-semibold">
                <span className="text-content-muted">Tìm kiếm (search.list)</span>
                <span className="text-content">
                  {searchUsed} / {searchLimit}
                </span>
              </div>
              <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-elevated">
                <div
                  className="h-full bg-primary transition-all"
                  style={{ width: `${Math.min((searchUsed / Math.max(searchLimit, 1)) * 100, 100)}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between font-semibold">
                <span className="text-content-muted">Nhóm thông thường (videos / channels / playlistItems)</span>
                <span className="text-content">
                  {generalUsed.toLocaleString('vi-VN')} / {generalLimit.toLocaleString('vi-VN')}
                </span>
              </div>
              <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-elevated">
                <div
                  className="h-full bg-positive transition-all"
                  style={{
                    width: `${Math.min((generalUsed / Math.max(generalLimit, 1)) * 100, 100)}%`,
                  }}
                />
              </div>
            </div>
          </div>

          {/* Per-market usage breakdown */}
          {quota?.markets && (
            <div className="grid grid-cols-3 gap-2 pt-1 text-[11px]">
              {quota.markets.map((m) => (
                <div key={m.market_code} className="rounded-xl bg-elevated p-2.5">
                  <span className="text-content-muted">{m.name}</span>
                  <p className="mt-0.5 font-bold text-content">
                    {m.used} / {m.allocation} lượt gợi ý
                  </p>
                </div>
              ))}
            </div>
          )}

          <p className="text-[11px] leading-relaxed text-content-muted">
            Bộ đếm chỉ bao gồm yêu cầu từ ứng dụng này. Đặt lại lúc 00:00 giờ Thái Bình Dương (
            <strong className="text-content">
              {quota?.reset_at_local
                ? new Date(quota.reset_at_local).toLocaleString('vi-VN')
                : '15:00 giờ địa phương'}
            </strong>
            ).
          </p>

          <div className="flex items-start gap-2 rounded-xl border border-line bg-elevated/70 p-3 text-[11px] text-content-muted">
            <Shield className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <span>
              <strong className="text-content">Chế độ tiêu chuẩn</strong> · Không tự tính điểm xếp
              hạng kênh, không suy đoán loại video hay lưu lịch sử hiệu suất dài hạn từ YouTube API.
            </span>
          </div>
        </section>

        {/* Card 3: Workspace Scope */}
        <section className="rounded-2xl border border-line bg-card p-6 space-y-4">
          <h2 className="text-base font-bold text-content">Không gian làm việc</h2>

          <div className="space-y-3 text-xs">
            <div>
              <label className="block font-semibold text-content">Nguồn dữ liệu đang xem</label>
              <select
                value={dataMode}
                onChange={(e) => setDataMode(e.target.value as 'demo' | 'live')}
                className="mt-1 w-full cursor-pointer rounded-xl border border-line bg-elevated px-3 py-2 text-content"
              >
                <option value="demo">Dữ liệu mẫu (Minh họa quy trình)</option>
                <option value="live">Dữ liệu thật (CSV bạn nhập & YouTube API)</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-content">Thị trường mặc định</label>
                <select
                  value={market}
                  onChange={(e) => setMarket(e.target.value as MarketCode)}
                  className="mt-1 w-full cursor-pointer rounded-xl border border-line bg-elevated px-3 py-2 text-content"
                >
                  {(Object.keys(MARKET_META) as MarketCode[]).map((code) => (
                    <option key={code} value={code}>
                      {MARKET_META[code].badge} · {MARKET_META[code].name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-content">Kỳ mặc định</label>
                <select
                  value={timeframe}
                  onChange={(e) => setTimeframe(e.target.value as TimeframeCode)}
                  className="mt-1 w-full cursor-pointer rounded-xl border border-line bg-elevated px-3 py-2 text-content"
                >
                  {TIMEFRAME_META.map((tf) => (
                    <option key={tf.code} value={tf.code}>
                      {tf.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-content">
                Múi giờ hiển thị cho thị trường Hoa Kỳ (PLAN.md §8.1)
              </label>
              <select
                value={usTimezone}
                onChange={(e) => {
                  setUsTimezone(e.target.value);
                  api.updateSettings({ us_display_timezone: e.target.value });
                }}
                className="mt-1 w-full cursor-pointer rounded-xl border border-line bg-elevated px-3 py-2 text-content"
              >
                <option value="America/New_York">Miền Đông (America/New_York)</option>
                <option value="America/Chicago">Miền Trung (America/Chicago)</option>
                <option value="America/Denver">Miền Núi (America/Denver)</option>
                <option value="America/Los_Angeles">Thái Bình Dương (America/Los_Angeles)</option>
              </select>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsCsvModalOpen(true)}
            className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-primary py-2.5 text-xs font-semibold text-white hover:bg-primary-hover"
          >
            <Upload className="h-3.5 w-3.5" /> Nhập CSV Google Trends
          </button>

          <p className="text-[11px] text-content-muted">
            Thay đổi nguồn để tách dữ liệu thật và dữ liệu minh họa. Các lô CSV đã nhập có thể xem
            và xóa tại màn hình Xu hướng.
          </p>
        </section>

        {/* Card 4: Safe JSON Backup & Non-Destructive Restore (PDF p.6 & p.20) */}
        <section className="rounded-2xl border border-line bg-card p-6 space-y-4">
          <h2 className="text-base font-bold text-content">Sao lưu & Khôi phục</h2>
          <p className="text-xs leading-relaxed text-content-muted">
            Bao gồm toàn bộ ghi chú, ngách cá nhân, ý tưởng video, mục đã lưu và dữ liệu Google
            Trends bạn nhập ở cả 3 thị trường. <strong>Khóa API và bộ nhớ đệm YouTube được loại trừ hoàn toàn.</strong>
          </p>

          <a
            href="/api/backup/export"
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-line bg-elevated py-2.5 text-xs font-semibold text-content hover:border-primary/40"
          >
            <Download className="h-4 w-4 text-primary" /> Tải bản sao lưu JSON
          </a>

          <div className="pt-2">
            <label className="block text-xs font-semibold text-content">
              Khôi phục từ tệp JSON (chỉ thêm mục chưa có, không ghi đè nội dung đã sửa)
            </label>
            <input
              type="file"
              accept=".json,application/json"
              onChange={(e) => handleRestoreJson(e.target.files?.[0] || null)}
              className="mt-2 block w-full text-xs text-content-muted file:mr-3 file:cursor-pointer file:rounded-lg file:border file:border-line file:bg-elevated file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-content"
            />
          </div>
        </section>
      </div>
    </div>
  );
};
