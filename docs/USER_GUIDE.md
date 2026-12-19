# Hướng dẫn Cài đặt, Vận hành & Quy trình Nghiên cứu 30 Ngày với TrendScope

## 1. Khởi chạy trên Máy Cá nhân (Windows)

### Yêu cầu môi trường
- **Python 3.11+ hoặc 3.13**
- **Node.js 20+ / 24 LTS**
- Trình duyệt Chrome hoặc Microsoft Edge

### Cách 1 — Chạy một lệnh duy nhất (Khuyến nghị sử dụng hằng ngày)
Nháy đúp hoặc chạy trong Terminal:
```bat
launcher\start.bat
```
- Lần đầu tiên chạy, script sẽ tự kiểm tra `.venv` và gói giao diện `frontend\dist`.
- Máy chủ hợp nhất mở tại: `http://127.0.0.1:8000`.

### Cách 2 — Chạy chế độ phát triển (Hot Reload)
```bat
launcher\start-dev.bat
```
- Backend FastAPI chạy tại `http://127.0.0.1:8000`
- Giao diện Vite HMR chạy tại `http://localhost:5173`

---

## 2. Hai Chế độ Không gian Dữ liệu

Trên góc phải thanh Header luôn có bộ chuyển chế độ:
1. **Dữ liệu mẫu (`Dữ liệu mẫu`)**: Dùng bộ dữ liệu minh họa có sẵn ở cả 3 thị trường (`Hoa Kỳ`, `Việt Nam`, `Nhật Bản`) để bạn duyệt thử toàn bộ biểu đồ, bản đồ ngách 8 lĩnh vực, video và kênh mà không tốn bất kỳ lượt gọi YouTube API nào.
2. **Dữ liệu thật (`Dữ liệu thật`)**: Hiển thị riêng các tệp CSV Google Trends do chính bạn tải lên và kết quả tra cứu trực tiếp từ khóa `YouTube Data API v3` của bạn.

---

## 3. Quy trình Nhập Google Trends CSV (0 đồng chi phí)

1. Bấm nút **Nhập CSV** ở góc trên trang **Tổng quan**, **Xu hướng**, **Từ khóa** hoặc **Cài đặt**.
2. Nhấn liên kết **Mở Google Trends ↗** trong hộp thoại:
   - Chọn quốc gia (`United States`, `Vietnam`, `Japan`).
   - Đổi bộ lọc nguồn thành **YouTube Search**.
   - Chọn kỳ (`7 ngày` để tìm tín hiệu mới, `90 ngày` để kiểm tra độ bền, `12 tháng` để xem tính mùa vụ).
   - Tải các tệp CSV (`relatedQueries.csv` cho Top/Rising, `multiTimeline.csv` cho chuỗi thời gian vẽ đồ thị).
3. Chọn tệp vào hộp **Nhập Google Trends CSV** → Kiểm tra bản xem trước số lượng từ khóa → Bấm **Xác nhận nhập**.

> **Lưu ý quan trọng**: Không xếp hạng hoặc vẽ chung biểu đồ hai chuỗi thời gian xuất từ hai tệp độc lập (vì mỗi tệp Google Trends tự chuẩn hóa đỉnh cao nhất của riêng tệp đó về `100`).

---

## 4. Kết nối Khóa YouTube Data API v3 An toàn

1. Vào [Google Cloud Console](https://console.cloud.google.com/), tạo project mới và bật **YouTube Data API v3**.
2. Tạo **API Key** và giới hạn khóa chỉ cho phép gọi `YouTube Data API v3`.
3. Mở **TrendScope → Cài đặt → YouTube Data API v3**:
   - Dán khóa, đánh dấu đồng ý điều khoản và nhấn **Dùng khóa**.
   - Khóa nhập qua giao diện chỉ nằm trong bộ nhớ tiến trình dịch vụ cho tới khi tắt máy chủ.
   - Bấm **Ngắt kết nối & Xóa cache** bất cứ lúc nào để xóa khóa phiên cùng toàn bộ bộ nhớ đệm YouTube công khai.

---

## 5. Lịch Nghiên cứu 30 Ngày Đề xuất (40 phút/ngày)

- **Ngày 1–7**: Nhập CSV `Top`, `Rising` và `multiTimeline`, lọc ra 5 ngách tiềm năng trên **Bản đồ ngách**.
- **Ngày 8–14**: Với mỗi ngách, thử 3–5 cụm từ bản địa hóa, mở **Video → Hồ sơ kênh**, điền **Phiếu đánh giá 30 ngày** (tìm kênh có ≥ 3 video nổi bật ở ≥ 2 tuần khác nhau) để rút gọn còn 3 ngách.
- **Ngày 15–21**: Mở tab **Khả năng sản xuất** tự chấm 6 tiêu chí nguồn lực, lập danh sách ý tưởng và chọn ra 1 ngách ở góc **Ưu tiên thử nghiệm**.
- **Ngày 22–30**: Sản xuất thử 3 tập đầu (giữ chung nhân vật/định dạng, đổi 3 tình huống mở màn), theo dõi tiến độ trong mục **Ý tưởng video** (`Đề xuất → Kịch bản → Đang làm → Đã đăng`).
