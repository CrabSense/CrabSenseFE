# WF04 — demo thao tác trên giao diện

Xem [WaterBench 3D](./WATERBENCH_TWIN.md) để mô phỏng chu trình hoặc theo dõi ngõ ra của bơm và van tại trạm.

Bản cập nhật ngày 07/12/2026 nối màn hình `/water-bench` với Backend và Kiosk để vận hành trạm, nhận ảnh, phân tích AI, đối chứng và công bố hồ sơ WaterBench. Dùng thông số bơm và cấu hình thiết bị đã nghiệm thu của trạm.

## Các phần cần chạy cùng phiên bản

| Thành phần | Thay đổi của bản demo |
| --- | --- |
| CrabSenseFE | Panel vận hành, trạng thái lệnh, xác nhận theo bước, nhập thông số bơm/rửa, tải ảnh private, xem ảnh bằng chứng, tiếp tục phân tích mẻ còn thiếu chỉ tiêu |
| CrabSenseBE | API trạng thái/đặt lệnh/đồng bộ Kiosk; lưu yêu cầu có định danh; kiểm tra quyền và phiên; migration `20261207010000_WaterBenchOperatorControl` |
| CrabSenseKiosk | Đồng bộ lệnh qua HTTPS, lưu biên nhận trước khi gửi, kiểm tra đúng phiên và bước, trả ACK; cung cấp bước đang chờ, ảnh đã lưu và trạng thái khôi phục |
| Firmware và AI | Sử dụng workflow và giao thức hiện có; không thay công thức, thời gian phản ứng hoặc thuật toán suy luận trong bản cập nhật này |

Nhánh phối hợp của ba repo là `codex/wf04-ui-demo-20261207`. Khi phát hành, dùng cùng bộ commit đã được kiểm tra tích hợp; CI của Kiosk ghim commit Backend tương ứng.

## Khởi động trước buổi demo

1. Cập nhật Backend và áp dụng migration mới bằng quy trình migration hiện tại. Endpoint vận hành tuân theo `EdgeSync:ControlDisabled`; môi trường demo điều khiển thiết bị phải có giá trị `false`. Giá trị mặc định trong source vẫn giữ khóa triển khai hiện có.
2. Cấu hình Kiosk bằng Backend URL HTTPS và thông tin cấp phát Kiosk đang dùng. Kiosk phải thuộc đúng khu, trạm và cặp master/slave đã đăng ký.
3. Bật `WaterBench:Enabled`, `EnableSupervisedControl`, `EnableBackendControl`, `UseBackendSchedule`, `EnableBatchSync`, `EnableMediaSync`, `EnableNh3EvidenceSync`, cùng `BackendStationId` của trạm. Các khóa thiết bị và thông tin cấp phát tiếp tục nằm ở Kiosk.
4. Nếu dùng launcher Windows, thêm `-EnableWebControl` vào lần chạy `-Production` với `-BackendStationId`. Thêm `-RequireScheduleApproval` khi muốn trình diễn người vận hành duyệt một lượt theo lịch. Các tham số đường dẫn/certificate/hardware ID dùng đúng hồ sơ hiện có của trạm.

```powershell
.\start-waterbench.ps1 -Production -EnableWebControl -RequireScheduleApproval `
  -BackendStationId '<station-id>'
