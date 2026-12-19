
# Đề án xây dựng web app tìm kiếm từ khóa, xu hướng và kênh YouTube đang viral

**Tên dự án đề xuất — TrendScope**

*Hệ thống hỗ trợ nghiên cứu thị trường YouTube, tìm ngách làm nội dung và phát hiện những kênh đang thành công trong từng lĩnh vực.*

---

# 1. Tổng quan ý tưởng

Mình đề xuất xây dựng một web app có trải nghiệm kết hợp giữa Google Trends, YouTube Studio, vidIQ và các công cụ nghiên cứu đối thủ, tập trung vào một mục tiêu chính.

**Từ một người chưa biết nên làm YouTube về chủ đề gì, bạn có thể từng bước tìm được ngách tiềm năng, những kênh đáng nghiên cứu và ý tưởng cho video đầu tiên.**

Theo những lựa chọn của bạn, phiên bản đầu tiên sẽ có cấu hình sau.

| Hạng mục | Phương án |
|---|---|
| Mục đích | Tìm ngách để xây dựng kênh YouTube |
| Thị trường | Việt Nam, Mỹ, Nhật Bản |
| Ngôn ngữ giao diện | Tiếng Việt |
| Ngôn ngữ nghiên cứu | Tiếng Việt, Anh, Nhật |
| Định dạng | Shorts và video dài tách riêng |
| Đối tượng nghiên cứu | Kênh dẫn đầu có nhiều video nổi bật |
| Thời gian phân tích | 24 giờ, 7 ngày, 30 ngày, 90 ngày, 12 tháng |
| Nền tảng | Web app chạy trên máy cá nhân |
| Chi phí ban đầu | Ưu tiên 0 đồng chi phí dịch vụ |
| AI | Có thể bổ sung sau |
| Mức tự động hóa | Bán tự động trước, mở rộng dần |

## 1.1. Trải nghiệm sử dụng mong muốn

Giả sử bạn mở ứng dụng và chưa biết mình nên làm YouTube về chủ đề gì.

```text
                         MỞ ỨNG DỤNG
                              │
                              ▼
                    Chọn thị trường Mỹ
                              │
                              ▼
                    Khám phá xu hướng
                              │
              ┌───────────────┼───────────────┐
              ▼               ▼               ▼
          Công nghệ        Ẩm thực         Giải trí
              │
              ▼
         Trí tuệ nhân tạo
              │
       ┌──────┼───────────┐
       ▼      ▼           ▼
    AI Video  AI Voice   AI Animation
       │
       ▼
  AI Animal Stories
       │
       ▼
  Xem video đang nổi bật
       │
       ▼
  Khám phá các kênh sản xuất
       │
       ▼
  Nghiên cứu những video khác của kênh
       │
       ▼
  Đánh giá khả năng tham gia ngách
       │
       ▼
  Lưu kênh, từ khóa và ý tưởng sản xuất
```

Các chủ đề trong sơ đồ là ví dụ minh họa, chưa phải kết quả xu hướng thực tế tại thời điểm hiện tại.

Điểm quan trọng nhất của sản phẩm là **khả năng đi sâu từng cấp độ**, giúp bạn chuyển từ một thị trường rất rộng sang một ý tưởng nội dung cụ thể.

---

# 2. Hiểu chính xác dữ liệu YouTube trước khi xây dựng

Đây là phần quan trọng nhất của toàn bộ dự án. Nếu thiết kế sai nguồn dữ liệu, dù giao diện đẹp đến đâu ứng dụng cũng có thể đưa ra kết luận sai.

## 2.1. Phân biệt các khái niệm

| Thuật ngữ | Ý nghĩa | Câu hỏi cần trả lời |
|---|---|---|
| Keyword | Từ khóa người dùng tìm kiếm | Người xem đang tìm gì? |
| Trend | Xu hướng | Chủ đề nào đang được quan tâm nhiều hơn? |
| Niche | Ngách nội dung | Lĩnh vực nào có thể xây dựng thành kênh? |
| Micro-niche | Ngách nhỏ | Có thể tập trung cụ thể vào nội dung gì? |
| Viral video | Video bùng nổ | Video nào đang thu hút nhiều sự chú ý? |
| Outlier | Video vượt hiệu suất thường thấy của kênh | Video nào thành công bất thường? |
| Leading channel | Kênh dẫn đầu | Ai đang liên tục thành công trong ngách? |
| Evergreen | Nội dung có nhu cầu lâu dài | Chủ đề nào có thể làm trong nhiều năm? |
| Seasonal | Nội dung theo mùa | Khi nào nên bắt đầu sản xuất? |
| Content gap | Khoảng trống nội dung | Người xem muốn gì nhưng chưa được đáp ứng tốt? |

## 2.2. Bốn loại xu hướng cần tách riêng

| Loại | Ví dụ minh họa | Chiến lược |
|---|---|---|
| Xu hướng đột biến | Một sự kiện vừa xảy ra | Sản xuất nhanh |
| Xu hướng tăng trưởng | Một công nghệ mới đang phổ biến | Phát triển chuỗi video |
| Xu hướng ổn định | Học tiếng Anh, nấu ăn | Xây dựng kênh lâu dài |
| Xu hướng theo mùa | Halloween, Giáng sinh, Tết | Lên lịch sản xuất sớm |

Vì mục tiêu của bạn là xây dựng kênh, mình sẽ ưu tiên **xu hướng tăng trưởng có khả năng duy trì và có nhiều kênh thành công lặp lại**.

Một chủ đề tăng 5.000% trong vài ngày vẫn có thể biến mất ngay tuần tiếp theo.

## 2.3. Những giới hạn thực tế đã kiểm tra từ tài liệu chính thức

### A. YouTube không còn cung cấp bảng Trending tổng hợp như trước

Từ ngày 21/07/2025, dữ liệu `mostPopular` của YouTube Data API chuyển sang phản ánh các bảng xu hướng âm nhạc, phim và trò chơi.

Vì vậy, ứng dụng cần kết hợp nhiều phương pháp khám phá để bao phủ các lĩnh vực như công nghệ, giáo dục, động vật, lịch sử, tài chính cá nhân, ẩm thực hoặc nội dung AI.

