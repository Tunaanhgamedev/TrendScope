# TrendScope

**Hệ thống hỗ trợ nghiên cứu thị trường YouTube, khám phá từ khóa xu hướng, lập bản đồ ngách và phát hiện kênh dẫn đầu tại Việt Nam (`VN`), Mỹ (`US`) và Nhật Bản (`JP`).**

---

## Tính năng Cốt lõi

1. **Tổng quan & Khám phá Xu hướng (Google Trends CSV)**:
   - Tự động nhận diện các định dạng CSV xuất từ Google Trends (`multiTimeline`, `relatedQueries`, `relatedTopics`, `geoMap`) bằng tiếng Việt, tiếng Anh và tiếng Nhật.
   - Chống nhập trùng file (SHA-256), bảo toàn nhãn `Breakout` / `Đột phá` / `急上昇` mà không gán phần trăm giả.
   - Tính điểm **Trend Score** (\(0.35G + 0.25I + 0.25P + 0.15M\)) trong cùng tập so sánh chuẩn hóa.
2. **Bản đồ Ngách Tương tác (React Flow)**:
   - Cây chủ đề 6 cấp (`Lĩnh vực → Chủ đề → Ngách → Ngách nhỏ → Chủ đề cụ thể → Ý tưởng`).
   - Thêm, sửa, thu gọn/mở rộng, kéo nối nhánh và liên kết nhiều-nhiều giữa từ khóa và ngách.
3. **Luồng Nghiên cứu Từ khóa → Video → Kênh → Uploads gần đây**:
   - Kết nối chính thức **YouTube Data API v3** (`search.list`, `videos.list`, `channels.list`, `playlistItems.list`) kèm chế độ **Demo / Dữ liệu mẫu** khi chưa cấu hình API key hoặc hết hạn mức.
   - Phân loại định dạng 3 trạng thái minh bạch (`Chưa xác nhận`, `Shorts đã xác nhận`, `Video dài đã xác nhận`) và mở nhanh **YouTube Studio Research**.
   - Hỗ trợ dán trực tiếp URL kênh hoặc `@handle`, phiếu đánh giá kênh 7 tiêu chí và khung ghi chú nghiên cứu 6 mục ngay trên một màn hình.
4. **So sánh 3 Thị trường (`VN` / `US` / `JP`) & Ma trận Khả năng Sản xuất**:
   - Đối chiếu bộ từ khóa bản địa hóa của từng thị trường.
   - Tự chấm 6 tiêu chí nguồn lực cá nhân hiển thị trên **Radar Chart** và **Scatter Plot 4 góc phần tư** (`Sức hút tìm kiếm` × `Khả năng sản xuất`).
5. **Quản lý Hạn mức (Quota) & Tuân thủ Chính sách Dữ liệu**:
   - Theo dõi riêng hạn mức `search.list` (`100 lần/ngày`) và đơn vị chung (`10.000 đơn vị/ngày`), đặt lại lúc `00:00` giờ Thái Bình Dương (`America/Los_Angeles`).
   - Bộ nhớ đệm YouTube tự động hết hạn/làm mới theo chính sách 30 ngày và tách khỏi gói sao lưu nghiên cứu cá nhân.

---

## Kiến trúc Công nghệ

- **Frontend**: React + TypeScript + Vite + Tailwind CSS + Apache ECharts + React Flow (`@xyflow/react`) + Lucide Icons
- **Backend**: Python 3.11+ / 3.13 + FastAPI + SQLAlchemy 2.0 + SQLite (WAL mode) + Pandas + APScheduler
- **Tài liệu đặc tả gốc**: Xem chi tiết tại [`docs/PLAN.md`](docs/PLAN.md)

---

## Khởi chạy Nhanh trên Windows

1. **Chế độ một lệnh (Production Local)**:
   ```bat
   launcher\start.bat
   ```
   Ứng dụng sẽ khởi động tại `http://127.0.0.1:8000`.

2. **Chế độ phát triển (Backend `:8000` + Vite HMR `:5173`)**:
   ```bat
   launcher\start-dev.bat
   ```

3. **Bảo mật API Key**:
   - Nhập `YouTube Data API v3 Key` trực tiếp trong màn hình **Cài đặt → API** của ứng dụng hoặc đặt trong file `.env` cục bộ (tuyệt đối không đưa khóa API lên GitHub).