```

Ví dụ trên dùng hồ sơ khởi động đã lưu. Lần chạy đầu cần các tham số `SettingsPath`, `CertificatePath`, `KioskAddress`, `MasterHardwareId` và `SlaveHardwareId` như launcher hiện có.

5. Mở FE với `VITE_API_BASE_URL` trỏ tới Backend tương ứng. Đăng nhập bằng **Farm Administrator** được gán khu nuôi, vào **Phân tích nước**, chọn khu. Panel **Vận hành WaterBench** tự tải trạng thái khoảng mỗi hai giây.
6. Kiểm tra cấu hình trạm có ba hiệu chuẩn phù hợp và còn hiệu lực. Có thể dùng phần hiệu chuẩn trên cùng trang để tải ảnh chuẩn, chọn ảnh holdout độc lập và đặt ROI. Chọn đúng camera; ảnh JPEG/PNG tối đa 5 MiB được lưu private.

## Kịch bản demo chính

### 1. Chuẩn bị trạm trên Web

Trong **Kiểm tra và khôi phục**, người vận hành kiểm tra trạng thái thực tế tại trạm rồi xác nhận và ghi chú. Kiosk vẫn yêu cầu trạng thái mới, ngõ ra đã dừng và điều kiện khôi phục hợp lệ.

Mở phần **Rửa lọ, thông số và bảo trì**. Nạp profile của các kênh định đo bằng số đã đo/hiệu chuẩn. Form để trống, không dùng số ví dụ làm cấu hình vận hành.

Bộ tính thời gian bơm nằm cạnh các form này. Với dosing danh nghĩa 50 mL/phút và **giả định chưa đo 50 µL/giọt**, bộ tính hiện 5 giọt tương đương 250 µL/300 ms, 7 giọt tương đương 350 µL/420 ms. Mẫu 5 mL tại 1,5–2 L/phút tương ứng 150–200 ms theo mô hình lưu lượng không đổi. Có thể đổi đầu vào theo số đo thực tế; các kết quả vẫn không tự chứng nhận hiệu chuẩn dosing.

Phần mồi ống yêu cầu đường kính **trong** (mm) và chiều dài (cm); hai ô để trống ban đầu vì kích thước 2,5–3 mm/8 mm chưa được xác nhận là đường kính trong và chưa có chiều dài. Lượng thuốc để lấp đầy ống được tính riêng, không cộng vào mỗi liều sau khi ống đầy. Mồi ra cốc hứng riêng, kiểm tra thuốc tới đầu ra rồi đo lượng thực tế của liều ngắn. Bộ tính không phát lệnh điều khiển, không điền profile và không thay các điều kiện sẵn sàng của trạm. Bơm nguồn có thời gian riêng tùy đường cấp; không tự áp dụng thời gian lấy 5 mL cho bơm nguồn.

Firmware tương ứng có lệnh UART `estimate`, `estimate dose FLOW_ML_MIN DROP_UL DROPS` và `estimate prime INNER_DIAMETER_UM LENGTH_MM` chỉ để tính khi idle. Bộ tính trên Web hoạt động tại trình duyệt; không cần mở thêm API hay quyền điều khiển. Xem [quy trình tính và hiệu chuẩn](https://github.com/CrabSense/hardware-water-quality-analysis/blob/codex/wf04-pump-timing-20261207/docs/pump-timing-estimates.md).

| Profile | Thứ tự trường |
| --- | --- |
| NO2, NH3 | Bơm nguồn (ms), bơm mẫu (ms), thuốc thử 1 (µL), thuốc thử 2 (µL), xả lọ (ms), xả tổng (ms) |
| NO3 | Bơm nguồn (ms), bơm mẫu (ms), thuốc thử 1/2/3 (µL), xả lọ (ms), xả tổng (ms) |
| Rửa từng lọ | Bơm nguồn (ms), nạp nước rửa (ms), chờ lắng (ms), xả lọ (ms), xả tổng (ms), số chu kỳ |

Các profile này nằm trong RAM firmware. Nạp lại profile đo sau `batch reset`, profile rửa sau `clean reset`, và các profile cần dùng sau khi thiết bị khởi động lại. Giá trị xả tổng của các kênh trong cùng mẻ phải phù hợp với quy tắc hiện tại của firmware.

Nếu trạng thái yêu cầu vệ sinh, nạp profile rửa rồi hoàn tất bước rửa trước khi bắt đầu đo. Chỉ bắt đầu khi panel báo sẵn sàng.

### 2. Bắt đầu mẻ

Chọn 1–3 chỉ tiêu rồi bấm bắt đầu. Nút đo đủ ba chỉ tiêu tạo một mẻ thủ công với NO2, NO3 và NH3; lượt định kỳ được duyệt từ đúng ô lịch đang đến hạn.

Xem lịch sử thao tác để theo dõi yêu cầu đã vào hàng đợi, được chuyển tới Kiosk và nhận ACK. Phản hồi chấp nhận lệnh chưa phải kết quả đo. Tiến trình ở ba ô NO2/NO3/NH3 mới thể hiện bước thiết bị đang báo.

Lời dẫn gợi ý: “Tôi chọn các chỉ tiêu cần đo. Hệ thống chuyển yêu cầu đến đúng trạm và theo dõi từng bước của mẻ này.”

### 3. Xác nhận theo bước hiện tại

Panel hiện yêu cầu đúng kênh và bước: định tuyến nguồn mẫu, xác nhận thể tích mẫu, trộn thuốc thử, thêm bột NO3, sẵn sàng camera và xác nhận ảnh đã lưu. Làm thao tác thực tế rồi xác nhận trên Web.

Ở bước xác nhận ảnh, Web chờ biên nhận ảnh của đúng mẻ/kênh/capture, tải ảnh private và kiểm SHA-256 cùng khả năng đọc ảnh trước khi mở nút xác nhận. Khi bước hoặc phiên đổi, ảnh và xác nhận cũ được khóa ngay. Nếu ảnh đang đồng bộ, panel hiển thị trạng thái chờ.

NO3 có bước lắc bột ít nhất 10 giây. Bộ đếm giúp chuẩn bị trước thời điểm chụp; không bỏ qua thời gian phản ứng của firmware. Chuẩn bị camera trước khi đến bước quang học vì cửa sổ xác nhận quang học ngắn. Thông báo mới làm mất hiệu lực xác nhận cho bước cũ.

Lời dẫn gợi ý: “Mỗi xác nhận gắn với đúng mẻ, đúng chỉ tiêu và đúng bước. Nếu trạng thái đã chuyển, giao diện yêu cầu kiểm tra lại bước hiện tại.”

### 4. Nhận bằng chứng và ảnh

Khi firmware báo hoàn tất, bấm **Tải phiên và ảnh mới** nếu danh sách chưa cập nhật. Chọn đúng mẻ, kiểm tra biên nhận và ảnh của các kênh. Đợi Backend nhận đủ bằng chứng kết thúc và ảnh private trước khi phân tích.

Trong phần bằng chứng kết quả, ảnh được tải qua phiên đăng nhập và chỉ hiển thị sau khi mã SHA-256 khớp bằng chứng đã lưu. Chi tiết truy vết nằm trong phần có thể mở rộng.

### 5. Phân tích AI

Xác nhận các điều kiện thực tế của mẫu theo hiệu chuẩn đang áp dụng, rồi gửi phân tích. Mẻ định kỳ đủ điều kiện ban đầu giữ thao tác phân tích cả ba. Nếu chỉ một phần mẻ đã có kết quả hoặc đã thử, các kênh chưa được thử có thao tác phân tích riêng để tiếp tục.

Nếu một yêu cầu AI có trạng thái cho phép thử lại, dùng chức năng thử lại yêu cầu đã lưu. Không tạo một yêu cầu mới chỉ vì chưa nhận được phản hồi của yêu cầu cũ.

Lời dẫn gợi ý: “AI đọc màu ảnh theo hiệu chuẩn của từng chỉ tiêu. Kết quả hiển thị cùng đơn vị và bằng chứng; khi một kênh cần xử lý tiếp, các kênh đã hoàn thành vẫn được giữ.”

### 6. Đối chứng và công bố

Chọn ảnh đối chứng độc lập đã lưu hoặc tải ảnh mới trong cùng luồng. Nhập giá trị, đơn vị và phương pháp tham chiếu, xác nhận cùng mẫu/nguồn mẫu, rồi gửi duyệt và công bố theo các điều kiện sẵn có của sản phẩm.

Hồ sơ được công bố trong phạm vi WaterBench đã đối chứng. Giá trị đối chứng độc lập và ước tính AI được trình bày theo vai trò riêng của từng dữ liệu; luồng này không phát lệnh điều chỉnh môi trường từ kết quả AI.

Nếu dùng **Thẻ NH4 từ ảnh đã cung cấp**, reference mới có các mức 0; 0,5; 1; 3; 5 mg/L. Ô NH4=3 và pH=8,5 có chữ in mâu thuẫn nên trả trạng thái chưa có kết quả, không tự thay số. Đây là lựa chọn tham chiếu riêng, không tự chạy sau mỗi ảnh. Triển khai AI hỗ trợ `owner-nh4-photo-20261207-v2` trước Backend mới; các tham chiếu đã lưu giữ nguyên revision và nội dung lịch sử. Hướng dẫn trên hộp do chủ dự án cung cấp xác nhận NH3/NH4 chờ khoảng 10 phút, NO3 có bước bột và chờ 2 phút, Sera NO2 chờ 5 phút.

### 7. Kết thúc và chuẩn bị mẻ sau

Khi mẻ kết thúc, reset mẻ để giải phóng phiên đang giữ, nạp profile rửa nếu cần rồi chạy vệ sinh các lọ đã dùng. Xác nhận định tuyến nước rửa và kiểm tra lọ theo thông báo trên Web. Sau vệ sinh, reset bộ rửa về idle khi cần, rồi nạp lại profile đo cho mẻ tiếp theo.

## Dừng và xử lý tình huống trong demo

| Hiện tượng | Cách xử lý trên sản phẩm |
| --- | --- |
| Trạng thái cũ hoặc Kiosk mất kết nối | Chờ kết nối/trạng thái mới. Giao diện khóa thao tác dựa trên quan sát cũ. |
| Đã bấm nhưng mất phản hồi HTTP | Dùng kiểm tra cùng yêu cầu hoặc xem lịch sử. Backend trả bản ghi của cùng mã; Kiosk không tự chạy lại lệnh. |
| `unknown_no_replay` | Kiểm tra trạng thái thực tế và nhật ký. Trạng thái này không đồng nghĩa thao tác chưa chạy. |
| Lệnh hết hạn trước khi được chuyển | Xem trạng thái hiện tại rồi chủ động tạo thao tác mới nếu còn phù hợp. |
| Bước xác nhận đã thay đổi | Đọc và thực hiện yêu cầu hiện tại; xác nhận cũ bị từ chối. |
| Cần dừng mẻ | Dùng STOP ở đầu panel và kiểm tra tại trạm. STOP ưu tiên trước yêu cầu chưa được chuyển; ACK không xác nhận ngõ ra đã dừng vật lý. |
| Sau STOP có mẻ/bộ rửa đang giữ | Nếu Kiosk còn xác định chắc boot/sequence và báo ngõ ra idle, giao diện cho reset có xác nhận đã kiểm tra; sau ACK và trạng thái idle mới thực hiện khôi phục. |
| Boot/sequence không xác định hoặc telemetry không đủ | Kiosk giữ trạng thái cần kiểm tra tại trạm; không mở quyền chạy tiếp bằng một xác nhận chung. |
| Ảnh tải lên chưa xuất hiện | Kiểm tra JPEG/PNG ≤5 MiB, camera thuộc đúng khu và kết quả upload. Ảnh tải thành công được tự chọn. |

## Kiểm tra phần mềm

FE có tests cho binding của lệnh, điều kiện thao tác, profile có đơn vị, mẻ AI trả một phần, tải ảnh private và SHA-256 của ảnh bằng chứng. Chromium chạy giao diện thật với HTTP fixture. Backend/Kiosk có unit tests và suite tích hợp dùng HTTP controllers, PostgreSQL và Kiosk command runner, bao gồm cạnh tranh enqueue/claim, mất phản hồi, lệnh cũ và STOP.

Suite tích hợp không kết nối phần cứng: các dòng giao thức thiết bị được mô phỏng. Kết quả kiểm tra và commit cụ thể được ghi trong PR; không dùng fixture làm bằng chứng đã đo nước thực tế.