Nguồn [YouTube Data API – Revision History](https://developers.google.com/youtube/data/revision_history).

### B. Google Trends không cung cấp trực tiếp số lượt tìm kiếm tuyệt đối

Ví dụ Google Trends trả về bảng sau.

| Từ khóa | Mức độ quan tâm |
|---|---:|
| Từ khóa A | 100 |
| Từ khóa B | 75 |
| Từ khóa C | 30 |

Đây là chỉ số tương đối đã chuẩn hóa trong phạm vi so sánh.

Không thể kết luận từ khóa A có 100.000 lượt tìm kiếm mỗi tháng. Giá trị 0 cũng có thể xuất hiện khi lượng dữ liệu quá thấp.

Nguồn [Google Trends – Cách chuẩn hóa dữ liệu](https://support.google.com/trends/answer/4365533?hl=vi).

### C. Dữ liệu công khai của đối thủ có giới hạn

| Dữ liệu | Khả năng lấy |
|---|---|
| Tên video, tiêu đề, mô tả | Có |
| Thumbnail | Có |
| Lượt xem công khai | Có |
| Lượt thích, bình luận công khai | Có, khi khả dụng |
| Ngày đăng, thời lượng | Có |
| Tên kênh | Có |
| Số người đăng ký | Có, có thể làm tròn hoặc bị ẩn |
| Danh sách video công khai của kênh | Có |
| CTR chính xác của đối thủ | Không |
| Thời gian xem trung bình của đối thủ | Không |
| Biểu đồ giữ chân người xem của đối thủ | Không |
| Doanh thu thực tế của đối thủ | Không |
| Quốc gia thực tế của toàn bộ người xem đối thủ | Không |
| Lượng tìm kiếm tuyệt đối mọi keyword | Không có sẵn qua YouTube Data API |

YouTube Analytics API sử dụng cơ chế cấp quyền để truy cập dữ liệu riêng tư của chủ kênh.

Nguồn [YouTube Analytics – Authorization](https://developers.google.com/youtube/reporting/guides/authorization).

### D. Việc tự tính điểm viral và xếp hạng kênh cần quyền phù hợp

Chính sách YouTube hiện giới hạn việc tổng hợp dữ liệu API giữa các kênh, tạo chỉ số mới, suy luận loại nội dung và xếp hạng hiệu suất kênh theo cơ chế truy cập tiêu chuẩn.

YouTube đã bổ sung cơ chế cho phép các ứng dụng phân tích được kiểm duyệt và chấp thuận điều khoản bổ sung thực hiện một số chức năng như sau.

- Tính điểm hiệu suất kênh.
- So sánh tăng trưởng giữa các kênh.
- Phân loại nội dung chuyên sâu.
- Xây dựng bảng xếp hạng.
- Lưu trữ một số dữ liệu thống kê trong thời gian dài hơn.

Vì vậy, thiết kế sẽ chia thành hai cấp độ.

| Chức năng | Bản tiêu chuẩn | Bản được duyệt phân tích |
|---|:---:|:---:|
| Tìm video theo keyword | ✅ | ✅ |
| Hiển thị thông tin video công khai | ✅ | ✅ |
| Mở hồ sơ kênh | ✅ | ✅ |
| Lưu ghi chú và danh sách cá nhân | ✅ | ✅ |
| Xem kết quả tìm kiếm theo lượt xem do API hỗ trợ | ✅ | ✅ |
| Tự tính tốc độ tăng view từ dữ liệu API | Chờ duyệt | Theo phạm vi được duyệt |
| Tự tính Viral Score | Chờ duyệt | Theo phạm vi được duyệt |
| Xếp hạng hiệu suất nhiều kênh | Chờ duyệt | Theo phạm vi được duyệt |
| AI phân loại metadata lấy từ API | Chờ duyệt | Theo phạm vi được duyệt |
| Lưu lịch sử thống kê tới 36 tháng | Chờ duyệt | Theo phạm vi được duyệt |

**Đây là quyết định kiến trúc cần chốt ngay từ đầu**, để sau này khi muốn phát triển sản phẩm lớn hơn bạn có thể mở thêm chức năng mà không phải xây dựng lại toàn bộ hệ thống.

Nguồn chính thức [YouTube Developer Policies](https://developers.google.com/youtube/terms/developer-policies) và [Additional Policies for Derived Metrics and Data Storage](https://developers.google.com/youtube/terms/derived-metrics-policy).

---

# 3. Hệ thống nguồn dữ liệu

## 3.1. Bản đồ nguồn dữ liệu

```text
 Google Trends          YouTube Data API        YouTube Studio
      │                        │                       │
      │                        │                       │
 Keyword tăng trưởng     Video công khai          Research
 Chủ đề liên quan        Thông tin kênh           Outlier Score
 Xu hướng theo nước      Danh sách video          Content Gap
      │                        │                       │
      ▼                        ▼                       ▼
 Nhập CSV              Kết nối API chính thức    Kiểm tra trực tiếp
      │                        │                       │
      └────────────────────────┼───────────────────────┘
                               │
                               ▼
                   Không gian nghiên cứu
                      trên máy cá nhân
                               │
                ┌──────────────┼──────────────┐
                ▼              ▼              ▼
             Từ khóa        Hồ sơ kênh     Ghi chú riêng
                │              │              │
                └──────────────┼──────────────┘
                               ▼
                     Quyết định chọn ngách
```

Mỗi nguồn được lưu và hiển thị riêng, có nhãn nguồn rõ ràng. Các tín hiệu được dùng để hỗ trợ bạn ra quyết định.

## 3.2. Google Trends

Đây là nguồn chính để tìm nhu cầu tìm kiếm.

Website [Google Trends Explore](https://trends.google.com/trends/explore).

### Cách lấy dữ liệu ban đầu

1. Truy cập Google Trends.
2. Chọn quốc gia.
3. Chọn loại tìm kiếm **YouTube Search**.
4. Chọn khoảng thời gian.
5. Để trống từ khóa nếu muốn khám phá tổng thể.
6. Chọn danh mục nếu muốn nghiên cứu một lĩnh vực.
7. Xem các chủ đề và truy vấn hàng đầu.
8. Xem các truy vấn đang tăng.
9. Tải CSV về máy.
10. Nhập CSV vào TrendScope.

Google Trends hỗ trợ khám phá các truy vấn tổng thể khi không nhập từ khóa, với khoảng thời gian từ 7 ngày trở lên theo giao diện được tài liệu hiện tại mô tả.

| Dữ liệu | Công dụng |
|---|---|
| Top searches | Tìm những truy vấn phổ biến |
| Rising searches | Phát hiện từ khóa tăng nhanh |
| Breakout | Phát hiện mức tăng khoảng 5.000% trở lên |
| Interest over time | Kiểm tra độ bền xu hướng |
| Interest by region | Xem mức độ quan tâm tương đối theo khu vực |
| Associated topics | Khám phá chủ đề liên quan |
| Associated queries | Tìm từ khóa cụ thể hơn |

Nguồn [Google Trends – Associated searches](https://support.google.com/trends/answer/4355000?hl=en).

Google Trends cũng có API chính thức ở giai đoạn Alpha với quyền truy cập còn giới hạn. Nên đăng ký từ sớm và kiểm tra khả năng hỗ trợ YouTube Search khi được cấp quyền.

Đăng ký tại [Google Trends API Alpha](https://developers.google.com/search/apis/trends).

Thiết kế phiên bản đầu sẽ dùng CSV để không phụ thuộc việc được chấp thuận API này.

## 3.3. YouTube Data API v3

Đây là nguồn chính để tìm video và đi từ video tới kênh.

| API | Chức năng trong ứng dụng |
|---|---|
| `search.list` | Tìm video theo từ khóa, quốc gia, ngôn ngữ và ngày đăng |
| `videos.list` | Lấy thông tin chi tiết video |
| `channels.list` | Lấy thông tin kênh và danh sách uploads |
| `playlistItems.list` | Đọc các video trong danh sách đăng tải |
| `videoCategories.list` | Đọc danh mục YouTube |
| `i18nRegions.list` | Xác định khu vực được hỗ trợ |
| `videos.batchGetStats` | Truy vấn thống kê theo nhóm khi cần |

Điểm cần chú ý khi nghiên cứu nhiều quốc gia là `regionCode` giúp truy xuất nội dung theo thị trường yêu cầu. Nó không chứng minh phần lớn người xem của video đến từ quốc gia đó.

Tương tự, `relevanceLanguage` ưu tiên ngôn ngữ phù hợp nhưng vẫn có thể trả về video ở ngôn ngữ khác.

Tài liệu [YouTube Search API](https://developers.google.com/youtube/data/reference/rest/v3/search/list).

## 3.4. YouTube Studio Research — Nguồn rất đáng tận dụng

Mình đặc biệt đề xuất bạn kiểm tra phần này trước khi đầu tư phát triển thuật toán viral.

Theo tài liệu YouTube Studio hiện tại, tính năng Research có thể hỗ trợ những bộ lọc sau khi tài khoản được cung cấp giao diện tương ứng.

- Videos và Shorts.
- Lượt xem.
- Ngày đăng.
- Số người đăng ký.
- Tuổi của kênh.
- Độ dài video.
- Nội dung khán giả của bạn đã xem.
- **Outlier Score**.

Ví dụ một video dài có Outlier Score 5x nghĩa là nó đạt lượt xem gấp năm lần mức được YouTube sử dụng để so sánh với những video dài trước đó của kênh.

Đường dẫn thao tác theo giao diện mới.

**YouTube Studio → Insights → Research**

Nếu tài khoản vẫn dùng giao diện cũ, kiểm tra **Analytics → Trends**.

Nguồn [YouTube Studio – Research content & find trends](https://support.google.com/youtube/answer/17232321) và [Khám phá xu hướng trên YouTube](https://support.google.com/youtube/answer/11962757?hl=vi).

Trong bản đầu, web app sẽ có nút mở YouTube Studio để kiểm chứng trực tiếp. Không giả định rằng toàn bộ dữ liệu trên giao diện Studio có thể được lấy qua API công khai.

---

# 4. Bản thiết kế chức năng toàn bộ website

Mình đề xuất chia ứng dụng thành 9 khu vực.

```text
TREND SCOPE
│
├── 01. Tổng quan
│
├── 02. Khám phá xu hướng
│   ├── Đang tăng nhanh
│   ├── Phổ biến nhất
│   ├── Đột phá
│   └── Xu hướng theo thời gian
│
├── 03. Nghiên cứu từ khóa
│   ├── Tìm kiếm
│   ├── Từ khóa liên quan
│   ├── So sánh từ khóa
│   └── Lịch sử tìm kiếm
│
├── 04. Khám phá ngách
│   ├── Danh mục
│   ├── Ngách nhỏ
│   └── Bản đồ chủ đề
│
├── 05. Khám phá video
│   ├── Video dài
│   ├── Shorts
│   └── Chưa xác nhận định dạng
│
├── 06. Khám phá kênh
│   ├── Kênh tìm được
│   ├── Hồ sơ kênh
│   └── Kênh đã xác minh
│
├── 07. So sánh thị trường
│   ├── Việt Nam
│   ├── Mỹ
│   └── Nhật Bản
│
├── 08. Không gian làm việc
│   ├── Kênh theo dõi
│   ├── Từ khóa đã lưu
│   ├── Ngách tiềm năng
│   └── Ý tưởng video
│
└── 09. Cài đặt
    ├── API
    ├── Nhập dữ liệu
    ├── Hạn mức
    └── Sao lưu
```

---

# 5. Bản vẽ giao diện chi tiết

Toàn bộ số liệu trong các bản vẽ dưới đây là dữ liệu giả lập để mô tả giao diện.

## 5.1. Màn hình Dashboard

Đây là màn hình đầu tiên khi bạn mở web app.

```text
┌──────────────────────────────────────────────────────────────────────────┐
│ TrendScope     [ Tìm từ khóa, chủ đề, kênh... ]    US  EN    ⚙         │
├──────────────┬───────────────────────────────────────────────────────────┤
│              │                                                           │
│  Tổng quan   │  KHÁM PHÁ CƠ HỘI NỘI DUNG                                │
│              │                                                           │
│  Xu hướng    │  [Việt Nam] [Mỹ ●] [Nhật Bản]       [7 ngày ▼]           │
│              │                                                           │
│  Từ khóa     │  ┌────────────┐ ┌────────────┐ ┌────────────┐            │
│              │  │ Từ khóa    │ │ Đột phá    │ │ Đã lưu     │            │
│  Ngách       │  │     150    │ │      12    │ │      24    │            │
│              │  └────────────┘ └────────────┘ └────────────┘            │
│  Video       │                                                           │
│              │  MỨC ĐỘ QUAN TÂM                     Google Trends       │
│  Kênh        │  ┌────────────────────────────────────────────────────┐  │
│              │  │                                  ╱╲                │  │
│  Thị trường  │  │                        ╱╲      ╱    ╲___           │  │
│              │  │          ╱╲          ╱    ╲__╱                     │  │
│  Đã lưu      │  │  ______╱    ╲______╱                               │  │
│              │  └────────────────────────────────────────────────────┘  │
│  Ý tưởng     │                                                           │
│              │  TỪ KHÓA ĐANG TĂNG                                        │
│              │                                                           │
│  Cài đặt     │  AI Animal Story          Breakout       [Khám phá →]     │
│              │  AI Animation             +850%          [Khám phá →]     │
│              │  Miniature Cooking        +420%          [Khám phá →]     │
│              │  History Documentary      +310%          [Khám phá →]     │
│              │                                                           │
├──────────────┴───────────────────────────────────────────────────────────┤
│ Dữ liệu Trends cập nhật 08:00          YouTube Search hôm nay 32/100    │
└──────────────────────────────────────────────────────────────────────────┘
```

### Chức năng cần có

- Chuyển quốc gia.
- Chuyển khoảng thời gian.
- Xem thời gian cập nhật dữ liệu.
- Xem từ khóa tăng trưởng mạnh.
- Xem các chủ đề đã lưu.
- Đi thẳng tới ngách liên quan.
- Hiển thị hạn mức API còn lại.

Các thống kê từ khóa trên Dashboard lấy từ dữ liệu Google Trends đã nhập. Dữ liệu YouTube được trình bày trong khu vực riêng.

## 5.2. Màn hình khám phá từ khóa

```text
┌─────────────────────────────────────────────────────────────────────────┐
│ KHÁM PHÁ TỪ KHÓA                                                        │
│                                                                         │
│ [AI_______________________] [Tìm kiếm]       [Nhập CSV] [Lưu bộ lọc]    │
│                                                                         │
│ Quốc gia    [Mỹ ▼]       Thời gian [7 ngày ▼]      Nguồn [Trends ▼]     │
│ Danh mục    [Tất cả ▼]   Kiểu      [Đang tăng ▼]                        │
│                                                                         │
├────┬─────────────────────────┬──────────────┬─────────────┬─────────────┤
│    │ Từ khóa                 │ Tăng trưởng  │ Biểu đồ     │ Thao tác    │
├────┼─────────────────────────┼──────────────┼─────────────┼─────────────┤
│ ☆  │ AI Cat Story            │ Breakout     │ ▁▁▂▃▅▆█     │ Khám phá →  │
│ ☆  │ AI Video Generator      │ +1.250%      │ ▁▂▂▄▅▇█     │ Khám phá →  │
│ ★  │ AI Movie Trailer        │ +870%        │ ▁▁▃▆█▇▆     │ Khám phá →  │
│ ☆  │ AI Baby Podcast         │ +420%        │ ▂▃▃▅▄▇█     │ Khám phá →  │
│ ☆  │ AI Music                │ +230%        │ ▃▃▄▅▆▆▇     │ Khám phá →  │
└────┴─────────────────────────┴──────────────┴─────────────┴─────────────┘
```

Khi nhấn vào một từ khóa, ứng dụng sẽ mở khu vực chi tiết.

- Lịch sử mức độ quan tâm khi có dữ liệu chuỗi thời gian.
- Từ khóa liên quan.
- Chủ đề liên quan.
- Các ngách đã liên kết.
- Nút tìm video trên YouTube.
- Nút so sánh thị trường.
- Nút lưu vào danh sách nghiên cứu.

Nếu chỉ nhập CSV về mức tăng trưởng, ứng dụng sẽ để trống biểu đồ cho tới khi có dữ liệu lịch sử tương ứng.

## 5.3. Màn hình bản đồ ngách — Chức năng trọng tâm

Đây là chức năng mình muốn đầu tư nhiều nhất.

```text
                         TECHNOLOGY
                              │
              ┌───────────────┼────────────────┐
              ▼               ▼                ▼
              AI          Smartphone       Software
              │
      ┌───────┼───────────────┐
      ▼       ▼               ▼
    Video    Music          Image
      │
  ┌───┼───────────┬──────────────┐
  ▼   ▼           ▼              ▼
Story Animation  Documentary   Tutorial
  │
  ├── Animal Stories
  │     ├── Cat Stories
  │     ├── Dog Stories
  │     └── Animal Rescue
  │
  ├── Horror Stories
  ├── Historical Stories
  └── Emotional Stories
```

Giao diện thực tế nên sử dụng dạng cây tương tác, cho phép thu gọn, mở rộng và quay lại cấp trước.

### Quy định mỗi cấp độ

| Cấp | Ví dụ |
|---|---|
| Lĩnh vực | Công nghệ |
| Chủ đề | Trí tuệ nhân tạo |
| Ngách | AI Video |
| Ngách nhỏ | AI Storytelling |
| Chủ đề cụ thể | AI Cat Stories |
| Ý tưởng | Câu chuyện chú mèo đi tìm gia đình |

Cây ngách ban đầu được xây từ danh mục do bạn quản lý, từ khóa nhập thủ công và dữ liệu chủ đề Google Trends.

AI có thể hỗ trợ gợi ý phân nhóm từ những nguồn được phép sử dụng. Bạn sẽ được quyền sửa, tách hoặc gộp các nhóm.

Một từ khóa có thể thuộc nhiều ngách. Ví dụ `AI Horror Animation` có thể liên quan đồng thời đến AI, hoạt hình và kinh dị.

## 5.4. Màn hình chi tiết một ngách

```text
┌────────────────────────────────────────────────────────────────────────┐
│ Trang chủ > AI > AI Video > AI Animal Stories                          │
├────────────────────────────────────────────────────────────────────────┤
│                                                                        │
│ AI ANIMAL STORIES                                  [☆ Lưu ngách]       │
│ Chuyện kể về động vật được sản xuất bằng AI                            │
│                                                                        │
│ [Tổng quan] [Từ khóa] [Video] [Kênh] [Thị trường] [Ý tưởng]            │
│                                                                        │
│ MỨC ĐỘ QUAN TÂM                                         Google Trends  │
│                                                                        │
│ 100 ┤                                           ╭──╮                   │
│  75 ┤                                 ╭────╮   ╭╯  ╰──                 │
│  50 ┤                      ╭──╮     ╭─╯    ╰───╯                       │
│  25 ┤          ╭─────╮   ╭─╯  ╰─────╯                                  │
│   0 ┼──────────╯     ╰───╯                                             │
│                                                                        │
│ TỪ KHÓA LIÊN QUAN                                                      │
│ [AI cat story] [AI kitten] [Animal animation] [Emotional cat]          │
│                                                                        │
│ NGÁCH CÓ THỂ KHÁM PHÁ TIẾP                                             │
│                                                                        │
│ ┌────────────────┐ ┌────────────────┐ ┌────────────────┐                │
│ │ Cat Stories    │ │ Dog Stories    │ │ Animal Rescue  │                │
│ │ Khám phá →     │ │ Khám phá →     │ │ Khám phá →     │                │
│ └────────────────┘ └────────────────┘ └────────────────┘                │
│                                                                        │
│           [Tìm video công khai]       [Kiểm tra trong Studio]          │
└────────────────────────────────────────────────────────────────────────┘
```

Một điểm quan trọng là dùng thanh điều hướng phân cấp để bạn luôn biết mình đang nghiên cứu ngách nào và đã đi qua những bước nào.

## 5.5. Màn hình tìm video nổi bật

```text
┌──────────────────────────────────────────────────────────────────────────┐
│ AI ANIMAL STORIES > VIDEO                                                │
│                                                                          │
│ [Kết quả YouTube] [Shorts đã xác nhận] [Video dài đã xác nhận]            │
│                                                                          │
│ [Mỹ ▼] [7 ngày ▼] [Lượt xem ▼] [Kiểm tra định dạng trong Studio]        │
│                                                                          │
│ ┌──────────────────┐ ┌──────────────────┐ ┌──────────────────┐          │
│ │                  │ │                  │ │                  │          │
│ │    THUMBNAIL     │ │    THUMBNAIL     │ │    THUMBNAIL     │          │
│ │                  │ │                  │ │                  │          │
│ └──────────────────┘ └──────────────────┘ └──────────────────┘          │
│ Video A              Video B              Video C                       │
│ 2.400.000 lượt xem   1.800.000 lượt xem   950.000 lượt xem              │
│ Đăng 3 ngày trước    Đăng 5 ngày trước    Đăng 2 ngày trước             │
│ Kênh Alpha           Kênh Beta            Kênh Gamma                    │
│                                                                          │
│ [Xem kênh →]         [Xem kênh →]         [Xem kênh →]                   │
│ [☆ Lưu]              [☆ Lưu]              [☆ Lưu]                        │
└──────────────────────────────────────────────────────────────────────────┘
```

### Lưu ý đặc biệt về Shorts

Không thể phân loại chính xác Shorts chỉ bằng thời lượng video.

YouTube có thể phân loại các video vuông hoặc dọc dài tới 3 phút thành Shorts theo điều kiện áp dụng. Trong khi đó, bộ lọc API `videoDuration=short` bao gồm video dưới 4 phút.

Thiết kế cần có ba trạng thái.

- Shorts đã xác nhận.
- Video dài đã xác nhận.
- Chưa xác nhận.

Bản đầu dùng bộ lọc chính thức trên YouTube hoặc YouTube Studio để kiểm tra định dạng. Các bộ lọc thời lượng API chỉ được ghi là bộ lọc thời lượng.

Nguồn [YouTube – Shorts ba phút](https://support.google.com/youtube/answer/15424877?hl=vi) và [YouTube – Thay đổi bộ lọc tìm kiếm](https://support.google.com/youtube/blog/400586735/changes-to-youtube-search-filters-to-improve-content-discovery?hl=en-BD).

## 5.6. Màn hình khám phá kênh

Đây là màn hình giải quyết trực tiếp nhu cầu của bạn khi chọn một mảng và muốn tìm ra những kênh đang thành công trong lĩnh vực đó.

### Phiên bản tiêu chuẩn

```text
┌────────────────────────────────────────────────────────────────────────┐
│ AI ANIMAL STORIES > KÊNH                                               │
│                                                                        │
│ [Kênh từ video đã chọn] [Đang nghiên cứu] [Đã xác minh]                │
│                                                                        │
│ ┌────────────────────────────────────────────────────────────────────┐ │
│ │ ◉ Kênh Alpha                                    [☆ Theo dõi]      │ │
│ │   850.000 người đăng ký                                           │ │
│ │   Video bạn vừa chọn                                              │ │
│ │   [Thumbnail]  Video A — 2.400.000 lượt xem                       │ │
│ │                                                                    │ │
│ │   [Hồ sơ kênh] [Video gần đây] [Mở YouTube] [Ghi chú]              │ │
│ └────────────────────────────────────────────────────────────────────┘ │
│                                                                        │
│ ┌────────────────────────────────────────────────────────────────────┐ │
│ │ ◉ Kênh Beta                                     [☆ Theo dõi]      │ │
│ │   420.000 người đăng ký                                           │ │
│ │   Video bạn vừa chọn                                              │ │
│ │   [Thumbnail]  Video B — 1.800.000 lượt xem                       │ │
│ │                                                                    │ │
│ │   [Hồ sơ kênh] [Video gần đây] [Mở YouTube] [Ghi chú]              │ │
│ └────────────────────────────────────────────────────────────────────┘ │
└────────────────────────────────────────────────────────────────────────┘
```

### Phiên bản nâng cao sau khi được quyền phân tích

| Hạng | Kênh | Subscriber | Video nổi bật 30 ngày | Tỷ lệ nổi bật | Điểm |
|---:|---|---:|---:|---:|---:|
| 1 | Alpha | 850K | 12/20 | 60% | 94 |
| 2 | Beta | 420K | 9/18 | 50% | 89 |
| 3 | Gamma | 1,2M | 8/20 | 40% | 82 |
| 4 | Delta | 90K | 6/15 | 40% | 78 |
| 5 | Epsilon | 35K | 4/12 | 33% | 72 |

Đây là bảng minh họa hình thức hiển thị. Điểm trong bảng chưa được tính từ dữ liệu thực.

Đặc biệt, ứng dụng sẽ có khả năng mở rộng sang tính năng **khám phá kênh tương tự**.

```text
Kênh Alpha
    │
    ├── Xem các video gần đây
    │
    ├── Xác định chủ đề muốn nghiên cứu
    │
    ├── Chọn từ khóa tương ứng
    │
    ├── Tìm video cùng chủ đề
    │
    └── Khám phá kênh tiếp theo
             │
             ├── Kênh Beta
             ├── Kênh Gamma
             └── Kênh Delta
```

Bạn có thể tiếp tục đi sâu qua nhiều kênh liên tiếp và lưu những kênh đáng nghiên cứu.

## 5.7. Màn hình hồ sơ chi tiết kênh

```text
┌────────────────────────────────────────────────────────────────────────┐
│                     CHANNEL BANNER                                     │
├────────────────────────────────────────────────────────────────────────┤
│                                                                        │
│   ◉  CHANNEL ALPHA                    [Theo dõi] [Mở trên YouTube]      │
│      @channelalpha                                                     │
│                                                                        │
│   Người đăng ký        Tổng lượt xem        Video công khai             │
│      850K                   120M                  285                   │
│                                                                        │
│ [Video gần đây] [Đã lưu] [Ghi chú] [Lịch sử phân tích*]                │
│                                                                        │
│ VIDEO GẦN ĐÂY                                                          │
│                                                                        │
│ [Image]       [Image]       [Image]       [Image]                      │
│ Video 01      Video 02      Video 03      Video 04                     │
│ 2,4M views    850K views    1,2M views    650K views                   │
│                                                                        │
│ GHI CHÚ NGHIÊN CỨU                                                     │
│ ┌────────────────────────────────────────────────────────────────────┐ │
│ │ Đối tượng khán giả dự kiến                                         │ │
│ │ Cách kể chuyện                                                     │ │
│ │ Cách mở đầu video                                                  │ │
│ │ Phong cách hình ảnh                                                │ │
│ │ Điểm có thể học hỏi                                                │ │
│ │ Ý tưởng nội dung khác biệt                                         │ │
│ └────────────────────────────────────────────────────────────────────┘ │
└────────────────────────────────────────────────────────────────────────┘
```

Mục lịch sử phân tích chỉ hoạt động khi có quyền phù hợp. Các ghi chú là đánh giá nghiên cứu do người dùng nhập.

---

# 6. Logic tìm kiếm từ khóa và ngách tiềm năng

## 6.1. Quy trình khám phá từ khóa

Ứng dụng sẽ hỗ trợ ba cách bắt đầu.

### Cách 1. Chưa biết làm chủ đề gì

Nhập dữ liệu Google Trends tổng thể của từng quốc gia, sau đó khám phá các truy vấn đang tăng và nhóm chủ đề.

### Cách 2. Đã biết lĩnh vực muốn làm

Ví dụ nhập `History`.

```text
History
│
├── Ancient History
├── World War II
├── Historical Mysteries
├── Medieval History
├── Historical Animation
├── Lost Civilizations
├── History Documentary
└── Alternative History
```

Sau đó chọn `Historical Mysteries`.

```text
Historical Mysteries
│
├── Unsolved Historical Events
├── Ancient Egypt Mysteries
├── Lost Cities
├── Archaeological Discoveries
└── Mysterious Historical Figures
```

Các nhánh trên là ví dụ về cấu trúc chủ đề. Khi vận hành, mỗi nhánh phải ghi rõ được phát hiện từ dữ liệu, nhập thủ công hay do AI đề xuất.

### Cách 3. Đã biết một kênh thành công

Dán URL hoặc handle kênh.

```text
URL kênh
    ↓
Mở hồ sơ kênh
    ↓
Xem video gần đây
    ↓
Chọn chủ đề muốn nghiên cứu
    ↓
Tìm video và kênh khác cùng chủ đề
    ↓
Lưu thành bộ sưu tập
```

## 6.2. Bộ lọc nghiên cứu

| Bộ lọc | Giá trị đề xuất |
|---|---|
| Quốc gia | Việt Nam, Mỹ, Nhật Bản |
| Ngôn ngữ | VI, EN, JA |
| Xu hướng | Top, Rising, Breakout |
| Thời gian xu hướng | 7 ngày, 30 ngày, 90 ngày, 12 tháng |
| Ngày đăng video | 24 giờ, 7 ngày, 30 ngày, 90 ngày |
| Định dạng xác nhận | Shorts, video dài |
| Thời lượng | Dưới 4 phút, 4–20 phút, trên 20 phút |
| Sắp xếp video | Liên quan, mới nhất, nhiều lượt xem |
| Trạng thái nghiên cứu | Mới, đang xem, tiềm năng, loại bỏ |
| Nguồn | Google Trends, YouTube, ghi chú cá nhân |

Các bộ lọc về hiệu suất tổng hợp và phân loại tự động sẽ nằm trong nhóm chức năng nâng cao.

---

# 7. Thiết kế thuật toán đánh giá xu hướng và kênh viral

Phần này mô tả cách tính để lập trình viên có thể triển khai về sau.

Các trọng số và ngưỡng dưới đây là giả thuyết thiết kế ban đầu, cần kiểm nghiệm bằng dữ liệu thực tế.

## 7.1. Trend Score — Điểm xu hướng từ Google Trends

Điểm này chỉ sử dụng dữ liệu Google Trends được phép khai thác, độc lập với dữ liệu YouTube API.

| Thành phần | Trọng số | Ý nghĩa |
|---|---:|---|
| Tăng trưởng gần đây | 35% | Tốc độ tăng mức quan tâm |
| Mức quan tâm hiện tại | 25% | Nhu cầu tương đối |
| Độ bền | 25% | Khả năng duy trì |
| Động lượng | 15% | Xu hướng có tiếp tục tăng hay không |

Công thức đề xuất.

\[
TrendScore=0.35G+0.25I+0.25P+0.15M
\]

Trong đó mỗi thành phần được đưa về thang 0–100.

- **G** lấy thứ hạng phần trăm tăng trưởng trong cùng tập truy vấn, cùng thị trường và cùng kỳ. Breakout được xếp vào nhóm cao nhất.
- **I** lấy mức quan tâm trung bình 7 ngày gần nhất trong tập so sánh chung.
- **P** lấy tỷ lệ số tuần trong 8 tuần hoàn chỉnh gần nhất có mức quan tâm đạt ít nhất một nửa mức trung bình của 7 ngày gần nhất.
- **M** lấy thứ hạng mức thay đổi giữa 3 ngày hoàn chỉnh gần nhất và 3 ngày liền trước trong cùng tập so sánh.

Nếu thiếu một trong các dữ liệu quan trọng, ứng dụng hiển thị trạng thái chưa đủ dữ liệu và các thành phần hiện có.

Không tự động ghép điểm 0–100 từ nhiều lần xuất Google Trends độc lập. Các từ khóa cần được đưa vào cùng lần so sánh hoặc có phương pháp chuẩn hóa chung đã được kiểm nghiệm.

### Ví dụ tính toán

| Thành phần | Điểm | Trọng số | Điểm đóng góp |
|---|---:|---:|---:|
| Tăng trưởng | 95 | 35% | 33,25 |
| Mức quan tâm | 80 | 25% | 20 |
| Độ bền | 76 | 25% | 19 |
| Động lượng | 90 | 15% | 13,5 |
| **Tổng** | | | **85,75** |

### Quy ước hiển thị ban đầu

| Điểm | Đánh giá | Hành động |
|---:|---|---|
| 85–100 | Ưu tiên cao | Nghiên cứu ngay |
| 70–84 | Tiềm năng | Kiểm tra video và đối thủ |
| 50–69 | Theo dõi | Chờ thêm dữ liệu |
| 30–49 | Ưu tiên thấp | Xem xét khi có lợi thế riêng |
| 0–29 | Yếu trong tập đã khảo sát | Tạm bỏ qua |

Điểm số giúp sắp xếp thứ tự nghiên cứu. Nó không dự báo xác suất thành công của kênh.

## 7.2. Kiểm tra kênh dẫn đầu trong phiên bản miễn phí

Với mục tiêu của bạn, mình đề xuất quy trình thực hành sau.

1. Chọn một ngách cụ thể.
2. Chọn 3–5 từ khóa đại diện.
3. Kiểm tra các video nổi bật trong 30 ngày gần nhất.
4. Tách Shorts và video dài bằng giao diện chính thức.
5. Mở từng kênh đáng chú ý.
6. Xem những video cùng định dạng khác của họ.
7. Kiểm tra Outlier Score trên YouTube Studio nếu khả dụng.
8. Ghi nhận kết quả đánh giá cá nhân.
9. Lưu những kênh có dấu hiệu thành công lặp lại.

### Phiếu đánh giá một kênh

| Tiêu chí quan sát | Kết quả |
|---|---|
| Có nhiều video cùng ngách trong tháng gần nhất | Có / Không |
| Có ít nhất 3 video nổi bật | Có / Không |
| Thành công xuất hiện ở ít nhất 2 tuần khác nhau | Có / Không |
| Nội dung có thể tiếp tục sản xuất thành chuỗi | Có / Không |
| Có thể học hỏi cách trình bày bằng nguồn lực hiện có | Có / Không |
| Có khả năng tạo hướng đi khác biệt | Có / Không |
| Mức độ phụ thuộc vào một sự kiện nhất thời | Thấp / Vừa / Cao |

Ba video và hai tuần là ngưỡng nghiên cứu đề xuất. Với kênh phim tài liệu đăng ít video, chuyển sang xem khoảng thời gian 90 ngày.

## 7.3. Thuật toán nâng cao sau khi được cấp quyền

### A. Tốc độ tăng lượt xem

Muốn biết video đang tăng nhanh hay đã ngừng tăng, cần có ít nhất hai lần quan sát.

\[
VPH=\frac{Views_{hiện\ tại}-Views_{trước}}{Số\ giờ\ giữa\ hai\ lần\ đo}
\]

Ví dụ.

| Thời điểm | Lượt xem |
|---|---:|
| 08 giờ | 100.000 |
| 12 giờ | 180.000 |
| Chênh lệch | 80.000 |

Tốc độ quan sát là 20.000 lượt xem mỗi giờ.

Cách tính này phân biệt được một video có lượt xem cao từ trước với một video đang thực sự tăng nhanh ở hiện tại.

### B. Outlier Ratio

\[
Outlier=\frac{Lượt\ xem\ video}{Trung\ vị\ lượt\ xem\ nhóm\ video\ tham\ chiếu}
\]

Nhóm tham chiếu nên có cùng kênh, cùng định dạng và cùng độ tuổi kể từ khi đăng.

Ví dụ so sánh hiệu suất tại thời điểm 48 giờ sau khi xuất bản.

| Video | Lượt xem sau 48 giờ |
|---|---:|
| Video 1 | 20.000 |
| Video 2 | 25.000 |
| Video 3 | 18.000 |
| Video 4 | 30.000 |
| Video 5 | 22.000 |
| Video đang xét | 220.000 |

Trung vị của năm video tham chiếu là 22.000.

Video đang xét đạt mức **10x** so với trung vị đó.

Công thức này là đề xuất riêng của ứng dụng và có thể khác cách YouTube Studio tính Outlier Score.

Trong triển khai chính thức, dùng tối đa 20 video trước đó, yêu cầu tối thiểu 10 video tham chiếu hợp lệ. Ví dụ trên được rút gọn để dễ hiểu.

### C. Channel Leadership Score

Đây là thuật toán phục vụ trực tiếp việc tìm **kênh dẫn đầu liên tục thành công**.

| Tiêu chí | Trọng số |
|---|---:|
| Hiệu suất lượt xem nổi bật trong ngách | 30% |
| Số video nổi bật | 25% |
| Tỷ lệ video nổi bật | 20% |
| Khả năng duy trì qua nhiều tuần | 15% |
| Tăng trưởng gần đây | 10% |

\[
LeadershipScore=0.30A+0.25B+0.20C+0.15D+0.10E
\]

Quy tắc triển khai ban đầu sau khi được chấp thuận.

- Chia nhóm theo thị trường nghiên cứu, ngách và định dạng.
- So sánh các video ở cùng mốc tuổi, ưu tiên 7 ngày sau khi đăng.
- Dùng nhóm video có lượt xem thuộc 10% cao nhất trong mẫu để xác định video nổi bật.
- Yêu cầu ít nhất 50 video từ 10 kênh trong nhóm trước khi công bố xếp hạng.
- Hiển thị riêng video chưa đủ thời gian quan sát.
- Các thành phần A, B và E được chuẩn hóa theo thứ hạng phần trăm trong nhóm. C là tỷ lệ video nổi bật. D là tỷ lệ tuần có video nổi bật trong kỳ quan sát.
- Khi chưa đủ dữ liệu, hiển thị hồ sơ quan sát và chưa công bố điểm.

Với cách này, một kênh có 10 video thành công liên tiếp sẽ được đánh giá khác với một kênh chỉ có một video đạt hàng chục triệu lượt xem.

## 7.4. Đánh giá khả năng tham gia ngách

Ngoài độ nổi tiếng, cần đánh giá khả năng chính bạn có thể làm được nội dung đó.

| Tiêu chí tự đánh giá | Trọng số |
|---|---:|
| Chi phí sản xuất phù hợp | 20% |
| Kỹ năng hiện có | 20% |
| Khả năng tạo nội dung khác biệt | 20% |
| Khả năng làm ít nhất 30 video | 20% |
| Thời gian sản xuất | 10% |
| Khả năng chủ động về bản quyền, tài nguyên | 10% |

Ứng dụng cho phép bạn tự chấm từ 1–5 ở từng mục, sau đó quy đổi về 100 điểm.

Hiển thị song song hai trục **sức hút tìm kiếm** và **khả năng sản xuất cá nhân**.

```text
Khả năng sản xuất
       ▲
  100  │
       │   Có thể làm             ƯU TIÊN THỬ NGHIỆM
       │   Theo dõi thêm          Nhu cầu tốt, dễ triển khai
       │
   50  ├──────────────────────────────────────────────────
       │
       │   Ưu tiên thấp           Nghiên cứu thêm nguồn lực
       │                          Nhu cầu cao, khó sản xuất
       │
    0  └──────────────────────────────────────────────────►
       0                      50                        100
                                  Sức hút tìm kiếm
```

Đây sẽ là một trong những công cụ hữu ích nhất khi bạn phân vân giữa nhiều ngách.

---

# 8. Phân tích thị trường Việt Nam, Mỹ và Nhật Bản

## 8.1. Cấu hình thị trường

| Thị trường | Region | Ngôn ngữ | Múi giờ hiển thị mặc định |
|---|---|---|---|
| Việt Nam | VN | vi | Asia/Ho_Chi_Minh |
| Mỹ | US | en | America/New_York |
| Nhật Bản | JP | ja | Asia/Tokyo |

Mỹ có nhiều múi giờ nên giao diện cần cho phép thay đổi.

## 8.2. Hệ thống từ khóa đa ngôn ngữ

Không nên chỉ dịch từng từ theo nghĩa đen. Mỗi thị trường cần một bộ từ khóa phù hợp với cách tìm kiếm của người bản địa.

Ví dụ minh họa.

| Chủ đề | Việt Nam | Mỹ | Nhật Bản |
|---|---|---|---|
| Mèo AI | mèo AI, chuyện mèo AI | AI cat story | AI猫, AI猫動画 |
| Kể chuyện kinh dị | truyện ma | scary stories | 怖い話 |
| Lịch sử | bí ẩn lịch sử | historical mysteries | 歴史ミステリー |
| Nấu ăn | cơm hộp đơn giản | easy meal prep | 簡単お弁当 |
| Thư giãn | nhạc thư giãn | relaxing music | 癒し音楽 |
| Thiên nhiên | thế giới động vật | wildlife documentary | 動物ドキュメンタリー |

Đây là các từ khóa khởi đầu cần kiểm tra lại bằng Google Trends tại từng thị trường.

## 8.3. Giao diện so sánh thị trường

```text
┌──────────────────────────────────────────────────────────────────────┐
│ SO SÁNH THỊ TRƯỜNG                Chủ đề đã chọn [AI Cat Stories ▼]   │
├──────────────────────┬──────────────────────┬────────────────────────┤
│      VIỆT NAM        │         MỸ           │       NHẬT BẢN         │
│                      │                      │                        │
│      Mèo AI          │    AI Cat Story      │       AI猫動画         │
│                      │                      │                        │
│      ▁▂▂▃▄▅▆         │     ▁▂▃▅▆▇█          │       ▂▃▄▆▆▇█          │
│                      │                      │                        │
│      +120%           │     +650%            │       +330%            │
│                      │                      │                        │
│  [Xem từ khóa]       │  [Xem từ khóa]       │   [Xem từ khóa]        │
│  [Tìm video]         │  [Tìm video]         │   [Tìm video]          │
│  [Khám phá kênh]     │  [Khám phá kênh]     │   [Khám phá kênh]      │
└──────────────────────┴──────────────────────┴────────────────────────┘
```

Ứng dụng cần ghi rõ sự khác nhau giữa tốc độ tăng trưởng tương đối và quy mô nhu cầu tuyệt đối.

Ví dụ từ khóa tăng 650% tại Mỹ và 120% tại Việt Nam chưa đủ để kết luận số người tìm kiếm ở Mỹ lớn hơn bao nhiêu lần.

---

# 9. Kiến trúc kỹ thuật — Sau này sẽ code như thế nào?

Vì bạn muốn chạy trên máy cá nhân và thử miễn phí, mình đề xuất kiến trúc đơn giản, dễ phát triển và dễ nâng cấp.

## 9.1. Công nghệ đề xuất

| Thành phần | Công nghệ | Mục đích |
|---|---|---|
| Frontend | React + TypeScript | Xây dựng giao diện |
| Công cụ frontend | Vite | Phát triển và đóng gói giao diện |
| CSS | Tailwind CSS | Thiết kế giao diện |
| UI | shadcn/ui | Bảng, bộ lọc, hộp thoại |
| Biểu đồ | Apache ECharts | Biểu đồ tương tác |
| Bản đồ ngách | React Flow | Cây chủ đề, sơ đồ liên kết |
| Backend | Python + FastAPI | Xử lý yêu cầu và kết nối API |
| Database | SQLite | Lưu trữ trên máy |
| Quản lý database | SQLAlchemy | Truy xuất và quản lý dữ liệu |
| Xử lý CSV | Pandas | Nhập và xử lý dữ liệu |
| Lịch chạy | APScheduler | Tác vụ định kỳ |
| AI tùy chọn | Ollama | Xử lý nội dung bằng mô hình cục bộ |
| Xuất báo cáo | Excel, CSV, PDF | Lưu kết quả nghiên cứu phù hợp quyền sử dụng |
| Quản lý mã nguồn | Git | Theo dõi thay đổi |

Toàn bộ công nghệ cốt lõi có thể triển khai cục bộ mà không cần thuê máy chủ.

## 9.2. Sơ đồ kiến trúc

```text
┌────────────────────────────────────────────────────────────────┐
│                         TRÌNH DUYỆT                            │
│                                                                │
│   React • TypeScript • Tailwind • ECharts • React Flow          │
│                                                                │
│   Dashboard    Keywords    Niches    Videos    Channels        │
└───────────────────────────────┬────────────────────────────────┘
                                │
                         HTTP / JSON nội bộ
                                │
┌───────────────────────────────▼────────────────────────────────┐
│                       BACKEND FASTAPI                          │
│                                                                │
│  ┌──────────────────┐   ┌──────────────────┐                   │
│  │ Keyword Service  │   │ YouTube Service  │                   │
│  └──────────────────┘   └──────────────────┘                   │
│                                                                │
│  ┌──────────────────┐   ┌──────────────────┐                   │
│  │ Trend Analysis   │   │ Niche Management │                   │
│  └──────────────────┘   └──────────────────┘                   │
│                                                                │
│  ┌──────────────────┐   ┌──────────────────┐                   │
│  │ Quota Manager    │   │ Scheduler        │                   │
│  └──────────────────┘   └──────────────────┘                   │
│                                                                │
│  ┌──────────────────┐   ┌──────────────────┐                   │
│  │ Data Retention   │   │ Access Controls  │                   │
│  └──────────────────┘   └──────────────────┘                   │
└──────────┬─────────────────────┬─────────────────────┬─────────┘
           │                     │                     │
           ▼                     ▼                     ▼
    ┌─────────────┐      ┌──────────────┐       ┌──────────────┐
    │   SQLite    │      │ YouTube API  │       │ Trends CSV   │
    │   Local DB  │      │  Chính thức  │       │ Nhập thủ công│
    └─────────────┘      └──────────────┘       └──────────────┘
```

Ứng dụng sẽ mở bằng trình duyệt thông qua địa chỉ nội bộ như `http://127.0.0.1:8000`.

Sau khi đóng gói, giao diện React được phục vụ trực tiếp bởi FastAPI. Người dùng chỉ cần khởi động một chương trình.

## 9.3. Cấu trúc mã nguồn dự kiến

```text
TrendScope/
│
├── frontend/
│   ├── components/
│   ├── pages/
│   ├── charts/
│   ├── services/
│   └── styles/
│
├── backend/
│   ├── api/
│   ├── services/
│   ├── connectors/
│   ├── analysis/
│   ├── database/
│   ├── scheduler/
│   └── settings/
│
├── data/
│   ├── imports/
│   ├── database/
│   └── backups/
│
├── tests/
├── docs/
└── launcher/
```

### Nguyên tắc phát triển

- Frontend chỉ xử lý giao diện và tương tác.
- Backend quản lý API key và truy xuất dữ liệu.
- Logic phân tích tách khỏi phần lấy dữ liệu.
- Mỗi nguồn dữ liệu có một trình kết nối riêng.
- Các tính năng cần duyệt quyền mặc định bị vô hiệu hóa.
- Thay đổi nguồn dữ liệu không yêu cầu viết lại toàn bộ giao diện.
- Không cần Redis, Kubernetes hay hệ thống nhiều máy chủ trong giai đoạn cá nhân.

---

# 10. Thiết kế cơ sở dữ liệu

## 10.1. Sơ đồ quan hệ

```text
                       MARKETS
                          │
                          ▼
                    TREND_IMPORTS
                          │
                          ▼
      KEYWORDS ────── TREND_VALUES
          │
          │
          ▼
     NICHE_KEYWORDS
          │
          ▼
        NICHES ─────────── NICHE_EDGES
          │
          │
          ▼
    RESEARCH_BOARDS ────── RESEARCH_NOTES
          │
          ├─────────────── SAVED_ITEMS
          │
          └─────────────── VIDEO_IDEAS


    YOUTUBE_SEARCH_CACHE
             │
             ▼
       VIDEO_CACHE ─────── CHANNEL_CACHE


    API_USAGE ──────────── JOB_HISTORY
```

## 10.2. Danh sách bảng dữ liệu

| Bảng | Nội dung |
|---|---|
| `markets` | Quốc gia, ngôn ngữ, múi giờ |
| `keywords` | Từ khóa và dạng chuẩn hóa |
| `trend_imports` | Nguồn CSV, thời gian, quốc gia, phạm vi |
| `trend_values` | Chỉ số quan tâm, tăng trưởng, Breakout |
| `niches` | Danh sách ngách |
| `niche_edges` | Quan hệ giữa các ngách |
| `niche_keywords` | Quan hệ từ khóa và ngách |
| `youtube_search_cache` | Kết quả tìm kiếm tạm thời |
| `video_cache` | Thông tin video công khai tạm thời |
| `channel_cache` | Thông tin kênh công khai tạm thời |
| `research_boards` | Các dự án nghiên cứu của bạn |
| `research_notes` | Ghi chú cá nhân |
| `saved_items` | Danh sách lưu cá nhân và liên kết |
| `video_ideas` | Ý tưởng sản xuất |
| `api_usage` | Hạn mức API đã sử dụng |
| `job_history` | Lịch sử tác vụ và lỗi |
| `settings` | Cấu hình ứng dụng, trạng thái quyền |

## 10.3. Các trường dữ liệu quan trọng

### Bảng từ khóa

| Trường | Ý nghĩa |
|---|---|
| keyword ID | Mã nội bộ |
| original text | Từ khóa nguyên bản |
| normalized text | Dạng chuẩn hóa để tìm trùng |
| language | Ngôn ngữ |
| source | Nguồn phát hiện |
| created at | Thời gian tạo |

### Bảng dữ liệu xu hướng

| Trường | Ý nghĩa |
|---|---|
| keyword ID | Từ khóa liên quan |
| market | Thị trường |
| property | YouTube Search hoặc nguồn khác |
| period start, end | Khoảng thời gian |
| interest index | Chỉ số quan tâm tương đối |
| growth percent | Phần trăm tăng trưởng nếu có |
| breakout | Trạng thái đột phá |
| comparison group | Nhóm dữ liệu có thể so sánh |
| imported at | Thời gian nhập |

### Bảng dữ liệu YouTube tạm thời

| Trường | Ý nghĩa |
|---|---|
| resource ID | Mã video hoặc kênh |
| data | Dữ liệu gốc cần hiển thị |
| fetched at | Thời điểm lấy |
| refresh at | Thời điểm nên cập nhật |
| expires at | Hạn lưu trữ |
| access scope | Phạm vi truy cập |

Với dữ liệu công khai lấy bằng API tiêu chuẩn, áp dụng cơ chế cập nhật hoặc xóa theo chính sách 30 ngày. Dữ liệu thống kê công khai cũ không được giữ vô thời hạn bằng cách tạo các bản sao lịch sử.

Bản sao lưu dài hạn ưu tiên ghi chú, cấu hình, dữ liệu cá nhân và dữ liệu Trends mà người dùng có quyền lưu. Bộ nhớ đệm YouTube được loại khỏi bản sao lưu dài hạn.

---

# 11. Thiết kế API nội bộ cho lập trình viên

Đây là bản mô tả giao tiếp giữa giao diện và hệ thống xử lý. Không cần viết code ở giai đoạn này.

| Phương thức | Đường dẫn | Chức năng |
|---|---|---|
| GET | `/api/dashboard` | Lấy dữ liệu tổng quan |
| POST | `/api/trends/import` | Nhập dữ liệu Google Trends |
| GET | `/api/trends` | Danh sách xu hướng |
| GET | `/api/keywords` | Tìm kiếm từ khóa |
| GET | `/api/keywords/{id}` | Chi tiết từ khóa |
| POST | `/api/keywords/compare` | So sánh từ khóa |
| GET | `/api/niches` | Danh sách ngách |
| GET | `/api/niches/{id}` | Chi tiết ngách |
| GET | `/api/niches/tree` | Bản đồ phân cấp |
| POST | `/api/niches` | Tạo ngách |
| GET | `/api/youtube/search` | Tìm video công khai |
| GET | `/api/youtube/videos/{id}` | Chi tiết video |
| GET | `/api/youtube/channels/{id}` | Chi tiết kênh |
| GET | `/api/youtube/channels/{id}/uploads` | Video của kênh |
| POST | `/api/saved-items` | Lưu đối tượng nghiên cứu |
| POST | `/api/notes` | Tạo ghi chú |
| POST | `/api/ideas` | Tạo ý tưởng nội dung |
| GET | `/api/quota` | Xem hạn mức |
| GET | `/api/settings` | Đọc cấu hình |

Các chức năng phân tích nâng cao được thiết kế thành module độc lập và kiểm tra quyền ở backend trước khi chạy.

---

# 12. Quy trình lấy dữ liệu YouTube chi tiết

## 12.1. Khi bạn chọn một từ khóa

Ví dụ bạn chọn `AI Cat Story`.

```text
Người dùng chọn keyword
          │
          ▼
Kiểm tra thị trường và khoảng thời gian
          │
          ▼
Kiểm tra bộ nhớ đệm
          │
     ┌────┴────┐
     │         │
   Còn hạn   Hết hạn
     │         │
     │         ▼
     │    Kiểm tra quota
     │         │
     │         ▼
     │     search.list
     │         │
     │         ▼
     │    Danh sách video ID
     │         │
     │         ▼
     │     videos.list
     │         │
     │         ▼
     │    Thông tin video
     │         │
     │         ▼
     │    channels.list
     │         │
     │         ▼
     │    Thông tin kênh
     │         │
     └────┬────┘
          ▼
 Hiển thị kết quả YouTube
          │
          ▼
 Người dùng chọn kênh cần xem
```

## 12.2. Khi bạn nhấn vào một kênh

```text
Channel ID
    │
    ▼
channels.list
    │
    ▼
Lấy uploads playlist ID
    │
    ▼
playlistItems.list
    │
    ▼
Lấy danh sách video ID
    │
    ▼
videos.list theo nhóm
    │
    ▼
Hiển thị các video gần đây
```

Đây là cách tiết kiệm đáng kể số lần gọi tìm kiếm.

`channels.list` và `videos.list` hỗ trợ truy vấn theo nhóm tối đa 50 ID mỗi lần. `playlistItems.list` cũng có thể trả tối đa 50 mục mỗi trang.

Nguồn [Channels API](https://developers.google.com/youtube/data/reference/rest/v3/channels/list), [Videos API](https://developers.google.com/youtube/data/reference/rest/v3/videos/list) và [Playlist Items API](https://developers.google.com/youtube/data/reference/rest/v3/playlistItems/list).

---

# 13. Tính toán hạn mức API và khả năng chạy miễn phí

Đây là phần cần chú ý vì nhiều bài hướng dẫn cũ trên Internet sử dụng cơ chế quota trước đây.

Theo tài liệu hiện hành của Google, YouTube Data API đã chuyển sang cơ chế hạn mức riêng cho một số phương thức.

| API | Chi phí hoặc hạn mức mặc định |
|---|---:|
| `search.list` | 100 lần/ngày, hạn mức riêng |
| `videos.list` | 1 đơn vị/lần |
| `channels.list` | 1 đơn vị/lần |
| `playlistItems.list` | 1 đơn vị/lần |
| Nhóm endpoint dùng hạn mức chung | 10.000 đơn vị/ngày |
| `videos.batchGetStats` | Theo hạn mức riêng được Google công bố cho phương thức |

Mỗi trang tìm kiếm bổ sung cũng sử dụng thêm một lần gọi.

Cần kiểm tra hạn mức thực tế của project trong Google Cloud Console trước khi chạy.

Nguồn [YouTube API Quota Calculator](https://developers.google.com/youtube/data/determine_quota_cost) và [lịch sử thay đổi API](https://developers.google.com/youtube/data/revision_history).

## 13.1. Phân bổ hạn mức đề xuất

| Nhu cầu | Số lần tìm kiếm/ngày |
|---|---:|
| Việt Nam | 20 |
| Mỹ | 30 |
| Nhật Bản | 20 |
| Tìm kiếm thủ công bổ sung | 20 |
| Dự phòng, phân trang, thử lại | 10 |
| **Tổng** | **100** |

Với giả định mỗi lần trả về tối đa 50 kết quả, 70 lượt tìm kiếm phân bổ theo thị trường có thể trả về tối đa 3.500 dòng kết quả trước khi xét trùng lặp và mức độ liên quan.

Đây là khả năng lấy mẫu. Nó không đại diện cho toàn bộ YouTube.

## 13.2. Một kịch bản sử dụng tiết kiệm hơn

| Hoạt động | Số lượng |
|---|---:|
| Thị trường | 3 |
| Ngách nghiên cứu mỗi thị trường | 5 |
| Từ khóa mỗi ngách | 3 |
| Số trang mỗi từ khóa | 1 |
| Tổng số lần `search.list` | 45 |
| Lượt tìm kiếm còn lại | 55 |

Sau đó, giả sử kiểm tra chi tiết 30 kênh, mỗi kênh tối đa 50 video gần đây.

| Tác vụ | Số lần gọi dự kiến |
|---|---:|
| Lấy thông tin 30 kênh theo nhóm | 1 |
| Lấy uploads của 30 kênh | 30 |
| Lấy thông tin video của 30 kênh | Tối đa 30 |
| **Tổng bổ sung** | **61 đơn vị thông thường** |

Do đó, nút thắt chính của bản miễn phí là **số lượt tìm kiếm**, đặc biệt khi bạn thực hiện nhiều truy vấn và nhiều trang.

## 13.3. Quy tắc quản lý quota

- Không gọi API mỗi khi người dùng gõ một ký tự.
- Chỉ tìm kiếm khi nhấn Enter hoặc nút tìm.
- Tái sử dụng kết quả còn hạn.
- Gộp các yêu cầu lấy thông tin video và kênh.
- Cảnh báo khi đạt 70% và 90%.
- Dừng tác vụ nền khi chạm ngưỡng dự phòng.
- Khi hết hạn mức, vẫn cho phép xem dữ liệu hợp lệ đã có.
- Hiển thị thời gian hạn mức được đặt lại theo giờ địa phương, tính từ nửa đêm theo giờ Thái Bình Dương.
- Xin tăng quota bằng quy trình chính thức khi nhu cầu thực tế vượt khả năng hiện tại.

Tài liệu [Quota and Compliance Audits](https://developers.google.com/youtube/data/guides/quota_and_compliance_audits).

---

# 14. Tích hợp AI vào hệ thống

Mình sẽ bổ sung AI sau khi các chức năng tìm kiếm cơ bản hoạt động ổn định.

## 14.1. Những việc AI có thể giúp bạn

| Chức năng | Ví dụ |
|---|---|
| Mở rộng từ khóa | Tìm thêm 30 cách diễn đạt liên quan |
| Dịch theo thị trường | Đề xuất cách tìm kiếm phù hợp người Nhật |
| Gom nhóm chủ đề | Nhóm các từ khóa Google Trends liên quan |
| Gợi ý ngách nhỏ | Từ lịch sử sang bí ẩn lịch sử |
| Phân tích ghi chú | Tổng hợp những điểm bạn quan sát được |
| Gợi ý hướng nội dung | Xây dựng series khác biệt |
| Đánh giá khả năng sản xuất | Dựa trên thời gian và kỹ năng của bạn |
| Lập kế hoạch video | Đề xuất 30 ý tưởng ban đầu |

Các tác vụ trên ưu tiên sử dụng dữ liệu do bạn cung cấp và những nguồn cho phép xử lý. AI không tự tạo ra số lượt tìm kiếm, doanh thu hay kết quả thị trường rồi trình bày như dữ liệu thực.

## 14.2. Kiến trúc AI

```text
 Từ khóa nhập vào       Google Trends       Ghi chú cá nhân
          │                    │                    │
          └────────────────────┼────────────────────┘
                               ▼
                     Kiểm tra nguồn dữ liệu
                               │
                               ▼
                         AI Assistant
                               │
                ┌──────────────┼──────────────┐
                ▼              ▼              ▼
            Phân nhóm       Mở rộng        Ý tưởng
             từ khóa        thị trường      nội dung
                │              │              │
                └──────────────┼──────────────┘
                               ▼
                        Người dùng duyệt
                               │
                               ▼
                        Lưu vào dự án
```

## 14.3. Ví dụ báo cáo AI cho một ngách

**Ngách thử nghiệm — Historical Mysteries**

| Hạng mục | Gợi ý minh họa |
|---|---|
| Khán giả dự kiến | Người thích lịch sử và các bí ẩn chưa giải đáp |
| Định dạng thử nghiệm | Video kể chuyện 8–15 phút |
| Dạng Shorts | Một bí ẩn trong 30–60 giây |
| Phương pháp sản xuất | Thuyết minh, bản đồ, minh họa |
| Hướng khác biệt | Phân biệt bằng chứng lịch sử và giả thuyết |
| Rủi ro | Sai sự kiện lịch sử, hình ảnh thiếu quyền sử dụng |
| Nội dung có thể mở rộng | Thành phố thất lạc, khảo cổ, nhân vật bí ẩn |

AI có thể đề xuất chủ đề để bạn nghiên cứu, còn đánh giá nhu cầu thị trường phải dựa trên kết quả đã kiểm tra.

---

# 15. Phong cách thiết kế giao diện

## 15.1. Định hướng thiết kế

Mình chọn phong cách **Analytics Dashboard**, ưu tiên khả năng đọc bảng, xem thumbnail và so sánh biểu đồ trên máy tính.

| Thành phần | Đề xuất |
|---|---|
| Theme | Dark Mode mặc định, có Light Mode |
| Font | Inter kết hợp Noto Sans cho tiếng Việt và Nhật |
| Sidebar | 240px, thu gọn được |
| Header | 64px |
| Bố cục | Lưới 12 cột |
| Bo góc | 10–14px |
| Khoảng cách | Theo hệ 8px |
| Bảng dữ liệu | Tiêu đề cố định, cuộn và lọc được |
| Thumbnail video dài | 16:9 |
| Thumbnail Shorts trong bộ sưu tập | Hiển thị phù hợp bố cục dọc, giữ nguyên ảnh nguồn |
| Màn hình ưu tiên | 1440px và 1920px |

## 15.2. Bảng màu

| Thành phần | Mã màu | Công dụng |
|---|---|---|
| Background | `#0B1020` | Nền chính |
| Sidebar | `#101728` | Thanh điều hướng |
| Card | `#151E32` | Khối thông tin |
| Primary | `#8B7CFF` | Nút chính |
| Positive | `#34D399` | Tăng trưởng |
| Warning | `#FBBF24` | Cảnh báo |
| Negative | `#FB7185` | Suy giảm |
| Information | `#60A5FA` | Thông tin |
| Text | `#F1F5F9` | Chữ chính |
| Secondary text | `#A7B4CA` | Chữ phụ |

Màu sắc đi kèm biểu tượng, con số và nhãn để người dùng vẫn đọc được xu hướng khi không phân biệt được màu.

## 15.3. Những biểu đồ cần thiết

| Biểu đồ | Công dụng |
|---|---|
| Line chart | Xu hướng tìm kiếm theo thời gian |
| Sparkline | Biểu đồ nhỏ ngay trong bảng từ khóa |
| Bar chart | So sánh các chủ đề trong cùng tập dữ liệu |
| Heatmap | Quan sát xu hướng theo thời gian |
| Tree graph | Khám phá phân cấp ngách |
| Scatter plot | So sánh sức hút và khả năng sản xuất |
| Radar chart | Đánh giá khả năng tham gia ngách |
| Calendar | Lên lịch nội dung theo mùa |

---

# 16. Chuẩn bị trước khi bắt đầu lập trình

## 16.1. Phần cứng

Đây là cấu hình dự kiến cho một ứng dụng cá nhân, không phải yêu cầu bắt buộc của phần mềm.

| Thành phần | Mức cơ bản | Khuyến nghị |
|---|---|---|
| CPU | 4 nhân | 6–8 nhân trở lên |
| RAM | 8GB | 16–32GB |
| Ổ đĩa trống | 5GB | 20GB trở lên |
| GPU | Không bắt buộc | Có lợi khi chạy AI cục bộ |
| Internet | Kết nối ổn định | Kết nối ổn định |
| Hệ điều hành | Windows 10/11 | Windows 11 |

Dung lượng chạy AI cục bộ sẽ phụ thuộc mô hình lựa chọn và có thể cao hơn đáng kể.

## 16.2. Phần mềm cần chuẩn bị

| Phần mềm | Mức độ cần thiết |
|---|---|
| Google Chrome hoặc Edge | Cần |
| Python | Cần |
| Node.js phiên bản LTS | Cần |
| Git | Nên có |
| VS Code hoặc Codex | Nên có |
| DBeaver hoặc DB Browser for SQLite | Tùy chọn |
| Figma | Tùy chọn để thiết kế |
| Ollama | Giai đoạn AI |
| Docker | Chưa cần cho bản đầu |

## 16.3. Tài khoản và API

### Bước 1. Tạo Google Cloud Project

Truy cập [Google Cloud Console](https://console.cloud.google.com/).

- Đăng nhập tài khoản Google.
- Tạo project mới.
- Đặt tên `TrendScope`.
- Mở APIs & Services.
- Chọn Library.
- Tìm YouTube Data API v3.
- Chọn Enable.

### Bước 2. Tạo API key

- Mở Credentials.
- Chọn Create Credentials.
- Chọn API Key.
- Giới hạn key cho YouTube Data API v3.
- Áp dụng giới hạn ứng dụng phù hợp môi trường chạy.
- Lưu key trong cấu hình bí mật phía backend.

Không đưa key vào mã nguồn frontend, GitHub hoặc bản xuất báo cáo.

Tài liệu [Google Cloud – API key best practices](https://docs.cloud.google.com/docs/authentication/api-keys-best-practices).

### Bước 3. Kiểm tra quota

Truy cập phần Quotas của project để xác nhận hạn mức từng nhóm API.

### Bước 4. Đăng ký Google Trends API Alpha

Thực hiện song song với việc dùng CSV.

### Bước 5. Chuẩn bị hồ sơ xin quyền phân tích nâng cao

Khi bản cơ bản đã hoạt động, chuẩn bị những nội dung sau.

- Mô tả ứng dụng.
- Mục đích sử dụng dữ liệu.
- Video demo quy trình.
- Danh sách API đang sử dụng.
- Công thức chỉ số muốn triển khai.
- Chính sách lưu và xóa dữ liệu.
- Điều khoản sử dụng.
- Chính sách quyền riêng tư.
- Nhu cầu quota.

Sử dụng [YouTube API Services Audit and Quota Extension Form](https://support.google.com/youtube/contact/yt_api_form), lựa chọn trường hợp sử dụng Analytics & Reporting theo hướng dẫn hiện hành.

Không có bảo đảm dự án cá nhân sẽ được chấp thuận. Bản cơ bản vẫn phải hữu ích trong trường hợp chưa được duyệt.

---

# 17. Chi phí vận hành

| Hạng mục | Bản cá nhân đề xuất |
|---|---:|
| React | 0đ |
| FastAPI | 0đ |
| SQLite | 0đ |
| ECharts | 0đ |
| Google Trends qua CSV | 0đ |
| YouTube Data API trong hạn mức | 0đ |
| Máy chủ | 0đ khi chạy trên máy có sẵn |
| Tên miền | 0đ |
| AI cục bộ tùy chọn | Có thể không phát sinh phí API |
| **Tổng phí dịch vụ dự kiến** | **0đ/tháng** |

Ước tính trên chưa tính điện, Internet, phần cứng sẵn có, thời gian phát triển và phí dịch vụ dữ liệu bên ngoài nếu bổ sung sau này.

### Khi nào nên bắt đầu trả phí?

Chỉ nên cân nhắc đầu tư khi gặp một trong các tình huống sau.

- Tốn quá nhiều thời gian nhập dữ liệu Google Trends.
- Hạn mức tìm kiếm không đáp ứng nhu cầu.
- Cần theo dõi liên tục khi máy tính tắt.
- Cần nguồn dữ liệu hỗ trợ phân tích và lưu lịch sử theo giấy phép phù hợp.
- Cần AI chất lượng cao hơn khả năng phần cứng hiện tại.

---

# 18. Lộ trình phát triển thực tế

Ước tính cho một lập trình viên full-stack làm việc tập trung. Thời gian chờ duyệt API được tính riêng.

| Giai đoạn | Công việc | Thời gian dự kiến |
|---|---|---:|
| 0 | Kiểm chứng nguồn dữ liệu và quy trình thủ công | 2–3 ngày |
| 1 | Thiết kế giao diện và cơ sở dữ liệu | 3–5 ngày |
| 2 | Xây dựng hệ thống nhập Google Trends | 3–5 ngày |
| 3 | Tích hợp YouTube Data API | 3–5 ngày |
| 4 | Xây dựng bản đồ ngách | 4–6 ngày |
| 5 | Hồ sơ video, kênh, bộ sưu tập | 4–6 ngày |
| 6 | So sánh thị trường và điểm Trends | 3–5 ngày |
| 7 | Kiểm thử, đóng gói và hoàn thiện | 3–5 ngày |
| **Tổng bản cá nhân đầy đủ** | | **25–40 ngày làm việc** |

Một bản thử nghiệm tối giản có thể đặt mục tiêu trong 7–12 ngày làm việc nếu chỉ triển khai nhập CSV, tìm video, mở kênh và lưu ghi chú.

## 18.1. Phân chia mức ưu tiên

| Chức năng | Ưu tiên |
|---|---|
| Nhập Google Trends CSV | P0 — Bắt buộc |
| Chọn quốc gia | P0 |
| Tìm kiếm từ khóa | P0 |
| Từ khóa → video → kênh | P0 |
| Xem video gần đây của kênh | P0 |
| Lưu ngách và kênh | P0 |
| Quản lý quota và thời hạn dữ liệu | P0 |
| Bản đồ ngách | P1 — Quan trọng |
| Biểu đồ xu hướng | P1 |
| So sánh quốc gia | P1 |
| Đánh giá khả năng sản xuất | P1 |
| AI mở rộng ý tưởng | P2 — Nâng cao |
| Cảnh báo tự động | P2 |
| Xếp hạng kênh và Viral Score | P2, phụ thuộc quyền phân tích |
| SaaS, thanh toán, tài khoản khách hàng | Ngoài phiên bản hiện tại |

---

# 19. Kế hoạch kiểm thử và nghiệm thu

## 19.1. Kiểm thử chức năng

| Mã | Tình huống | Kết quả mong đợi |
|---|---|---|
| T01 | Nhập CSV của Mỹ | Hiển thị đúng từ khóa và thị trường |
| T02 | Nhập CSV tiếng Nhật | Không lỗi ký tự |
| T03 | Nhập cùng một file hai lần | Không tạo dữ liệu trùng |
| T04 | Từ khóa có Breakout | Giữ đúng nhãn, không gán phần trăm giả |
| T05 | Tìm từ khóa không có kết quả | Thông báo rõ ràng |
| T06 | Chọn một video | Mở đúng kênh đăng video |
| T07 | Mở hồ sơ kênh | Hiển thị đúng danh sách uploads |
| T08 | Kênh ẩn subscriber | Hiển thị trạng thái bị ẩn |
| T09 | Video bị xóa hoặc chuyển riêng tư | Xử lý an toàn và cập nhật bộ nhớ đệm |
| T10 | Hết quota | Dừng yêu cầu mới, giữ dữ liệu hợp lệ |
| T11 | Mất Internet | Vẫn xem được ghi chú và dữ liệu lưu hợp lệ |
| T12 | Video 2 phút dạng ngang | Không tự động kết luận là Shorts |
| T13 | Chuyển từ Mỹ sang Nhật | Không trộn dữ liệu tìm kiếm hai thị trường |
| T14 | Dữ liệu vượt thời hạn | Cập nhật hoặc xóa theo chính sách |
| T15 | Chưa có quyền phân tích | Không chạy các tác vụ tạo chỉ số bị giới hạn |
| T16 | Khởi động lại ứng dụng | Giữ nguyên dự án và ghi chú cá nhân |

## 19.2. Kiểm thử chất lượng kết quả

Chọn trước 10 ngách khác nhau, chẳng hạn lịch sử, động vật, nấu ăn, công nghệ, du lịch và giáo dục.

Sau đó kiểm tra các mục tiêu nghiệm thu đề xuất.

- Có thể đi từ một từ khóa tới hồ sơ kênh trong tối đa 3 lần nhấn.
- Có thể lưu một kênh và viết ghi chú trong cùng màn hình.
- Trong nhóm 20 video đầu của mỗi truy vấn thử nghiệm, đặt mục tiêu ít nhất 70% phù hợp chủ đề theo đánh giá thủ công. Nếu thấp hơn, điều chỉnh cách chọn từ khóa và bộ lọc.
- Mọi chỉ số đều có nguồn, thời gian và thị trường.
- Không hiển thị số liệu giả khi nguồn thiếu dữ liệu.
- Không vượt hạn mức cấu hình.
- Các trang dùng dữ liệu cục bộ đặt mục tiêu tải dưới 1 giây trên máy thử nghiệm.

### Kiểm chứng thuật toán nâng cao

Sau khi được duyệt quyền, dùng dữ liệu quan sát theo thời gian để đánh giá liệu các kênh được đề xuất hôm nay có tiếp tục tạo ra video nổi bật trong 7–30 ngày sau hay không.

So sánh với cách chọn kênh đơn giản dựa trên một video nổi bật để xác định thuật toán mới có thực sự hữu ích.

---

# 20. Bộ tài liệu cần có khi triển khai dự án

Khi chuyển sang giai đoạn xây dựng, bộ tài liệu bàn giao nên gồm các tài liệu sau.

| STT | Tài liệu | Nội dung |
|---:|---|---|
| 01 | Product Requirements Document | Mục tiêu và yêu cầu sản phẩm |
| 02 | User Flow | Luồng thao tác người dùng |
| 03 | Sitemap | Sơ đồ các trang |
| 04 | Wireframes | Bản vẽ giao diện từng màn hình |
| 05 | Design System | Màu sắc, font, nút, bảng, biểu đồ |
| 06 | System Architecture | Kiến trúc tổng thể |
| 07 | Database ERD | Sơ đồ quan hệ cơ sở dữ liệu |
| 08 | Data Dictionary | Ý nghĩa từng trường dữ liệu |
| 09 | API Specification | Danh sách API và giao tiếp |
| 10 | Algorithm Specification | Công thức và điều kiện phân tích |
| 11 | Data Source Register | Nguồn dữ liệu và quyền sử dụng |
| 12 | Quota Management | Cách quản lý hạn mức |
| 13 | Test Plan | Kịch bản kiểm thử |
| 14 | Installation Guide | Hướng dẫn cài đặt trên Windows |
| 15 | User Manual | Hướng dẫn sử dụng |
| 16 | Maintenance Guide | Sao lưu, cập nhật và xử lý lỗi |
| 17 | Privacy & Terms | Điều khoản, quyền riêng tư và xóa dữ liệu |

---

# 21. Quy trình sử dụng ứng dụng hằng ngày

Mục tiêu cuối cùng là giúp bạn biến dữ liệu nghiên cứu thành quyết định sản xuất nội dung.

## Mỗi ngày — Khoảng 30–45 phút

| Thời gian | Công việc |
|---|---|
| 5 phút | Cập nhật nguồn xu hướng |
| 5 phút | Xem từ khóa mới và Breakout |
| 10 phút | Chọn ngách và kiểm tra video |
| 10 phút | Nghiên cứu các kênh dẫn đầu |
| 5 phút | Lưu ý tưởng |
| 5 phút | Kiểm tra lại ngách đang theo dõi |

## Mỗi tuần

- Chọn 5 ngách đáng quan tâm nhất.
- Nghiên cứu 5–10 kênh trong mỗi ngách.
- Kiểm tra mức độ lặp lại thành công.
- Đánh giá khả năng sản xuất.
- Chọn 3 ngách để tiếp tục theo dõi.
- Viết ít nhất 10 ý tưởng nội dung cho từng ngách.

## Sau 30 ngày

Mục tiêu cần đạt được là có một bảng quyết định như sau.

| Ngách minh họa | Sức hút tìm kiếm | Khả năng sản xuất | Kết quả nghiên cứu kênh | Quyết định |
|---|---:|---:|---|---|
| AI Animal Stories | 91 | 85 | Nhiều ví dụ thành công | Thử nghiệm |
| Historical Documentary | 82 | 70 | Có thể xây chuỗi dài | Thử nghiệm |
| Horror Animation | 87 | 45 | Chi phí sản xuất cao | Theo dõi |
| Cooking Shorts | 75 | 90 | Cần tìm điểm khác biệt | Thử nghiệm |
| Gaming News | 94 | 35 | Phụ thuộc tốc độ cập nhật | Tạm bỏ |

Các con số trên chỉ nhằm minh họa cách sử dụng bảng quyết định.

---

# 22. Kết luận và hướng triển khai mình khuyến nghị

Mình sẽ ưu tiên xây dựng sản phẩm theo thứ tự sau.

```text
                GIAI ĐOẠN 1
          TÌM NHU CẦU THỊ TRƯỜNG
                Google Trends
                      │
                      ▼
                GIAI ĐOẠN 2
             KHÁM PHÁ NGÁCH NHỎ
               Bản đồ chủ đề
                      │
                      ▼
                GIAI ĐOẠN 3
             TÌM VIDEO NỔI BẬT
              YouTube Data API
                      │
                      ▼
                GIAI ĐOẠN 4
             KHÁM PHÁ KÊNH DẪN ĐẦU
          Hồ sơ kênh và Studio Research
                      │
                      ▼
                GIAI ĐOẠN 5
            ĐÁNH GIÁ KHẢ NĂNG THAM GIA
          Chi phí, kỹ năng, tính khác biệt
                      │
                      ▼
                GIAI ĐOẠN 6
              LẬP KẾ HOẠCH NỘI DUNG
               30 ý tưởng đầu tiên
                      │
                      ▼
                GIAI ĐOẠN 7
           PHÂN TÍCH VÀ TỰ ĐỘNG HÓA
            Sau khi có quyền phù hợp
```

**Ba chức năng đáng đầu tư nhất của toàn bộ web app là**

1. **Bản đồ ngách tương tác** giúp bạn tìm được những chủ đề mà ban đầu chưa nghĩ tới.
2. **Luồng khám phá từ khóa → video → kênh → video khác → kênh tiếp theo** giúp bạn nghiên cứu sâu một lĩnh vực.
3. **Hệ thống đánh giá khả năng xây dựng kênh** giúp lựa chọn chủ đề phù hợp với nguồn lực thực tế.

Phiên bản đầu có thể hướng tới chi phí dịch vụ 0 đồng, chạy trên máy cá nhân, dùng Google Trends CSV và YouTube Data API chính thức. Phần xác minh kênh liên tục thành công sẽ có bước kiểm tra trực tiếp trong YouTube Studio. Xếp hạng viral hoàn toàn tự động là mục tiêu nâng cấp có điều kiện về quyền dữ liệu.

Bản đề án này bao gồm thiết kế, sơ đồ, bản vẽ giao diện, công thức, kiến trúc kỹ thuật, bảng hướng dẫn và kế hoạch nghiệm thu. Chưa viết mã nguồn, chưa tạo ứng dụng và chưa thu thập dữ liệu xu hướng thực tế. Các ví dụ số liệu được sử dụng để mô tả cách sản phẩm sẽ hoạt động.

