import React, { useEffect } from 'react';
import { ExternalLink, ShieldCheck, X } from 'lucide-react';
import { useAppContext } from '../../context/AppContext';

export const PrivacyTermsModal: React.FC = () => {
  const { isPrivacyModalOpen, setIsPrivacyModalOpen } = useAppContext();

  useEffect(() => {
    if (!isPrivacyModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsPrivacyModalOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isPrivacyModalOpen, setIsPrivacyModalOpen]);

  if (!isPrivacyModalOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="privacy-modal-title"
    >
      <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-line bg-card p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-line pb-4">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-primary" />
            <h2 id="privacy-modal-title" className="text-lg font-semibold text-content">
              Quyền riêng tư, Điều khoản & Chính sách Lưu trữ Dữ liệu
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setIsPrivacyModalOpen(false)}
            className="cursor-pointer rounded-lg p-1.5 text-content-muted hover:bg-elevated hover:text-content"
            aria-label="Đóng"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-4 text-xs leading-relaxed text-content-muted">
          <div className="rounded-xl border border-line bg-elevated/70 p-4">
            <h3 className="font-semibold text-content">1. Tuân thủ Điều khoản Dịch vụ YouTube API</h3>
            <p className="mt-1">
              Khi kết nối khóa YouTube Data API v3, ứng dụng truy xuất thông tin video, kênh và danh
              sách đăng tải công khai trực tiếp từ dịch vụ chính thức của YouTube. Bằng việc sử dụng
              chức năng kết nối YouTube, bạn đồng ý tuân thủ{' '}
              <a
                href="https://www.youtube.com/t/terms"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-primary hover:underline"
              >
                Điều khoản Dịch vụ YouTube (YouTube Terms of Service){' '}
                <ExternalLink className="h-3 w-3" />
              </a>{' '}
              và{' '}
              <a
                href="https://policies.google.com/privacy"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-primary hover:underline"
              >
                Chính sách Quyền riêng tư của Google <ExternalLink className="h-3 w-3" />
              </a>
              .
            </p>
          </div>

          <div className="rounded-xl border border-line bg-elevated/70 p-4">
            <h3 className="font-semibold text-content">2. Bộ nhớ đệm Tối đa 29–30 Ngày & Chế độ Tiêu chuẩn</h3>
            <ul className="mt-1.5 list-disc space-y-1 pl-4">
              <li>
                Kết quả tìm kiếm, thông tin kênh và video công khai từ YouTube API được tái sử dụng
                trong 30 phút để tiết kiệm hạn mức và tự động dọn sạch khi vượt quá 29 ngày (lúc khởi
                động và mỗi giờ khi ứng dụng đang chạy).
              </li>
              <li>
                Ở <strong>Chế độ tiêu chuẩn</strong>, ứng dụng không tự tổng hợp xếp hạng hiệu suất
                nhiều kênh, không tạo chỉ số suy diễn từ dữ liệu API YouTube và không lưu lịch sử
                thống kê YouTube dài hạn.
              </li>
            </ul>
          </div>

          <div className="rounded-xl border border-line bg-elevated/70 p-4">
            <h3 className="font-semibold text-content">3. Bảo vệ Khóa API & Bản Sao lưu Cá nhân</h3>
            <ul className="mt-1.5 list-disc space-y-1 pl-4">
              <li>
                Khóa API nhập qua giao diện Cài đặt chỉ được giữ trong bộ nhớ tiến trình dịch vụ cục
                bộ cho đến khi tắt máy chủ hoặc nhấn <strong>Ngắt kết nối</strong>.
              </li>
              <li>
                Khi nhấn <strong>Ngắt kết nối</strong>, khóa phiên và toàn bộ bộ nhớ đệm YouTube
                công khai được xóa ngay lập tức.
              </li>
              <li>
                Tệp sao lưu JSON/CSV/Excel chỉ chứa ghi chú cá nhân, ngách, ý tưởng và dữ liệu
                Google Trends bạn nhập — hoàn toàn loại trừ khóa API và bộ nhớ đệm YouTube.
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};
